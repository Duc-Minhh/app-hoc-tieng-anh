/**
 * Web Speech API Helper for English Pronunciation (US / UK)
 */

export type EnglishAccent = 'en-US' | 'en-GB';

export function speakEnglish(
  text: string,
  rate: number = 0.92,
  accent: EnglishAccent = 'en-US'
): void {
  if (typeof window === 'undefined' || !('speechSynthesis' in window)) {
    console.warn('Trình duyệt không hỗ trợ Web Speech API.');
    return;
  }

  // Cancel any ongoing speech
  window.speechSynthesis.cancel();

  // Strip blank placeholders and technical symbols while preserving apostrophes & hyphens
  const cleanText = text
    .replace(/\[\s*_+\s*\]/g, 'blank')
    .replace(/[\(\)\[\]\{\}\<\>\/\+\=\~]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();

  if (!cleanText) return;

  const utterance = new SpeechSynthesisUtterance(cleanText);
  utterance.lang = accent;
  utterance.rate = rate;
  utterance.pitch = 1.0;

  // Prefer natural native English voices if loaded
  const voices = window.speechSynthesis.getVoices();
  const preferredVoice =
    voices.find((v) => v.lang === accent && /Google|Natural|Samantha|Aria|Jenny/i.test(v.name)) ||
    voices.find((v) => v.lang === accent) ||
    voices.find((v) => v.lang.toLowerCase().startsWith('en'));

  if (preferredVoice) {
    utterance.voice = preferredVoice;
  }

  window.speechSynthesis.speak(utterance);
}
