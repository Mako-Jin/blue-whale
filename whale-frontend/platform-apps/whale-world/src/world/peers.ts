/**
 * 其他玩家的增量维护（自 city.ts 抽出，纳入类型检查）。
 *
 * <p>联机模式下对端会随进出场景增减，把「数组」与「模型」静态一一绑定的话，
 * 有人进场就会漏画、有人离场就会漏删（显存单调上涨）。这里用 id 做键增量同步：
 * 只新建没见过的、只回收这一帧缺席的。</p>
 *
 * <p>形象差异由 id 派生而不是随机：同一个玩家每次进场长相一致，
 * 也便于按 id 复现截图问题。</p>
 */
export interface PeerState {
  id: string;
  name: string;
  robe?: string;
  x: number;
  z: number;
  yaw: number;
  speed: number;
}

/** 由 id 派生稳定散列（同一 id 恒定，跨会话一致）。 */
export function hashOf(value: string): number {
  let hash = 0;
  for (let i = 0; i < value.length; i++) {
    hash = (hash * 31 + value.charCodeAt(i)) | 0;
  }
  return Math.abs(hash);
}

export interface PeerAppearance {
  seed: number;
  hairStyle: number;
  accessory: number;
  beard: boolean;
}

/** 形象差异：发型 3 选、配饰 2 选、胡须 5 选 1（与既有口径一致）。 */
export function peerAppearance(id: string): PeerAppearance {
  const seed = hashOf(id);
  return {
    seed,
    hairStyle: seed % 3,
    accessory: seed % 2 === 0 ? 1 : 0,
    beard: seed % 5 === 0,
  };
}

export interface PeerRegistryDeps<T> {
  /** 新建模型与名牌 */
  create(peer: PeerState): T;
  /** 更新位置/姿态/动画 */
  place(item: T, peer: PeerState, dt: number): void;
  /** 回收模型资源与名牌 */
  destroy(item: T): void;
}

/** 以 id 为键的对端登记表。 */
export class PeerRegistry<T> {
  private readonly map = new Map<string, T>();

  constructor(private readonly deps: PeerRegistryDeps<T>) {}

  get size(): number {
    return this.map.size;
  }

  get(id: string): T | undefined {
    return this.map.get(id);
  }

  values(): IterableIterator<T> {
    return this.map.values();
  }

  /**
   * 同步一帧：新建缺席的、更新在场全部、回收本帧不在列表里的。
   *
   * <p>回收必须走 `destroy`：只从场景里 remove 不释放几何/材质，长时间运行下
   * 显存会随进出次数单调上涨。</p>
   */
  sync(peers: readonly PeerState[], dt: number): void {
    const alive = new Set<string>();
    for (const peer of peers) {
      alive.add(peer.id);
      const existing = this.map.get(peer.id);
      if (existing === undefined) {
        const created = this.deps.create(peer);
        this.map.set(peer.id, created);
        this.deps.place(created, peer, dt);
        continue;
      }
      this.deps.place(existing, peer, dt);
    }
    for (const [id, item] of this.map) {
      if (!alive.has(id)) {
        this.deps.destroy(item);
        this.map.delete(id);
      }
    }
  }

  /** 全部回收（卸载场景时用）。 */
  clear(): void {
    for (const item of this.map.values()) {
      this.deps.destroy(item);
    }
    this.map.clear();
  }
}
