/**
 * Shared business logic synchronizing the Next.js Web Application and the Telegram Bot.
 * Both surfaces call these exact functions against the same Prisma SQLite database
 * and the same template-based SVG/PNG engine.
 */
import crypto from 'node:crypto';
import { z } from 'zod';
import {
  generateLogos,
  renderVariant,
  resolvePaletteColors,
  HEX_RE,
  ICON_PREFERENCES,
  INDUSTRIES,
  LIMITS,
  PALETTES,
  STYLES,
  TEMPLATES,
  TYPOGRAPHY,
  type LogoInput,
} from './engine';
import { convertLogoToSvg, exportLogoPng, type StoredLogoPayload } from './export';
import { prisma } from './prisma';

const styleIds = STYLES.map((s) => s.id) as [string, ...string[]];
const paletteIds = PALETTES.map((p) => p.id) as [string, ...string[]];
const industryIds = INDUSTRIES.map((i) => i.id) as [string, ...string[]];
const iconPrefIds = ICON_PREFERENCES.map((i) => i.id) as [string, ...string[]];
const typographyIds = TYPOGRAPHY.map((t) => t.id) as [string, ...string[]];

export const GenerateLogoSchema = z.object({
  brandName: z
    .string()
    .trim()
    .min(1, 'Brand name is required')
    .max(LIMITS.brandName, `Brand name must be at most ${LIMITS.brandName} characters`),
  description: z
    .string()
    .trim()
    .max(LIMITS.description, `Description must be at most ${LIMITS.description} characters`)
    .optional()
    .default(''),
  industry: z.enum(industryIds).default('technology'),
  style: z.enum(styleIds).default('modern'),
  palette: z.enum(paletteIds).default('purple'),
  primaryColor: z.string().regex(HEX_RE, 'Invalid primary hex color').optional().default('#7c3aed'),
  secondaryColor: z.string().regex(HEX_RE, 'Invalid secondary hex color').optional().default('#3b82f6'),
  iconPreference: z.enum(iconPrefIds).default('auto'),
  typography: z.enum(typographyIds).default('auto'),
  count: z.number().int().min(3).max(4).optional().default(4),
});

export type ValidatedGenerateInput = z.infer<typeof GenerateLogoSchema>;

// Simple in-memory sliding-window rate limiter per userId / IP
const rateBuckets = new Map<string, number[]>();

export function checkRateLimit(key: string): { allowed: boolean; retryAfterSec: number } {
  const maxPerMin = Math.max(5, Number(process.env.RATE_LIMIT_PER_MINUTE || 20));
  const now = Date.now();
  const windowStart = now - 60_000;
  const recent = (rateBuckets.get(key) || []).filter((ts) => ts > windowStart);
  if (recent.length >= maxPerMin) {
    const retryAfterSec = Math.max(1, Math.ceil((recent[0] + 60_000 - now) / 1000));
    rateBuckets.set(key, recent);
    return { allowed: false, retryAfterSec };
  }
  recent.push(now);
  rateBuckets.set(key, recent);
  return { allowed: true, retryAfterSec: 0 };
}

let templatesSynced = false;

/** Ensures all 42 engine templates exist in `logo_templates` table. */
export async function ensureTemplatesSynced(): Promise<void> {
  if (templatesSynced) return;
  for (const tpl of TEMPLATES) {
    await prisma.logoTemplate.upsert({
      where: { id: tpl.id },
      create: {
        id: tpl.id,
        name: tpl.name,
        layout: tpl.layout,
        iconMode: tpl.iconMode,
        styles: tpl.styles.join(','),
        description: tpl.description,
        isActive: true,
      },
      update: {
        name: tpl.name,
        layout: tpl.layout,
        iconMode: tpl.iconMode,
        styles: tpl.styles.join(','),
        description: tpl.description,
      },
    });
  }
  templatesSynced = true;
}

/** Find or create a user from a Web browser session cookie ID. */
export async function getOrCreateWebUser(webSessionId: string) {
  return prisma.user.upsert({
    where: { webSessionId },
    create: {
      webSessionId,
      name: 'Brand Creator',
      language: 'en',
    },
    update: {},
  });
}

