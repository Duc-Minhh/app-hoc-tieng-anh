import { NextResponse } from 'next/server';
import prisma from '@/lib/prisma';

export const dynamic = 'force-dynamic';

function sanitizeError(err: any): string {
  const code = err?.code ? `[${err.code}] ` : '';
  const raw = String(err?.message || 'Unknown error')
    .replace(/postgres(?:ql)?:\/\/[^\s"'`]+/gi, '[REDACTED_URL]')
    .replace(/\s+/g, ' ')
    .trim();
  return `${code}${raw.slice(0, 260)}`;
}

export async function GET() {
  try {
    const [vocabCount, grammarCount, topicCount] = await Promise.all([
      prisma.vocabulary.count(),
      prisma.grammar.count(),
      prisma.topic.count(),
    ]);
    return NextResponse.json({
      ok: true,
      db: 'connected',
      counts: { vocabCount, grammarCount, topicCount },
    });
  } catch (error: any) {
    console.error('Health check DB error:', error);
    return NextResponse.json(
      {
        ok: false,
        db: 'error',
        reason: sanitizeError(error),
      },
      { status: 500 }
    );
  }
}
