/**
 * 交互提示的优先级（自 city.ts 抽出，纳入类型检查）。
 *
 * <p>脚下可能同时压着屏风、殿门、传送门、城门楼，但提示条只有一条位置。
 * 这里把「谁压谁」定死成一张优先级表：</p>
 * <ol>
 *   <li>屏风页接管视角时全部隐藏（此时按 E 是屏风自己的事）；</li>
 *   <li>殿内只剩「阅卷 / 出殿」，传送门、城门楼、导览在殿里都无意义；</li>
 *   <li>殿门槛与屏风同时命中时不抢提示，合并成一条；</li>
 *   <li>传送门落在殿门槛内（户部实测只差 2.5 米）时，两条并列写出来；</li>
 *   <li>城门楼只报「过门」，不写「进入」——网关在城里只有地标、没有内页。</li>
 * </ol>
 *
 * <p>入参都是**已解析好的名字**（`cityName` / `gateHintText` / 屏风标题都走
 * 过词表），本模块只负责拼 HTML 与决定显示与否。</p>
 */
import { ct, ctf } from './city-terms';

export interface InteractionHintInput {
  /** 屏风页正在接管视角 */
  controlling: boolean;
  /** 是否在殿内 */
  indoor: boolean;
  /** 4.6 米内屏风的题头（已过词表） */
  screenTitle: string | null;
  /** 学园阅读案前的典籍题名（已过词表） */
  classicTitle: string | null;
  /** 典籍面板是否已打开（提示改为「收起」） */
  classicOpen?: boolean;
  /** 驿馆信匣的题名（已过词表） */
  mailTitle: string | null;
  /** 寄信面板是否已打开（提示改为「收起」） */
  mailOpen?: boolean;
  /** 外城茶楼二层茶桌的题名（已过词表） */
  teaTitle: string | null;
  /** 城外农庄菜畦的题名（已过词表） */
  farmTitle: string | null;
  /** 农事动作（播种 / 浇水 / 收获 / 等它长，已过词表） */
  farmAction?: string | null;
  /** 农庄院门内侧农事册木牌的题名（已过词表） */
  farmBoardTitle?: string | null;
  /** 殿内耳房小案的题名（已过词表） */
  deskTitle: string | null;
  /** 殿内灯架题名（已过词表） */
  lampTitle: string | null;
  /** 殿内灯是否亮着（决定提示「拨暗」还是「拨亮」） */
  lampOn?: boolean;
  /** 殿内香炉题名（已过词表） */
  incenseTitle: string | null;
  /** 殿内香是否点着（决定提示「熄香」还是「添香」） */
  incenseOn?: boolean;
  /** 6.5 米内殿门的显示名（已过 cityName） */
  hallName: string | null;
  /** 7 米内传送门的显示名（已过 cityName） */
  portalName: string | null;
  /** 脚下的城门楼（已过 gateHintText） */
  gate: { lead: string; name: string } | null;
}

export interface InteractionHint {
  show: boolean;
  /** 直接写进提示条的 innerHTML（只含 <b>/<span>） */
  html: string;
}

const HIDDEN: InteractionHint = { show: false, html: '' };

/**
 * 按优先级选出这一帧要显示的提示。
 *
 * @returns 永不返回 null：无提示时返回 `{ show: false, html: '' }`
 */
