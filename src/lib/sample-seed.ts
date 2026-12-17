import { PrismaClient } from '@prisma/client';

export async function seedSampleData(prisma: PrismaClient) {
  await prisma.userSetting.upsert({
    where: { id: 'default-user' },
    update: {},
    create: {
      id: 'default-user',
      name: 'Học viên chăm chỉ',
      targetWordsPerDay: 10,
      targetReviewPerDay: 15,
      theme: 'light',
      streakCount: 3,
      lastActiveDate: new Date().toISOString().split('T')[0],
    },
  });

  const topicsData = [
    { name: 'Chào hỏi & Giao tiếp cơ bản', icon: 'Smile', color: 'bg-emerald-50 text-emerald-700 border-emerald-200' },
    { name: 'Công việc & Sự nghiệp', icon: 'Briefcase', color: 'bg-indigo-50 text-indigo-700 border-indigo-200' },
    { name: 'Học tập & Giáo dục', icon: 'GraduationCap', color: 'bg-amber-50 text-amber-700 border-amber-200' },
    { name: 'Du lịch & Khám phá', icon: 'Globe', color: 'bg-blue-50 text-blue-700 border-blue-200' },
    { name: 'Ẩm thực & Nhà hàng', icon: 'Utensils', color: 'bg-orange-50 text-orange-700 border-orange-200' },
    { name: 'Mua sắm & Đời sống', icon: 'ShoppingBag', color: 'bg-teal-50 text-teal-700 border-teal-200' },
    { name: 'Công nghệ & Internet', icon: 'Laptop', color: 'bg-purple-50 text-purple-700 border-purple-200' },
    { name: 'Gia đình & Mối quan hệ', icon: 'Users', color: 'bg-rose-50 text-rose-700 border-rose-200' },
  ];

  const topicMap: Record<string, string> = {};
  for (const t of topicsData) {
    const topic = await prisma.topic.upsert({
      where: { name: t.name },
      update: {},
      create: t,
    });
    topicMap[t.name] = topic.id;
  }

  const existingTextbook = await prisma.textbook.findFirst({
    where: { title: 'English File Elementary (A1–A2)' },
  });

  let textbookId = existingTextbook?.id;
  if (!textbookId) {
    const tb = await prisma.textbook.create({
      data: {
        title: 'English File Elementary (A1–A2)',
        level: 'Sơ cấp (A2)',
        description: 'Giáo trình tiếng Anh giao tiếp và ngữ pháp nền tảng giúp xây dựng phản xạ tự nhiên.',
        color: 'from-blue-600 to-indigo-700',
      },
    });
    textbookId = tb.id;
  }

  let ch1 = await prisma.chapter.findFirst({
    where: { textbookId, title: 'Unit 1: Everyday Communication & Basics' },
  });
  if (!ch1) {
    ch1 = await prisma.chapter.create({
      data: {
        title: 'Unit 1: Everyday Communication & Basics',
        order: 1,
        textbookId: textbookId!,
      },
    });
  }

  let lesson1 = await prisma.lesson.findFirst({
    where: { chapterId: ch1.id, title: 'Lesson 1: Greetings & Daily Expressions' },
  });
  if (!lesson1) {
    lesson1 = await prisma.lesson.create({
      data: {
        title: 'Lesson 1: Greetings & Daily Expressions',
        order: 1,
        textbookId: textbookId!,
        chapterId: ch1.id,
      },
    });
  }

  let lesson2 = await prisma.lesson.findFirst({
    where: { chapterId: ch1.id, title: 'Lesson 2: Work, Study & Lifestyle' },
  });
  if (!lesson2) {
    lesson2 = await prisma.lesson.create({
      data: {
        title: 'Lesson 2: Work, Study & Lifestyle',
        order: 2,
        textbookId: textbookId!,
        chapterId: ch1.id,
      },
    });
  }

  const sampleVocab = [
    {
      english: 'appreciate',
      phonetic: '/əˈpriː.ʃi.eɪt/',
      vietnamese: 'Trân trọng, đánh giá cao, biết ơn',
      partOfSpeech: 'Động từ',
      exampleEnglish: 'I really appreciate your help with this project.',
      exampleVietnamese: 'Tôi thực sự rất cảm kích sự giúp đỡ của bạn cho dự án này.',
      topicId: topicMap['Chào hỏi & Giao tiếp cơ bản'],
      lessonId: lesson1.id,
      notes: 'Thường dùng trong giao tiếp lịch sự và email công việc.',
      status: 'MASTERED',
      srsStep: 3,
      srsInterval: 7,
      nextReviewDate: new Date(Date.now() + 7 * 86400000),
    },
    {
      english: 'apologize',
      phonetic: '/əˈpɒl.ə.dʒaɪz/',
      vietnamese: 'Xin lỗi (trang trọng)',
      partOfSpeech: 'Động từ',
      exampleEnglish: 'I apologize for being late to the meeting.',
      exampleVietnamese: 'Tôi xin lỗi vì đã đến buổi họp muộn.',
      topicId: topicMap['Chào hỏi & Giao tiếp cơ bản'],
      lessonId: lesson1.id,
      notes: 'Cấu trúc: apologize to someone for something/V-ing.',
      status: 'LEARNING',
      srsStep: 1,
      srsInterval: 1,
      nextReviewDate: new Date(),
    },
    {
      english: 'fluent',
      phonetic: '/ˈfluː.ənt/',
      vietnamese: 'Lưu loát, trôi chảy',
      partOfSpeech: 'Tính từ',
      exampleEnglish: 'She is fluent in both English and Vietnamese.',
      exampleVietnamese: 'Cô ấy nói lưu loát cả tiếng Anh lẫn tiếng Việt.',
      topicId: topicMap['Chào hỏi & Giao tiếp cơ bản'],
      lessonId: lesson1.id,
      notes: 'Đi với giới từ "in": be fluent in + ngôn ngữ.',
      status: 'MASTERED',
      srsStep: 2,
      srsInterval: 3,
      nextReviewDate: new Date(Date.now() + 3 * 86400000),
    },
    {
      english: 'get along with',
      phonetic: '/ɡet əˈlɒŋ wɪð/',
      vietnamese: 'Hòa thuận, hòa hợp với ai đó',
      partOfSpeech: 'Cụm động từ',
      exampleEnglish: 'I get along really well with my new coworkers.',
      exampleVietnamese: 'Tôi rất hòa thuận với các đồng nghiệp mới.',
      topicId: topicMap['Gia đình & Mối quan hệ'],
      lessonId: lesson1.id,
      notes: 'Phrasal verb thông dụng trong cả giao tiếp hàng ngày lẫn IELTS Speaking.',
      status: 'LEARNING',
      srsStep: 1,
      srsInterval: 1,
      nextReviewDate: new Date(),
    },
    {
      english: 'schedule',
      phonetic: '/ˈskedʒ.uːl/',
      vietnamese: 'Lịch trình, thời gian biểu',
      partOfSpeech: 'Danh từ',
      exampleEnglish: 'I have a busy schedule this week.',
      exampleVietnamese: 'Tuần này tôi có một lịch trình rất bận rộn.',
      topicId: topicMap['Công việc & Sự nghiệp'],
      lessonId: lesson2.id,
      notes: 'Anh-Mỹ đọc /ˈskedʒ.uːl/, Anh-Anh đọc /ˈʃedʒ.uːl/.',
      status: 'MASTERED',
      srsStep: 4,
      srsInterval: 14,
    },
    {
      english: 'deadline',
      phonetic: '/ˈded.laɪn/',
      vietnamese: 'Hạn chót, thời hạn hoàn thành',
      partOfSpeech: 'Danh từ',
      exampleEnglish: 'We need to finish this report before the deadline.',
      exampleVietnamese: 'Chúng ta cần hoàn thành báo cáo này trước hạn chót.',
      topicId: topicMap['Công việc & Sự nghiệp'],
      lessonId: lesson2.id,
      notes: 'Collocation hay gặp: meet a deadline (đúng hạn), miss a deadline (trễ hạn).',
      status: 'MASTERED',
      srsStep: 3,
      srsInterval: 7,
    },
    {
      english: 'accomplish',
      phonetic: '/əˈkʌm.plɪʃ/',
      vietnamese: 'Hoàn thành, đạt được (mục tiêu)',
      partOfSpeech: 'Động từ',
      exampleEnglish: 'You can accomplish anything if you stay consistent.',
      exampleVietnamese: 'Bạn có thể đạt được bất cứ điều gì nếu kiên trì.',
      topicId: topicMap['Công việc & Sự nghiệp'],
      lessonId: lesson2.id,
      notes: 'Đồng nghĩa với achieve.',
      status: 'LEARNING',
      srsStep: 1,
      srsInterval: 1,
      nextReviewDate: new Date(),
    },
    {
      english: 'colleague',
      phonetic: '/ˈkɒl.iːɡ/',
      vietnamese: 'Đồng nghiệp',
      partOfSpeech: 'Danh từ',
      exampleEnglish: 'I had lunch with a colleague from the marketing team.',
      exampleVietnamese: 'Tôi đã ăn trưa cùng một đồng nghiệp ở phòng marketing.',
      topicId: topicMap['Công việc & Sự nghiệp'],
      lessonId: lesson2.id,
      notes: 'Trang trọng hơn coworker một chút.',
      status: 'NOT_LEARNED',
      srsStep: 0,
    },
    {
      english: 'scholarship',
      phonetic: '/ˈskɒl.ə.ʃɪp/',
      vietnamese: 'Học bổng',
      partOfSpeech: 'Danh từ',
      exampleEnglish: 'He won a full scholarship to study abroad.',
      exampleVietnamese: 'Anh ấy đã giành được học bổng toàn phần để đi du học.',
      topicId: topicMap['Học tập & Giáo dục'],
      lessonId: lesson2.id,
      notes: 'Collocation: apply for a scholarship, win a scholarship.',
      status: 'LEARNING',
      srsStep: 1,
      srsInterval: 1,
      nextReviewDate: new Date(),
    },
    {
      english: 'improve',
      phonetic: '/ɪmˈpruːv/',
      vietnamese: 'Cải thiện, nâng cao',
      partOfSpeech: 'Động từ',
      exampleEnglish: 'Reading every day helps you improve your vocabulary.',
      exampleVietnamese: 'Đọc sách mỗi ngày giúp bạn cải thiện vốn từ vựng.',
      topicId: topicMap['Học tập & Giáo dục'],
      lessonId: lesson1.id,
      notes: 'Danh từ tương ứng: improvement.',
      status: 'MASTERED',
      srsStep: 4,
      srsInterval: 14,
    },
    {
      english: 'itinerary',
      phonetic: '/aɪˈtɪn.ər.ər.i/',
      vietnamese: 'Lịch trình chuyến đi, hành trình du lịch',
      partOfSpeech: 'Danh từ',
      exampleEnglish: 'Let us check our travel itinerary for tomorrow.',
      exampleVietnamese: 'Hãy kiểm tra lịch trình du lịch ngày mai của chúng ta nhé.',
      topicId: topicMap['Du lịch & Khám phá'],
      lessonId: lesson2.id,
      notes: 'Từ vựng ăn điểm cao khi nói chủ đề Travel.',
      status: 'NOT_LEARNED',
      srsStep: 0,
    },
    {
      english: 'delicious',
      phonetic: '/dɪˈlɪʃ.əs/',
      vietnamese: 'Ngon miệng, tuyệt ngon',
      partOfSpeech: 'Tính từ',
      exampleEnglish: 'The pho at this restaurant is absolutely delicious.',
      exampleVietnamese: 'Món phở ở nhà hàng này thực sự ngon tuyệt.',
      topicId: topicMap['Ẩm thực & Nhà hàng'],
      lessonId: lesson1.id,
      notes: 'Từ mạnh hơn tasty / good (dùng với absolutely, không dùng very).',
      status: 'MASTERED',
      srsStep: 3,
      srsInterval: 7,
    },
    {
      english: 'affordable',
      phonetic: '/əˈfɔː.də.bəl/',
      vietnamese: 'Giá cả phải chăng, hợp túi tiền',
      partOfSpeech: 'Tính từ',
      exampleEnglish: 'They offer high-quality courses at an affordable price.',
      exampleVietnamese: 'Họ cung cấp các khóa học chất lượng cao với mức giá phải chăng.',
      topicId: topicMap['Mua sắm & Đời sống'],
      lessonId: lesson2.id,
      notes: 'Xuất phát từ động từ afford (có đủ khả năng chi trả).',
      status: 'NOT_LEARNED',
      srsStep: 0,
    },
    {
      english: 'convenient',
      phonetic: '/kənˈviː.ni.ənt/',
      vietnamese: 'Tiện lợi, thuận tiện',
      partOfSpeech: 'Tính từ',
      exampleEnglish: 'Online shopping is very convenient for busy people.',
      exampleVietnamese: 'Mua sắm trực tuyến rất tiện lợi cho những người bận rộn.',
      topicId: topicMap['Công nghệ & Internet'],
      lessonId: lesson2.id,
      notes: 'Trái nghĩa: inconvenient. Danh từ: convenience.',
      status: 'LEARNING',
      srsStep: 1,
      srsInterval: 1,
      nextReviewDate: new Date(),
    },
    {
      english: 'keep in touch',
      phonetic: '/kiːp ɪn tʌtʃ/',
      vietnamese: 'Giữ liên lạc',
      partOfSpeech: 'Cụm từ / Thành ngữ',
      exampleEnglish: 'Even after graduation, we still keep in touch.',
      exampleVietnamese: 'Ngay cả sau khi tốt nghiệp, chúng tôi vẫn giữ liên lạc.',
      topicId: topicMap['Chào hỏi & Giao tiếp cơ bản'],
      lessonId: lesson1.id,
      notes: 'Trái nghĩa: lose touch with someone (mất liên lạc).',
      status: 'NOT_LEARNED',
      srsStep: 0,
    },
    {
      english: 'confident',
      phonetic: '/ˈkɒn.fɪ.dənt/',
      vietnamese: 'Tự tin',
      partOfSpeech: 'Tính từ',
      exampleEnglish: 'Practicing every day makes me feel more confident speaking English.',
      exampleVietnamese: 'Luyện tập mỗi ngày giúp tôi cảm thấy tự tin hơn khi nói tiếng Anh.',
      topicId: topicMap['Học tập & Giáo dục'],
      lessonId: lesson1.id,
      notes: 'Danh từ: confidence. Tránh nhầm với confidential (bảo mật).',
      status: 'NOT_LEARNED',
      srsStep: 0,
    },
  ];

  let vocabAdded = 0;
  for (const v of sampleVocab) {
    const existing = await prisma.vocabulary.findFirst({
      where: { english: v.english },
    });
    if (!existing) {
      await prisma.vocabulary.create({ data: v });
      vocabAdded++;
    }
  }

  const sampleGrammar = [
    {
      structure: 'Present Simple (S + V(s/es))',
      meaning: 'Thì Hiện tại đơn — diễn tả thói quen, lịch trình cố định hoặc sự thật hiển nhiên.',
      usage: 'Dùng để nói về hành động lặp đi lặp lại hằng ngày, sở thích, chân lý khoa học hoặc thời gian biểu tàu xe, lớp học.',
      formation: '(+) S + V(nguyên mẫu / thêm s, es với He/She/It)\n(-) S + do/does + not + V(nguyên mẫu)\n(?) Do/Does + S + V(nguyên mẫu)?\nVới động từ to be: S + am/is/are + N/Adj',
      exceptions: 'Thêm -es khi động từ kết thúc bằng o, s, x, z, ch, sh (go → goes, watch → watches). Dấu hiệu: always, usually, often, sometimes, every day.',
      exampleEnglish: 'She studies English for thirty minutes every morning.',
      exampleVietnamese: 'Cô ấy học tiếng Anh 30 phút mỗi buổi sáng.',
      similarGrammar: 'Present Continuous (S + am/is/are + V-ing): diễn tả hành động đang xảy ra ngay lúc nói, không phải thói quen cố định.',
      notes: 'Thì nền tảng quan trọng nhất trong tiếng Anh giao tiếp và IELTS/TOEIC.',
      status: 'MASTERED',
      topicId: topicMap['Chào hỏi & Giao tiếp cơ bản'],
      lessonId: lesson1.id,
    },
    {
      structure: 'Present Continuous (S + am/is/are + V-ing)',
      meaning: 'Thì Hiện tại tiếp diễn — diễn tả hành động đang diễn ra ngay lúc nói hoặc kế hoạch đã sắp xếp.',
      usage: 'Dùng khi mô tả việc đang xảy ra tại thời điểm nói, sự thay đổi đang diễn ra xung quanh, hoặc lịch hẹn chắc chắn trong tương lai gần.',
      formation: '(+) S + am / is / are + V-ing\n(-) S + am / is / are + not + V-ing\n(?) Am / Is / Are + S + V-ing?',
      exceptions: 'Không dùng dạng tiếp diễn với động từ chỉ trạng thái (stative verbs) như know, believe, love, want, understand. Dấu hiệu: now, right now, at the moment, Look!',
      exampleEnglish: 'I am preparing for my English presentation right now.',
      exampleVietnamese: 'Ngay lúc này tôi đang chuẩn bị cho bài thuyết trình tiếng Anh của mình.',
      similarGrammar: 'be going to + V: cũng nói về dự định tương lai nhưng chưa nhất thiết đã đặt lịch cố định như Present Continuous.',
      notes: 'Chú ý quy tắc gấp đôi phụ âm cuối khi thêm -ing (run → running, plan → planning).',
      status: 'MASTERED',
      topicId: topicMap['Học tập & Giáo dục'],
      lessonId: lesson1.id,
    },
    {
      structure: 'Past Simple (S + V2/ed)',
      meaning: 'Thì Quá khứ đơn — diễn tả hành động đã xảy ra và kết thúc hoàn toàn trong quá khứ.',
      usage: 'Dùng khi kể lại sự việc có mốc thời gian cụ thể đã qua trong quá khứ hoặc chuỗi hành động liên tiếp đã kết thúc.',
      formation: '(+) S + V2 (bất quy tắc) / V-ed\n(-) S + did not (didn\'t) + V(nguyên mẫu)\n(?) Did + S + V(nguyên mẫu)?\nVới to be: S + was / were',
      exceptions: 'Sau "did / didn\'t" động từ PHẢI trở về nguyên mẫu (didn\'t go, không phải didn\'t went). Dấu hiệu: yesterday, last week, ... ago, in 2020.',
      exampleEnglish: 'We visited an amazing coffee shop in Hanoi last weekend.',
      exampleVietnamese: 'Cuối tuần trước chúng tôi đã ghé thăm một quán cà phê tuyệt vời ở Hà Nội.',
      similarGrammar: 'Present Perfect (S + have/has + V3/ed): không nêu mốc thời gian cụ thể và vẫn còn liên quan tới hiện tại.',
      notes: 'Cần học thuộc bảng động từ bất quy tắc phổ biến (go-went, buy-bought, see-saw, take-took).',
      status: 'LEARNING',
      topicId: topicMap['Du lịch & Khám phá'],
      lessonId: lesson1.id,
    },
    {
      structure: 'Present Perfect (S + have/has + V3/ed)',
      meaning: 'Thì Hiện tại hoàn thành — diễn tả trải nghiệm, hành động bắt đầu trong quá khứ kéo dài đến hiện tại hoặc vừa mới xảy ra.',
      usage: 'Dùng khi nhấn mạnh kết quả ở hiện tại, kinh nghiệm sống (từng làm gì), hoặc hành động kéo dài từ quá khứ tới nay (dùng với for/since).',
      formation: '(+) S + have / has + V3/ed (Past Participle)\n(-) S + haven\'t / hasn\'t + V3/ed\n(?) Have / Has + S + V3/ed?',
      exceptions: 'Không dùng với mốc thời gian đã chấm dứt như yesterday, last year. Dấu hiệu: already, yet, just, ever, never, since, for, recently.',
      exampleEnglish: 'I have lived in this city for five years.',
      exampleVietnamese: 'Tôi đã sống ở thành phố này được năm năm rồi.',
      similarGrammar: 'Past Simple (S + V2/ed): dùng khi hành động đã kết thúc hẳn và có thời gian xác định.',
      notes: 'Phân biệt since (+ mốc thời gian: since 2021) và for (+ khoảng thời gian: for 3 years).',
      status: 'LEARNING',
      topicId: topicMap['Công việc & Sự nghiệp'],
      lessonId: lesson2.id,
    },
    {
      structure: 'Conditional Type 1 (If + S + V(s/es), S + will + V)',
      meaning: 'Câu điều kiện loại 1 — diễn tả giả thiết có thật, có khả năng cao xảy ra ở hiện tại hoặc tương lai.',
      usage: 'Dùng để đưa ra lời hứa, cảnh báo, dự đoán kết quả nếu một điều kiện cụ thể được đáp ứng.',
      formation: 'If + S + V(hiện tại đơn), S + will / can / should + V(nguyên mẫu)\nCó thể đảo vế chính lên trước (không cần dấu phẩy): S + will + V if + S + V(s/es)',
      exceptions: 'Không dùng "will" ngay trong mệnh đề If (viết "If it rains", không viết "If it will rain").',
      exampleEnglish: 'If you practice speaking every day, your English will improve quickly.',
      exampleVietnamese: 'Nếu bạn luyện nói mỗi ngày, tiếng Anh của bạn sẽ tiến bộ nhanh chóng.',
      similarGrammar: 'Conditional Type 2 (If + S + V2/ed, S + would + V): dùng cho giả thiết KHÔNG có thật hoặc khó xảy ra ở hiện tại.',
      notes: 'Có thể thay "If ... not" bằng "Unless" (Trừ khi).',
      status: 'LEARNING',
      topicId: topicMap['Học tập & Giáo dục'],
      lessonId: lesson2.id,
    },
    {
      structure: 'Used to + V(nguyên mẫu)',
      meaning: 'Đã từng làm gì (thói quen hoặc trạng thái trong quá khứ nhưng nay không còn nữa).',
      usage: 'Dùng để đối chiếu quá khứ với hiện tại — nhấn mạnh việc trước kia thường làm nhưng bây giờ đã thay đổi.',
      formation: '(+) S + used to + V(nguyên mẫu)\n(-) S + didn\'t use to + V(nguyên mẫu)\n(?) Did + S + use to + V(nguyên mẫu)?',
      exceptions: 'Trong câu phủ định và nghi vấn phải bỏ "d" thành "use to".',
      exampleEnglish: 'I used to be shy when speaking English, but now I feel much more confident.',
      exampleVietnamese: 'Trước đây tôi từng ngại khi nói tiếng Anh, nhưng giờ tôi thấy tự tin hơn nhiều.',
      similarGrammar: 'be/get used to + V-ing/N: mang nghĩa "quen với việc gì đó" (khác hoàn toàn với "used to + V" là "đã từng").',
      notes: 'Lỗi cực hay gặp trong đề thi TOEIC/IELTS là nhầm giữa "used to + V" và "be used to + V-ing".',
      status: 'NOT_LEARNED',
      topicId: topicMap['Công việc & Sự nghiệp'],
      lessonId: lesson2.id,
    },
  ];

  let grammarAdded = 0;
  for (const g of sampleGrammar) {
    const existing = await prisma.grammar.findFirst({
      where: { structure: g.structure },
    });
    if (!existing) {
      await prisma.grammar.create({ data: g });
      grammarAdded++;
    }
  }

  const today = new Date();
  const sampleDailyStats = [
    { words: 6, grammar: 1, reviews: 10, quizzes: 1 },
    { words: 9, grammar: 2, reviews: 14, quizzes: 1 },
    { words: 7, grammar: 1, reviews: 12, quizzes: 2 },
    { words: 11, grammar: 2, reviews: 18, quizzes: 1 },
    { words: 8, grammar: 1, reviews: 15, quizzes: 2 },
    { words: 12, grammar: 3, reviews: 20, quizzes: 2 },
    { words: 6, grammar: 2, reviews: 11, quizzes: 1 },
  ];

  for (let i = 6; i >= 0; i--) {
    const d = new Date(today);
    d.setDate(d.getDate() - i);
    const dateStr = d.toISOString().split('T')[0];
    const preset = sampleDailyStats[6 - i];
    await prisma.studyLog.upsert({
      where: { date: dateStr },
      update: {},
      create: {
        date: dateStr,
        wordsLearned: preset.words,
        grammarLearned: preset.grammar,
        reviewsCompleted: preset.reviews,
        quizzesCompleted: preset.quizzes,
      },
    });
  }

  return { vocabAdded, grammarAdded };
}
