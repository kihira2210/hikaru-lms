import { GeneratedQuestion } from '../ai.types';

/**
 * Post-generation deduplication of quiz questions produced by parallel micro-batches.
 */

/** Jaccard similarity at or above which two question stems are treated as duplicates. */
export const DUPLICATE_SIMILARITY_THRESHOLD = 0.75;

/**
 * Normalizes a question stem for duplicate detection: lowercase, punctuation stripped, whitespace collapsed.
 * Diacritics are kept so that distinct Vietnamese words are not merged.
 * @param content - Question stem.
 * @returns Normalized stem.
 */
export function normalizeStem(content: string): string {
  return content.normalize('NFC').toLowerCase().replace(/[^\p{L}\p{N}\s]/gu, ' ').replace(/\s+/g, ' ').trim();
}

/**
 * Jaccard similarity of the word sets of two normalized stems.
 * @param a - First word set.
 * @param b - Second word set.
 * @returns |A ∩ B| / |A ∪ B| in [0, 1]; 0 when both are empty.
 */
export function jaccardSimilarity(a: Set<string>, b: Set<string>): number {
  if (a.size === 0 && b.size === 0) return 0;
  let intersection = 0;
  for (const word of a) if (b.has(word)) intersection++;
  return intersection / (a.size + b.size - intersection);
}

/**
 * Removes exact and near-duplicate questions, keeping the first occurrence.
 * Tier 3 (FALLBACK_CACHE) placeholders are exempt: they are templated by design and flagged for review.
 * @param questions - Validated questions in batch order.
 * @param threshold - Jaccard similarity at or above which a stem counts as a duplicate.
 * @returns The kept questions and the number of duplicates removed.
 */
export function deduplicateQuestions(
  questions: GeneratedQuestion[],
  threshold: number = DUPLICATE_SIMILARITY_THRESHOLD,
): { questions: GeneratedQuestion[]; duplicateCount: number } {
  const keptStems: { stem: string; words: Set<string> }[] = [];
  const kept: GeneratedQuestion[] = [];
  for (const q of questions) {
    if (q.source === 'FALLBACK_CACHE') {
      kept.push(q);
      continue;
    }
    const stem = normalizeStem(q.content);
    const words = new Set(stem.split(' ').filter(Boolean));
    const isDuplicate = keptStems.some((k) => k.stem === stem || jaccardSimilarity(k.words, words) >= threshold);
    if (isDuplicate) continue;
    keptStems.push({ stem, words });
    kept.push(q);
  }
  return { questions: kept, duplicateCount: questions.length - kept.length };
}
