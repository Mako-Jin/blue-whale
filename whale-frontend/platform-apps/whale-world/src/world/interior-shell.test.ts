/**
 * 殿内壳（P5.1 第三片）。
 *
 * <p>这片代码是从 `interior.ts` 整体搬出来的：出错的症状不是抛异常，而是"墙走形了"
 * 或"能穿墙"。所以用例钉四件事：**几何参数真的来自配置**（改门宽，碰撞盒跟着变）、
 * **合批数量不随房间变大而涨**（DC 预算）、**门洞处没有碰撞盒而墙上有**、
 * **拆干净**（几何/材质/贴图一样不漏）。</p>
 *
 * <p>node 环境没有 canvas：格扇贴图用最小替身（`getContext` 返回 null，跳过绘制），
 * three 在构造 `CanvasTexture` 时并不读像素，几何与碰撞盒照样可测。</p>
 */
import * as THREE from 'three';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { buildInteriorShell, localToWorld } from './interior-shell';
import { INTERIOR_SHELL, validateInteriorShell, type InteriorShellConfig } from './interior-schema';

const ORIGIN = { x: 0, y: 400, z: 600 };

/**
 * 在"有 canvas 但没有 2D 上下文"的假 document 下跑一段：只为了让
 * `latticeTexture()` 能造出 CanvasTexture，不真的画图。
 */
function withFakeCanvas<T>(fn: () => T): T {
  const scope = globalThis as unknown as { document?: unknown };
  const previous = scope.document;
  scope.document = {
    createElement: () => ({ width: 0, height: 0, getContext: () => null }),
  };
  try {
    return fn();
  } finally {
    scope.document = previous;
  }
}

/** 默认配置建壳（每个用例独立场景，互不串味） */
function makeShell(cfg: InteriorShellConfig = INTERIOR_SHELL) {
  const scene = new THREE.Scene();
  const shell = withFakeCanvas(() => buildInteriorShell({ scene, origin: ORIGIN, cfg }));
  return { scene, shell };
}

/** 碰撞盒是否覆盖某个局部坐标点（局部 → 世界后再判） */
function covers(shell: ReturnType<typeof makeShell>['shell'], lx: number, lz: number): boolean {
  const p = localToWorld(ORIGIN, lx, lz);
  return shell.blockers.some(
    (b) => Math.abs(p.x - b.x) <= b.hx && Math.abs(p.z - b.z) <= b.hz,
  );
}

afterEach(() => {
  vi.restoreAllMocks();
});

describe('buildInteriorShell 装配', () => {
  it('组挂在驻地、默认不可见（未进殿时对城池零 drawcall）', () => {
    const { scene, shell } = makeShell();
    expect(shell.group.name).toBe('bww-interior');
    expect(shell.group.visible).toBe(false);
    expect(shell.group.position.toArray()).toEqual([ORIGIN.x, ORIGIN.y, ORIGIN.z]);
    expect(scene.children).toContain(shell.group);
  });

  it('合批后静态 mesh 数 = 用到的材质种数（10 个，不随房间变大而涨）', () => {
    const { shell } = makeShell();
    // stone / floor / wall / pillar / beam / wood / gold / textile / paper / woodDark
    expect(shell.staticMeshes).toHaveLength(10);
    for (const mesh of shell.staticMeshes) {
      expect(mesh.castShadow).toBe(false);
      expect(mesh.receiveShadow).toBe(false);
      expect(mesh.matrixAutoUpdate).toBe(false);
      expect(mesh.geometry.attributes.position.count).toBeGreaterThan(0);
    }
  });

  it('材质包与陈设共用同一份对象（换殿只重建几何，不重建材质）', () => {
    const { shell } = makeShell();
    const { materials } = shell;
    expect(materials.props.wood).toBe(materials.wood);
    expect(materials.props.stone).toBe(materials.stone);
    expect(materials.props.scrolls).toBe(materials.scrolls);
    expect(materials.props.scrolls).toHaveLength(4);
    // 庭院材质不能复用厅内材质：复用会把墙柱一起染成院墙色
    expect(materials.court.wall).not.toBe(materials.wall);
  });
});

describe('壳的几何参数来自配置', () => {
  it('默认配置自洽（门洞/屏风/耳房/灯架互不打架）', () => {
    expect(validateInteriorShell(INTERIOR_SHELL)).toEqual([]);
  });

  it('门洞加宽 → 前墙两段碰撞盒跟着变窄（不是写死的 3.6）', () => {
    const wide: InteriorShellConfig = { ...INTERIOR_SHELL, door: { ...INTERIOR_SHELL.door, w: 6 } };
    const { shell } = makeShell(wide);
    const frontZ = ORIGIN.z + INTERIOR_SHELL.size.d / 2;
    const front = shell.blockers.filter((b) => Math.abs(b.z - frontZ) < 1e-6);
    expect(front).toHaveLength(2);
    // hx = (面阔 - 门洞) / 2 / 2
    for (const b of front) {
      expect(b.hx).toBeCloseTo((18 - 6) / 4, 6);
    }
    // 默认门洞 3.6 时是 3.6
    const { shell: normal } = makeShell();
    const normalFront = normal.blockers.filter((b) => Math.abs(b.z - frontZ) < 1e-6);
    for (const b of normalFront) {
      expect(b.hx).toBeCloseTo((18 - 3.6) / 4, 6);
    }
  });

  it('门扇摆角来自配置的 swing', () => {
    const cfg: InteriorShellConfig = { ...INTERIOR_SHELL, door: { ...INTERIOR_SHELL.door, swing: 0.5 } };
    const { shell } = makeShell(cfg);
    const pivots = shell.group.children.filter((c) => c instanceof THREE.Group);
    expect(pivots).toHaveLength(2);
    shell.setDoorOpen(1);
    for (const pivot of pivots) {
      expect(Math.abs(pivot.rotation.y)).toBeCloseTo(0.5, 6);
    }
  });

  it('耳房尺寸来自配置：耳房北墙碰撞盒在 z0 上', () => {
    const cfg: InteriorShellConfig = {
      ...INTERIOR_SHELL,
      eastRoom: { ...INTERIOR_SHELL.eastRoom, d: 5 },
    };
    const { shell } = makeShell(cfg);
    const p = localToWorld(ORIGIN, (9 + 9 + 8) / 2, -2.5);
    const north = shell.blockers.find((b) => Math.abs(b.z - p.z) < 1e-6 && b.hx === 4);
    expect(north).toBeDefined();
  });
});

