/**
 * Telegram Sticker Pack integratsiyasi (Bot API):
 * `uploadStickerFile` → `addStickerToSet`, paket hali yo‘q bo‘lsa `createNewStickerSet`.
 *
 * Paket nomlari: `user_<telegramId>_by_<bot_username>` (oddiy stikerlar)
 *                `emoji_<telegramId>_by_<bot_username>` (Custom Emoji).
 * Telegram qoidasi: nom bot username bilan `_by_<bot_username>` qilib tugashi shart.
 */
import { GrammyError, InputFile, type Api } from 'grammy';
import { prisma } from './prisma';
import type { StickerFormat } from './sticker';

export type PackKind = 'sticker' | 'emoji';

export const PACK_LIMITS: Record<PackKind, number> = { sticker: 120, emoji: 200 };

export function buildPackName(kind: PackKind, telegramId: number | string, botUsername: string): string {
  const prefix = kind === 'emoji' ? 'emoji' : 'user';
  const bot = botUsername.replace(/^@/, '');
  return `${prefix}_${telegramId}_by_${bot}`.slice(0, 64);
}

export function packUrl(kind: PackKind, name: string): string {
  return kind === 'emoji' ? `https://t.me/addemoji/${name}` : `https://t.me/addstickers/${name}`;
}

export class StickerPackError extends Error {
  constructor(
    public code: 'PACK_FULL' | 'NOT_STARTED' | 'EMOJI_NOT_ALLOWED' | 'UNKNOWN',
    message: string,
  ) {
    super(message);
  }
}

function describe(err: unknown): string {
  return err instanceof GrammyError ? err.description : (err as Error)?.message || String(err);
}

/**
 * Faylni foydalanuvchining shaxsiy paketiga qo‘shadi (kerak bo‘lsa paketni yaratadi).
 * `file` — statik WEBP/PNG, video `.webm` yoki animatsiyali `.tgs`.
 */
export async function addToUserPack(params: {
  api: Api;
  botUsername: string;
  user: { id: string; telegramId: string | null; name: string | null };
  kind: PackKind;
  file: Buffer;
  fileName: string;
  format?: StickerFormat;
  emoji?: string;
  title?: string;
}): Promise<{ name: string; url: string; created: boolean }> {
  const { api, kind, user } = params;
  if (!user.telegramId) throw new StickerPackError('UNKNOWN', 'Telegram ID topilmadi');
  const tgId = Number(user.telegramId);
  const format: StickerFormat = params.format ?? 'static';
  const name = buildPackName(kind, tgId, params.botUsername);
  const emoji = params.emoji || '🎨';

  let uploadedId: string;
  try {
    const uploaded = await api.uploadStickerFile(tgId, format, new InputFile(params.file, params.fileName));
    uploadedId = uploaded.file_id;
  } catch (err) {
    const d = describe(err);
    if (/bot was blocked|user not found|PEER_ID_INVALID|chat not found/i.test(d)) {
      throw new StickerPackError('NOT_STARTED', d);
    }
    throw new StickerPackError('UNKNOWN', d);
  }

  const sticker = { sticker: uploadedId, format, emoji_list: [emoji] };

  try {
    await api.addStickerToSet(tgId, name, sticker);
    await saveSetName(user.id, kind, name);
    return { name, url: packUrl(kind, name), created: false };
  } catch (err) {
    const d = describe(err);
    if (/STICKERS_TOO_MUCH|STICKERSET_FULL|too much/i.test(d)) {
      throw new StickerPackError('PACK_FULL', d);
    }
    if (!/STICKERSET_INVALID|sticker set name invalid|not found/i.test(d)) {
      throw new StickerPackError('UNKNOWN', d);
    }
  }

  // Paket hali yo‘q — yangisini yaratamiz
  const owner = (user.name || 'Brend').slice(0, 30);
  const title =
    params.title ||
    (kind === 'emoji' ? `${owner} — Emoji | @${params.botUsername}` : `${owner} — Logolar | @${params.botUsername}`);
  try {
    await api.createNewStickerSet(tgId, name, title.slice(0, 64), [sticker], {
      sticker_type: kind === 'emoji' ? 'custom_emoji' : 'regular',
    });
  } catch (err) {
    const d = describe(err);
    if (kind === 'emoji' && /custom emoji|not allowed|STICKER_TYPE|PREMIUM/i.test(d)) {
      throw new StickerPackError('EMOJI_NOT_ALLOWED', d);
    }
    throw new StickerPackError('UNKNOWN', d);
  }
  await saveSetName(user.id, kind, name);
  return { name, url: packUrl(kind, name), created: true };
}

async function saveSetName(userId: string, kind: PackKind, name: string) {
  await prisma.user.update({
    where: { id: userId },
    data: kind === 'emoji' ? { emojiSetName: name } : { stickerSetName: name },
  });
}
