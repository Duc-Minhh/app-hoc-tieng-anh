import { NextRequest, NextResponse } from 'next/server';
import prisma from '@/lib/prisma';
import { buildDuplicateConflictResponse, findVocabDuplicates } from '@/lib/duplicate-check';

export const dynamic = 'force-dynamic';

export async function GET(request: NextRequest) {
  try {
    const { searchParams } = new URL(request.url);
    const checkDuplicate = searchParams.get('checkDuplicate');
    if (checkDuplicate !== null) {
      const vietnamese = searchParams.get('vietnamese') || undefined;
      const topicId = searchParams.get('topicId');
      const excludeId = searchParams.get('excludeId') || undefined;
      const duplicates = await findVocabDuplicates(checkDuplicate, vietnamese, topicId, excludeId);
      return NextResponse.json({ duplicates });
    }

    const search = searchParams.get('search') || '';
    const topicId = searchParams.get('topicId') || '';
    const lessonId = searchParams.get('lessonId') || '';
    const partOfSpeech = searchParams.get('partOfSpeech') || '';
    const status = searchParams.get('status') || '';
    const sort = searchParams.get('sort') || 'date_desc';
    const page = parseInt(searchParams.get('page') || '1', 10);
    const limit = parseInt(searchParams.get('limit') || '20', 10);
    const skip = (page - 1) * limit;

    const where: any = {};

    if (search.trim()) {
      const q = search.trim();
      where.OR = [
        { english: { contains: q, mode: 'insensitive' } },
        { vietnamese: { contains: q, mode: 'insensitive' } },
        { phonetic: { contains: q, mode: 'insensitive' } },
        { exampleEnglish: { contains: q, mode: 'insensitive' } },
      ];
    }

    if (topicId && topicId !== 'all') {
      where.topicId = topicId;
    }

    if (lessonId && lessonId !== 'all') {
      where.lessonId = lessonId;
    }

    if (partOfSpeech && partOfSpeech !== 'all') {
      where.partOfSpeech = partOfSpeech;
    }

    if (status && status !== 'all') {
      where.status = status;
    }

    let orderBy: any = { createdAt: 'desc' };
    if (sort === 'date_asc') orderBy = { createdAt: 'asc' };
    else if (sort === 'english_asc') orderBy = { english: 'asc' };
    else if (sort === 'vietnamese_asc') orderBy = { vietnamese: 'asc' };

    const [items, total] = await Promise.all([
      prisma.vocabulary.findMany({
        where,
        orderBy,
        skip,
        take: limit,
        include: {
          topic: true,
          lesson: {
            include: { chapter: { include: { textbook: true } } },
          },
        },
      }),
      prisma.vocabulary.count({ where }),
    ]);

    return NextResponse.json({
      items,
      total,
      page,
      limit,
      totalPages: Math.ceil(total / limit),
    });
  } catch (error) {
    console.error('Lỗi lấy danh sách từ vựng:', error);
    return NextResponse.json({ error: 'Lỗi máy chủ khi lấy từ vựng' }, { status: 500 });
  }
}

export async function POST(request: NextRequest) {
  try {
    const body = await request.json();
    const {
      english,
      phonetic,
      vietnamese,
      partOfSpeech,
      exampleEnglish,
      exampleVietnamese,
      notes,
      topicId,
      lessonId,
      status,
      allowDuplicate = false,
    } = body;

    if (!english || !vietnamese) {
      return NextResponse.json(
        { error: 'Từ tiếng Anh và Nghĩa tiếng Việt là bắt buộc' },
        { status: 400 }
      );
    }

    const duplicates = await findVocabDuplicates(english, vietnamese, topicId);
    const conflict = buildDuplicateConflictResponse({
      duplicates,
      allowDuplicate: Boolean(allowDuplicate),
      entityLabel: 'Từ',
      scopeLabel: topicId ? 'trong chủ đề này' : 'trong nhóm chưa chọn chủ đề',
      primaryValue: english.trim(),
      secondaryValue: vietnamese.trim(),
      secondaryList: `nghĩa: ${duplicates.map((d) => `"${d.vietnamese}"`).join(', ')}`,
      overrideHint: 'Nếu đây là từ đồng âm/đa nghĩa khác, hãy xác nhận vẫn thêm.',
    });
    if (conflict) return conflict;

    const newVocab = await prisma.vocabulary.create({
      data: {
        english: english.trim(),
        phonetic: phonetic?.trim() || null,
        vietnamese: vietnamese.trim(),
        partOfSpeech: partOfSpeech || 'Danh từ',
        exampleEnglish: exampleEnglish?.trim() || null,
        exampleVietnamese: exampleVietnamese?.trim() || null,
        notes: notes?.trim() || null,
        topicId: topicId || null,
        lessonId: lessonId || null,
        status: status || 'NOT_LEARNED',
      },
      include: {
        topic: true,
        lesson: true,
      },
    });

    const todayStr = new Date().toISOString().split('T')[0];
    await prisma.studyLog.upsert({
      where: { date: todayStr },
      update: { wordsLearned: { increment: 1 } },
      create: { date: todayStr, wordsLearned: 1 },
    });

    return NextResponse.json(newVocab, { status: 201 });
  } catch (error: any) {
    console.error('Lỗi thêm từ vựng:', error);
    const code = error?.code ? ` [${error.code}]` : '';
    return NextResponse.json(
      { error: `Không thể thêm từ vựng${code}` },
      { status: 500 }
    );
  }
}
