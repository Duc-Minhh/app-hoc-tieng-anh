import { NextResponse } from 'next/server';
import prisma from '@/lib/prisma';

/** Collapse repeated whitespace and lowercase for reliable string comparison. */
export function normalizeText(value: string): string {
  return value.trim().replace(/\s+/g, ' ').toLowerCase();
}

/** Remove all whitespace and lowercase so spacing variants like "S + V(s/es)" and "S+V(s/es)" match. */
export function normalizeStructureKey(value: string): string {
  return value.trim().replace(/\s+/g, '').toLowerCase();
}

export interface VocabDuplicateMatch {
  id: string;
  english: string;
  vietnamese: string;
  topicName?: string | null;
  exactMeaningMatch: boolean;
}

export interface GrammarDuplicateMatch {
  id: string;
  structure: string;
  meaning: string;
  lessonTitle?: string | null;
  exactMeaningMatch: boolean;
}

/** Normalize optional scope IDs so empty strings and "all" map cleanly to null (unassigned). */
export function normalizeScopeId(scopeId?: string | null): string | null {
  if (!scopeId || scopeId === 'all') return null;
  const trimmed = scopeId.trim();
  return trimmed.length > 0 ? trimmed : null;
}

/**
 * Find existing vocabulary items matching the given English word within the selected topic
 * (ignoring case and extra whitespace). Works seamlessly on both SQLite and PostgreSQL.
 */
export async function findVocabDuplicates(
  english: string,
  vietnamese?: string,
  topicId?: string | null,
  excludeId?: string
): Promise<VocabDuplicateMatch[]> {
  const targetEnglish = normalizeText(english);
  if (!targetEnglish) return [];

  const scopeTopicId = normalizeScopeId(topicId);
  const candidates = await prisma.vocabulary.findMany({
    where: {
      topicId: scopeTopicId,
      ...(excludeId ? { id: { not: excludeId } } : {}),
    },
    select: {
      id: true,
      english: true,
      vietnamese: true,
      topic: { select: { name: true } },
    },
  });

  const targetMeaning = vietnamese ? normalizeText(vietnamese) : '';

  return candidates
    .filter((item) => normalizeText(item.english) === targetEnglish)
    .map((item) => ({
      id: item.id,
      english: item.english,
      vietnamese: item.vietnamese,
      topicName: item.topic?.name || null,
      exactMeaningMatch: Boolean(
        targetMeaning && normalizeText(item.vietnamese) === targetMeaning
      ),
    }));
}

/**
 * Find existing grammar items matching the given structure within the selected lesson
 * (ignoring case and whitespace). When lessonId is null/empty, checks only unassigned grammars.
 */
export async function findGrammarDuplicates(
  structure: string,
  meaning?: string,
  lessonId?: string | null,
  excludeId?: string
): Promise<GrammarDuplicateMatch[]> {
  const targetStructure = normalizeStructureKey(structure);
  if (!targetStructure) return [];

  const scopeLessonId = normalizeScopeId(lessonId);
  const candidates = await prisma.grammar.findMany({
    where: {
      lessonId: scopeLessonId,
      ...(excludeId ? { id: { not: excludeId } } : {}),
    },
    select: {
      id: true,
      structure: true,
      meaning: true,
      lesson: { select: { title: true } },
    },
  });

  const targetMeaning = meaning ? normalizeText(meaning) : '';

  return candidates
    .filter((item) => normalizeStructureKey(item.structure) === targetStructure)
    .map((item) => ({
      id: item.id,
      structure: item.structure,
      meaning: item.meaning,
      lessonTitle: item.lesson?.title || null,
      exactMeaningMatch: Boolean(
        targetMeaning && normalizeText(item.meaning) === targetMeaning
      ),
    }));
}

/**
 * Shared 409 conflict response builder for both vocabulary and grammar create/update routes.
 */
export function buildDuplicateConflictResponse<
  T extends { exactMeaningMatch: boolean }
>({
  duplicates,
  allowDuplicate,
  entityLabel,
  scopeLabel,
  primaryValue,
  secondaryValue,
  secondaryList,
  overrideHint,
}: {
  duplicates: T[];
  allowDuplicate: boolean;
  entityLabel: string;
  scopeLabel: string;
  primaryValue: string;
  secondaryValue: string;
  secondaryList: string;
  overrideHint: string;
}): NextResponse | null {
  if (duplicates.length === 0) return null;

  if (duplicates.some((d) => d.exactMeaningMatch)) {
    return NextResponse.json(
      {
        error: `${entityLabel} "${primaryValue}" với ý nghĩa "${secondaryValue}" đã tồn tại ${scopeLabel}.`,
        canOverride: false,
        duplicates,
      },
      { status: 409 }
    );
  }

  if (!allowDuplicate) {
    return NextResponse.json(
      {
        error: `${entityLabel} "${primaryValue}" đã tồn tại ${scopeLabel} (${secondaryList}). ${overrideHint}`,
        canOverride: true,
        duplicates,
      },
      { status: 409 }
    );
  }

  return null;
}