describe('碰撞盒与门洞', () => {
  it('盒数是 18：后墙 1 + 西山墙 1 + 东山墙三段与耳房 5 + 小案 1 + 前墙 2 + 公案 1 + 书格 2 + 檐柱 5', () => {
    const { shell } = makeShell();
    expect(shell.blockers).toHaveLength(18);
    for (const b of shell.blockers) {
      expect(b.kind).toBe('hall');
    }
  });

  it('世界坐标：后墙在驻地 -7 米处，不在原点附近', () => {
    const { shell } = makeShell();
    const back = shell.blockers.find((b) => b.hx === 9 && b.hz > 0.1 && b.hz < 0.5);
    expect(back).toBeDefined();
    expect(back!.z).toBeCloseTo(ORIGIN.z - 7, 6);
    expect(back!.x).toBe(ORIGIN.x);
  });

  it('门洞通得过：门槛中心与前墙中心都不在盒子里', () => {
    const { shell } = makeShell();
    expect(covers(shell, 0, 7)).toBe(false);
    // 门洞两侧的墙则挡得住
    expect(covers(shell, 4.5, 7)).toBe(true);
    expect(covers(shell, -4.5, 7)).toBe(true);
  });

  it('耳房门洞通得过、耳房小案挡得住', () => {
    const { shell } = makeShell();
    // 主厅东墙 x = 9 上的门洞中心
    expect(covers(shell, 9, 0)).toBe(false);
    // 耳房小案（z0 + 0.9 = -2.35）
    expect(covers(shell, 13, -2.35)).toBe(true);
    // 耳房东墙
    expect(covers(shell, 17, 0)).toBe(true);
  });

  it('公案与屏风座都挡得住（不能从案后穿过去）', () => {
    const { shell } = makeShell();
    expect(covers(shell, 0, -5.2)).toBe(true);
    expect(covers(shell, 0, -4)).toBe(true);
  });
});

describe('殿门开合', () => {
  it('0 关 1 全开，越界夹紧（玩家在门槛来回走不该抖）', () => {
    const { shell } = makeShell();
    const pivots = shell.group.children.filter((c) => c instanceof THREE.Group);
    // 关到底：两扇都回正（`-1 * 0` 会得到 -0，故按数值比而不是 toEqual）
    shell.setDoorOpen(0);
    for (const pivot of pivots) {
      expect(pivot.rotation.y).toBeCloseTo(0, 8);
    }
    // 全开：两扇对称摆到配置的 swing（`-leaf.dir * swing`，西扇正转、东扇反转）
    shell.setDoorOpen(1);
    expect(pivots[0].rotation.y).toBeCloseTo(INTERIOR_SHELL.door.swing, 6);
    expect(pivots[1].rotation.y).toBeCloseTo(-INTERIOR_SHELL.door.swing, 6);
    shell.setDoorOpen(-3);
    for (const pivot of pivots) {
      expect(pivot.rotation.y).toBeCloseTo(0, 8);
    }
    shell.setDoorOpen(9);
    expect(pivots[0].rotation.y).toBeCloseTo(INTERIOR_SHELL.door.swing, 6);
  });
});

describe('拆除', () => {
  it('合批几何 + 门扇/门环/格扇/门廊几何 + 材质 + 格扇贴图都拆，组从场景摘掉', () => {
    const geometrySpy = vi.spyOn(THREE.BufferGeometry.prototype, 'dispose');
    const { scene, shell } = makeShell();
    const wallSpy = vi.spyOn(shell.materials.wall, 'dispose');
    const latticeSpy = vi.spyOn(shell.materials.lattice, 'dispose');
    const mapSpy = shell.materials.lattice.map
      ? vi.spyOn(shell.materials.lattice.map, 'dispose')
      : null;

    shell.dispose();

    expect(scene.children).not.toContain(shell.group);
    expect(wallSpy).toHaveBeenCalledTimes(1);
    expect(latticeSpy).toHaveBeenCalledTimes(1);
    expect(mapSpy?.mock.calls).toHaveLength(1);
    // 10 个合批 mesh + 2 门扇 + 2 门环 + 1 耳房格扇 + 2 主厅格扇 + 1 门廊
    expect(geometrySpy.mock.calls.length).toBe(shell.staticMeshes.length + 8);
  });
});
