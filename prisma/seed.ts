import { PrismaClient } from '@prisma/client';
import { TEMPLATES } from '../src/lib/engine';

const prisma = new PrismaClient();

async function main() {
  console.log(`Seeding ${TEMPLATES.length} SVG logo templates...`);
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
        isActive: true,
      },
    });
  }
  console.log(`Done! ${TEMPLATES.length} templates synced into logo_templates.`);
}

main()
  .catch((err) => {
    console.error('Seed failed:', err);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