/** Find or create a user from a Telegram user profile. */
export async function getOrCreateTelegramUser(tg: {
  id: number | string;
  firstName?: string;
  lastName?: string;
  username?: string;
  languageCode?: string;
}) {
  const telegramId = String(tg.id);
  const fullName = [tg.firstName, tg.lastName].filter(Boolean).join(' ').trim() || tg.username || 'Telegram User';
  return prisma.user.upsert({
    where: { telegramId },
    create: {
      telegramId,
      name: fullName,
      username: tg.username || null,
      language: 'uz',
    },
    update: {
      name: fullName,
      username: tg.username || undefined,
    },
  });
}

/**
 * Generates 3–4 distinct logos, saves `GenerationHistory` + `Logo` rows,
 * pre-renders the default 1024x1024 transparent PNG path on demand or eagerly,
 * and returns the saved database records.
 */
export async function createLogoGeneration(params: {
  userId: string;
  source: 'web' | 'telegram';
  rawInput: unknown;
  eagerPng?: boolean;
}) {
  await ensureTemplatesSynced();
  const parsed = GenerateLogoSchema.parse(params.rawInput);

  const logoInput: LogoInput = {
    brandName: parsed.brandName,
    description: parsed.description,
    industry: parsed.industry as LogoInput['industry'],
    style: parsed.style as LogoInput['style'],
    palette: parsed.palette as LogoInput['palette'],
    primaryColor: parsed.primaryColor,
    secondaryColor: parsed.secondaryColor,
    iconPreference: parsed.iconPreference as LogoInput['iconPreference'],
    typography: parsed.typography as LogoInput['typography'],
  };

  const { logos: generated, seed, normalizedInput } = generateLogos(logoInput, {
    count: parsed.count,
    textMode: 'path',
  });

  const history = await prisma.generationHistory.create({
    data: {
      userId: params.userId,
      source: params.source,
      brandName: normalizedInput.brandName,
      description: normalizedInput.description || null,
      industry: normalizedInput.industry,
      style: normalizedInput.style,
      palette: normalizedInput.palette,
      primaryColor: normalizedInput.primaryColor,
      secondaryColor: normalizedInput.secondaryColor,
      iconPreference: normalizedInput.iconPreference,
      typography: normalizedInput.typography,
      seed: seed & 0x7fffffff,
    },
  });

  const savedLogos = [];
  for (const item of generated) {
    const payload: StoredLogoPayload = {
      input: normalizedInput,
      variant: item.params,
    };
    let created = await prisma.logo.create({
      data: {
        userId: params.userId,
        generationId: history.id,
        templateId: item.templateId,
        brandName: normalizedInput.brandName,
        description: normalizedInput.description || null,
        industry: normalizedInput.industry,
        style: normalizedInput.style,
        palette: normalizedInput.palette,
        primaryColor: normalizedInput.primaryColor,
        secondaryColor: normalizedInput.secondaryColor,
        params: JSON.stringify(payload),
        svgData: item.svg,
        width: item.width,
        height: item.height,
      },
      include: {
        template: true,
      },
    });

    if (params.eagerPng) {
      const { relativePath } = await exportLogoPng(created.id, created.svgData, 1024);
      created = await prisma.logo.update({
        where: { id: created.id },
        data: { pngPath: relativePath },
        include: { template: true },
      });
    }

    savedLogos.push(created);
  }

  return { history, logos: savedLogos };
}

/** Fetch a logo and render/cache its high-res transparent PNG (at least 1024x1024). */
export async function getOrRenderLogoPng(logoId: string, size = 1024) {
  const logo = await prisma.logo.findUnique({ where: { id: logoId } });
  if (!logo) return null;

  const { buffer, relativePath } = await exportLogoPng(logo.id, logo.svgData, size);
  if (size === 1024 && logo.pngPath !== relativePath) {
    await prisma.logo.update({
      where: { id: logo.id },
      data: { pngPath: relativePath },
    });
  }
  return { logo, buffer, relativePath };
}

/** Fetch a logo and convert it to a real scalable SVG vector document. */
export async function getConvertedLogoSvg(logoId: string, mode: 'path' | 'text' = 'path') {
  const logo = await prisma.logo.findUnique({ where: { id: logoId } });
  if (!logo) return null;

  const svg = convertLogoToSvg(logo.params, logo.svgData, mode);
  return { logo, svg };
}

