import { MAX_CHUNK_WORDS, MIN_EVIDENCE_WORDS, RETRY_CONTEXT_WORDS } from '../ai.config';
import { GeneratedQuestion, TextChunk, ValidationReport } from '../ai.types';

/**
 * Recovers the outermost JSON object or array from a raw LLM response, tolerating
 * markdown fences, surrounding prose and trailing commas, and throwing when no
 * complete JSON structure can be recovered.
 * @param raw - Raw model output.
 * @returns Parsed JSON value (object or array).
 */
export function sanitizeJsonResponse(raw: string): unknown {
  // 1. Strip markdown fences
  const text = raw.replace(/```(?:json)?/gi, '').trim();

  // 2. Locate whichever JSON opener appears first
  const start = text.search(/[[{]/);
  if (start === -1) throw new Error('No JSON object or array found in AI response.');

  // 3. Extract the balanced outermost block
  const end = findMatchingBracket(text, start);
  if (end === -1) throw new Error('AI response contains an unterminated JSON structure (possibly truncated).');
  const candidate = text.substring(start, end + 1);

  // 4. Parse, then retry once after removing trailing commas
  try {
    return JSON.parse(candidate);
  } catch {
    try {
      return JSON.parse(candidate.replace(/,\s*([}\]])/g, '$1'));
    } catch {
      throw new Error('Failed to parse AI response into valid JSON.');
    }
  }
}

/**
 * Finds the bracket that closes the one at the given index, skipping string literals.
 * @param text - Text containing the JSON structure.
 * @param start - Index of the opening '{' or '['.
 * @returns Index of the matching closing bracket, or -1 if unbalanced or truncated.
 */
export function findMatchingBracket(text: string, start: number): number {
  const expectedClosers: string[] = [];
  let inString = false;
  let escaped = false;

  for (let i = start; i < text.length; i++) {
    const ch = text[i];
    if (inString) {
      if (escaped) escaped = false;
      else if (ch === '\\') escaped = true;
      else if (ch === '"') inString = false;
      continue;
    }
    if (ch === '"') inString = true;
    else if (ch === '{') expectedClosers.push('}');
    else if (ch === '[') expectedClosers.push(']');
    else if (ch === '}' || ch === ']') {
      if (expectedClosers.pop() !== ch) return -1; // Mismatched bracket
      if (expectedClosers.length === 0) return i;
    }
  }
  return -1; // Never closed: output was truncated
}

/**
 * Strips boilerplate and splits text into semantic chunks with overlap.
 * @param sourceText - Raw lecture or document text.
 * @param maxWords - Maximum words per chunk (defaults to MAX_CHUNK_WORDS).
 * @returns Ordered list of semantic chunks.
 */
export function chunkSourceText(sourceText: string, maxWords: number = MAX_CHUNK_WORDS): TextChunk[] {
  const normalizedText = sourceText.replace(/\s+/g, ' ').trim();
  if (!normalizedText) return [];

  const chunks: TextChunk[] = [];
  // 1. Semantic split by sentences (matching ., !, or ? followed by a space)
  const sentences = normalizedText.split(/(?<=[.?!])\s+/);

  let currentChunkSentences: string[] = [];
  let currentWordCount = 0;
  let index = 0;
  const OVERLAP_SENTENCES = 1;

  // 2. Build chunks by iterating through sentences
  for (const rawSentence of sentences) {
    const sentence = rawSentence.trim();
    if (!sentence) continue;

    const wordsInSentence = sentence.split(' ').length;

    // 3. Close the current chunk if adding the next sentence exceeds the limit
    if (currentWordCount + wordsInSentence > maxWords && currentChunkSentences.length > 0) {
      chunks.push({ index: index++, text: currentChunkSentences.join(' '), wordCount: currentWordCount });

      // 4. Initialize the next chunk with an overlap from the previous one
      const overlap = currentChunkSentences.slice(-OVERLAP_SENTENCES);
      currentChunkSentences = [...overlap, sentence];
      currentWordCount = overlap.join(' ').split(' ').length + wordsInSentence;
    } else {
      // 5. Accumulate sentence into the current chunk
      currentChunkSentences.push(sentence);
      currentWordCount += wordsInSentence;
    }
  }

  // 6. Push the final chunk if it contains any sentences
  if (currentChunkSentences.length > 0) {
    chunks.push({ index: index++, text: currentChunkSentences.join(' '), wordCount: currentWordCount });
  }

  return chunks;
}

/**
 * Shrinks a context to the given word budget for the Tier 2 retry.
 * @param text - Original chunk text.
 * @param maxWords - Target word budget.
 * @returns Compressed text.
 */
export function compressContext(text: string, maxWords: number = RETRY_CONTEXT_WORDS): string {
  // 1. Normalize spaces to avoid counting issues
  const normalizedText = text.replace(/\s+/g, ' ').trim();
  if (!normalizedText) return '';

  // 2. Split the text into sentence boundaries
  const sentences = normalizedText.split(/(?<=[.?!])\s+/);

  const resultSentences: string[] = [];
  let currentWordCount = 0;

  // 3. Accumulate sentences until the maxWords limit is reached
  for (const sentence of sentences) {
    const sentenceWordCount = sentence.split(' ').length;
    if (currentWordCount + sentenceWordCount > maxWords) break;

    resultSentences.push(sentence);
    currentWordCount += sentenceWordCount;
  }

  // 4. If the very first sentence is longer than maxWords, return it anyway to avoid empty context
  if (resultSentences.length === 0 && sentences.length > 0) {
    return sentences[0];
  }

  return resultSentences.join(' ');
}

/**
 * Counts the meaningful words of a quote: runs of Unicode letters or digits, so Vietnamese
 * diacritics are kept while whitespace and punctuation are ignored.
 * @param text - Quote to measure.
 * @returns Number of letter/digit tokens.
 */
export function countEvidenceWords(text: string): number {
  return text.match(/[\p{L}\p{N}]+/gu)?.length ?? 0;
}

/**
 * Validates generated items against the schema and the source text.
 * @param items - Parsed candidate questions.
 * @param sourceText - Original source text used for evidence_quote grounding.
 * @returns Valid items plus rejection statistics.
 */
export function validateGeneratedContent(items: unknown[], sourceText: string): ValidationReport {
  const report: ValidationReport = { validItems: [], rejectedCount: 0, errors: [] };

  // 1. Initial type check
  if (!Array.isArray(items)) {
    report.errors.push('LLM output is not a valid JSON array.');
    return report;
  }

  // 2. Source text normalization
  const normalizedSource = sourceText.replace(/\s+/g, ' ').toLowerCase();

  // 3. Item iteration and validation
  items.forEach((item, index) => {
    try {
      if (!item || typeof item !== 'object') throw new Error('Item is not a valid object.');
      const q = item as any;

      // 4. Validate core data fields
      if (!q.content || typeof q.content !== 'string') throw new Error('Missing or invalid "content" field.');
      // LLMs often echo the level in another case (e.g. "normal"), so normalize before checking
      const difficulty = typeof q.difficulty === 'string' ? q.difficulty.trim().toUpperCase() : '';
      if (!['EASY', 'NORMAL', 'HARD'].includes(difficulty)) throw new Error('Invalid "difficulty" level.');
      q.difficulty = difficulty;
      if (!q.explanation || typeof q.explanation !== 'string') throw new Error('Missing or invalid "explanation" field.');

      // 5. Validate options array
      if (!Array.isArray(q.options) || q.options.length < 2) {
        throw new Error('The "options" array must contain at least 2 choices.');
      }

      let correctCount = 0;
      for (const opt of q.options) {
        if (!opt.content || typeof opt.content !== 'string') throw new Error('Invalid option content.');
        if (typeof opt.isAnswer !== 'boolean') throw new Error('Invalid or missing "isAnswer" boolean flag.');
        if (opt.isAnswer) correctCount++;
      }
      // Single-choice MCQ: exactly one option may be marked correct
      if (correctCount === 0) throw new Error('No correct answer (isAnswer: true) found in options.');
      if (correctCount > 1) throw new Error(`Expected exactly one correct answer, found ${correctCount}.`);

      // 6. Validate evidence quote (grounding check)
      if (!q.evidence_quote || typeof q.evidence_quote !== 'string') {
        throw new Error('Missing or invalid "evidence_quote" field.');
      }
      const normalizedQuote = q.evidence_quote.replace(/\s+/g, ' ').toLowerCase();
      if (countEvidenceWords(normalizedQuote) < MIN_EVIDENCE_WORDS) {
        throw new Error(`The evidence_quote must contain at least ${MIN_EVIDENCE_WORDS} words.`);
      }
      if (!normalizedSource.includes(normalizedQuote)) {
        throw new Error('Generated evidence_quote does not exist in the source text (AI Hallucination).');
      }

      // 7. Accept the item
      report.validItems.push(q as GeneratedQuestion);
    } catch (error: any) {
      // 8. Record the rejection reason
      report.rejectedCount++;
      report.errors.push(`[Question ${index + 1} rejected]: ${error.message}`);
    }
  });

  return report;
}