export function pickInteractionHint(input: InteractionHintInput): InteractionHint {
  if (input.controlling) return HIDDEN;

  /* 殿内：阅卷 / 拨灯 / 添香 / 出殿。屏风 > 灯架 > 香炉。 */
  if (input.indoor) {
    if (input.screenTitle) {
      return {
        show: true,
        html: ctf('按 <b>E</b> 阅卷 · {title}', { title: `<span>${input.screenTitle}</span>` }),
      };
    }
    if (input.lampTitle) {
      return {
        show: true,
        html: input.lampOn
          ? ctf('按 <b>E</b> 拨暗 · {title}', {
              title: `<span>${input.lampTitle}</span>`,
            })
          : ctf('按 <b>E</b> 拨亮 · {title}', {
              title: `<span>${input.lampTitle}</span>`,
            }),
      };
    }
    if (input.incenseTitle) {
      return {
        show: true,
        html: input.incenseOn
          ? ctf('按 <b>E</b> 熄香 · {title}', {
              title: `<span>${input.incenseTitle}</span>`,
            })
          : ctf('按 <b>E</b> 添香 · {title}', {
              title: `<span>${input.incenseTitle}</span>`,
            }),
      };
    }
    return { show: true, html: ct('WASD 游览 · 走近公案按 <b>E</b> 阅卷 · <b>Esc</b> 出殿') };
  }

  /* 门槛在屏风外侧 7.5 米：先看到"可入殿"，再走近才切到"可阅卷"。
     两者同时命中时不抢提示，合并成一条——玩家站在屏风前也能直接进殿。 */
  if (input.screenTitle) {
    const base = ctf('按 <b>E</b> 或点击进入 · {title}', {
      title: `<span>${input.screenTitle}</span>`,
    });
    return {
      show: true,
      html: input.hallName ? `${base} &nbsp;·&nbsp; ${ct('按 <b>Enter</b> 入殿')}` : base,
    };
  }

  /* 学园阅读案：屏风之后、殿门槛之前。面板开着时同一条位置改为「收起」。 */
  if (input.classicTitle) {
    return {
      show: true,
      html: input.classicOpen
        ? ctf('按 <b>E</b> 收起 · {title}', {
            title: `<span>${input.classicTitle}</span>`,
          })
        : ctf('按 <b>E</b> 翻阅 · {title}', {
            title: `<span>${input.classicTitle}</span>`,
          }),
    };
  }

  /* 驿馆信匣：典籍之后、殿门槛之前。面板开着时同一条位置改为「收起」。 */
  if (input.mailTitle) {
    return {
      show: true,
      html: input.mailOpen
        ? ctf('按 <b>E</b> 收起 · {title}', {
            title: `<span>${input.mailTitle}</span>`,
          })
        : ctf('按 <b>E</b> 寄信 · {title}', {
            title: `<span>${input.mailTitle}</span>`,
          }),
    };
  }

  /* 殿内耳房小案：屏风优先；灯架 / 香炉在另一侧，不会同点。 */
  if (input.deskTitle) {
    return {
      show: true,
      html: ctf('按 <b>E</b> 翻档 · {title}', {
        title: `<span>${input.deskTitle}</span>`,
      }),
    };
  }

  /* 茶楼二层茶桌：信匣之后、殿门槛之前。茶楼在外城空档，不会与殿门槛同处一区。 */
  if (input.teaTitle) {
    return {
      show: true,
      html: ctf('按 <b>E</b> 喝茶 · {title}', {
        title: `<span>${input.teaTitle}</span>`,
      }),
    };
  }

  /* 农庄院门内的农事册木牌：与菜畦同处城外，站位不重叠 */
  if (input.farmBoardTitle) {
    return {
      show: true,
      html: ctf('按 <b>E</b> 查看 · {title}', {
        title: `<span>${input.farmBoardTitle}</span>`,
      }),
    };
  }

  /* 城外农庄菜畦：在城门外，与城内其余提示天然不重叠 */
  if (input.farmTitle) {
    return {
      show: true,
      html: ctf('按 <b>E</b> {action} · {title}', {
        action: input.farmAction ?? ct('查看'),
        title: `<span>${input.farmTitle}</span>`,
      }),
    };
  }

  if (input.hallName) {
    const entryName = `<span>${input.hallName}</span>`;
    /* 传送门就落在殿门槛半径内时，只报"入殿"玩家不知道脚下还能按 E 开传送门，
       两条都成立就并列写出来。 */
    return {
      show: true,
      html: input.portalName
        ? ctf('按 <b>Enter</b> 入殿 · 按 <b>E</b> 打开传送门 · {name}', { name: entryName })
        : ctf('按 <b>Enter</b> 入殿 · {name}', { name: entryName }),
    };
  }

  if (input.portalName) {
    return {
      show: true,
      html: ctf('按 <b>E</b> 打开传送门 · {name}', { name: `<span>${input.portalName}</span>` }),
    };
  }

  if (input.gate) {
    return { show: true, html: `${input.gate.lead} · <span>${input.gate.name}</span>` };
  }

  return HIDDEN;
}
