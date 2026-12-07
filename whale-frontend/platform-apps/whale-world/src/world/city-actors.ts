/**
 * 城中演员（Phase 5.2 第七片）。
 *
 * <p>从 `city.ts` 抽出的三件与「人」直接相关的事：其他玩家（模型 + 名牌）、
 * 走近城民时的自说自话气泡、以及「按 F 交谈」的接近提示。三者共用同一批
 * 距离口径，却分别落在场景图、名牌层和提示条上，混在主场景里最难单独验证。</p>
 *
 * <p>名牌的创建 / 重写 / 投影已在 `city-actors` 之前的切片里拆到
 * `city-npc-labels.ts`；这里只借用它的 `els` 表挂气泡，不再重复建名牌。</p>
 */

import * as THREE from 'three';
import {
  DEFAULT_AVATAR,
  createAvatar,
  type Accessory,
  type AvatarHandle,
  type HairStyle,
} from './avatar';
import { PeerRegistry, peerAppearance, type PeerState } from './peers';
import { ct, ctf } from './city-terms';

/** 他人名牌相对脚底的高度（米） */
const PEER_LABEL_HEIGHT = 2.95;
/** 他人名牌的最大投影距离；超过后由 label-projection 淡出 */
const PEER_LABEL_MAX_DIST = 50;
/** 走近城民触发搭话的距离（米） */
const TALK_RADIUS = 5.2;
/** 两次自说自话之间的冷却（秒） */
const TALK_COOLDOWN = 10;
/** 气泡停留时长（毫秒） */
const BUBBLE_HOLD_MS = 4200;

export interface PeerActorItem {
  peer: PeerState;
  rig: AvatarHandle;
  el: HTMLElement;
  nameEl: HTMLElement;
}

export interface PeerActorsOptions {
  scene: THREE.Scene;
  /** 名牌层容器（`#bww-labels`） */
  labelsRoot: HTMLElement;
  /** 取值点实际地面高度（他人可能站在台阶或二层） */
  heightAt: (x: number, z: number) => number;
}

export interface PeerActorsHandle {
  /** 语言切换等场景重写全部他人昵称 */
  paint: () => void;
  /** 按 id 增量同步本帧在线的其他玩家 */
  sync: (peers: readonly PeerState[], dt: number) => void;
  /** 每帧把名牌交给调用方投影（离屏/超距写 opacity 的口径在调用方） */
  project: (
    project: (el: HTMLElement, x: number, y: number, z: number, maxDist: number) => void,
  ) => void;
  dispose: () => void;
}

/**
 * 其他玩家演员。
 *
 * <p>联机模式下 peers 会随进出场景变化，早期把数组与模型一一绑定（静态 map）
 * 在有人进场时就会漏人；建 / 更 / 回收的顺序与显存回收口径见 `peers.ts`。</p>
 */
export function createPeerActors(options: PeerActorsOptions): PeerActorsHandle {
  const { scene, labelsRoot, heightAt } = options;
  const doc = labelsRoot.ownerDocument;

  const registry = new PeerRegistry<PeerActorItem>({
    create(peer) {
      const look = peerAppearance(peer.id);
      const rig = createAvatar({
        ...DEFAULT_AVATAR,
        name: peer.name,
        robe: peer.robe ?? DEFAULT_AVATAR.robe,
        hairStyle: look.hairStyle as HairStyle,
        accessory: look.accessory as Accessory,
        beard: look.beard,
      });
      rig.group.name = 'bww-peer';
      scene.add(rig.group);
      const el = doc.createElement('div');
      el.className = 'bww-nlabel is-peer';
      // 昵称来自 WS 下行、可被其他玩家自设，只能走 textContent；
      // 用 innerHTML 拼字符串会让 `<svg onload=...>` 这类昵称在本机执行脚本。
      const nameEl = doc.createElement('b');
      nameEl.textContent = ct(peer.name);
      const stateEl = doc.createElement('span');
      stateEl.textContent = ct('在线');
      el.append(nameEl, stateEl);
      labelsRoot.appendChild(el);
      return { peer, rig, el, nameEl };
    },
    place(item, peer, dt) {
      item.peer = peer;
      item.rig.group.position.set(peer.x, heightAt(peer.x, peer.z), peer.z);
      item.rig.group.rotation.y = peer.yaw;
      item.rig.update(dt, peer.speed);
    },
    destroy(item) {
      item.rig.dispose();
      scene.remove(item.rig.group);
      item.el.remove();
    },
  });

  return {
    paint() {
      for (const item of registry.values()) {
        item.nameEl.textContent = ct(item.peer.name);
      }
    },
    sync(peers, dt) {
      registry.sync(peers, dt);
    },
    project(project) {
      for (const item of registry.values()) {
        const gh = heightAt(item.peer.x, item.peer.z);
        project(item.el, item.peer.x, gh + PEER_LABEL_HEIGHT, item.peer.z, PEER_LABEL_MAX_DIST);
      }
    },
    dispose() {
      registry.clear();
    },
  };
}

/** 搭话气泡需要的最少字段 */
export interface NpcTalkSource {
  def: { id: string; lines: readonly string[] };
  pos: { x: number; z: number };
}

export interface NpcTalkOptions<T extends NpcTalkSource> {
  npcs: readonly T[];
  /** `city-npc-labels` 建好的名牌表：id → 名牌元素 */
  labels: Map<string, HTMLElement>;
  /** 玩家当前位置（每帧读取，不缓存） */
  player: () => { x: number; z: number };
  /** 问话面板打开或世界已释放时暂停 */
  paused: () => boolean;
  /** 取台词下标；默认 Math.random，测试可注入 */
  random?: () => number;
}

