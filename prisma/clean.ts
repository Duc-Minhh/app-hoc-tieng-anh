import { PrismaClient } from '@prisma/client';

const prisma = new PrismaClient();

async function main() {
  console.log('🧹 Bắt đầu xóa toàn bộ dữ liệu mẫu...');

  await prisma.reviewHistory.deleteMany();
  await prisma.quizHistory.deleteMany();
  await prisma.favorite.deleteMany();

  await prisma.vocabulary.deleteMany();
  await prisma.grammar.deleteMany();

  await prisma.lesson.deleteMany();
  await prisma.chapter.deleteMany();
  await prisma.textbook.deleteMany();

  await prisma.studyLog.deleteMany();

  await prisma.userSetting.upsert({
    where: { id: 'default-user' },
    update: {
      name: 'Người học tiếng Anh',
      targetWordsPerDay: 10,
      targetReviewPerDay: 15,
      streakCount: 1,
      lastActiveDate: new Date().toISOString().split('T')[0],
    },
    create: {
      id: 'default-user',
      name: 'Người học tiếng Anh',
      targetWordsPerDay: 10,
      targetReviewPerDay: 15,
      streakCount: 1,
      lastActiveDate: new Date().toISOString().split('T')[0],
    },
  });

  console.log('✨ Đã xóa toàn bộ dữ liệu mẫu thành công! Kho dữ liệu hiện đã sẵn sàng để bạn tự nhập.');
}

main()
  .catch((e) => {
    console.error('Lỗi khi xóa dữ liệu:', e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
