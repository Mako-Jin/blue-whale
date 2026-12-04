import { describe, expect, it } from 'vitest';
import {
  CAM_DIST_MAX,
  CAM_DIST_MIN,
  CAM_PITCH_MAX,
  CAM_PITCH_MIN,
  orbitDrag,
  orbitZoom,
  resetView,
  VIEW_CITY,
  VIEW_INDOOR,
} from './orbit';

const cam = { yaw: 1, pitch: 0.5, dist: 16 };

describe('orbit', () => {
  it('向右拖 yaw 减小，向下拖 pitch 增大', () => {
    const next = orbitDrag(cam, 100, 100);
    expect(next.yaw).toBeCloseTo(1 - 0.5, 6);
    expect(next.pitch).toBeCloseTo(0.5 + 0.35, 6);
    expect(next.dist).toBe(16);
  });

  it('俯仰被夹在 0.08~1.15（平视会陷进肩膀，太高看不到匾额）', () => {
    const low = orbitDrag(cam, 0, -10000);
    expect(low.pitch).toBeCloseTo(CAM_PITCH_MIN, 6);
    const high = orbitDrag(cam, 0, 10000);
    expect(high.pitch).toBeCloseTo(CAM_PITCH_MAX, 6);
  });

  it('滚轮变焦夹在 8~48 米，yaw/pitch 不受影响', () => {
    const near = orbitZoom(cam, -10000);
    expect(near.dist).toBeCloseTo(CAM_DIST_MIN, 6);
    const far = orbitZoom(cam, 10000);
    expect(far.dist).toBeCloseTo(CAM_DIST_MAX, 6);
    expect(far.yaw).toBe(1);
    expect(far.pitch).toBe(0.5);
  });

  it('复位：城外回到默认构图，殿内站到玩家身后', () => {
    expect(resetView(false, 2.5)).toEqual({ yaw: 0, ...VIEW_CITY });
    const indoor = resetView(true, 0.4);
    expect(indoor.yaw).toBeCloseTo(0.4 + Math.PI, 6);
    expect(indoor).toMatchObject(VIEW_INDOOR);
  });
});
