import { NextRequest, NextResponse } from 'next/server';
import prisma from '@/lib/prisma';
import { GoogleGenAI } from '@google/genai';

export const dynamic = 'force-dynamic';

const GEMINI_MODEL = 'gemini-3.5-flash-lite';

const TRANSLATION_THEMES = [
  'sinh hoạt hằng ngày ở nhà và gia đình',
  'học tập trên lớp, thư viện, thi IELTS/TOEIC',
  'đi mua sắm, siêu thị, quán cà phê và ăn uống',
  'du lịch, cuối tuần, gặp gỡ bạn bè và giải trí',
  'công việc văn phòng, họp nhóm, kế hoạch tương lai và sức khỏe',
];

function cleanPlainText(value: unknown): string {
  return String(value ?? '')
    .replace(/<[^>]+>/g, '')
    .replace(/\*\*(.*?)\*\*/g, '$1')
    .trim();
}

function escapeRegExp(value: string): string {
  return value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

async function callGeminiJson<T>({
  apiKey,
  input,
  schema,
}: {
  apiKey: string;
  input: string;
  schema: Record<string, any>;
}): Promise<T | null> {
  const ai = new GoogleGenAI({ apiKey });
  for (let attempt = 0; attempt < 3; attempt++) {
    try {
      const interaction = await ai.interactions.create(
        {
          model: GEMINI_MODEL,
          store: false,
          input,
          response_format: {
            type: 'text',
            mime_type: 'application/json',
            schema,
          },
        },
        { maxRetries: 0, timeout: 25000 }
      );
      const text = interaction.output_text?.trim() || '';
      if (!text) return null;
      return JSON.parse(text) as T;
    } catch (err) {
      console.warn(`Lỗi gọi Gemini API (lần ${attempt + 1}/3):`, err);
      if (attempt < 2) {
        await new Promise((r) => setTimeout(r, 800 * (attempt + 1)));
      }
    }
  }
  return null;
}

// Curated high-frequency English grammar structures for rich distractor generation
const DEFAULT_GRAMMAR_POOL = [
  {
    structure: 'Present Simple (S + V(s/es))',
    meaning: 'Thì Hiện tại đơn — diễn tả thói quen, lịch trình hoặc sự thật hiển nhiên',
    exampleEnglish: 'She drinks green tea every morning.',
    exampleVietnamese: 'Cô ấy uống trà xanh mỗi sáng.',
    usage: 'Diễn tả hành động lặp lại theo thói quen hoặc sự thật hiển nhiên',
  },
  {
    structure: 'Present Continuous (S + am/is/are + V-ing)',
    meaning: 'Thì Hiện tại tiếp diễn — hành động đang diễn ra ngay lúc nói',
    exampleEnglish: 'They are discussing the new marketing plan right now.',
    exampleVietnamese: 'Họ đang thảo luận kế hoạch marketing mới ngay lúc này.',
    usage: 'Diễn tả hành động đang xảy ra tại thời điểm nói',
  },
  {
    structure: 'Past Simple (S + V2/ed)',
    meaning: 'Thì Quá khứ đơn — hành động đã kết thúc hoàn toàn trong quá khứ',
    exampleEnglish: 'We visited Da Nang with our friends last summer.',
    exampleVietnamese: 'Mùa hè năm ngoái chúng tôi đã đi thăm Đà Nẵng cùng bạn bè.',
    usage: 'Diễn tả sự việc đã xảy ra tại thời điểm xác định trong quá khứ',
  },
  {
    structure: 'Present Perfect (S + have/has + V3/ed)',
    meaning: 'Thì Hiện tại hoàn thành — trải nghiệm hoặc hành động kéo dài tới hiện tại',
    exampleEnglish: 'I have worked for this company since 2022.',
    exampleVietnamese: 'Tôi đã làm việc cho công ty này từ năm 2022.',
    usage: 'Nhấn mạnh kết quả ở hiện tại hoặc kinh nghiệm đã từng có',
  },
  {
    structure: 'Past Continuous (S + was/were + V-ing)',
    meaning: 'Thì Quá khứ tiếp diễn — hành động đang diễn ra tại một thời điểm trong quá khứ',
    exampleEnglish: 'I was reading a book when the phone rang.',
    exampleVietnamese: 'Tôi đang đọc sách thì điện thoại reo.',
    usage: 'Mô tả hành động đang diễn ra thì có hành động khác xen vào trong quá khứ',
  },
  {
    structure: 'Future with be going to (S + am/is/are + going to + V)',
    meaning: 'Tương lai gần — diễn tả dự định, kế hoạch đã chuẩn bị từ trước',
    exampleEnglish: 'We are going to launch the app next month.',
    exampleVietnamese: 'Chúng tôi dự định ra mắt ứng dụng vào tháng tới.',
    usage: 'Nói về kế hoạch có dự tính trước hoặc dự đoán có căn cứ',
  },
  {
    structure: 'Conditional Type 1 (If + S + V(s/es), S + will + V)',
    meaning: 'Câu điều kiện loại 1 — giả thiết có khả năng xảy ra ở hiện tại/tương lai',
    exampleEnglish: 'If it rains tomorrow, we will stay at home.',
    exampleVietnamese: 'Nếu ngày mai trời mưa, chúng tôi sẽ ở nhà.',
    usage: 'Diễn tả điều kiện có thật và kết quả có thể xảy ra',
  },
  {
    structure: 'Conditional Type 2 (If + S + V2/ed, S + would + V)',
    meaning: 'Câu điều kiện loại 2 — giả thiết không có thật ở hiện tại',
    exampleEnglish: 'If I had more free time, I would learn to play the piano.',
    exampleVietnamese: 'Nếu tôi có nhiều thời gian rảnh hơn, tôi sẽ học chơi đàn piano.',
    usage: 'Diễn tả tình huống giả định trái với thực tế hiện tại',
  },
  {
    structure: 'Passive Voice (S + be + V3/ed)',
    meaning: 'Câu bị động — nhấn mạnh đối tượng chịu tác động của hành động',
    exampleEnglish: 'English is spoken in many countries around the world.',
    exampleVietnamese: 'Tiếng Anh được nói ở nhiều quốc gia trên toàn thế giới.',
    usage: 'Dùng khi muốn nhấn mạnh hành động hoặc kết quả hơn là người thực hiện',
  },
  {
    structure: 'Used to + V(nguyên mẫu)',
    meaning: 'Đã từng làm gì (thói quen trong quá khứ nay không còn)',
    exampleEnglish: 'He used to live near the beach when he was a child.',
    exampleVietnamese: 'Anh ấy từng sống gần biển khi còn nhỏ.',
    usage: 'Đối chiếu thói quen hoặc trạng thái trong quá khứ với hiện tại',
  },
  {
    structure: 'Modal Verbs (must / should / might / can + V)',
    meaning: 'Động từ khuyết thiếu — diễn tả khả năng, lời khuyên hoặc nghĩa vụ',
    exampleEnglish: 'You should review your vocabulary before going to bed.',
    exampleVietnamese: 'Bạn nên ôn lại từ vựng trước khi đi ngủ.',
    usage: 'Bổ sung sắc thái khuyên bảo, bắt buộc, xin phép hoặc phỏng đoán',
  },
  {
    structure: 'Relative Clauses (who / which / that / where)',
    meaning: 'Mệnh đề quan hệ — bổ sung thông tin cho danh từ đứng trước',
    exampleEnglish: 'The teacher who helped me yesterday is very kind.',
    exampleVietnamese: 'Người giáo viên đã giúp tôi hôm qua rất tốt bụng.',
    usage: 'Nối hai câu và làm rõ nghĩa cho danh từ chỉ người, vật hoặc nơi chốn',
  },
  {
    structure: 'Gerund vs Infinitive (V-ing / to + V)',
    meaning: 'Danh động từ (V-ing) và Động từ nguyên mẫu có to (to-V)',
    exampleEnglish: 'She enjoys listening to podcasts while commuting.',
    exampleVietnamese: 'Cô ấy thích nghe podcast trong lúc đi làm.',
    usage: 'Dùng V-ing sau enjoy/avoid/suggest và to-V sau decide/want/plan',
  },
  {
    structure: 'Comparative & Superlative (more/-er ... than / the most/-est)',
    meaning: 'So sánh hơn và So sánh nhất với tính từ / trạng từ',
    exampleEnglish: 'This method is much more effective than the old one.',
    exampleVietnamese: 'Phương pháp này hiệu quả hơn nhiều so với phương pháp cũ.',
    usage: 'So sánh mức độ giữa hai hay nhiều đối tượng',
  },
  {
    structure: 'Although / Even though + Clause vs Despite + N/V-ing',
    meaning: 'Mặc dù... (diễn tả hai vế tương phản)',
    exampleEnglish: 'Although he was tired, he finished all his homework.',
    exampleVietnamese: 'Mặc dù mệt, anh ấy vẫn hoàn thành toàn bộ bài tập về nhà.',
    usage: 'Although đi với mệnh đề (S+V), còn Despite/In spite of đi với danh từ hoặc V-ing',
  },
  {
    structure: 'Would rather + V than + V',
    meaning: 'Thà làm gì hơn là làm gì (thể hiện sự ưu tiên)',
    exampleEnglish: 'I would rather stay home than go out in the rain.',
    exampleVietnamese: 'Tôi thà ở nhà còn hơn ra ngoài trời mưa.',
    usage: 'Diễn tả sở thích hoặc lựa chọn ưu tiên giữa hai hành động',
  },
];

// Rich dynamic English grammar fill-in-the-blank templates for offline fallback
const DYNAMIC_ENGLISH_TEMPLATES = [
  {
    base: 'buy',
    meaningVi: 'mua',
    correct: 'bought',
    distractors: ['buys', 'buying', 'have buy'],
    rule: 'Có dấu hiệu quá khứ "yesterday" nên chia thì Quá khứ đơn (V2 bất quy tắc của "buy" là "bought").',
    sentence: 'The jacket that I [ _____ ] at the mall yesterday fits me perfectly.',
    sentenceVi: 'Chiếc áo khoác tôi đã mua ở trung tâm thương mại hôm qua vừa vặn hoàn hảo.',
  },
  {
    base: 'study',
    meaningVi: 'học',
    correct: 'has studied',
    distractors: ['studied', 'is study', 'studies'],
    rule: 'Có "for three years" diễn tả hành động kéo dài từ quá khứ tới hiện tại nên dùng Hiện tại hoàn thành ("has studied").',
    sentence: 'Minh [ _____ ] English for three years and can now hold conversations easily.',
    sentenceVi: 'Minh đã học tiếng Anh được ba năm và giờ có thể trò chuyện dễ dàng.',
  },
  {
    base: 'rain',
    meaningVi: 'mưa',
    correct: 'rains',
    distractors: ['will rain', 'rained', 'raining'],
    rule: 'Câu điều kiện loại 1: mệnh đề If chia thì Hiện tại đơn ("rains"), không dùng "will" sau "if".',
    sentence: 'If it [ _____ ] heavily this evening, we will postpone the outdoor picnic.',
    sentenceVi: 'Nếu tối nay trời mưa to, chúng ta sẽ hoãn buổi dã ngoại ngoài trời.',
  },
  {
    base: 'speak',
    meaningVi: 'nói',
    correct: 'is spoken',
    distractors: ['speaks', 'speaking', 'was speak'],
    rule: 'Câu bị động thì Hiện tại đơn: S + is/are + V3/ed (V3 của "speak" là "spoken").',
    sentence: 'English [ _____ ] as an official language in more than fifty countries.',
    sentenceVi: 'Tiếng Anh được sử dụng như ngôn ngữ chính thức tại hơn năm mươi quốc gia.',
  },
  {
    base: 'finish',
    meaningVi: 'hoàn thành',
    correct: 'have finished',
    distractors: ['finished', 'finishing', 'am finish'],
    rule: 'Có trạng từ "already" nhấn mạnh kết quả ở hiện tại nên dùng Hiện tại hoàn thành ("have finished").',
    sentence: 'I [ _____ ] all my assignments already, so I can relax tonight.',
    sentenceVi: 'Tôi đã hoàn thành xong tất cả bài tập rồi nên tối nay có thể thư giãn.',
  },
  {
    base: 'go',
    meaningVi: 'đi',
    correct: 'went',
    distractors: ['go', 'gone', 'going'],
    rule: 'Có mốc thời gian quá khứ "last weekend" nên dùng Quá khứ đơn (V2 của "go" là "went").',
    sentence: 'Last weekend, my family [ _____ ] to Da Lat for a short vacation.',
    sentenceVi: 'Cuối tuần trước, gia đình tôi đã đi Đà Lạt nghỉ dưỡng ngắn ngày.',
  },
  {
    base: 'listen',
    meaningVi: 'nghe',
    correct: 'listening',
    distractors: ['to listen', 'listened', 'listen'],
    rule: 'Sau động từ "enjoy" luôn dùng Danh động từ (V-ing): enjoy + V-ing.',
    sentence: 'She really enjoys [ _____ ] to English podcasts on her way to work.',
    sentenceVi: 'Cô ấy rất thích nghe podcast tiếng Anh trên đường đi làm.',
  },
  {
    base: 'drink',
    meaningVi: 'uống',
    correct: 'used to drink',
    distractors: ['use to drink', 'am used to drink', 'using to drink'],
    rule: 'Cấu trúc "used to + V(nguyên mẫu)" diễn tả thói quen trong quá khứ nay không còn.',
    sentence: 'I [ _____ ] three cups of coffee a day, but now I prefer green tea.',
    sentenceVi: 'Trước đây tôi từng uống ba ly cà phê mỗi ngày, nhưng giờ tôi thích trà xanh hơn.',
  },
  {
    base: 'prepare',
    meaningVi: 'chuẩn bị',
    correct: 'am preparing',
    distractors: ['prepare', 'prepared', 'have prepare'],
    rule: 'Có dấu hiệu "at the moment" diễn tả hành động đang diễn ra ngay lúc nói nên dùng Hiện tại tiếp diễn.',
    sentence: 'Please keep quiet; I [ _____ ] for an important online interview at the moment.',
    sentenceVi: 'Xin giữ yên lặng; ngay lúc này tôi đang chuẩn bị cho một buổi phỏng vấn trực tuyến quan trọng.',
  },
  {
    base: 'know',
    meaningVi: 'biết',
    correct: 'knew',
    distractors: ['know', 'will know', 'knowing'],
    rule: 'Câu điều kiện loại 2 (giả thiết không có thật ở hiện tại): If + S + V2/ed ("knew"), S + would + V.',
    sentence: 'If I [ _____ ] his phone number, I would call him right away.',
    sentenceVi: 'Nếu tôi biết số điện thoại của anh ấy, tôi sẽ gọi ngay lập tức.',
  },
  {
    base: 'cook',
    meaningVi: 'nấu ăn',
    correct: 'was cooking',
    distractors: ['cooked', 'am cooking', 'cooks'],
    rule: 'Hành động đang diễn ra trong quá khứ ("was cooking") thì có hành động khác xen vào ("arrived").',
    sentence: 'My mother [ _____ ] dinner when our guests suddenly arrived.',
    sentenceVi: 'Mẹ tôi đang nấu bữa tối thì khách bất ngờ ghé đến.',
  },
  {
    base: 'write',
    meaningVi: 'viết',
    correct: 'written',
    distractors: ['wrote', 'writing', 'writes'],
    rule: 'Câu bị động thì Quá khứ đơn: was/were + V3/ed (V3 của "write" là "written").',
    sentence: 'This inspiring novel was [ _____ ] by a famous British author in 1997.',
    sentenceVi: 'Cuốn tiểu thuyết truyền cảm hứng này được viết bởi một tác giả người Anh nổi tiếng năm 1997.',
  },
];

/**
 * Generate fresh Vietnamese -> English translation exercises using Gemini AI.
 */
async function generateTranslationQuestions({
  apiKey,
  targetGrammars,
  count,
}: {
  apiKey: string;
  targetGrammars: any[];
  count: number;
}) {
  const grammarBrief = targetGrammars
    .map(
      (g, idx) =>
        `${idx + 1}. Cấu trúc: "${g.structure}" | Nghĩa: "${g.meaning}" | Cách dùng: "${
          g.usage || ''
        }" | Công thức: "${g.formation || ''}" | Ví dụ tham khảo (KHÔNG dùng lại câu này): "${
          g.exampleVietnamese
        }" -> "${g.exampleEnglish}"`
    )
    .join('\n');

  const shuffledThemes = TRANSLATION_THEMES.slice()
    .sort(() => Math.random() - 0.5)
    .slice(0, 3)
    .join('; ');
  const sessionSeed = `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;

  const prompt = `Bạn là giáo viên tiếng Anh giàu kinh nghiệm (chuyên luyện giao tiếp và IELTS/TOEIC cho người Việt).
Mã phiên luyện tập ngẫu nhiên: ${sessionSeed}
Nhiệm vụ: Tạo đúng ${count} câu bài tập luyện dịch Tiếng Việt → Tiếng Anh HOÀN TOÀN MỚI cho học viên.

Danh sách cấu trúc ngữ pháp mục tiêu:
${grammarBrief}

YÊU CẦU BẮT BUỘC:
1. Tạo ĐÚNG ${count} câu tiếng Việt tự nhiên, gần gũi đời sống, thuộc các bối cảnh khác nhau (gợi ý: ${shuffledThemes}).
2. TUYỆT ĐỐI KHÔNG chép lại hoặc chỉ sửa nhẹ các "Ví dụ tham khảo" ở trên. Mỗi câu phải dùng động từ, chủ ngữ, địa điểm hoặc hoàn cảnh khác nhau.
3. Mỗi câu tập trung luyện MỘT cấu trúc ngữ pháp cụ thể trong danh sách (phân bổ đều qua toàn bộ danh sách).
4. Trường "vietnamese" viết bằng Tiếng Việt tự nhiên, rõ nghĩa để người học dịch sang tiếng Anh.
5. Trường "grammarStructure" ghi chính xác tên cấu trúc trong danh sách mục tiêu (không thêm tiền tố "Cấu trúc:").
6. Trường "english" là 1 câu tiếng Anh tự nhiên, chuẩn ngữ pháp dùng cấu trúc đó, dịch chính xác ý nghĩa câu "vietnamese".
7. Trường "explanation" giải thích ngắn gọn bằng tiếng Việt: công thức chia thì/cấu trúc và từ vựng/collocation đáng chú ý.
8. Tuyệt đối chỉ trả về văn bản thuần, KHÔNG chèn thẻ HTML (như <b>, <i>) hay ký tự Markdown (**...**).`;

  const data = await callGeminiJson<{
    questions: {
      vietnamese: string;
      grammarStructure: string;
      grammarMeaning: string;
      english: string;
      explanation: string;
    }[];
  }>({
    apiKey,
    input: prompt,
    schema: {
      type: 'object',
      properties: {
        questions: {
          type: 'array',
          items: {
            type: 'object',
            properties: {
              vietnamese: { type: 'string' },
              grammarStructure: { type: 'string' },
              grammarMeaning: { type: 'string' },
              english: { type: 'string' },
              explanation: { type: 'string' },
            },
            required: ['vietnamese', 'grammarStructure', 'grammarMeaning', 'english', 'explanation'],
          },
        },
      },
      required: ['questions'],
    },
  });

  if (!data?.questions || !Array.isArray(data.questions) || data.questions.length === 0) {
    return null;
  }

  return data.questions.slice(0, count).map((item, idx) => {
    const rawStructure = cleanPlainText(item.grammarStructure)
      .replace(/^cấu\s*trúc\s*:\s*/i, '')
      .replace(/^["']|["']$/g, '')
      .trim();

    const matchedGrammar =
      targetGrammars.find((g) => {
        const gs = g.structure.trim().toLowerCase();
        const rs = rawStructure.toLowerCase();
        return gs === rs || rs.includes(gs) || gs.includes(rs);
      }) || targetGrammars[idx % targetGrammars.length];

    const structureLabel = matchedGrammar?.structure || rawStructure || 'Ngữ pháp';

    return {
      id: `q_${idx + 1}`,
      type: 9,
      typeName: 'Dịch Việt → Anh',
      question: cleanPlainText(item.vietnamese),
      instruction: 'Hãy dịch câu tiếng Việt sau sang tiếng Anh bằng cấu trúc đã học:',
      grammarStructure: structureLabel,
      grammarMeaning: cleanPlainText(item.grammarMeaning || matchedGrammar?.meaning || ''),
      correctAnswer: cleanPlainText(item.english),
      explanation: cleanPlainText(item.explanation),
      relatedVocabOrGrammar: matchedGrammar?.structure || structureLabel,
    };
  });
}

/**
 * Evaluate free-form English translations in batch with Gemini AI.
 */
async function gradeTranslationAnswers({
  apiKey,
  items,
}: {
  apiKey: string;
  items: {
    id: string;
    vietnamese: string;
    grammarStructure: string;
    referenceEnglish: string;
    userEnglish: string;
  }[];
}) {
  if (items.length === 0) return null;

  const itemList = items
    .map(
      (it, idx) =>
        `${idx + 1}. [id=${it.id}] Câu Việt: "${it.vietnamese}" | Ngữ pháp yêu cầu: "${it.grammarStructure}" | Câu tham khảo: "${it.referenceEnglish}" | Học viên viết: "${it.userEnglish}"`
    )
    .join('\n');

  const prompt = `Bạn là giáo viên tiếng Anh đang chấm bài tập dịch Việt → Anh cho học viên.

Danh sách câu cần chấm:
${itemList}

TIÊU CHÍ CHẤM ĐIỂM CÔNG BẰNG:
1. "isCorrect" = true nếu câu của học viên:
   - Truyền đạt đúng ý nghĩa câu tiếng Việt (CHẤP NHẬN từ đồng nghĩa tự nhiên, dạng viết tắt như I'm/I am, don't/do not, Anh-Mỹ hoặc Anh-Anh, trật tự trạng ngữ linh hoạt).
   - Áp dụng đúng cấu trúc ngữ pháp mục tiêu và chia động từ chuẩn (bỏ qua lỗi viết hoa đầu câu hoặc dấu chấm cuối câu nhỏ).
2. "isCorrect" = false nếu:
   - Sai cấu trúc ngữ pháp mục tiêu, chia sai thì/chủ ngữ-động từ (subject-verb agreement), sai mạo từ/giới từ làm câu sai ngữ pháp rõ rệt, thiếu ý chính hoặc dịch sai nghĩa.
3. "feedback": Nhận xét ngắn gọn, rõ ràng, khích lệ bằng tiếng Việt (nêu điểm đúng và chỉ rõ chỗ cần sửa về thì/từ vựng/giới từ nếu có).
4. "correctedEnglish": Nếu học viên sai hoặc diễn đạt chưa tự nhiên, viết câu tiếng Anh đã sửa sát với ý học viên nhất; nếu đã đúng hoàn toàn, viết chính câu hay/tự nhiên nhất.`;

  const data = await callGeminiJson<{
    results: {
      id: string;
      isCorrect: boolean;
      feedback: string;
      correctedEnglish: string;
    }[];
  }>({
    apiKey,
    input: prompt,
    schema: {
      type: 'object',
      properties: {
        results: {
          type: 'array',
          items: {
            type: 'object',
            properties: {
              id: { type: 'string' },
              isCorrect: { type: 'boolean' },
              feedback: { type: 'string' },
              correctedEnglish: { type: 'string' },
            },
            required: ['id', 'isCorrect', 'feedback', 'correctedEnglish'],
          },
        },
      },
      required: ['results'],
    },
  });

  if (!data?.results || !Array.isArray(data.results)) return null;

  const map: Record<string, { isCorrect: boolean; feedback: string; correctedEnglish: string }> = {};
  for (const r of data.results) {
    if (r?.id) {
      map[r.id] = {
        isCorrect: Boolean(r.isCorrect),
        feedback: cleanPlainText(r.feedback),
        correctedEnglish: cleanPlainText(r.correctedEnglish),
      };
    }
  }
  return map;
}

/**
 * Call Google Gemini AI to generate dynamic IELTS/TOEIC-style English grammar multiple-choice questions.
 */
async function generateGeminiAIQuestions({
  apiKey,
  targetGrammars,
  count,
}: {
  apiKey: string;
  targetGrammars: any[];
  count: number;
}) {
  const grammarBrief = targetGrammars
    .map(
      (g, idx) =>
        `${idx + 1}. Cấu trúc: "${g.structure}" - Ý nghĩa: "${g.meaning}" - Cách dùng: "${
          g.usage || ''
        }" - Công thức: "${g.formation || ''}" - Ví dụ: "${g.exampleEnglish}" (${
          g.exampleVietnamese
        })`
    )
    .join('\n');

  const prompt = `Bạn là chuyên gia giáo dục và khảo thí tiếng Anh IELTS / TOEIC cao cấp.
