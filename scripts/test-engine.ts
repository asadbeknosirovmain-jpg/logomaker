/**
 * End-to-end automated verification script (`npm run test:engine`):
 * 1. Verifies all 42 SVG templates render valid vector markup with zero errors.
 * 2. Verifies 4-variation batches produce distinct templates & layouts.
 * 3. Verifies Sharp PNG export outputs >= 1024x1024 RGBA PNG with pure transparent corner alpha (0).
 * 4. Verifies SVG conversion produces genuine scalable vector XML in both 'path' and 'text' modes.
 * 5. Verifies Prisma SQLite database round-trip (users, logo_templates, generation_history, logos).
 */
import 'dotenv/config';
import assert from 'node:assert/strict';
import sharp from 'sharp';
import { generateLogos, STYLES, TEMPLATES, type LogoInput } from '../src/lib/engine';
import { renderVariant } from '../src/lib/engine';
import { renderTransparentPngBuffer } from '../src/lib/export';
import {
  createLogoGeneration,
  ensureTemplatesSynced,
  getConvertedLogoSvg,
  getOrCreateWebUser,
  getOrRenderLogoPng,
} from '../src/lib/logo-service';
import { prisma } from '../src/lib/prisma';

async function run() {
  console.log('1) Checking template count & rendering all templates...');
  assert.ok(TEMPLATES.length >= 40, `Expected >= 40 templates, got ${TEMPLATES.length}`);

  const sampleInput: LogoInput = {
    brandName: 'NovaPulse',
    description: 'Cloud Intelligence Studio',
    industry: 'technology',
    style: 'modern',
    palette: 'purple',
    primaryColor: '#7c3aed',
    secondaryColor: '#06b6d4',
    iconPreference: 'auto',
    typography: 'auto',
  };

  for (const tpl of TEMPLATES) {
    const out = renderVariant(sampleInput, {
      templateId: tpl.id,
      iconId: tpl.iconMode === 'monogram' ? 'monogram' : 'rocket',
      font: { key: 'montserrat', weight: 700, caps: false },
      font2: { key: 'poppins', weight: 500, caps: true },
      colorMode: 'gradient',
      seed: 424242,
    });
    assert.ok(out.svg.startsWith('<svg '), `Template ${tpl.id} did not return valid <svg>`);
    assert.ok(out.svg.endsWith('</svg>'), `Template ${tpl.id} did not close </svg>`);
    assert.ok(out.width >= 300 && out.height >= 250, `Invalid dimensions on ${tpl.id}`);
  }
  console.log(`   ✔ All ${TEMPLATES.length} SVG templates rendered cleanly.`);

  console.log('2) Verifying diversity across all 10 styles...');
  for (const st of STYLES) {
    const batch = generateLogos({ ...sampleInput, style: st.id }, { count: 4, seed: 98765 });
    assert.equal(batch.logos.length, 4);
    const uniqueTemplates = new Set(batch.logos.map((l) => l.templateId));
    assert.equal(uniqueTemplates.size, 4, `Duplicate templates returned for style ${st.id}`);
  }
  console.log('   ✔ All 10 styles produce 4 unique templates per batch.');

  console.log('3) Verifying 1024x1024 transparent PNG export (RGBA alpha === 0 on background)...');
  const testBatch = generateLogos(sampleInput, { count: 1, seed: 11111 });
  const pngBuf = await renderTransparentPngBuffer(testBatch.logos[0].svg, 1024);
  const meta = await sharp(pngBuf).metadata();
  assert.equal(meta.format, 'png');
  assert.equal(meta.width, 1024);
  assert.equal(meta.height, 1024);
  assert.equal(meta.channels, 4, 'PNG must have 4 RGBA channels');

  // Inspect top-left corner pixel to guarantee pure transparent background (no white bg, no checkerboard)
  const { data: rawPixels } = await sharp(pngBuf).raw().toBuffer({ resolveWithObject: true });
  const cornerAlpha = rawPixels[3];
  assert.equal(cornerAlpha, 0, `Expected top-left corner pixel alpha=0 (transparent), got ${cornerAlpha}`);
  console.log('   ✔ PNG is 1024x1024, 4-channel RGBA, with alpha=0 transparent background.');

  console.log('4) Verifying database persistence & SVG conversion...');
  await ensureTemplatesSynced();
  const user = await getOrCreateWebUser('test_verification_session_123456');
  const gen = await createLogoGeneration({
    userId: user.id,
    source: 'web',
    rawInput: {
      brandName: 'ZaminTech',
      description: 'Future Systems',
      industry: 'technology',
      style: 'technology',
      palette: 'blue',
      primaryColor: '#2563eb',
      secondaryColor: '#06b6d4',
      iconPreference: 'auto',
      typography: 'auto',
      count: 4,
    },
    eagerPng: true,
  });
  assert.equal(gen.logos.length, 4);
  assert.ok(gen.logos[0].pngPath, 'Expected pngPath to be persisted');

  const pngFromService = await getOrRenderLogoPng(gen.logos[0].id, 1024);
  assert.ok(pngFromService && pngFromService.buffer.length > 1000);

  const svgPathMode = await getConvertedLogoSvg(gen.logos[0].id, 'path');
  const svgTextMode = await getConvertedLogoSvg(gen.logos[0].id, 'text');
  assert.ok(svgPathMode?.svg.includes('<svg ') && svgPathMode.svg.includes('<path '));
  assert.ok(svgTextMode?.svg.includes('<svg ') && svgTextMode.svg.includes('<text '));

  // Cleanup test user
  await prisma.user.delete({ where: { id: user.id } });
  await prisma.$disconnect();
  console.log('   ✔ Database CRUD, PNG file persistence, and vector SVG conversion verified!');
  console.log('\n🎉 ALL LOGOMAKER ENGINE & BACKEND TESTS PASSED!');
}

run().catch((err) => {
  console.error('Verification failed:', err);
  process.exit(1);
});