/** Generate a 6-character one-time code so a user can link their Web profile and Telegram bot history. */
export async function issueTelegramLinkCode(userId: string): Promise<string> {
  const code = crypto.randomBytes(3).toString('hex').toUpperCase();
  const expiry = new Date(Date.now() + 15 * 60 * 1000);
  await prisma.user.update({
    where: { id: userId },
    data: { linkCode: code, linkCodeExpiry: expiry },
  });
  return code;
}

/** Claim a 6-character link code from Telegram (merges web logos into the Telegram-linked user or vice versa). */
export async function claimLinkCodeForTelegram(codeRaw: string, telegramUserId: string): Promise<boolean> {
  const code = codeRaw.trim().toUpperCase();
  if (!code) return false;
  const webUser = await prisma.user.findFirst({
    where: {
      linkCode: code,
      linkCodeExpiry: { gt: new Date() },
    },
  });
  if (!webUser) return false;
  if (webUser.id === telegramUserId) return true;

  const tgUser = await prisma.user.findUnique({ where: { id: telegramUserId } });
  if (!tgUser) return false;

  // Move web logos & generation history to the Telegram user and attach webSessionId if free
  await prisma.$transaction(async (tx) => {
    await tx.logo.updateMany({
      where: { userId: webUser.id },
      data: { userId: tgUser.id },
    });
    await tx.generationHistory.updateMany({
      where: { userId: webUser.id },
      data: { userId: tgUser.id },
    });
    const sessionToKeep = webUser.webSessionId;
    await tx.user.delete({ where: { id: webUser.id } });
    if (sessionToKeep && !tgUser.webSessionId) {
      await tx.user.update({
        where: { id: tgUser.id },
        data: { webSessionId: sessionToKeep, linkCode: null, linkCodeExpiry: null },
      });
    }
  });
  return true;
}

export type RecolorChange =
  | { type: 'palette'; paletteId: string }
  | { type: 'custom'; primary: string; secondary: string }
  | { type: 'swap' }
  | { type: 'mode'; colorMode: 'solid' | 'gradient' | 'duo' };

/**
 * Mavjud logotipni xuddi shu shablon, ikonka va shrift bilan, lekin yangi ranglarda qayta chizadi.
 * Asl logotip o‘zgarmaydi — natija yangi `Logo` yozuvi sifatida saqlanadi (foydalanuvchi ikkalasini ham saqlab qoladi).
 */
export async function recolorLogo(logoId: string, change: RecolorChange) {
  const logo = await prisma.logo.findUnique({ where: { id: logoId } });
  if (!logo) return null;
  const payload = JSON.parse(logo.params) as StoredLogoPayload;
  const input: LogoInput = { ...payload.input };
  const variant = { ...payload.variant };

  if (change.type === 'palette') {
    const preset = PALETTES.find((p) => p.id === change.paletteId);
    if (!preset) return null;
    input.palette = preset.id;
    input.primaryColor = preset.primary;
    input.secondaryColor = preset.secondary;
  } else if (change.type === 'custom') {
    if (!HEX_RE.test(change.primary) || !HEX_RE.test(change.secondary)) return null;
    input.palette = 'custom';
    input.primaryColor = change.primary.toLowerCase();
    input.secondaryColor = change.secondary.toLowerCase();
  } else if (change.type === 'swap') {
    const { primary, secondary } = resolvePaletteColors(input);
    input.palette = 'custom';
    input.primaryColor = secondary;
    input.secondaryColor = primary;
  } else {
    variant.colorMode = change.colorMode;
  }

  const rendered = renderVariant(input, variant, 'path');
  const newPayload: StoredLogoPayload = { input, variant };
  return prisma.logo.create({
    data: {
      userId: logo.userId,
      generationId: logo.generationId,
      templateId: logo.templateId,
      brandName: logo.brandName,
      description: logo.description,
      industry: logo.industry,
      style: logo.style,
      palette: input.palette,
      primaryColor: input.primaryColor,
      secondaryColor: input.secondaryColor,
      params: JSON.stringify(newPayload),
      svgData: rendered.svg,
      width: rendered.width,
      height: rendered.height,
    },
    include: { template: true },
  });
}
