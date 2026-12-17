'use client';

import React, { useState, useEffect, useCallback, useMemo } from 'react';
import {
  Layers,
  Volume2,
  RotateCw,
  CheckCircle2,
  AlertCircle,
  HelpCircle,
  ArrowRight,
  ArrowLeft,
  Star,
  RefreshCw,
  Sparkles,
  Trophy,
  BookOpen,
  Shuffle,
  ArrowLeftRight,
  Search,
  BookMarked,
  Flame,
  CheckSquare,
} from 'lucide-react';
import { Vocabulary, Topic, Lesson } from '@/types';
import { speakEnglish } from '@/lib/speech';
import { useToast } from './Toast';
import confetti from 'canvas-confetti';

export type DeckCategory = 'all' | 'topics' | 'special';
export type StudyMode = 'quiz' | 'flip';

export interface StudyDeck {
  id: string;
  type: 'topic' | 'special';
  title: string;
  subtitle?: string;
  categoryLabel: string;
  categoryColor: string;
  count: number;
  sampleWords?: { english: string; vietnamese: string }[];
  topicId?: string;
  specialMode?: 'all' | 'random';
  icon?: string;
}

interface DistractorItem {
  id: string;
  english: string;
  vietnamese: string;
}

interface QuizOption {
  text: string;
  isCorrect: boolean;
  englishText?: string;
}

interface FlashcardStudyProps {
  topics: Topic[];
  lessons?: Lesson[];
}