export interface NpcTalkHandle {
  update: (dt: number) => void;
  dispose: () => void;
}

/**
 * 走近城民时让他自己嘟囔一句。
 *
 * <p>一轮只挑一个人说话，说完进入冷却，避免整条街同时开口；气泡挂在名牌内部，
 * 人走开时名牌一起淡出，不必单独收。</p>
 */
export function createNpcTalkBubbles<T extends NpcTalkSource>(
  options: NpcTalkOptions<T>,
): NpcTalkHandle {
  const { npcs, labels, player, paused, random = Math.random } = options;
  let cooldown = 0;
  const timers = new Set<ReturnType<typeof setTimeout>>();

  const bubbleOf = (el: HTMLElement): HTMLElement => {
    const existing = el.querySelector<HTMLElement>('.bww-nlabel-say');
    if (existing) {
      return existing;
    }
    const say = el.ownerDocument.createElement('div');
    say.className = 'bww-nlabel-say';
    el.appendChild(say);
    return say;
  };

  const update = (dt: number): void => {
    cooldown -= dt;
    // 正在问话：别让本地台词插进面板，也免得气泡跟着人走
    if (cooldown > 0 || paused()) {
      return;
    }
    const at = player();
    for (const npc of npcs) {
      if (Math.hypot(at.x - npc.pos.x, at.z - npc.pos.z) > TALK_RADIUS) {
        continue;
      }
      const el = labels.get(npc.def.id);
      if (el) {
        const say = bubbleOf(el);
        const lines = npc.def.lines;
        const line = lines[Math.floor(random() * lines.length)] ?? '';
        // 走近时城民自己嘟囔的那句也要翻译：词条在 city-terms（lines 与身份同表）
        say.textContent = ct(line);
        el.classList.add('is-talking');
        const timer = setTimeout(() => {
          el.classList.remove('is-talking');
          timers.delete(timer);
        }, BUBBLE_HOLD_MS);
        timers.add(timer);
      }
      cooldown = TALK_COOLDOWN;
      return;
    }
  };

  return {
    update,
    dispose() {
      for (const timer of timers) {
        clearTimeout(timer);
      }
      timers.clear();
    },
  };
}

export interface TalkHintOptions {
  /** 提示条元素（`#bww-talk-hint`）；页面没给就静默 */
  el: HTMLElement | null;
  /** 当前可交谈的城民；没有则返回 null */
  nearestNpc: () => { def: { name: string } } | null;
  /** 问话面板打开时不提示 */
  isChatOpen: () => boolean;
}

export interface TalkHintHandle {
  update: () => void;
}

/** 走近提示：按 F 与最近的城民交谈。 */
export function createTalkHint(options: TalkHintOptions): TalkHintHandle {
  const { el, nearestNpc, isChatOpen } = options;

  return {
    update() {
      if (!el) {
        return;
      }
      const npc = isChatOpen() ? null : nearestNpc();
      if (npc) {
        el.innerHTML = ctf('按 <b>F</b> 与 {name} 交谈', {
          name: `<span>${ct(npc.def.name)}</span>`,
        });
        el.classList.add('bww-show');
      } else {
        el.classList.remove('bww-show');
      }
    },
  };
}

/** 城民 / 他人 / 气泡的逐帧顺序（Phase 5.2 第三十片，自 city.ts 主循环抽出） */
export interface ActorStepDeps {
  npcs: {
    setViewer(x: number, z: number): void;
    setTime(time: number): void;
    update(dt: number, heightAt: (x: number, z: number) => number): void;
    list: readonly {
      def: { id: string };
      pos: { x: number; z: number };
      yaw: number;
      handle: { group: { rotation: { y: number } } };
    }[];
  };
  channel: { update(dt: number): void; peers: readonly PeerState[] };
  peerActors: { sync(peers: readonly PeerState[], dt: number): void };
  npcTalk: { update(dt: number): void };
  talkHint: TalkHintHandle;
  player: { pos: { x: number; z: number } };
  worldTime: () => number;
  heightAt: (x: number, z: number) => number;
  /** 正在对话的城民 id；null 表示没在谈 */
  talkingId: () => string | null;
}

export interface ActorStep {
  update(dt: number): void;
}

/**
 * 建城民逐帧推进器。
 *
 * <p>顺序是踩过的：先 `setViewer` / `setTime` 再 `update`，否则本帧的作息与
 * LOD 用的是上一帧的玩家位置；气泡与名牌在 NPC 之后推，不然气泡会慢半拍跟
 * 在后脑勺上。</p>
 *
 * <p>「对话对象转身面向玩家」放在最后：`hold` 状态下 `npc.update` 不再改朝向，
 * 这里接管，玩家绕到侧面时对方会跟着转过来。</p>
 */
export function createActorStep(deps: ActorStepDeps): ActorStep {
  return {
    update(dt: number) {
      deps.npcs.setViewer(deps.player.pos.x, deps.player.pos.z);
      // NPC 作息：更夫入夜巡城、货郎收摊、仪仗换守（P4.5）
      deps.npcs.setTime(deps.worldTime());
      deps.npcs.update(dt, deps.heightAt);
      deps.channel.update(dt);
      deps.peerActors.sync(deps.channel.peers, dt);
      deps.npcTalk.update(dt);

      const id = deps.talkingId();
      if (id) {
        const npc = deps.npcs.list.find((n) => n.def.id === id);
        if (npc) {
          const yaw = Math.atan2(
            deps.player.pos.x - npc.pos.x,
            deps.player.pos.z - npc.pos.z,
          );
          npc.yaw = yaw;
          npc.handle.group.rotation.y = yaw;
        }
      }
      deps.talkHint.update();
    },
  };
}
