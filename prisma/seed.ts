import { PrismaClient } from '@prisma/client';
import { seedSampleData } from '../src/lib/sample-seed';

const prisma = new PrismaClient();

async function main() {
  console.log('🌱 Bắt đầu khởi tạo dữ liệu mẫu giáo trình Tiếng Anh...');
  const res = await seedSampleData(prisma);
  console.log(
    `✅ Khởi tạo dữ liệu tiếng Anh mẫu thành công! (+${res.vocabAdded} từ vựng, +${res.grammarAdded} ngữ pháp)`
  );
}

main()
  .catch((e) => {
    console.error('Lỗi seed data:', e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