export default function FlashcardStudy({ topics }: FlashcardStudyProps) {
  const { showToast } = useToast();

  const [activeDeck, setActiveDeck] = useState<StudyDeck | null>(null);
  const [categoryTab, setCategoryTab] = useState<DeckCategory>('topics');
  const [searchQuery, setSearchQuery] = useState('');

  const [studyMode, setStudyMode] = useState<StudyMode>('quiz');
  const [frontLanguage, setFrontLanguage] = useState<'english' | 'vietnamese'>('vietnamese');
  const [autoSpeak, setAutoSpeak] = useState(false);
  const [isDifficultOnly, setIsDifficultOnly] = useState(false);

  const [cards, setCards] = useState<Vocabulary[]>([]);
  const [distractorPool, setDistractorPool] = useState<DistractorItem[]>([]);
  const [currentIndex, setCurrentIndex] = useState(0);
  const [isFlipped, setIsFlipped] = useState(false);
  const [loadingCards, setLoadingCards] = useState(false);

  const [currentOptions, setCurrentOptions] = useState<QuizOption[]>([]);
  const [selectedOptionIndex, setSelectedOptionIndex] = useState<number | null>(null);
  const [isAnswered, setIsAnswered] = useState(false);
  const [isAnswerCorrect, setIsAnswerCorrect] = useState<boolean | null>(null);

  const [sessionStats, setSessionStats] = useState({
    again: 0,
    hard: 0,
    good: 0,
  });
  const [missedCardIds, setMissedCardIds] = useState<string[]>([]);
  const [isSessionCompleted, setIsSessionCompleted] = useState(false);

  const allDecks = useMemo<StudyDeck[]>(() => {
    const list: StudyDeck[] = [];
    const totalVocab = topics.reduce((acc, t) => acc + (t._count?.vocabularies || 0), 0);

    list.push(
      {
        id: 'special-all',
        type: 'special',
        title: 'Tất cả từ vựng',
        subtitle: 'Ôn luyện toàn bộ kho từ vựng tiếng Anh cá nhân của bạn',
        categoryLabel: 'Bộ thẻ chung',
        categoryColor: 'bg-blue-50 text-blue-700 border-blue-200',
        count: totalVocab,
        specialMode: 'all',
      },
      {
        id: 'special-random',
        type: 'special',
        title: '30 từ ngẫu nhiên',
        subtitle: 'Thử thách phản xạ nhanh với 30 từ bất kỳ trong kho',
        categoryLabel: 'Phản xạ nhanh',
        categoryColor: 'bg-purple-50 text-purple-700 border-purple-200',
        count: Math.min(30, totalVocab),
        specialMode: 'random',
      }
    );

    topics.forEach((t) => {
      list.push({
        id: `topic-${t.id}`,
        type: 'topic',
        title: t.name,
        subtitle: t.description || 'Chủ đề từ vựng tiếng Anh chuyên biệt',
        categoryLabel: 'Chủ đề',
        categoryColor: 'bg-indigo-50 text-indigo-700 border-indigo-200',
        count: t._count?.vocabularies ?? 0,
        sampleWords: t.vocabularies?.map((v) => ({
          english: v.english,
          vietnamese: v.vietnamese,
        })),
        topicId: t.id,
      });
    });

    return list;
  }, [topics]);

  const filteredDecks = useMemo(() => {
    return allDecks.filter((deck) => {
      if (categoryTab === 'topics' && deck.type !== 'topic') return false;
      if (categoryTab === 'special' && deck.type !== 'special') return false;

      if (searchQuery.trim()) {
        const query = searchQuery.toLowerCase().trim();
        const matchTitle = deck.title.toLowerCase().includes(query);
        const matchSubtitle = deck.subtitle?.toLowerCase().includes(query) ?? false;
        const matchSample =
          deck.sampleWords?.some(
            (w) =>
              w.english.toLowerCase().includes(query) ||
              w.vietnamese.toLowerCase().includes(query)
          ) ?? false;
        return matchTitle || matchSubtitle || matchSample;
      }
      return true;
    });
  }, [allDecks, categoryTab, searchQuery]);

  const fetchDeckCards = useCallback(
    async (deck: StudyDeck, difficultOnly: boolean = false) => {
      setLoadingCards(true);
      setIsFlipped(false);
      setCurrentIndex(0);
      setIsSessionCompleted(false);
      setSessionStats({ again: 0, hard: 0, good: 0 });
      setMissedCardIds([]);
      setSelectedOptionIndex(null);
      setIsAnswered(false);
      setIsAnswerCorrect(null);

      try {
        const params = new URLSearchParams({ limit: '300' });
        if (difficultOnly) params.set('difficultOnly', 'true');

        if (deck.type === 'topic' && deck.topicId) {
          params.set('mode', 'topic');
          params.set('topicId', deck.topicId);
        } else if (deck.type === 'special' && deck.specialMode) {
          params.set('mode', deck.specialMode);
          if (deck.specialMode === 'random') {
            params.set('limit', '30');
          }
        }

        const res = await fetch(`/api/flashcards?${params.toString()}`);
        if (!res.ok) throw new Error('Không thể tải thẻ flashcard');
        const data = await res.json();
        const items: Vocabulary[] = data.items || [];
        const pool: DistractorItem[] = data.distractorPool || [];

        const shuffledItems = [...items].sort(() => Math.random() - 0.5);
        setCards(shuffledItems);
        setDistractorPool(pool);

        if (shuffledItems.length > 0 && autoSpeak && frontLanguage === 'english') {
          speakEnglish(shuffledItems[0].english);
        }
      } catch {
        showToast('Lỗi tải bộ thẻ Flashcard', 'error');
      } finally {
        setLoadingCards(false);
      }
    },
    [autoSpeak, frontLanguage, showToast]
  );

  const handleStartDeck = (deck: StudyDeck, difficultOnly: boolean = false) => {
    setActiveDeck(deck);
    setIsDifficultOnly(difficultOnly);
    fetchDeckCards(deck, difficultOnly);
  };

  const handleBackToDecks = () => {
    setActiveDeck(null);
    setCards([]);
    setIsSessionCompleted(false);
  };

  const currentCard: Vocabulary | undefined = cards[currentIndex];

  useEffect(() => {
    if (!currentCard || cards.length === 0) {
      setCurrentOptions([]);
      return;
    }

    setSelectedOptionIndex(null);
    setIsAnswered(false);
    setIsAnswerCorrect(null);
    setIsFlipped(false);

    const isQuestionVietnamese = frontLanguage === 'vietnamese';
    const targetText = isQuestionVietnamese ? currentCard.english : currentCard.vietnamese;
    const targetEnglish = currentCard.english;

    const seen = new Set<string>();
    seen.add(targetText.trim().toLowerCase());

    const distractorCandidates: { text: string; englishText?: string }[] = [];

    for (const c of cards) {
      if (c.id === currentCard.id) continue;
      const val = isQuestionVietnamese ? c.english : c.vietnamese;
      const key = val.trim().toLowerCase();
      if (!seen.has(key)) {
        seen.add(key);
        distractorCandidates.push({
          text: val,
          englishText: isQuestionVietnamese ? c.english : undefined,
        });
      }
    }

    if (distractorCandidates.length < 3) {
      for (const p of distractorPool) {
        if (p.id === currentCard.id) continue;
        const val = isQuestionVietnamese ? p.english : p.vietnamese;
        const key = val.trim().toLowerCase();
        if (!seen.has(key)) {
          seen.add(key);
          distractorCandidates.push({
            text: val,
            englishText: isQuestionVietnamese ? p.english : undefined,
          });
        }
        if (distractorCandidates.length >= 6) break;
      }
    }

    const chosenDistractors = [...distractorCandidates]
      .sort(() => Math.random() - 0.5)
      .slice(0, 3);

    const opts: QuizOption[] = [
      {
        text: targetText,
        isCorrect: true,
        englishText: isQuestionVietnamese ? targetEnglish : undefined,
      },
      ...chosenDistractors.map((d) => ({
        text: d.text,
        isCorrect: false,
        englishText: d.englishText,
      })),
    ];

    setCurrentOptions(opts.sort(() => Math.random() - 0.5));
  }, [currentIndex, currentCard, cards, distractorPool, frontLanguage]);

  useEffect(() => {
    if (autoSpeak && currentCard && !isSessionCompleted && !loadingCards) {
      if (frontLanguage === 'english' && !isFlipped) {
        speakEnglish(currentCard.english);
      }
    }
  }, [currentIndex, isFlipped, autoSpeak, currentCard, frontLanguage, isSessionCompleted, loadingCards]);

  const handleFlip = () => {
    setIsFlipped((prev) => !prev);
  };

  const handleNextCard = useCallback(() => {
    if (currentIndex + 1 < cards.length) {
      setIsFlipped(false);
      setCurrentIndex((i) => i + 1);
    } else {
      setIsSessionCompleted(true);
      confetti({
        particleCount: 110,
        spread: 80,
        origin: { y: 0.6 },
      });
    }
  }, [currentIndex, cards.length]);

  const handleSelectOption = (index: number) => {
    if (isAnswered || !currentCard || !currentOptions[index]) return;

    setSelectedOptionIndex(index);
    setIsAnswered(true);

    const chosen = currentOptions[index];
    const isCorrect = chosen.isCorrect;
    setIsAnswerCorrect(isCorrect);

    if (frontLanguage === 'vietnamese' && chosen.englishText) {
      speakEnglish(chosen.englishText);
    } else if (frontLanguage === 'english' && currentCard.english) {
      speakEnglish(currentCard.english);
    }

    if (isCorrect) {
      setSessionStats((prev) => ({ ...prev, good: prev.good + 1 }));
      fetch('/api/flashcards', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ vocabularyId: currentCard.id, rating: 'GOOD' }),
      }).catch(console.error);

      setTimeout(() => {
        handleNextCard();
      }, 750);
    } else {
      setSessionStats((prev) => ({ ...prev, again: prev.again + 1 }));
      setMissedCardIds((prev) => [...prev, currentCard.id]);
      fetch('/api/flashcards', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ vocabularyId: currentCard.id, rating: 'AGAIN' }),
      }).catch(console.error);

      if (currentCard.english) {
        setTimeout(() => {
          speakEnglish(currentCard.english);
        }, 300);
      }
    }
  };

  const handleRateFlipMode = async (rating: 'AGAIN' | 'HARD' | 'GOOD') => {
    if (!currentCard) return;

    setSessionStats((prev) => ({
      ...prev,
      again: rating === 'AGAIN' ? prev.again + 1 : prev.again,
      hard: rating === 'HARD' ? prev.hard + 1 : prev.hard,
      good: rating === 'GOOD' ? prev.good + 1 : prev.good,
    }));

    if (rating === 'AGAIN' || rating === 'HARD') {
      setMissedCardIds((prev) => [...prev, currentCard.id]);
    }

    try {
      await fetch('/api/flashcards', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ vocabularyId: currentCard.id, rating }),
      });
    } catch (err) {
      console.error('Lỗi lưu thẻ flashcard:', err);
    }

    handleNextCard();
  };

  const handleShuffle = () => {
    if (cards.length <= 1) return;
    setCards([...cards].sort(() => Math.random() - 0.5));
    setCurrentIndex(0);
    setIsFlipped(false);
    showToast('Đã xáo trộn thứ tự thẻ!', 'info');
  };

  const handleSwapFrontBack = () => {
    setFrontLanguage((prev) => (prev === 'english' ? 'vietnamese' : 'english'));
    setIsFlipped(false);
    showToast(
      frontLanguage === 'english'
        ? 'Đã đổi: Câu hỏi Tiếng Việt ➔ Chọn đáp án Tiếng Anh'
        : 'Đã đổi: Câu hỏi Tiếng Anh ➔ Chọn đáp án Tiếng Việt',
      'info'
    );
  };

  const handleToggleFavorite = async (e: React.MouseEvent) => {
    e.stopPropagation();
    if (!currentCard) return;

    const newFav = !currentCard.isFavorite;
    setCards((prev) =>
      prev.map((c, i) => (i === currentIndex ? { ...c, isFavorite: newFav } : c))
    );

    try {
      await fetch('/api/flashcards', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          action: 'toggleFavorite',
          vocabularyId: currentCard.id,
          isFavorite: newFav,
        }),
      });
      showToast(newFav ? 'Đã thêm vào từ yêu thích ⭐' : 'Đã bỏ yêu thích', 'info');
    } catch {
      showToast('Lỗi cập nhật yêu thích', 'error');
    }
  };

  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (!activeDeck || isSessionCompleted || loadingCards || cards.length === 0) return;

      if (studyMode === 'quiz') {
        if (!isAnswered) {
          if (e.key === '1' || e.key.toLowerCase() === 'a') {
            e.preventDefault();
            handleSelectOption(0);
          } else if (e.key === '2' || e.key.toLowerCase() === 'b') {
            e.preventDefault();
            handleSelectOption(1);
          } else if (e.key === '3' || e.key.toLowerCase() === 'c') {
            e.preventDefault();
            handleSelectOption(2);
          } else if (e.key === '4' || e.key.toLowerCase() === 'd') {
            e.preventDefault();
            handleSelectOption(3);
          }
        } else if (e.code === 'Space' || e.code === 'Enter') {
          e.preventDefault();
          handleNextCard();
        }

        if (e.key.toLowerCase() === 's') {
          e.preventDefault();
          if (currentCard?.english) speakEnglish(currentCard.english);
        }
        return;
      }

      if (studyMode === 'flip') {
        if (e.code === 'Space' || e.code === 'Enter') {
          e.preventDefault();
          handleFlip();
        } else if (e.code === 'ArrowLeft') {
          e.preventDefault();
          if (currentIndex > 0) {
            setIsFlipped(false);
            setCurrentIndex((i) => i - 1);
          }
        } else if (e.code === 'ArrowRight') {
          e.preventDefault();
          handleNextCard();
        } else if (e.key === '1') {
          e.preventDefault();
          handleRateFlipMode('AGAIN');
        } else if (e.key === '2') {
          e.preventDefault();
          handleRateFlipMode('HARD');
        } else if (e.key === '3') {
          e.preventDefault();
          handleRateFlipMode('GOOD');
        } else if (e.key.toLowerCase() === 's') {
          e.preventDefault();
          if (currentCard?.english) speakEnglish(currentCard.english);
        }
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [
    activeDeck,
    studyMode,
    isAnswered,
    currentIndex,
    cards.length,
    isSessionCompleted,
    loadingCards,
    currentCard,
    currentOptions,
    handleNextCard,
  ]);

  const handleRestartFull = () => {
    if (activeDeck) {
      if (cards.length > 1) {
        setCards([...cards].sort(() => Math.random() - 0.5));
        setCurrentIndex(0);
        setIsFlipped(false);
        setIsSessionCompleted(false);
        setSessionStats({ again: 0, hard: 0, good: 0 });
        setMissedCardIds([]);
        setSelectedOptionIndex(null);
        setIsAnswered(false);
        setIsAnswerCorrect(null);
      } else {
        fetchDeckCards(activeDeck, isDifficultOnly);
      }
    }
  };

  const handleRestudyMissed = () => {
    const filteredMissed = cards
      .filter((c) => missedCardIds.includes(c.id))
      .sort(() => Math.random() - 0.5);
    if (filteredMissed.length > 0) {
      setCards(filteredMissed);
      setCurrentIndex(0);
      setIsFlipped(false);
      setIsSessionCompleted(false);
      setSessionStats({ again: 0, hard: 0, good: 0 });
      setMissedCardIds([]);
      setSelectedOptionIndex(null);
      setIsAnswered(false);
      setIsAnswerCorrect(null);
      showToast(`Bắt đầu ôn lại ${filteredMissed.length} thẻ chưa nhớ!`, 'info');
    } else {
      showToast('Bạn đã nhớ tốt tất cả các thẻ! Tuyệt vời!', 'success');
    }
  };

  // VIEW 1: DECK LIBRARY
  if (!activeDeck) {
    return (
      <div className="max-w-6xl mx-auto space-y-6">
        <div className="bg-white rounded-3xl p-6 sm:p-8 border border-slate-200/80 shadow-soft relative overflow-hidden">
          <div className="absolute top-0 right-0 w-80 h-80 bg-gradient-to-br from-blue-100/50 to-indigo-100/30 rounded-full blur-3xl pointer-events-none -mr-20 -mt-20" />

          <div className="relative z-10 flex flex-col md:flex-row md:items-center justify-between gap-6">
            <div>
              <h1 className="text-2xl sm:text-3xl font-black text-slate-900 tracking-tight">
                Bộ thẻ học Thẻ ghi nhớ
              </h1>
              <p className="text-sm text-slate-500 mt-1 max-w-xl">
                Chọn một học phần theo <strong className="text-slate-700 font-semibold">Chủ đề</strong> để ôn tập trắc nghiệm chọn đáp án phản xạ nhanh hoặc lật thẻ 3D tự đánh giá.
              </p>
            </div>

            <div className="grid grid-cols-2 gap-2.5 sm:gap-3 bg-slate-50/80 p-3 rounded-2xl border border-slate-200/60 self-start md:self-auto min-w-[220px]">
              <div className="text-center p-2">
                <span className="block text-xl font-black text-blue-600">
                  {topics.reduce((acc, t) => acc + (t._count?.vocabularies || 0), 0)}
                </span>
                <span className="text-[11px] font-semibold text-slate-500">Từ vựng</span>
              </div>
              <div className="text-center p-2 border-l border-slate-200/80">
                <span className="block text-xl font-black text-indigo-600">{topics.length}</span>
                <span className="text-[11px] font-semibold text-slate-500">Chủ đề</span>
              </div>
            </div>
          </div>

          <div className="mt-6 pt-6 border-t border-slate-100 flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-4">
            <div className="flex items-center gap-1.5 p-1 bg-slate-100/90 rounded-2xl overflow-x-auto text-xs font-bold text-slate-600">
              <button
                onClick={() => setCategoryTab('topics')}
                className={`px-3.5 py-2 rounded-xl transition flex items-center gap-2 whitespace-nowrap ${
                  categoryTab === 'topics'
                    ? 'bg-white text-blue-700 shadow-sm'
                    : 'hover:text-slate-900'
                }`}
              >
                <BookMarked className="w-4 h-4 text-indigo-500" />
                <span>Theo Chủ đề ({topics.length})</span>
              </button>

              <button
                onClick={() => setCategoryTab('special')}
                className={`px-3.5 py-2 rounded-xl transition flex items-center gap-2 whitespace-nowrap ${
                  categoryTab === 'special'
                    ? 'bg-white text-blue-700 shadow-sm'
                    : 'hover:text-slate-900'
                }`}
              >
                <Sparkles className="w-4 h-4 text-amber-500" />
                <span>Bộ thẻ nhanh ({allDecks.filter((d) => d.type === 'special').length})</span>
              </button>

              <button
                onClick={() => setCategoryTab('all')}
                className={`px-3.5 py-2 rounded-xl transition flex items-center gap-2 whitespace-nowrap ${
                  categoryTab === 'all'
                    ? 'bg-white text-blue-700 shadow-sm'
                    : 'hover:text-slate-900'
                }`}
              >
                <Layers className="w-4 h-4 text-slate-500" />
                <span>Tất cả ({allDecks.length})</span>
              </button>
            </div>

            <div className="relative min-w-[240px]">
              <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                placeholder="Tìm bộ thẻ, từ vựng..."
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                className="w-full pl-9 pr-3.5 py-2 bg-slate-50 border border-slate-200/90 rounded-xl text-xs font-medium text-slate-800 placeholder-slate-400 focus:outline-none focus:ring-2 focus:ring-blue-500/20 focus:bg-white transition"
              />
            </div>
          </div>
        </div>

        {filteredDecks.length === 0 ? (
          <div className="bg-white rounded-3xl border border-slate-200/80 p-12 text-center text-slate-400 space-y-3 shadow-soft">
            <BookOpen className="w-12 h-12 mx-auto text-slate-300" />
            <h3 className="text-base font-bold text-slate-700">Không tìm thấy bộ thẻ phù hợp</h3>
            <p className="text-xs text-slate-500 max-w-md mx-auto">
              Không có chủ đề nào khớp với từ khóa "{searchQuery}".
            </p>
            {searchQuery && (
              <button
                onClick={() => setSearchQuery('')}
                className="mt-2 px-4 py-2 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs font-semibold transition"
              >
                Xóa bộ lọc tìm kiếm
              </button>
            )}
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
            {filteredDecks.map((deck) => {
              const isSpecial = deck.type === 'special';
              return (
                <div
                  key={deck.id}
                  onClick={() => handleStartDeck(deck)}
                  className="group bg-white rounded-3xl p-5 sm:p-6 border border-slate-200/80 hover:border-blue-400 shadow-soft hover:shadow-xl transition-all duration-300 flex flex-col justify-between cursor-pointer relative overflow-hidden hover:-translate-y-1"
                >
                  <div
                    className={`absolute top-0 left-0 right-0 h-1.5 ${
                      isSpecial
                        ? 'bg-gradient-to-r from-amber-400 to-rose-500'
                        : 'bg-gradient-to-r from-blue-500 to-indigo-600'
                    }`}
                  />

                  <div>
                    <div className="flex items-center justify-between gap-2 mb-3">
                      <span
                        className={`text-[11px] font-bold px-2.5 py-0.5 rounded-full border ${deck.categoryColor}`}
                      >
                        {deck.categoryLabel}
                      </span>
                      <span className="text-xs font-extrabold text-slate-600 bg-slate-100/90 px-2.5 py-0.5 rounded-full">
                        {deck.count} thẻ
                      </span>
                    </div>

                    <h3 className="text-lg font-black text-slate-900 group-hover:text-blue-600 transition-colors line-clamp-1">
                      {deck.title}
                    </h3>
                    {deck.subtitle && (
                      <p className="text-xs text-slate-500 mt-1 line-clamp-1">{deck.subtitle}</p>
                    )}

                    {deck.sampleWords && deck.sampleWords.length > 0 ? (
                      <div className="mt-4 pt-3 border-t border-slate-100">
                        <span className="text-[10px] uppercase tracking-wider font-bold text-slate-400 block mb-1.5">
                          Từ vựng mẫu
                        </span>
                        <div className="flex flex-wrap gap-1.5">
                          {deck.sampleWords.slice(0, 4).map((w, i) => (
                            <span
                              key={i}
                              className="text-[11px] font-semibold px-2 py-0.5 rounded-lg bg-slate-50 text-slate-700 border border-slate-200/70 font-english"
                            >
                              {w.english}
                            </span>
                          ))}
                          {deck.sampleWords.length > 4 && (
                            <span className="text-[10px] font-bold text-slate-400 px-1 py-0.5">
                              +{deck.sampleWords.length - 4} từ
                            </span>
                          )}
                        </div>
                      </div>
                    ) : isSpecial ? (
                      <div className="mt-4 pt-3 border-t border-slate-100">
                        <p className="text-xs text-slate-500 italic">
                          {deck.specialMode === 'random'
                            ? 'Lấy 30 từ ngẫu nhiên để luyện phản xạ siêu tốc'
                            : 'Bao gồm tất cả từ vựng bạn đã lưu vào hệ thống'}
                        </p>
                      </div>
                    ) : (
                      <div className="mt-4 pt-3 border-t border-slate-100">
                        <span className="text-xs text-slate-400 italic">
                          {deck.count === 0 ? 'Chưa có từ vựng nào' : 'Nhấn để bắt đầu học'}
                        </span>
                      </div>
                    )}
                  </div>

                  <div className="mt-5 pt-3 flex items-center justify-between border-t border-slate-100">
                    <span className="text-xs font-bold text-blue-600 flex items-center gap-1 group-hover:translate-x-1 transition-transform">
                      <span>Bắt đầu ôn tập</span>
                      <ArrowRight className="w-3.5 h-3.5" />
                    </span>

                    {deck.count > 0 && (
                      <button
                        onClick={(e) => {
                          e.stopPropagation();
                          handleStartDeck(deck, true);
                        }}
                        title="Chỉ ôn các từ khó trong bộ này"
                        className="p-1.5 rounded-xl hover:bg-rose-50 text-slate-400 hover:text-rose-600 transition"
                      >
                        <Flame className="w-4 h-4" />
                      </button>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>
    );
  }

  // VIEW 2: ACTIVE STUDY ROOM
  const correctOption = currentOptions.find((o) => o.isCorrect);

  return (
    <div className="max-w-3xl mx-auto space-y-6">
      <div className="bg-white rounded-3xl p-4 sm:p-5 border border-slate-200/80 shadow-soft space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <button
            onClick={handleBackToDecks}
            className="inline-flex items-center gap-2 px-3 py-1.5 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs font-bold transition self-start"
          >
            <ArrowLeft className="w-3.5 h-3.5" />
            <span>Đổi bộ thẻ khác</span>
          </button>

          <div className="text-left sm:text-right">
            <div className="flex items-center sm:justify-end gap-2">
              <span
                className={`text-[10px] font-bold px-2 py-0.5 rounded-full border ${activeDeck.categoryColor}`}
              >
                {activeDeck.categoryLabel}
              </span>
              <h2 className="text-sm sm:text-base font-black text-slate-900 line-clamp-1">
                {activeDeck.title}
              </h2>
            </div>
            {isDifficultOnly && (
              <span className="text-[11px] font-bold text-rose-600 flex items-center sm:justify-end gap-1 mt-0.5">
                <Flame className="w-3 h-3 fill-rose-500" />
                <span>Đang lọc: Chỉ ôn các thẻ khó</span>
              </span>
            )}
          </div>
        </div>

        <div className="pt-3 border-t border-slate-100 flex flex-wrap items-center justify-between gap-2 text-xs font-semibold">
          <div className="flex flex-wrap items-center gap-2">
            <div className="flex items-center p-0.5 bg-slate-100 rounded-xl border border-slate-200/60">
              <button
                onClick={() => setStudyMode('quiz')}
                className={`px-2.5 py-1 rounded-lg text-xs font-bold transition flex items-center gap-1.5 ${
                  studyMode === 'quiz'
                    ? 'bg-blue-600 text-white shadow-sm'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                <CheckSquare className="w-3.5 h-3.5" />
                <span>Trắc nghiệm đáp án</span>
              </button>

              <button
                onClick={() => setStudyMode('flip')}
                className={`px-2.5 py-1 rounded-lg text-xs font-bold transition flex items-center gap-1.5 ${
                  studyMode === 'flip'
                    ? 'bg-blue-600 text-white shadow-sm'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                <Layers className="w-3.5 h-3.5" />
                <span>Lật thẻ tự đánh giá</span>
              </button>
            </div>

            <button
              onClick={handleSwapFrontBack}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 transition"
            >
              <ArrowLeftRight className="w-3.5 h-3.5 text-blue-600" />
              <span>
                {frontLanguage === 'vietnamese' ? 'Hỏi Việt ➔ Chọn Anh' : 'Hỏi Anh ➔ Chọn Việt'}
              </span>
            </button>

            <button
              onClick={handleShuffle}
              disabled={cards.length <= 1}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 disabled:opacity-50 transition"
            >
              <Shuffle className="w-3.5 h-3.5 text-indigo-600" />
              <span>Xáo trộn</span>
            </button>

            <button
              onClick={() => {
                setAutoSpeak((prev) => !prev);
                showToast(
                  !autoSpeak ? 'Đã bật tự động đọc âm thanh' : 'Đã tắt tự động đọc âm thanh',
                  'info'
                );
              }}
              className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl transition ${
                autoSpeak
                  ? 'bg-blue-600 text-white shadow-sm'
                  : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
              }`}
            >
              <Volume2 className="w-3.5 h-3.5" />
              <span>Tự động đọc</span>
            </button>
          </div>

          <button
            onClick={() => fetchDeckCards(activeDeck, isDifficultOnly)}
            className="p-2 rounded-xl text-slate-400 hover:text-slate-700 hover:bg-slate-100 transition"
            title="Tải lại bộ thẻ này"
          >
            <RefreshCw className="w-3.5 h-3.5" />
          </button>
        </div>
      </div>

      {loadingCards ? (
        <div className="py-28 flex flex-col items-center justify-center gap-3 text-slate-400">
          <div className="w-10 h-10 border-4 border-blue-600 border-t-transparent rounded-full animate-spin" />
          <p className="text-sm font-medium">Đang chuẩn bị bộ thẻ Flashcard...</p>
        </div>
      ) : cards.length === 0 ? (
        <div className="bg-white rounded-3xl border border-slate-200/80 p-12 text-center text-slate-400 space-y-4 shadow-soft">
          <Layers className="w-14 h-14 mx-auto text-slate-300" />
          <h3 className="text-base font-bold text-slate-700">Bộ thẻ này hiện chưa có từ vựng nào</h3>
          <p className="text-xs text-slate-500 max-w-sm mx-auto">
            {isDifficultOnly
              ? 'Không có từ khó nào trong bộ thẻ này! Thật tuyệt vời.'
              : 'Hãy thêm từ vựng mới hoặc nạp từ file Excel vào danh mục này để bắt đầu học flashcard nhé.'}
          </p>
          <div className="pt-2 flex items-center justify-center gap-3">
            <button
              onClick={handleBackToDecks}
              className="px-4 py-2 rounded-xl bg-blue-600 hover:bg-blue-700 text-white text-xs font-bold transition shadow-sm"
            >
              Chọn bộ thẻ khác
            </button>
            {isDifficultOnly && (
              <button
                onClick={() => {
                  setIsDifficultOnly(false);
                  fetchDeckCards(activeDeck, false);
                }}
                className="px-4 py-2 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-800 text-xs font-bold transition"
              >
                Học toàn bộ thẻ bộ này
              </button>
            )}
          </div>
        </div>
      ) : isSessionCompleted ? (
        <div className="bg-white rounded-3xl border border-slate-200/80 p-8 sm:p-10 text-center space-y-6 shadow-soft animate-in zoom-in-95">
          <div className="w-20 h-20 rounded-full bg-amber-50 text-amber-500 flex items-center justify-center mx-auto shadow-inner ring-8 ring-amber-50/50">
            <Trophy className="w-10 h-10" />
          </div>
          <div>
            <h2 className="text-2xl sm:text-3xl font-black text-slate-900">Hoàn thành bộ thẻ!</h2>
            <p className="text-sm text-slate-500 mt-1">
              Bạn đã hoàn thành toàn bộ {cards.length} câu trong bộ{' '}
              <strong className="text-slate-800 font-bold">"{activeDeck.title}"</strong>.
            </p>
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-3 gap-3 max-w-md mx-auto">
            <div className="p-4 rounded-2xl bg-emerald-50 border border-emerald-200 text-emerald-800">
              <span className="block text-3xl font-black">{sessionStats.good}</span>
              <span className="text-xs font-bold">Trả lời đúng</span>
            </div>
            <div className="p-4 rounded-2xl bg-rose-50 border border-rose-200 text-rose-800">
              <span className="block text-3xl font-black">{sessionStats.again}</span>
              <span className="text-xs font-bold">Trả lời sai / cần ôn</span>
            </div>
            {sessionStats.hard > 0 && (
              <div className="p-4 rounded-2xl bg-amber-50 border border-amber-200 text-amber-800 col-span-2 sm:col-span-1">
                <span className="block text-3xl font-black">{sessionStats.hard}</span>
                <span className="text-xs font-bold">Khó nhớ</span>
              </div>
            )}
          </div>

          <div className="flex flex-wrap items-center justify-center gap-3 pt-4">
            <button
              onClick={handleRestartFull}
              className="px-5 py-2.5 rounded-xl bg-blue-600 hover:bg-blue-700 text-white font-bold text-xs sm:text-sm shadow-md shadow-blue-500/20 transition flex items-center gap-2"
            >
              <RefreshCw className="w-4 h-4" />
              <span>Học lại toàn bộ bộ này</span>
            </button>

            {missedCardIds.length > 0 && (
              <button
                onClick={handleRestudyMissed}
                className="px-5 py-2.5 rounded-xl bg-rose-50 hover:bg-rose-100 text-rose-700 border border-rose-200 font-bold text-xs sm:text-sm transition flex items-center gap-1.5"
              >
                <Flame className="w-4 h-4 text-rose-600 fill-rose-500" />
                <span>Chỉ ôn lại {missedCardIds.length} từ chưa đúng</span>
              </button>
            )}

            <button
              onClick={handleBackToDecks}
              className="px-5 py-2.5 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-800 font-bold text-xs sm:text-sm transition"
            >
              ← Chọn bộ thẻ khác
            </button>
          </div>
        </div>
      ) : (
        <div className="space-y-4">
          <div className="flex items-center justify-between text-xs font-bold text-slate-500 px-1">
            <span>
              Thẻ {currentIndex + 1} / {cards.length}
            </span>
            <span>{Math.round(((currentIndex + 1) / cards.length) * 100)}% hoàn thành</span>
          </div>
          <div className="w-full bg-slate-200 h-2.5 rounded-full overflow-hidden p-0.5">
            <div
              className="bg-blue-600 h-full rounded-full transition-all duration-300"
              style={{ width: `${((currentIndex + 1) / cards.length) * 100}%` }}
            />
          </div>

          {studyMode === 'quiz' ? (
            <>
              <div className="w-full min-h-[220px] sm:min-h-[250px] bg-white rounded-3xl p-6 sm:p-8 border border-slate-200/90 shadow-soft flex flex-col justify-between relative">
                <div className="flex items-center justify-between text-xs">
                  <span className="font-bold px-3 py-1 rounded-full bg-blue-50 text-blue-700 border border-blue-200">
                    {frontLanguage === 'vietnamese'
                      ? 'Câu hỏi: Tiếng Việt ➔ Chọn đáp án Tiếng Anh'
                      : 'Câu hỏi: Tiếng Anh ➔ Chọn đáp án Tiếng Việt'}
                  </span>

                  <div className="flex items-center gap-2">
                    {currentCard?.topic && (
                      <span className="text-slate-400 text-xs font-medium">
                        {currentCard.topic.name}
                      </span>
                    )}
                    <button
                      onClick={handleToggleFavorite}
                      title={currentCard?.isFavorite ? 'Bỏ yêu thích' : 'Đánh dấu yêu thích'}
                      className="p-1 rounded-full hover:bg-slate-100 transition"
                    >
                      <Star
                        className={`w-5 h-5 ${
                          currentCard?.isFavorite
                            ? 'fill-amber-400 text-amber-400'
                            : 'text-slate-300 hover:text-amber-400'
                        }`}
                      />
                    </button>
                  </div>
                </div>

                <div className="text-center py-4 space-y-2">
                  {frontLanguage === 'vietnamese' ? (
                    <>
                      <h2 className="text-3xl sm:text-4xl font-black text-blue-700">
                        {currentCard?.vietnamese}
                      </h2>
                      <span className="inline-block text-xs font-bold px-3 py-0.5 rounded-full bg-slate-100 text-slate-600">
                        Từ loại: {currentCard?.partOfSpeech}
                      </span>
                    </>
                  ) : (
                    <>
                      <div className="flex items-center justify-center gap-3">
                        <h2 className="text-4xl sm:text-5xl font-black text-slate-900 font-english tracking-tight">
                          {currentCard?.english}
                        </h2>
                        <button
                          onClick={(e) => {
                            e.stopPropagation();
                            speakEnglish(currentCard?.english || '');
                          }}
                          title="Phát âm tiếng Anh"
                          className="p-2.5 rounded-full bg-blue-50 text-blue-600 hover:bg-blue-100 transition shadow-sm"
                        >
                          <Volume2 className="w-5 h-5" />
                        </button>
                      </div>
                      {currentCard?.phonetic && (
                        <p className="text-sm font-mono text-slate-400">{currentCard.phonetic}</p>
                      )}
                      <span className="inline-block text-xs font-bold px-3 py-0.5 rounded-full bg-slate-100 text-slate-600">
                        {currentCard?.partOfSpeech}
                      </span>
                    </>
                  )}
                </div>

                {isAnswered && currentCard?.exampleEnglish && (
                  <div className="p-3 rounded-2xl bg-slate-50 border border-slate-100 text-left animate-in fade-in">
                    <div className="flex items-center justify-between mb-1">
                      <span className="text-[10px] font-bold text-slate-400 uppercase tracking-wider">
                        Ví dụ minh họa
                      </span>
                      <button
                        onClick={(e) => {
                          e.stopPropagation();
                          speakEnglish(currentCard.exampleEnglish || '');
                        }}
                        className="text-slate-400 hover:text-blue-600"
                      >
                        <Volume2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                    <p className="text-xs font-semibold text-slate-800 font-english">
                      {currentCard.exampleEnglish}
                    </p>
                    {currentCard.exampleVietnamese && (
                      <p className="text-[11px] text-slate-500 italic">
                        {currentCard.exampleVietnamese}
                      </p>
                    )}
                  </div>
                )}

                <div className="text-center text-xs text-slate-400 font-medium">
                  {isAnswered
                    ? 'Bấm phím Space hoặc nút Tiếp theo để sang câu tiếp theo'
                    : 'Hãy chọn 1 trong 4 đáp án bên dưới (hoặc bấm phím 1, 2, 3, 4)'}
                </div>
              </div>

              <div className="space-y-3 pt-1">
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  {currentOptions.map((opt, idx) => {
                    const keyLetter = ['A', 'B', 'C', 'D'][idx];
                    const isSelected = selectedOptionIndex === idx;

                    let buttonStyle =
                      'bg-white hover:bg-blue-50/80 hover:border-blue-400 border-slate-200 text-slate-800';
                    let badgeStyle = 'bg-slate-100 text-slate-600 border-slate-200';

                    if (isAnswered) {
                      if (opt.isCorrect) {
                        buttonStyle =
                          'bg-emerald-50 border-emerald-500 text-emerald-900 ring-2 ring-emerald-400/50 shadow-sm';
                        badgeStyle = 'bg-emerald-600 text-white border-emerald-600';
                      } else if (isSelected && !opt.isCorrect) {
                        buttonStyle =
                          'bg-rose-50 border-rose-500 text-rose-900 ring-2 ring-rose-400/50 shadow-sm';
                        badgeStyle = 'bg-rose-600 text-white border-rose-600';
                      } else {
                        buttonStyle = 'bg-slate-50/80 border-slate-200 text-slate-400 opacity-60';
                      }
                    }

                    return (
                      <button
                        key={idx}
                        disabled={isAnswered}
                        onClick={() => handleSelectOption(idx)}
                        className={`p-4 rounded-2xl border-2 font-bold text-left text-sm sm:text-base transition-all duration-200 flex items-center justify-between gap-3 shadow-2xs active:scale-[0.98] ${buttonStyle}`}
                      >
                        <div className="flex items-center gap-3">
                          <span
                            className={`w-7 h-7 rounded-xl flex items-center justify-center text-xs font-black border ${badgeStyle}`}
                          >
                            {keyLetter}
                          </span>
                          <span
                            className={`font-semibold ${
                              frontLanguage === 'vietnamese' ? 'font-english text-lg' : ''
                            }`}
                          >
                            {opt.text}
                          </span>
                        </div>

                        {isAnswered && (
                          <div>
                            {opt.isCorrect && (
                              <CheckCircle2 className="w-5 h-5 text-emerald-600 animate-in zoom-in-75" />
                            )}
                            {isSelected && !opt.isCorrect && (
                              <AlertCircle className="w-5 h-5 text-rose-600 animate-in zoom-in-75" />
                            )}
                          </div>
                        )}
                      </button>
                    );
                  })}
                </div>

                {isAnswered && (
                  <div className="pt-2 animate-in fade-in slide-in-from-bottom-2 duration-200">
                    {isAnswerCorrect ? (
                      <div className="p-4 rounded-2xl bg-emerald-50 border border-emerald-200 text-emerald-800 flex items-center justify-between gap-3 shadow-sm">
                        <div className="flex items-center gap-2.5">
                          <div className="w-8 h-8 rounded-full bg-emerald-100 flex items-center justify-center text-emerald-600 font-black">
                            ✓
                          </div>
                          <div>
                            <p className="font-extrabold text-sm text-emerald-900">
                              Chính xác! Rất tuyệt vời 🎉
                            </p>
                            <p className="text-[11px] text-emerald-700">
                              Tự động chuyển câu tiếp theo...
                            </p>
                          </div>
                        </div>

                        <button
                          onClick={handleNextCard}
                          className="px-4 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white font-bold text-xs transition flex items-center gap-1.5 shadow-sm"
                        >
                          <span>Câu tiếp theo</span>
                          <ArrowRight className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    ) : (
                      <div className="p-4 rounded-2xl bg-rose-50 border border-rose-200 text-rose-900 flex flex-col sm:flex-row sm:items-center justify-between gap-3 shadow-sm">
                        <div className="space-y-1">
                          <div className="flex items-center gap-2">
                            <AlertCircle className="w-5 h-5 text-rose-600" />
                            <span className="font-black text-sm">Chưa chính xác!</span>
                          </div>
                          <p className="text-xs text-rose-800">
                            Đáp án đúng là:{' '}
                            <strong className="font-black text-sm text-rose-950 font-english">
                              {correctOption?.text}
                            </strong>
                            {currentCard?.phonetic && (
                              <span className="ml-1.5 font-mono text-rose-700">
                                {currentCard.phonetic}
                              </span>
                            )}
                          </p>
                        </div>

                        <button
                          onClick={handleNextCard}
                          className="self-end sm:self-auto px-4 py-2 rounded-xl bg-rose-600 hover:bg-rose-700 text-white font-bold text-xs transition flex items-center gap-1.5 shadow-sm"
                        >
                          <span>Đã hiểu, Tiếp tục</span>
                          <ArrowRight className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    )}
                  </div>
                )}

                <div className="pt-2 text-center text-[11px] text-slate-400 font-medium">
                  Phím tắt: Bấm phím{' '}
                  <kbd className="px-1.5 py-0.5 bg-slate-100 rounded text-slate-600 font-bold">1</kbd>
                  ,{' '}
                  <kbd className="px-1.5 py-0.5 bg-slate-100 rounded text-slate-600 font-bold">2</kbd>
                  ,{' '}
                  <kbd className="px-1.5 py-0.5 bg-slate-100 rounded text-slate-600 font-bold">3</kbd>
                  ,{' '}
                  <kbd className="px-1.5 py-0.5 bg-slate-100 rounded text-slate-600 font-bold">4</kbd>{' '}
                  để chọn đáp án •{' '}
                  <kbd className="px-1.5 py-0.5 bg-slate-100 rounded text-slate-600 font-bold">S</kbd>{' '}
                  Nghe •{' '}
                  <kbd className="px-1.5 py-0.5 bg-slate-100 rounded text-slate-600 font-bold">
                    Space
                  </kbd>{' '}
                  Tiếp tục
                </div>
              </div>
            </>
          ) : (
            /* MODE 2: CLASSIC 3D FLIP CARD */
            <div className="space-y-4">
              <div
                onClick={handleFlip}
                className="perspective-1000 w-full min-h-[320px] cursor-pointer select-none"
              >
                <div
                  className={`relative w-full h-full min-h-[320px] transition-transform duration-500 transform-style-3d rounded-3xl shadow-card border border-slate-200/80 bg-white ${
                    isFlipped ? 'rotate-y-180' : ''
                  }`}
                >
                  {/* Front Side */}
                  <div
                    className={`absolute inset-0 backface-hidden p-6 sm:p-8 flex flex-col justify-between rounded-3xl bg-white ${
                      isFlipped ? 'pointer-events-none' : ''
                    }`}
                  >
                    <div className="flex items-center justify-between text-xs">
                      <span className="font-bold px-3 py-1 rounded-full bg-blue-50 text-blue-700 border border-blue-200">
                        {frontLanguage === 'english' ? 'Mặt trước: Tiếng Anh' : 'Mặt trước: Tiếng Việt'}
                      </span>
                      <button
                        onClick={handleToggleFavorite}
                        className="p-1 rounded-full hover:bg-slate-100 transition"
                      >
                        <Star
                          className={`w-5 h-5 ${
                            currentCard?.isFavorite
                              ? 'fill-amber-400 text-amber-400'
                              : 'text-slate-300 hover:text-amber-400'
                          }`}
                        />
                      </button>
                    </div>

                    <div className="text-center space-y-2 py-4">
                      {frontLanguage === 'english' ? (
                        <>
                          <div className="flex items-center justify-center gap-3">
                            <h2 className="text-4xl sm:text-5xl font-black text-slate-900 font-english">
                              {currentCard?.english}
                            </h2>
                            <button
                              onClick={(e) => {
                                e.stopPropagation();
                                speakEnglish(currentCard?.english || '');
                              }}
                              className="p-2.5 rounded-full bg-blue-50 text-blue-600 hover:bg-blue-100 transition"
                            >
                              <Volume2 className="w-5 h-5" />
                            </button>
                          </div>
                          {currentCard?.phonetic && (
                            <p className="text-sm font-mono text-slate-400">{currentCard.phonetic}</p>
                          )}
                        </>
                      ) : (
                        <h2 className="text-3xl sm:text-4xl font-black text-blue-700">
                          {currentCard?.vietnamese}
                        </h2>
                      )}
                      <span className="inline-block text-xs font-bold px-3 py-0.5 rounded-full bg-slate-100 text-slate-600">
                        {currentCard?.partOfSpeech}
                      </span>
                    </div>

                    <div className="text-center text-xs text-slate-400 flex items-center justify-center gap-1.5">
                      <RotateCw className="w-3.5 h-3.5 text-blue-500" />
                      <span>Nhấn vào thẻ hoặc phím Space để lật xem đáp án</span>
                    </div>
                  </div>

                  {/* Back Side */}
                  <div
                    className={`absolute inset-0 backface-hidden rotate-y-180 p-6 sm:p-8 flex flex-col justify-between rounded-3xl bg-white ${
                      !isFlipped ? 'pointer-events-none' : ''
                    }`}
                  >
                    <div className="flex items-center justify-between text-xs border-b border-slate-100 pb-3">
                      <div className="flex items-center gap-2">
                        <span className="font-bold font-english text-base text-slate-900">
                          {currentCard?.english}
                        </span>
                        {currentCard?.phonetic && (
                          <span className="text-xs font-mono text-slate-400">
                            {currentCard.phonetic}
                          </span>
                        )}
                        <button
                          onClick={(e) => {
                            e.stopPropagation();
                            speakEnglish(currentCard?.english || '');
                          }}
                          className="p-1 rounded-full bg-blue-50 text-blue-600 hover:bg-blue-100"
                        >
                          <Volume2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                      <span className="font-semibold px-2.5 py-0.5 rounded-full bg-emerald-50 text-emerald-700 border border-emerald-200">
                        Mặt sau
                      </span>
                    </div>

                    <div className="py-2 space-y-3">
                      <div className="text-center">
                        <p className="text-2xl sm:text-3xl font-extrabold text-blue-700">
                          {frontLanguage === 'english' ? currentCard?.vietnamese : currentCard?.english}
                        </p>
                      </div>

                      {currentCard?.exampleEnglish && (
                        <div className="p-3 rounded-xl bg-slate-50 border border-slate-100 space-y-1 text-left text-xs">
                          <div className="flex items-center justify-between">
                            <p className="font-semibold text-slate-800 font-english">
                              {currentCard.exampleEnglish}
                            </p>
                            <button
                              onClick={(e) => {
                                e.stopPropagation();
                                speakEnglish(currentCard.exampleEnglish || '');
                              }}
                              className="text-slate-400 hover:text-blue-600 ml-2"
                            >
                              <Volume2 className="w-3.5 h-3.5" />
                            </button>
                          </div>
                          {currentCard.exampleVietnamese && (
                            <p className="text-slate-500 italic">{currentCard.exampleVietnamese}</p>
                          )}
                        </div>
                      )}
                    </div>

                    <div className="text-center text-xs text-slate-400">
                      Đánh giá mức độ ghi nhớ bên dưới (phím 1 / 2 / 3)
                    </div>
                  </div>
                </div>
              </div>

              <div className="flex items-center justify-between gap-2 px-1">
                <button
                  onClick={() => {
                    if (currentIndex > 0) {
                      setIsFlipped(false);
                      setCurrentIndex((i) => i - 1);
                    }
                  }}
                  disabled={currentIndex === 0}
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-2xl bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs font-bold disabled:opacity-40 transition"
                >
                  <ArrowLeft className="w-3.5 h-3.5" />
                  <span>Thẻ trước</span>
                </button>

                <button
                  onClick={handleFlip}
                  className="inline-flex items-center gap-1.5 px-4 py-2 rounded-2xl bg-blue-50 hover:bg-blue-100 text-blue-700 text-xs font-bold border border-blue-200 transition"
                >
                  <RotateCw className="w-3.5 h-3.5" />
                  <span>{isFlipped ? 'Xem mặt trước' : 'Lật mặt sau (Space)'}</span>
                </button>

                <button
                  onClick={handleNextCard}
                  disabled={currentIndex + 1 >= cards.length}
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-2xl bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs font-bold disabled:opacity-40 transition"
                >
                  <span>Thẻ sau</span>
                  <ArrowRight className="w-3.5 h-3.5" />
                </button>
              </div>

              <div className="grid grid-cols-3 gap-3 pt-1">
                <button
                  onClick={() => handleRateFlipMode('AGAIN')}
                  className="py-3 px-4 rounded-2xl bg-rose-50 hover:bg-rose-100 text-rose-700 border border-rose-200 font-bold text-xs sm:text-sm transition flex flex-col items-center justify-center gap-1 shadow-sm active:scale-95"
                >
                  <div className="flex items-center gap-1.5">
                    <AlertCircle className="w-4 h-4 text-rose-600" />
                    <span>Chưa nhớ</span>
                  </div>
                  <span className="text-[10px] text-rose-500 font-normal">Phím 1</span>
                </button>

                <button
                  onClick={() => handleRateFlipMode('HARD')}
                  className="py-3 px-4 rounded-2xl bg-amber-50 hover:bg-amber-100 text-amber-700 border border-amber-200 font-bold text-xs sm:text-sm transition flex flex-col items-center justify-center gap-1 shadow-sm active:scale-95"
                >
                  <div className="flex items-center gap-1.5">
                    <HelpCircle className="w-4 h-4 text-amber-600" />
                    <span>Khó nhớ</span>
                  </div>
                  <span className="text-[10px] text-amber-500 font-normal">Phím 2</span>
                </button>

                <button
                  onClick={() => handleRateFlipMode('GOOD')}
                  className="py-3 px-4 rounded-2xl bg-emerald-50 hover:bg-emerald-100 text-emerald-700 border border-emerald-200 font-bold text-xs sm:text-sm transition flex flex-col items-center justify-center gap-1 shadow-sm active:scale-95"
                >
                  <div className="flex items-center gap-1.5">
                    <CheckCircle2 className="w-4 h-4 text-emerald-600" />
                    <span>Đã nhớ tốt</span>
                  </div>
                  <span className="text-[10px] text-emerald-500 font-normal">Phím 3</span>
                </button>
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
