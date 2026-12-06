import { describe, expect, it } from 'vitest';
import {
  CAM_DIST_MAX,
  CAM_DIST_MIN,
  CAM_PITCH_MAX,
  CAM_PITCH_MAX_FIRST,
  CAM_PITCH_MIN,
  CAM_PITCH_MIN_FIRST,
  clampPitch,
  orbitDrag,
  orbitZoom,
  pitchRange,
  resetView,
  VIEW_CITY,
  VIEW_INDOOR,
  wrapYaw,
} from './orbit';

const cam = { yaw: 1, pitch: 0.5, dist: 16 };

describe('orbit', () => {
  it('向右拖 yaw 减小，向下拖 pitch 增大', () => {
    const next = orbitDrag(cam, 100, 100);
    expect(next.yaw).toBeCloseTo(1 - 0.5, 6);
    expect(next.pitch).toBeCloseTo(0.5 + 0.35, 6);
    expect(next.dist).toBe(16);
  });

  it('第三人称俯仰夹在 0.05~1.35（平视会陷进肩膀，再高只剩俯视图）', () => {
    const low = orbitDrag(cam, 0, -10000);
    expect(low.pitch).toBeCloseTo(CAM_PITCH_MIN, 6);
    const high = orbitDrag(cam, 0, 10000);
    expect(high.pitch).toBeCloseTo(CAM_PITCH_MAX, 6);
  });

  it('第一人称能抬头：俯仰下限是负值（否则看不到檐角与天际线）', () => {
    const up = orbitDrag(cam, 0, -10000, 'first');
    expect(up.pitch).toBeCloseTo(CAM_PITCH_MIN_FIRST, 6);
    expect(CAM_PITCH_MIN_FIRST).toBeLessThan(0);
    const down = orbitDrag(cam, 0, 10000, 'first');
    expect(down.pitch).toBeCloseTo(CAM_PITCH_MAX_FIRST, 6);
  });

  it('拖满一整圈也能转（360° 环视），且 yaw 夹回 ±π 不无限增长', () => {
    // 2π 对应 2π / 0.005 ≈ 1257 像素：一次拖 3000 像素必然超过一圈
    const spun = orbitDrag(cam, 3000, 0);
    expect(Math.abs(spun.yaw)).toBeLessThanOrEqual(Math.PI + 1e-9);
    // 逐像素拖满一圈后回到起点附近（不是被夹在某个角度上）
    let c = { yaw: 0, pitch: 0.5, dist: 16 };
    for (let i = 0; i < 1257; i++) c = orbitDrag(c, 1, 0);
    expect(c.yaw).toBeCloseTo(0, 1);
    expect(wrapYaw(Math.PI * 2 + 0.1)).toBeCloseTo(0.1, 6);
    expect(wrapYaw(-Math.PI * 3)).toBeCloseTo(Math.PI, 6);
  });

  it('滚轮变焦夹在 2.6~48 米，yaw/pitch 不受影响', () => {
    const near = orbitZoom(cam, -10000);
    expect(near.dist).toBeCloseTo(CAM_DIST_MIN, 6);
    const far = orbitZoom(cam, 10000);
    expect(far.dist).toBeCloseTo(CAM_DIST_MAX, 6);
    expect(far.yaw).toBe(1);
    expect(far.pitch).toBe(0.5);
  });

  it('第一人称滚轮不改距离（那套模式没有距离）', () => {
    expect(orbitZoom(cam, -10000, 'first').dist).toBe(16);
  });

  it('切模式时俯仰按新模式夹一次（第三人称的俯角在第一人称要保留）', () => {
    expect(clampPitch(0.9, 'first')).toBeCloseTo(0.9, 6);
    expect(clampPitch(-0.8, 'third')).toBeCloseTo(CAM_PITCH_MIN, 6);
    expect(pitchRange('first')).toEqual([CAM_PITCH_MIN_FIRST, CAM_PITCH_MAX_FIRST]);
  });

  it('复位：城外回到默认构图，殿内站到玩家身后', () => {
    expect(resetView(false, 2.5)).toEqual({ yaw: 0, ...VIEW_CITY });
    const indoor = resetView(true, 0.4);
    // 复位也要夹到 ±π：0.4 + π 落在负半圈那侧
    expect(indoor.yaw).toBeCloseTo(wrapYaw(0.4 + Math.PI), 6);
    expect(indoor).toMatchObject(VIEW_INDOOR);
  });

  it('第一人称复位只回到角色正前方，不改距离', () => {
    const v = resetView(false, 0.4, 'first', 7);
    expect(v.yaw).toBeCloseTo(wrapYaw(0.4 + Math.PI), 6);
    expect(v.pitch).toBe(0);
    expect(v.dist).toBe(7);
  });
});
