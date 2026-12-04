import { describe, expect, it } from 'vitest';
import {
  ENTRY_GAP,
  FADE_MS,
  INDOOR_CAM,
  buildHallEntries,
  canEnterHall,
  canExitHall,
  hallEntryPoint,
  hallSpawnPose,
  rememberHallReturn,
  restoreHallPose,
  snapCameraPose,
} from './hall-transition';

const hall = (over: Partial<Parameters<typeof hallEntryPoint>[0]> = {}) => ({
  nodeKey: 'hubu-hall',
  name: '户部',
  sub: '钱粮',
  x: 100,
  z: -40,
  yaw: 0,
  collider: { halfZ: 6 },
  roof: 0x2f6b4f,
  ...over,
});

describe('hallEntryPoint', () => {
  it('门槛沿殿门朝向退到台基外 halfZ + 7.5 米', () => {
    const entry = hallEntryPoint(hall());
    expect(entry.x).toBeCloseTo(100, 6);
    expect(entry.z).toBeCloseTo(-40 + 6 + ENTRY_GAP, 6);
    expect(entry.yaw).toBe(0);
    expect(entry.accent).toBe(0x2f6b4f);
    expect(entry.sub).toBe('钱粮');
  });

  it('朝向 90° 时门槛落在 -X 一侧，不再往 +Z 偏', () => {
    const entry = hallEntryPoint(hall({ yaw: Math.PI / 2 }));
    expect(entry.x).toBeCloseTo(100 + 6 + ENTRY_GAP, 6);
    expect(entry.z).toBeCloseTo(-40, 6);
  });

  it('没有副题的殿补空串（不把 undefined 漏进提示条）', () => {
    expect(hallEntryPoint(hall({ sub: undefined })).sub).toBe('');
  });
});

describe('buildHallEntries', () => {
  it('顺序与传入一致，各自按自己的台基半深退让', () => {
    const entries = buildHallEntries([
      hall({ nodeKey: 'a', collider: { halfZ: 4 } }),
      hall({ nodeKey: 'b', z: 10, collider: { halfZ: 9 } }),
    ]);
    expect(entries.map((e) => e.nodeKey)).toEqual(['a', 'b']);
    expect(entries[0].z).toBeCloseTo(-40 + 4 + ENTRY_GAP, 6);
    expect(entries[1].z).toBeCloseTo(10 + 9 + ENTRY_GAP, 6);
  });
});

describe('rememberHallReturn / hallSpawnPose / restoreHallPose', () => {
  const makePlayer = () => ({ pos: { x: 12, y: 3, z: 44 }, yaw: 1.2 });
  const cam = { yaw: 2.1, pitch: 0.44, dist: 16, rise: 0 };

  it('落脚点与三组镜头参数原样记录（后续移动不影响已记的值）', () => {
    const ret = rememberHallReturn(makePlayer(), cam);
    expect(ret).toEqual({ x: 12, z: 44, yaw: 1.2, camYaw: 2.1, camPitch: 0.44, camDist: 16 });
  });

  it('进殿落座：站在室内生成点、高度取室内原点、镜头绕到背后', () => {
    const pose = hallSpawnPose({ x: 1, z: 2, yaw: Math.PI }, 400);
    expect(pose.player).toEqual({ x: 1, y: 400, z: 2, yaw: Math.PI });
    expect(pose.cam.yaw).toBeCloseTo(Math.PI * 2, 6);
    expect(pose.cam.pitch).toBe(INDOOR_CAM.pitch);
    expect(pose.cam.dist).toBe(INDOOR_CAM.dist);
  });

  it('出殿还原：水平位置与朝向照旧，高度换成该点地形', () => {
    const ret = rememberHallReturn(makePlayer(), cam);
    const pose = restoreHallPose(ret, 7.5);
    expect(pose.player).toEqual({ x: 12, y: 7.5, z: 44, yaw: 1.2 });
    expect(pose.cam).toEqual({ yaw: 2.1, pitch: 0.44, dist: 16 });
  });
});

describe('canEnterHall / canExitHall', () => {
  const clear = { active: false, busy: false, teleporting: false, screenControlling: false };

  it('只有在殿外、非过场、非传送、未贴脸看屏风时才接 Enter', () => {
    expect(canEnterHall(clear)).toBe(true);
    expect(canEnterHall({ ...clear, active: true })).toBe(false);
    expect(canEnterHall({ ...clear, busy: true })).toBe(false);
    expect(canEnterHall({ ...clear, teleporting: true })).toBe(false);
    expect(canEnterHall({ ...clear, screenControlling: true })).toBe(false);
  });

  it('出殿只在殿内且非过场时放行（殿外按 Esc 不触发过场）', () => {
    expect(canExitHall({ active: true, busy: false })).toBe(true);
    expect(canExitHall({ active: false, busy: false })).toBe(false);
    expect(canExitHall({ active: true, busy: true })).toBe(false);
  });

  it('遮罩全黑时长是 420ms（进出共用一拍）', () => {
    expect(FADE_MS).toBe(420);
  });
});

describe('snapCameraPose', () => {
  const playerPos = { x: 5, y: 2, z: -8 };

  it('正后方视角：镜头在玩家身后 dist 米、抬高 2.4 米，取景点在眼睛高度', () => {
    const pose = snapCameraPose(playerPos, { yaw: 0, pitch: 0, dist: 10, rise: 0 });
    expect(pose.eye.x).toBeCloseTo(5, 6);
    expect(pose.eye.y).toBeCloseTo(4.4, 6);
    expect(pose.eye.z).toBeCloseTo(2, 6);
    expect(pose.lookAt).toEqual({ x: 5, y: 4.4, z: -8 });
  });

  it('俯角把镜头抬高、水平半径按 cos 收缩（不会因为抬高而拉远）', () => {
    const pose = snapCameraPose(playerPos, { yaw: Math.PI / 2, pitch: 0.5, dist: 8, rise: 0 });
    expect(pose.eye.x).toBeCloseTo(5 + 8 * Math.cos(0.5), 6);
    expect(pose.eye.z).toBeCloseTo(-8, 6);
    expect(pose.eye.y).toBeCloseTo(4.4 + 8 * Math.sin(0.5), 6);
  });

  it('rise 只抬取景点与机位，不改变水平绕行', () => {
    const base = snapCameraPose(playerPos, { yaw: 0.3, pitch: 0.2, dist: 9, rise: 0 });
    const risen = snapCameraPose(playerPos, { yaw: 0.3, pitch: 0.2, dist: 9, rise: 4 });
    expect(risen.eye.x).toBeCloseTo(base.eye.x, 6);
    expect(risen.eye.z).toBeCloseTo(base.eye.z, 6);
    expect(risen.eye.y - base.eye.y).toBeCloseTo(4, 6);
    expect(risen.lookAt.y - base.lookAt.y).toBeCloseTo(4, 6);
  });
});
