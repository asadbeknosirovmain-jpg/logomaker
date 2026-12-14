import 'dotenv/config';
import { PrismaClient } from '@prisma/client';

const token = (process.env.BOT_TOKEN || '').trim();
const prisma = new PrismaClient();

async function main() {
  if (!token || token.includes('AAExampleTokenReplaceMe')) {
    console.log('BOT_TOKEN kiritilmagan — faqat chat eslatmasi yuboriladi.');
    return;
  }

  const users = await prisma.user.findMany({
    where: { telegramId: { not: null } },
    select: { telegramId: true, name: true },
  });

  for (const u of users) {
    if (!u.telegramId) continue;
    const res = await fetch(`https://api.telegram.org/bot${token}/sendMessage`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        chat_id: u.telegramId,
        text: '⏰ Xayrli tong! Soat 10:00 bo‘ldi!\n\n🚀 Eslatma: «Logoni tugatamiz» — LogoMaker loyihasini serverga joylashni davom ettiramiz!',
      }),
    });
    console.log(`Telegram reminder sent to ${u.telegramId}: ${res.status}`);
  }
}

main()
  .catch((e) => console.error(e))
  .finally(() => prisma.$disconnect());
