/**
 * 进殿分段计时的单测（P5.3 第十三片）。
 *
 * <p>这个模块只有一个职责：**别把遮罩时长算成工作量**。它坏掉不会让画面出问题，
 * 只会让门线读数继续含糊——所以断言全是"数对不对"：总时长必须等于两段之和、
 * 没搬屏风不能报出负数、过场没走完不能把上一段成功记录冲成空。</p>
 */
import { describe, expect, it } from 'vitest';

import { createEnterTiming } from './hall-enter-timing';

/** 假时钟：`advance(ms)` 推进后可精确断言每一拍 */
function fakeClock(start = 1000) {
  let t = start;
  return {
    now: () => t,
    advance: (ms: number) => {
      t += ms;
      return t;
    },
  };
}

describe('createEnterTiming', () => {
  it('四拍齐全：遮罩与工作量各自成账，总时长等于两段之和', () => {
    const clock = fakeClock();
    const timing = createEnterTiming(clock.now);

    timing.begin('hubu-hall');
    clock.advance(420);
    timing.mark('fade');
    clock.advance(180);
    timing.mark('present');
    clock.advance(20);
    timing.mark('screen');
    clock.advance(5);
    timing.mark('class');

    const t = timing.last();
    expect(t).not.toBeNull();
    expect(t).toMatchObject({
      nodeKey: 'hubu-hall',
      fadeMs: 420,
      presentMs: 180,
      screenMs: 20,
      workMs: 205,
      totalMs: 625,
    });
    /* 这条是口径本身：谁在调用方另算一遍就容易漂 */
    expect(t!.totalMs).toBe(t!.fadeMs + t!.workMs);
  });

  it('预热命中：presentMs 接近 0，但遮罩那 420ms 一分不少', () => {
    const clock = fakeClock();
    const timing = createEnterTiming(clock.now);

    timing.begin('hubu-hall');
    clock.advance(420);
    timing.mark('fade');
    clock.advance(3);
    timing.mark('present');
    timing.mark('screen');
    clock.advance(2);
    timing.mark('class');

    const t = timing.last()!;
    expect(t.presentMs).toBe(3);
    /* 乐观地调门线也没用：遮罩仍占 420 */
    expect(t.fadeMs).toBe(420);
    expect(t.workMs).toBe(5);
  });

  it('没搬屏风的殿：screenMs 计 0，不吃掉 present 的读数', () => {
    const clock = fakeClock();
    const timing = createEnterTiming(clock.now);

    timing.begin('dianji-pavilion');
    clock.advance(420);
    timing.mark('fade');
    clock.advance(90);
    timing.mark('present');
    clock.advance(10);
    timing.mark('class');

    const t = timing.last()!;
    expect(t.presentMs).toBe(90);
    expect(t.screenMs).toBe(0);
    expect(t.workMs).toBe(100);
    expect(t.totalMs).toBe(520);
  });

  it('过场没走完（没打 class）：返回上一段成功的记录，不返回半截数、也不冲成空', () => {
    const clock = fakeClock();
    const timing = createEnterTiming(clock.now);

    expect(timing.last()).toBeNull();

    timing.begin('first-hall');
    clock.advance(420);
    timing.mark('fade');
    clock.advance(50);
    timing.mark('present');
    clock.advance(1);
    timing.mark('class');
    const first = timing.last()!;
    expect(first.nodeKey).toBe('first-hall');

    /* 第二次进到一半（遮罩已升、陈设刚建完），期间读到的仍必须是第一段 */
    timing.begin('second-hall');
    clock.advance(420);
    timing.mark('fade');
    clock.advance(60);
    timing.mark('present');
    expect(timing.last()).toEqual(first);

    clock.advance(1);
    timing.mark('class');
    expect(timing.last()!.nodeKey).toBe('second-hall');
  });

  it('打点乱序或时钟回拨：差值为 0，不报负数', () => {
    const clock = fakeClock(5000);
    const timing = createEnterTiming(clock.now);

    timing.begin('hui-hall');
    timing.mark('fade');
    /* 时钟往回走 40ms（定时器抖动、系统对时都可能造成） */
    clock.advance(-40);
    timing.mark('present');
    timing.mark('class');

    const t = timing.last()!;
    expect(t.fadeMs).toBe(0);
    expect(t.presentMs).toBe(0);
    expect(t.workMs).toBe(0);
    expect(t.totalMs).toBe(0);
  });

  it('begin 之前打点：不炸、不产生记录', () => {
    const timing = createEnterTiming(() => 0);
    expect(() => timing.mark('fade')).not.toThrow();
    expect(timing.last()).toBeNull();
  });

  it('换殿再进：nodeKey 跟着换，读数以最近一次为准（不累加）', () => {
    const clock = fakeClock();
    const timing = createEnterTiming(clock.now);

    timing.begin('hubu-hall');
    clock.advance(420);
    timing.mark('fade');
    clock.advance(30);
    timing.mark('present');
    clock.advance(5);
    timing.mark('class');
    expect(timing.last()!.totalMs).toBe(455);

    timing.begin('bingbu-hall');
    clock.advance(420);
    timing.mark('fade');
    clock.advance(10);
    timing.mark('present');
    clock.advance(2);
    timing.mark('class');

    const t = timing.last()!;
    expect(t.nodeKey).toBe('bingbu-hall');
    expect(t.totalMs).toBe(432);
  });

  it('同名打点重复：以最后一次为准（定时器晚到不把读数撑大）', () => {
    const clock = fakeClock();
    const timing = createEnterTiming(clock.now);

    timing.begin('hubu-hall');
    clock.advance(420);
    timing.mark('fade');
    clock.advance(200);
    timing.mark('present');
    /* 晚到的一次 present：真实发生时间比第一次早，但按"最后一次"记 */
    clock.advance(-120);
    timing.mark('present');
    clock.advance(5);
    timing.mark('class');

    const t = timing.last()!;
    expect(t.presentMs).toBe(80);
    expect(t.workMs).toBe(85);
  });
});
