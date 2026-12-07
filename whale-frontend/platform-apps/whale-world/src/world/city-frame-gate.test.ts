import { describe, expect, it } from 'vitest';
import { frameGates } from './city-frame-gate';

describe('frameGates 主循环门控', () => {
  it('城中自由行走：玩家步进、跟随相机、城市系统全开', () => {
    expect(frameGates({ indoor: false, screenBusy: false, hallActive: false })).toEqual({
      overlayOwnsFrame: false,
      screenOwnsCamera: false,
      cityRunning: true,
      cityVisible: true,
    });
  });

  it('进殿：城市侧系统全停，但玩家仍可步进、相机仍跟随', () => {
    const gates = frameGates({ indoor: true, screenBusy: false, hallActive: false });

    expect(gates.cityRunning).toBe(false);
    /* 殿内只有玩家与那面屏风：NPC / 小鲸宝 / 传送门光环都不许跑，
       否则会在厅的坐标上穿帮 */
    expect(gates.cityVisible).toBe(false);
    expect(gates.overlayOwnsFrame).toBe(false);
    expect(gates.screenOwnsCamera).toBe(false);
  });

  it('屏风接管相机：冻结输入、由屏风推相机，城市系统照常', () => {
    const gates = frameGates({ indoor: false, screenBusy: true, hallActive: false });

    expect(gates.overlayOwnsFrame).toBe(true);
    expect(gates.screenOwnsCamera).toBe(true);
    /* 有人站在屏风前看数不该让城静止，城里也照常出画 */
    expect(gates.cityRunning).toBe(true);
    expect(gates.cityVisible).toBe(true);
  });

  it('数据厅激活：冻结输入但相机交给固定机位，不由屏风推', () => {
    const gates = frameGates({ indoor: false, screenBusy: false, hallActive: true });

    expect(gates.overlayOwnsFrame).toBe(true);
    /* 厅在 y=400，若让屏风/跟随逻辑每帧推相机会立刻被拉回玩家身上 */
    expect(gates.screenOwnsCamera).toBe(false);
    expect(gates.cityRunning).toBe(true);
    /* 站在数据厅里同样看不到城池，城市侧不必提交 */
    expect(gates.cityVisible).toBe(false);
  });

  it('屏风与数据厅同时成立：相机归数据厅（固定机位优先）', () => {
    const gates = frameGates({ indoor: false, screenBusy: true, hallActive: true });

    expect(gates.overlayOwnsFrame).toBe(true);
    expect(gates.screenOwnsCamera).toBe(false);
  });

  it('屏风在殿内打开：相机仍归屏风，城市系统继续停', () => {
    const gates = frameGates({ indoor: true, screenBusy: true, hallActive: false });

    expect(gates.cityRunning).toBe(false);
    expect(gates.overlayOwnsFrame).toBe(true);
    expect(gates.screenOwnsCamera).toBe(true);
  });
});