Nhiệm vụ: Hãy tạo ra đúng ${count} câu hỏi trắc nghiệm kiểm tra ngữ pháp tiếng Anh chất lượng cao cho người học Việt Nam.

Danh sách ngữ pháp trọng tâm:
${grammarBrief}

YÊU CẦU NGHIÊM NGẶT:
1. MỖI CÂU HỎI TRONG ${count} CÂU PHẢI HOÀN TOÀN KHÁC NHAU VỀ NGỮ CẢNH, ĐỘNG TỪ VÀ CHỦ ĐỀ.
2. Tận dụng đa dạng chủ đề cuộc sống tự nhiên: công việc, trường học, gia đình, du lịch, ăn uống, công nghệ, sức khỏe...
3. Các dạng câu hỏi phong phú (type 6, 7 hoặc 8):
   - Dạng 7: Điền dạng đúng của động từ / cấu trúc vào chỗ trống [ _____ ] trong câu tiếng Anh.
   - Dạng 6: Cho câu hoặc ý nghĩa, chọn cấu trúc ngữ pháp phù hợp.
   - Dạng 8: Chọn câu tiếng Anh sử dụng đúng ngữ pháp nhất trong 4 phương án.
4. Mỗi câu hỏi gồm đủ 4 phương án trắc nghiệm độc lập, trong đó chỉ có đúng 1 phương án đúng khớp chính xác một phần tử trong "options".
5. Giải thích (explanation) chi tiết bằng tiếng Việt.`;

  const data = await callGeminiJson<{
    questions: {
      type: number;
      typeName: string;
      question: string;
      instruction: string;
      options: string[];
      correctAnswer: string;
      explanation: string;
      relatedVocabOrGrammar: string;
    }[];
  }>({
    apiKey,
    input: prompt,
    schema: {
      type: 'object',
      properties: {
        questions: {
          type: 'array',
          items: {
            type: 'object',
            properties: {
              type: { type: 'integer' },
              typeName: { type: 'string' },
              question: { type: 'string' },
              instruction: { type: 'string' },
              options: { type: 'array', items: { type: 'string' } },
              correctAnswer: { type: 'string' },
              explanation: { type: 'string' },
              relatedVocabOrGrammar: { type: 'string' },
            },
            required: [
              'type',
              'typeName',
              'question',
              'instruction',
              'options',
              'correctAnswer',
              'explanation',
              'relatedVocabOrGrammar',
            ],
          },
        },
      },
      required: ['questions'],
    },
  });

  if (!data?.questions || !Array.isArray(data.questions) || data.questions.length === 0) {
    return null;
  }

  return data.questions.slice(0, count).map((q, idx) => ({
    id: `q_${idx + 1}`,
    ...q,
  }));
}

export async function GET(request: NextRequest) {
  try {
    const { searchParams } = new URL(request.url);
    const typeParam = searchParams.get('type') || 'all';
    const countParam = parseInt(searchParams.get('count') || '10', 10);
    const topicId = searchParams.get('topicId');
    const lessonId = searchParams.get('lessonId');

    const vocabWhere: any = {};
    const grammarWhere: any = {};

    if (topicId && topicId !== 'all') {
      vocabWhere.topicId = topicId;
    }
    if (lessonId && lessonId !== 'all') {
      grammarWhere.lessonId = lessonId;
    }

    const [targetVocabs, targetGrammars, globalVocabs, globalGrammars, userSetting] =
      await Promise.all([
        prisma.vocabulary.findMany({ where: vocabWhere }),
        prisma.grammar.findMany({ where: grammarWhere }),
        prisma.vocabulary.findMany({ take: 60, orderBy: { createdAt: 'desc' } }),
        prisma.grammar.findMany({ take: 60, orderBy: { createdAt: 'desc' } }),
        prisma.userSetting.findUnique({ where: { id: 'default-user' } }),
      ]);

    if (typeParam === 'vocab') {
      if (targetVocabs.length === 0) {
        return NextResponse.json(
          { error: 'Chủ đề này hiện chưa có từ vựng nào để tạo bài ôn luyện từ vựng.' },
          { status: 400 }
        );
      }
    } else if (typeParam === 'grammar' || typeParam === 'grammar-translate') {
      if (targetGrammars.length === 0) {
        return NextResponse.json(
          { error: 'Bài học này hiện chưa có cấu trúc ngữ pháp nào để tạo bài ôn luyện ngữ pháp.' },
          { status: 400 }
        );
      }
    } else if (targetVocabs.length === 0 && targetGrammars.length === 0) {
      return NextResponse.json(
        { error: 'Chưa có đủ từ vựng và ngữ pháp để tạo đề thi tổng hợp.' },
        { status: 400 }
      );
    }

    const questionCount =
      typeParam === 'all' ? 40 : Math.min(Math.max(countParam, 1), 50);

    const shuffle = <T>(array: T[]): T[] => array.slice().sort(() => Math.random() - 0.5);

    const getGrammarMeaningDistractors = (correct: string): string[] => {
      const pool = [
        ...targetGrammars.map((g) => g.meaning),
        ...globalGrammars.map((g) => g.meaning),
        ...DEFAULT_GRAMMAR_POOL.map((g) => g.meaning),
      ].filter((m) => m && m.trim().toLowerCase() !== correct.trim().toLowerCase());
      return shuffle(Array.from(new Set(pool))).slice(0, 3);
    };

    const getGrammarStructureDistractors = (correct: string): string[] => {
      const pool = [
        ...targetGrammars.map((g) => g.structure),
        ...globalGrammars.map((g) => g.structure),
        ...DEFAULT_GRAMMAR_POOL.map((g) => g.structure),
      ].filter((s) => s && s.trim().toLowerCase() !== correct.trim().toLowerCase());
      return shuffle(Array.from(new Set(pool))).slice(0, 3);
    };

    const getGrammarExampleDistractors = (correct: string): string[] => {
      const pool = [
        ...targetGrammars.map((g) => g.exampleEnglish),
        ...globalGrammars.map((g) => g.exampleEnglish),
        ...DEFAULT_GRAMMAR_POOL.map((g) => g.exampleEnglish),
      ].filter((e) => e && e.trim().toLowerCase() !== correct.trim().toLowerCase());
      return shuffle(Array.from(new Set(pool))).slice(0, 3);
    };

    const getVocabDistractors = (correct: string, isEnglish: boolean): string[] => {
      const pool = isEnglish
        ? [...targetVocabs.map((v) => v.english), ...globalVocabs.map((v) => v.english)]
        : [...targetVocabs.map((v) => v.vietnamese), ...globalVocabs.map((v) => v.vietnamese)];
      const filtered = pool.filter(
        (item) => item && item.trim().toLowerCase() !== correct.trim().toLowerCase()
      );
      return shuffle(Array.from(new Set(filtered))).slice(0, 3);
    };

    const shuffledEnglishTemplates = shuffle(DYNAMIC_ENGLISH_TEMPLATES);

    // Generator 1: Câu hỏi từ vựng (Dạng 1 - 5)
    const buildVocabQuestion = (vocabItem: any, idx: number) => {
      const vType = (idx % 5) + 1;
      if (vType === 1) {
        const distractors = getVocabDistractors(vocabItem.vietnamese, false);
        const options = shuffle([vocabItem.vietnamese, ...distractors]);
        return {
          id: `q_${idx + 1}`,
          type: 1,
          typeName: 'Tiếng Anh → Chọn nghĩa tiếng Việt',
          question: vocabItem.english,
          instruction: 'Chọn nghĩa tiếng Việt chính xác của từ tiếng Anh trên:',
          options,
          correctAnswer: vocabItem.vietnamese,
          explanation: `"${vocabItem.english}"${vocabItem.phonetic ? ` (${vocabItem.phonetic})` : ''} (${vocabItem.partOfSpeech}) nghĩa là "${vocabItem.vietnamese}".`,
          relatedVocabOrGrammar: vocabItem.english,
        };
      } else if (vType === 2) {
        const distractors = getVocabDistractors(vocabItem.english, true);
        const options = shuffle([vocabItem.english, ...distractors]);
        return {
          id: `q_${idx + 1}`,
          type: 2,
          typeName: 'Tiếng Việt → Chọn từ tiếng Anh',
          question: vocabItem.vietnamese,
          instruction: 'Chọn từ tiếng Anh tương ứng với nghĩa trên:',
          options,
          correctAnswer: vocabItem.english,
          explanation: `Nghĩa "${vocabItem.vietnamese}" trong tiếng Anh là "${vocabItem.english}"${vocabItem.phonetic ? ` (${vocabItem.phonetic})` : ''}.`,
          relatedVocabOrGrammar: vocabItem.english,
        };
      } else if (vType === 3) {
        let maskedSentence = `[ _____ ] (Nghĩa: ${vocabItem.vietnamese})`;
        if (vocabItem.exampleEnglish) {
          const regex = new RegExp(escapeRegExp(vocabItem.english), 'i');
          if (regex.test(vocabItem.exampleEnglish)) {
            maskedSentence = vocabItem.exampleEnglish.replace(regex, '[ _____ ]');
          }
        }
        const distractors = getVocabDistractors(vocabItem.english, true);
        const options = shuffle([vocabItem.english, ...distractors]);
        return {
          id: `q_${idx + 1}`,
          type: 3,
          typeName: 'Điền từ còn thiếu vào câu',
          question: maskedSentence,
          instruction: `Nghĩa câu: "${vocabItem.exampleVietnamese || vocabItem.vietnamese}". Điền từ thích hợp vào chỗ trống:`,
          options,
          correctAnswer: vocabItem.english,
          explanation: `Từ cần điền là "${vocabItem.english}".${vocabItem.exampleEnglish ? ` Câu hoàn chỉnh: ${vocabItem.exampleEnglish}` : ''}`,
          relatedVocabOrGrammar: vocabItem.english,
        };
      } else if (vType === 4) {
        return {
          id: `q_${idx + 1}`,
          type: 4,
          typeName: 'Viết nghĩa tiếng Việt (Tự gõ)',
          question: vocabItem.english,
          instruction: `Hãy tự gõ nghĩa tiếng Việt của từ "${vocabItem.english}" (${vocabItem.partOfSpeech}):`,
          correctAnswer: vocabItem.vietnamese,
          explanation: `Từ "${vocabItem.english}"${vocabItem.phonetic ? ` (${vocabItem.phonetic})` : ''} có nghĩa là: "${vocabItem.vietnamese}".`,
          relatedVocabOrGrammar: vocabItem.english,
        };
      } else {
        return {
          id: `q_${idx + 1}`,
          type: 5,
          typeName: 'Nhìn nghĩa Việt & Gõ từ tiếng Anh',
          question: vocabItem.vietnamese,
          instruction: `Hãy gõ từ tiếng Anh tương ứng với nghĩa "${vocabItem.vietnamese}" (${vocabItem.partOfSpeech}):`,
          correctAnswer: vocabItem.english,
          explanation: `Đáp án chính xác là: "${vocabItem.english}"${vocabItem.phonetic ? ` (${vocabItem.phonetic})` : ''}.`,
          relatedVocabOrGrammar: vocabItem.english,
        };
      }
    };

    // Generator 2: Câu hỏi ngữ pháp (Dạng 6 - 8)
    const buildGrammarQuestion = (grammarItem: any, idx: number) => {
      const tpl = shuffledEnglishTemplates[idx % shuffledEnglishTemplates.length];
      const subType = idx % 5;

      if (subType === 0) {
        const options = shuffle([tpl.correct, ...tpl.distractors]);
        return {
          id: `q_${idx + 1}`,
          type: 7,
          typeName: 'Điền dạng đúng ngữ pháp vào câu',
          question: tpl.sentence,
          instruction: `Nghĩa câu: "${tpl.sentenceVi}". Hãy chọn dạng đúng của động từ "${tpl.base}" (${tpl.meaningVi}):`,
          options,
          correctAnswer: tpl.correct,
          explanation: `Đáp án đúng là "${tpl.correct}". ${tpl.rule} Câu hoàn chỉnh: ${tpl.sentence.replace('[ _____ ]', tpl.correct)}`,
          relatedVocabOrGrammar: grammarItem.structure,
        };
      } else if (subType === 1) {
        const distractors = getGrammarMeaningDistractors(grammarItem.meaning);
        const options = shuffle([grammarItem.meaning, ...distractors]);
        return {
          id: `q_${idx + 1}`,
          type: 6,
          typeName: 'Trắc nghiệm nhận biết ngữ pháp',
          question: `Cấu trúc: ${grammarItem.structure}`,
          instruction: 'Chọn ý nghĩa và công dụng đúng của cấu trúc ngữ pháp trên:',
          options,
          correctAnswer: grammarItem.meaning,
          explanation: `Ngữ pháp "${grammarItem.structure}": ${grammarItem.meaning}. ${
            grammarItem.usage ? `Cách dùng: ${grammarItem.usage}. ` : ''
          }${grammarItem.formation ? `Công thức: ${grammarItem.formation}.` : ''}`,
          relatedVocabOrGrammar: grammarItem.structure,
        };
      } else if (subType === 2) {
        const correctSentence = tpl.sentence.replace('[ _____ ]', tpl.correct);
        const distractors = getGrammarExampleDistractors(correctSentence);
        const options = shuffle([correctSentence, ...distractors]);
        return {
          id: `q_${idx + 1}`,
          type: 8,
          typeName: 'Chọn câu sử dụng ngữ pháp đúng',
          question: `Nghĩa cần diễn đạt: "${tpl.sentenceVi}"`,
          instruction: 'Chọn câu tiếng Anh diễn đạt chính xác ý nghĩa và ngữ pháp trên:',
          options,
          correctAnswer: correctSentence,
          explanation: `Câu đúng là: "${correctSentence}". ${tpl.rule}`,
          relatedVocabOrGrammar: grammarItem.structure,
        };
      } else if (subType === 3) {
        const distractors = getGrammarStructureDistractors(grammarItem.structure);
        const options = shuffle([grammarItem.structure, ...distractors]);
        return {
          id: `q_${idx + 1}`,
          type: 6,
          typeName: 'Ý nghĩa → Chọn cấu trúc ngữ pháp',
          question: `Ý nghĩa: "${grammarItem.meaning}"`,
          instruction: 'Chọn cấu trúc ngữ pháp tiếng Anh biểu thị ý nghĩa trên:',
          options,
          correctAnswer: grammarItem.structure,
          explanation: `Cấu trúc mang ý nghĩa "${grammarItem.meaning}" là "${grammarItem.structure}". Ví dụ: ${grammarItem.exampleEnglish} (${grammarItem.exampleVietnamese})`,
          relatedVocabOrGrammar: grammarItem.structure,
        };
      } else {
        const distractors = getGrammarStructureDistractors(grammarItem.structure);
        const options = shuffle([grammarItem.structure, ...distractors]);
        return {
          id: `q_${idx + 1}`,
          type: 7,
          typeName: 'Nhận diện cấu trúc trong câu ví dụ',
          question: `Ví dụ: ${grammarItem.exampleEnglish}`,
          instruction: `Câu trên biểu đạt ý nghĩa: "${grammarItem.exampleVietnamese}". Ngữ pháp trọng tâm là:`,
          options,
          correctAnswer: grammarItem.structure,
          explanation: `Cấu trúc được sử dụng trong câu là "${grammarItem.structure}". Ý nghĩa: ${grammarItem.meaning}.`,
          relatedVocabOrGrammar: grammarItem.structure,
        };
      }
    };

    const geminiKey = process.env.GEMINI_API_KEY || userSetting?.geminiApiKey;

    // CASE 1: ÔN LUYỆN TỪ VỰNG
    if (typeParam === 'vocab' || ['1', '2', '3', '4', '5'].includes(typeParam)) {
      const vocabQuestions: any[] = [];
      const shuffledVocabs = shuffle(targetVocabs);
      for (let i = 0; i < questionCount; i++) {
        const targetVocab = shuffledVocabs[i % shuffledVocabs.length];
        vocabQuestions.push(buildVocabQuestion(targetVocab, i));
      }

      return NextResponse.json({
        title: `Bài ôn luyện Từ vựng (${vocabQuestions.length} câu)`,
        total: vocabQuestions.length,
        isAIGenerated: false,
        questions: shuffle(vocabQuestions).map((q, idx) => ({ ...q, id: `q_${idx + 1}` })),
      });
    }

    // CASE 2: ÔN LUYỆN NGỮ PHÁP - DỊCH VIỆT → ANH
    if (typeParam === 'grammar' || typeParam === 'grammar-translate') {
      if (targetGrammars.length === 0) {
        return NextResponse.json(
          { error: 'Bài học này hiện chưa có cấu trúc ngữ pháp nào để luyện tập.' },
          { status: 400 }
        );
      }

      if (geminiKey) {
        const translationQuestions = await generateTranslationQuestions({
          apiKey: geminiKey,
          targetGrammars,
          count: questionCount,
        });

        if (translationQuestions && translationQuestions.length > 0) {
          return NextResponse.json({
            title: `Ôn luyện Ngữ pháp · Dịch Việt → Anh AI (${translationQuestions.length} câu)`,
            total: translationQuestions.length,
            isAIGenerated: true,
            questions: translationQuestions.map((q: any, idx: number) => ({ ...q, id: `q_${idx + 1}` })),
          });
        }
      }

      const shuffledGrammars = shuffle(targetGrammars);
      const fallbackQuestions = Array.from(
        { length: Math.min(questionCount, Math.max(targetGrammars.length, 1)) },
        (_, idx) => {
          const g = shuffledGrammars[idx % shuffledGrammars.length];
          return {
            id: `q_${idx + 1}`,
            type: 9,
            typeName: 'Dịch Việt → Anh',
            question:
              g.exampleVietnamese ||
              `Hãy viết một câu ví dụ bằng tiếng Anh với cấu trúc ${g.structure}`,
            instruction: 'Hãy dịch câu tiếng Việt sau sang tiếng Anh bằng cấu trúc đã học:',
            grammarStructure: g.structure,
            grammarMeaning: g.meaning,
            correctAnswer: g.exampleEnglish || '',
            explanation: `Cấu trúc "${g.structure}": ${g.meaning}. ${
              g.usage ? `Cách dùng: ${g.usage}. ` : ''
            }${g.formation ? `Công thức: ${g.formation}` : ''}`,
            relatedVocabOrGrammar: g.structure,
          };
        }
      );

      return NextResponse.json({
        title: `Ôn luyện Ngữ pháp · Dịch Việt → Anh (${fallbackQuestions.length} câu)`,
        total: fallbackQuestions.length,
        isAIGenerated: false,
        questions: fallbackQuestions,
      });
    }

    // CASE 2C: NGỮ PHÁP TRẮC NGHIỆM (dạng 6-8)
    if (['6', '7', '8'].includes(typeParam)) {
      if (geminiKey && targetGrammars.length > 0) {
        const aiQuestions = await generateGeminiAIQuestions({
          apiKey: geminiKey,
          targetGrammars,
          count: questionCount,
        });

        if (aiQuestions && aiQuestions.length >= questionCount) {
          return NextResponse.json({
            title: `Bài ôn luyện Ngữ pháp AI (${aiQuestions.length} câu)`,
            total: aiQuestions.length,
            isAIGenerated: true,
            questions: aiQuestions.map((q, idx) => ({ ...q, id: `q_${idx + 1}` })),
          });
        }
      }

      const grammarQuestions: any[] = [];
      for (let i = 0; i < questionCount; i++) {
        const targetGrammar = targetGrammars[i % targetGrammars.length];
        grammarQuestions.push(buildGrammarQuestion(targetGrammar, i));
      }

      return NextResponse.json({
        title: `Bài ôn luyện Ngữ pháp (${grammarQuestions.length} câu)`,
        total: grammarQuestions.length,
        isAIGenerated: false,
        questions: shuffle(grammarQuestions).map((q, idx) => ({ ...q, id: `q_${idx + 1}` })),
      });
    }

    // CASE 3: ĐỀ THI TỔNG HỢP TOÀN DIỆN (40 CÂU)
    const total40 = 40;
    let vocabTargetCount = 20;
    let grammarTargetCount = 20;

    if (targetVocabs.length === 0) {
      vocabTargetCount = 0;
      grammarTargetCount = total40;
    } else if (targetGrammars.length === 0) {
      vocabTargetCount = total40;
      grammarTargetCount = 0;
    }

    let allGrammarQuestions: any[] = [];
    let isAI = false;

    if (grammarTargetCount > 0 && targetGrammars.length > 0) {
      if (geminiKey) {
        const aiQ = await generateGeminiAIQuestions({
          apiKey: geminiKey,
          targetGrammars,
          count: grammarTargetCount,
        });
        if (aiQ && aiQ.length >= grammarTargetCount) {
          allGrammarQuestions = aiQ;
          isAI = true;
        }
      }

      if (allGrammarQuestions.length === 0) {
        for (let i = 0; i < grammarTargetCount; i++) {
          const targetGrammar = targetGrammars[i % targetGrammars.length];
          allGrammarQuestions.push(buildGrammarQuestion(targetGrammar, i));
        }
      }
    }

    const allVocabQuestions: any[] = [];
    if (vocabTargetCount > 0 && targetVocabs.length > 0) {
      const shuffledVocabs = shuffle(targetVocabs);
      for (let i = 0; i < vocabTargetCount; i++) {
        const targetVocab = shuffledVocabs[i % shuffledVocabs.length];
        allVocabQuestions.push(buildVocabQuestion(targetVocab, i));
      }
    }

    const combinedQuestions = shuffle([...allVocabQuestions, ...allGrammarQuestions]);
    const finalQuestions = combinedQuestions
      .slice(0, total40)
      .map((q, idx) => ({ ...q, id: `q_${idx + 1}` }));

    return NextResponse.json({
      title: 'Đề thi tổng hợp toàn diện (40 câu hoàn chỉnh)',
      total: finalQuestions.length,
      isAIGenerated: isAI,
      questions: finalQuestions,
    });
  } catch (error) {
    console.error('Lỗi tạo bài kiểm tra:', error);
    return NextResponse.json({ error: 'Không thể tạo bài kiểm tra' }, { status: 500 });
  }
}

export async function POST(request: NextRequest) {
  try {
    const body = await request.json();
    const { quizType, title, questions, userAnswers } = body;

    if (!Array.isArray(questions) || !userAnswers) {
      return NextResponse.json({ error: 'Dữ liệu kiểm tra không hợp lệ' }, { status: 400 });
    }

    // Batch AI grading for Type 9 (Vietnamese -> English translation)
    const nonEmptyType9Items = questions
      .filter((q: any) => q.type === 9 && String(userAnswers[q.id] || '').trim().length > 0)
      .map((q: any) => ({
        id: String(q.id),
        vietnamese: String(q.question || ''),
        grammarStructure: String(q.grammarStructure || q.relatedVocabOrGrammar || ''),
        referenceEnglish: String(q.correctAnswer || ''),
        userEnglish: String(userAnswers[q.id] || '').trim(),
      }));

    let aiGrades: Record<string, { isCorrect: boolean; feedback: string; correctedEnglish: string }> | null = null;
    if (nonEmptyType9Items.length > 0) {
      const userSetting = await prisma.userSetting.findUnique({ where: { id: 'default-user' } });
      const geminiKey = process.env.GEMINI_API_KEY || userSetting?.geminiApiKey;
      if (geminiKey) {
        aiGrades = await gradeTranslationAnswers({
          apiKey: geminiKey,
          items: nonEmptyType9Items,
        });
      }
    }

    let correctCount = 0;
    const evaluatedQuestions = questions.map((q: any) => {
      const userAns = String(userAnswers[q.id] || '').trim();
      const correctAns = String(q.correctAnswer || '').trim();

      let isCorrect = false;
      let aiFeedback: string | undefined;
      let correctedAnswer: string | undefined;

      if (q.type === 4 || q.type === 5) {
        const cleanUser = userAns.toLowerCase().replace(/[\,\.\;\:\!\?]/g, '').replace(/\s+/g, ' ').trim();
        const cleanCorrect = correctAns.toLowerCase().replace(/[\,\.\;\:\!\?]/g, '').replace(/\s+/g, ' ').trim();
        isCorrect = Boolean(
          cleanUser &&
            (cleanUser === cleanCorrect ||
              (cleanUser.length >= 2 && cleanCorrect.includes(cleanUser)) ||
              (cleanCorrect.length >= 2 && cleanUser.includes(cleanCorrect)))
        );
      } else if (q.type === 9) {
        if (!userAns) {
          isCorrect = false;
          aiFeedback = 'Bạn chưa nhập câu trả lời tiếng Anh.';
        } else if (aiGrades?.[q.id]) {
          isCorrect = Boolean(aiGrades[q.id].isCorrect);
          aiFeedback = aiGrades[q.id].feedback;
          correctedAnswer = aiGrades[q.id].correctedEnglish;
        } else {
          const cleanUser = userAns.replace(/[\.\,\!\?\~]/g, '').replace(/\s+/g, ' ').trim().toLowerCase();
          const cleanCorrect = correctAns.replace(/[\.\,\!\?\~]/g, '').replace(/\s+/g, ' ').trim().toLowerCase();
          const hasEnglishLetters = /[a-z]/i.test(cleanUser);
          isCorrect = Boolean(hasEnglishLetters && cleanCorrect && cleanUser === cleanCorrect);
          aiFeedback = isCorrect
            ? 'Chính xác!'
            : 'Chấm cơ bản theo so khớp trực tiếp (chưa cấu hình Gemini API Key hoặc AI tạm không phản hồi). Hãy đối chiếu câu của bạn với câu gợi ý bên dưới.';
        }
      } else {
        isCorrect = userAns.toLowerCase() === correctAns.toLowerCase();
      }

      if (isCorrect) correctCount++;

      return {
        ...q,
        userAnswer: userAns,
        isCorrect,
        ...(aiFeedback ? { aiFeedback } : {}),
        ...(correctedAnswer ? { correctedAnswer } : {}),
      };
    });

    const totalQuestions = questions.length;
    const wrongCount = totalQuestions - correctCount;
    const score = totalQuestions > 0 ? Math.round((correctCount / totalQuestions) * 100) : 0;

    const quizHistory = await prisma.quizHistory.create({
      data: {
        quizType: String(quizType || 'MIXED'),
        title: title || 'Bài kiểm tra tiếng Anh',
        score,
        totalQuestions,
        correctCount,
        wrongCount,
        details: JSON.stringify(evaluatedQuestions),
      },
    });

    const todayStr = new Date().toISOString().split('T')[0];
    await prisma.studyLog.upsert({
      where: { date: todayStr },
      update: { quizzesCompleted: { increment: 1 } },
      create: { date: todayStr, quizzesCompleted: 1 },
    });

    return NextResponse.json({
      id: quizHistory.id,
      score,
      totalQuestions,
      correctCount,
      wrongCount,
      details: evaluatedQuestions,
      completedAt: quizHistory.completedAt,
    });
  } catch (error) {
    console.error('Lỗi nộp bài kiểm tra:', error);
    return NextResponse.json({ error: 'Không thể lưu kết quả kiểm tra' }, { status: 500 });
  }
}
