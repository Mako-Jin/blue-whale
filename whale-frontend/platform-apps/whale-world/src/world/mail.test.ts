import { describe, expect, it } from 'vitest';
import {
  MAIL_DELAY_SECONDS,
  MAIL_DRAFT,
  MAIL_RECIPIENTS,
  dueReplies,
  mailRecipient,
  markReplied,
  readMailbox,
  replyText,
  sendLetter,
  sentLetterCount,
  type MailStorage,
} from './mail';

function storage(): MailStorage & { dump(): string | null } {
  const map = new Map<string, string>();
  return {
    getItem: (key) => map.get(key) ?? null,
    setItem: (key, value) => {
      map.set(key, value);
    },
    dump: () => map.get('bww-mail') ?? null,
  };
}

describe('mail 游戏内信件', () => {
  it('三位收信人都带地点与中英回信，英文不含中文', () => {
    const cjk = /[\u4e00-\u9fff]/;
    expect(MAIL_RECIPIENTS.length).toBe(3);
    const ids = new Set(MAIL_RECIPIENTS.map((item) => item.id));
    expect(ids.size).toBe(3);
    for (const recipient of MAIL_RECIPIENTS) {
      expect(recipient.name.trim()).not.toBe('');
      expect(recipient.from.trim()).not.toBe('');
      expect(recipient.reply.zh.trim()).not.toBe('');
      expect(recipient.reply.en.trim()).not.toBe('');
      expect(cjk.test(recipient.reply.en), recipient.id).toBe(false);
    }
    expect(cjk.test(MAIL_DRAFT.en)).toBe(false);
  });

  it('寄信写入存档并返回信件，回信在 25 秒后到期', () => {
    const store = storage();
    const letter = sendLetter(store, 'aruo', 1000);
    expect(letter).not.toBeNull();
    expect(letter!.to).toBe('aruo');
    expect(letter!.at).toBe(1000);
    expect(letter!.replyAt).toBe(1000 + MAIL_DELAY_SECONDS * 1000);
    expect(letter!.replied).toBe(false);

    expect(readMailbox(store)).toHaveLength(1);
    expect(sentLetterCount(store)).toBe(1);
    expect(dueReplies(store, 1000 + MAIL_DELAY_SECONDS * 1000 - 1)).toEqual([]);
    expect(dueReplies(store, 1000 + MAIL_DELAY_SECONDS * 1000)).toHaveLength(1);
  });

  it('回信只到期一次：标记后不再返回，重复标记无效', () => {
    const store = storage();
    const letter = sendLetter(store, 'qianheng', 0)!;
    expect(markReplied(store, letter.id)).toBe(true);
    expect(markReplied(store, letter.id)).toBe(false);
    expect(dueReplies(store, MAIL_DELAY_SECONDS * 1000 + 1)).toEqual([]);
    expect(readMailbox(store)[0].replied).toBe(true);
  });

  it('收信人不存在时不写信，损坏存档按空表处理', () => {
    const store = storage();
    expect(sendLetter(store, 'nobody', 0)).toBeNull();
    expect(store.dump()).toBeNull();

    store.setItem('bww-mail', '{not json');
    expect(readMailbox(store)).toEqual([]);
    store.setItem('bww-mail', '{"not":"array"}');
    expect(readMailbox(store)).toEqual([]);
  });

  it('写入失败时静默返回 null，不抛错', () => {
    const broken: MailStorage = {
      getItem: () => null,
      setItem: () => {
        throw new Error('quota');
      },
    };
    expect(sendLetter(broken, 'luqing', 0)).toBeNull();
    expect(markReplied(broken, 'x')).toBe(false);
  });

  it('按 id 取收信人并按语言取回信', () => {
    const recipient = mailRecipient('luqing');
    expect(recipient?.name).toBe('陆青');
    expect(replyText(recipient!, 'zh')).toContain('御道');
    expect(replyText(recipient!, 'en')).not.toMatch(/[\u4e00-\u9fff]/);
    expect(mailRecipient('nobody')).toBeUndefined();
  });
});
