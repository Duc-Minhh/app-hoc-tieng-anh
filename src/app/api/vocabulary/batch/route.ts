import { NextRequest, NextResponse } from 'next/server';
import prisma from '@/lib/prisma';
import { normalizeScopeId, normalizeText } from '@/lib/duplicate-check';

export async function POST(request: NextRequest) {
  try {
    const body = await request.json();
    const { items, topicId, lessonId, skipDuplicateMode = 'english' } = body;

    if (!Array.isArray(items) || items.length === 0) {
      return NextResponse.json(
        { error: 'Danh sách từ vựng trống hoặc không hợp lệ' },
        { status: 400 }
      );
    }

    const existingVocabs = await prisma.vocabulary.findMany({
      select: { english: true, vietnamese: true, topicId: true },
    });

    const scopeKey = (tid: string | null) => tid || '__NONE__';
    const seenEnglishByTopic = new Set(
      existingVocabs.map((v) => `${scopeKey(v.topicId)}::${normalizeText(v.english)}`)
    );
    const seenPairByTopic = new Set(
      existingVocabs.map(
        (v) =>
          `${scopeKey(v.topicId)}::${normalizeText(v.english)}::${normalizeText(v.vietnamese)}`
      )
    );

    const createdItems = [];
    const skippedItems: { english: string; vietnamese: string; reason: string }[] = [];

    for (const item of items) {
      if (!item.english || !item.vietnamese) continue;

      const cleanEnglish = String(item.english).trim();
      const cleanVietnamese = String(item.vietnamese).trim();
      const targetTopicId = normalizeScopeId(item.topicId || topicId);
      const tKey = scopeKey(targetTopicId);
      const eKey = normalizeText(cleanEnglish);
      const topicEnglishKey = `${tKey}::${eKey}`;
      const topicPairKey = `${tKey}::${eKey}::${normalizeText(cleanVietnamese)}`;

      if (seenPairByTopic.has(topicPairKey)) {
        skippedItems.push({
          english: cleanEnglish,
          vietnamese: cleanVietnamese,
          reason: 'Trùng từ và nghĩa trong chủ đề này',
        });
        continue;
      }

      if (skipDuplicateMode === 'english' && seenEnglishByTopic.has(topicEnglishKey)) {
        skippedItems.push({
          english: cleanEnglish,
          vietnamese: cleanVietnamese,
          reason: 'Trùng từ tiếng Anh trong chủ đề này',
        });
        continue;
      }

      const created = await prisma.vocabulary.create({
        data: {
          english: cleanEnglish,
          phonetic: item.phonetic ? String(item.phonetic).trim() : null,
          vietnamese: cleanVietnamese,
          partOfSpeech: item.partOfSpeech || 'Danh từ',
          exampleEnglish: item.exampleEnglish ? String(item.exampleEnglish).trim() : null,
          exampleVietnamese: item.exampleVietnamese ? String(item.exampleVietnamese).trim() : null,
          notes: item.notes ? String(item.notes).trim() : null,
          topicId: targetTopicId,
          lessonId: item.lessonId || lessonId || null,
          status: item.status || 'NOT_LEARNED',
        },
      });
      createdItems.push(created);
      seenEnglishByTopic.add(topicEnglishKey);
      seenPairByTopic.add(topicPairKey);
    }

    if (createdItems.length > 0) {
      const todayStr = new Date().toISOString().split('T')[0];
      await prisma.studyLog.upsert({
        where: { date: todayStr },
        update: { wordsLearned: { increment: createdItems.length } },
        create: { date: todayStr, wordsLearned: createdItems.length },
      });
    }

    return NextResponse.json({
      success: true,
      count: createdItems.length,
      skippedCount: skippedItems.length,
      skippedItems,
      items: createdItems,
    });
  } catch (error) {
    console.error('Lỗi thêm từ vựng hàng loạt:', error);
    return NextResponse.json({ error: 'Không thể lưu danh sách từ vựng' }, { status: 500 });
  }
}
