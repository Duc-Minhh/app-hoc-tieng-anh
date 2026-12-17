import { NextRequest, NextResponse } from 'next/server';
import prisma from '@/lib/prisma';
import { buildDuplicateConflictResponse, findVocabDuplicates } from '@/lib/duplicate-check';

export async function GET(
  request: NextRequest,
  { params }: { params: { id: string } }
) {
  try {
    const vocab = await prisma.vocabulary.findUnique({
      where: { id: params.id },
      include: {
        topic: true,
        lesson: {
          include: { chapter: { include: { textbook: true } } },
        },
        reviewHistories: {
          orderBy: { reviewedAt: 'desc' },
          take: 10,
        },
      },
    });

    if (!vocab) {
      return NextResponse.json({ error: 'Không tìm thấy từ vựng' }, { status: 404 });
    }

    return NextResponse.json(vocab);
  } catch (error) {
    console.error('Lỗi lấy chi tiết từ vựng:', error);
    return NextResponse.json({ error: 'Lỗi máy chủ' }, { status: 500 });
  }
}

export async function PUT(
  request: NextRequest,
  { params }: { params: { id: string } }
) {
  try {
    const body = await request.json();

    if (body.english !== undefined) {
      const existing = await prisma.vocabulary.findUnique({
        where: { id: params.id },
        select: { english: true, vietnamese: true, topicId: true },
      });
      if (!existing) {
        return NextResponse.json({ error: 'Không tìm thấy từ vựng' }, { status: 404 });
      }
      const nextEnglish = String(body.english).trim();
      const nextVietnamese =
        body.vietnamese !== undefined ? String(body.vietnamese).trim() : existing.vietnamese;
      const nextTopicId =
        body.topicId !== undefined ? body.topicId || null : existing.topicId;
      const allowDuplicate = Boolean(body.allowDuplicate);

      const duplicates = await findVocabDuplicates(
        nextEnglish,
        nextVietnamese,
        nextTopicId,
        params.id
      );
      const conflict = buildDuplicateConflictResponse({
        duplicates,
        allowDuplicate,
        entityLabel: 'Từ',
        scopeLabel: nextTopicId ? 'trong chủ đề này' : 'trong nhóm chưa chọn chủ đề',
        primaryValue: nextEnglish,
        secondaryValue: nextVietnamese,
        secondaryList: `nghĩa: ${duplicates.map((d) => `"${d.vietnamese}"`).join(', ')}`,
        overrideHint: 'Nếu đây là từ đa nghĩa khác, hãy xác nhận vẫn lưu.',
      });
      if (conflict) return conflict;
    }

    const updated = await prisma.vocabulary.update({
      where: { id: params.id },
      data: {
        ...(body.english !== undefined && { english: body.english.trim() }),
        ...(body.phonetic !== undefined && { phonetic: body.phonetic?.trim() || null }),
        ...(body.vietnamese !== undefined && { vietnamese: body.vietnamese.trim() }),
        ...(body.partOfSpeech !== undefined && { partOfSpeech: body.partOfSpeech }),
        ...(body.exampleEnglish !== undefined && { exampleEnglish: body.exampleEnglish?.trim() || null }),
        ...(body.exampleVietnamese !== undefined && { exampleVietnamese: body.exampleVietnamese?.trim() || null }),
        ...(body.notes !== undefined && { notes: body.notes?.trim() || null }),
        ...(body.status !== undefined && { status: body.status }),
        ...(body.isFavorite !== undefined && { isFavorite: body.isFavorite }),
        ...(body.isDifficult !== undefined && { isDifficult: body.isDifficult }),
        ...(body.topicId !== undefined && { topicId: body.topicId || null }),
        ...(body.lessonId !== undefined && { lessonId: body.lessonId || null }),
      },
      include: {
        topic: true,
        lesson: true,
      },
    });

    return NextResponse.json(updated);
  } catch (error) {
    console.error('Lỗi cập nhật từ vựng:', error);
    return NextResponse.json({ error: 'Không thể cập nhật từ vựng' }, { status: 500 });
  }
}

export async function DELETE(
  request: NextRequest,
  { params }: { params: { id: string } }
) {
  try {
    await prisma.vocabulary.delete({
      where: { id: params.id },
    });
    return NextResponse.json({ success: true, message: 'Đã xóa từ vựng thành công' });
  } catch (error) {
    console.error('Lỗi xóa từ vựng:', error);
    return NextResponse.json({ error: 'Không thể xóa từ vựng' }, { status: 500 });
  }
}
