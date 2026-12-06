/**
 * 游戏内信件（P3.5）：驿馆信匣里寄出的一封短信，过一会儿由驿马送回回信。
 *
 * <p>不接业务邮件接口：这是一份城内的轻玩法存档，只记「寄给谁、何时寄、
 * 何时该回、是否已回」。本地键与曲牌、典籍、任务进度分开，读写失败一律吞掉，
 * 丢一封游戏内信不该影响进城。</p>
 *
 * <p>收信人复用城里已有的 NPC：乐坊琴师阿箬、户部主事钱衡、御前侍卫陆青。
 * 草稿与回信都是中英双份正文，面板按当前界面语言取用，不拆成词条。</p>
 */

/** 本地存档键：与曲牌、典籍、任务进度分开 */
export const MAIL_STORAGE_KEY = 'bww-mail';

/** 驿马送回回信的时间（秒），让「寄出」与「收到」之间有一段等待 */
export const MAIL_DELAY_SECONDS = 25;

export interface MailText {
  zh: string;
  en: string;
}

/** 收信人：名字走城名词表，from 是常驻地点，reply 是回信正文 */
export interface MailRecipient {
  id: string;
  /** 中文名，展示时过 ct() */
  name: string;
  /** 常驻地点（city-terms 里有对应英文） */
  from: string;
  reply: MailText;
}

export const MAIL_RECIPIENTS: readonly MailRecipient[] = [
  {
    id: 'aruo',
    name: '阿箬',
    from: '外城·乐坊戏台',
    reply: {
      zh: '信收到了。今夜戏台照常开演，若来听曲，我把第三级看台的位置留给你。',
      en: 'Your letter arrived. The stage opens as usual tonight; come for the music and I will keep you a place on the third tier.',
    },
  },
  {
    id: 'qianheng',
    name: '钱衡',
    from: '内城·户部',
    reply: {
      zh: '信已收。账上给你记了一笔，下回到户部，我让书吏先把粮价册子摆出来。',
      en: 'Received. I have noted it in the ledger; next time you visit the Revenue Ministry, my clerk will have the grain-price book ready.',
    },
  },
  {
    id: 'luqing',
    name: '陆青',
    from: '皇城·御道',
    reply: {
      zh: '信已看过。今晚我在御道东侧当值，过门时亮一下腰牌便是。',
      en: 'Read your letter. I am on duty on the east side of the Imperial Way tonight; show your pass at the gate and you may pass.',
    },
  },
];

/** 信匣里的固定草稿：不填收信人，寄给谁由面板上的三枚名签决定 */
export const MAIL_DRAFT: MailText = {
  zh: '见字如面。\n蓝鲸城今日安好，驿路新通，特寄此信。城中若有消息，还望回音。',
  en: 'To whom it may concern,\nThe city is well today and the courier road is newly open, so I send this letter. If there is news in the city, I hope to hear back.',
};

export interface MailLetter {
  id: string;
  /** 收信人 id（MAIL_RECIPIENTS 之一） */
  to: string;
  /** 寄出时间（毫秒时间戳） */
  at: number;
  /** 回信到点时间（毫秒时间戳） */
  replyAt: number;
  replied: boolean;
}

/** 最小存储接口，便于单测注入 */
export interface MailStorage {
  getItem(key: string): string | null;
  setItem(key: string, value: string): void;
}

function isLetter(value: unknown): value is MailLetter {
  if (!value || typeof value !== 'object') return false;
  const item = value as Record<string, unknown>;
  return (
    typeof item.id === 'string' &&
    typeof item.to === 'string' &&
    typeof item.at === 'number' &&
    typeof item.replyAt === 'number' &&
    typeof item.replied === 'boolean'
  );
}

function saveMailbox(storage: MailStorage, letters: MailLetter[]): boolean {
  try {
    storage.setItem(MAIL_STORAGE_KEY, JSON.stringify(letters));
    return true;
  } catch {
    return false;
  }
}

/** 读取全部信件；内容损坏时当作空表。 */
export function readMailbox(storage: MailStorage): MailLetter[] {
  try {
    const raw = storage.getItem(MAIL_STORAGE_KEY);
    if (!raw) return [];
    const parsed: unknown = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed.filter(isLetter);
  } catch {
    return [];
  }
}

/** 已寄出的信函数量（面板角标）。 */
export function sentLetterCount(storage: MailStorage): number {
  return readMailbox(storage).length;
}

/** 按 id 取收信人。 */
export function mailRecipient(id: string): MailRecipient | undefined {
  return MAIL_RECIPIENTS.find((item) => item.id === id);
}

/** 回信正文：按界面语言取中英双份。 */
export function replyText(recipient: MailRecipient, lang: 'zh' | 'en'): string {
  return recipient.reply[lang];
}

/**
 * 寄出一封信。
 *
 * @param storage 本地存档
 * @param to 收信人 id
 * @param now 寄出时间（毫秒），单测可注入
 * @returns 写入的信件；收信人不存在或写入失败返回 null
 */
export function sendLetter(
  storage: MailStorage,
  to: string,
  now: number = Date.now(),
): MailLetter | null {
  if (!mailRecipient(to)) return null;
  const letters = readMailbox(storage);
  const letter: MailLetter = {
    id: `${to}-${now}-${letters.length}`,
    to,
    at: now,
    replyAt: now + MAIL_DELAY_SECONDS * 1000,
    replied: false,
  };
  return saveMailbox(storage, [...letters, letter]) ? letter : null;
}

/** 到点但还没回的信：每封只回一次，回完由 markReplied 落账。 */
export function dueReplies(storage: MailStorage, now: number = Date.now()): MailLetter[] {
  return readMailbox(storage).filter((letter) => !letter.replied && letter.replyAt <= now);
}

/** 标记某封信已回；找不到或已标记过返回 false。 */
export function markReplied(storage: MailStorage, id: string): boolean {
  const letters = readMailbox(storage);
  const index = letters.findIndex((letter) => letter.id === id);
  if (index < 0 || letters[index].replied) return false;
  letters[index] = { ...letters[index], replied: true };
  return saveMailbox(storage, letters);
}
