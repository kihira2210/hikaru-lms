// compute score and per-question correctness for quizzes
export function computeQuizResults(quiz: any, userAnswers: Record<string, string | string[]>) {
  const perQuestion: Record<string, { correct: boolean; expected: string[]; provided: string[] }> = {};
  let correctCount = 0;
  const questions = quiz.questions || [];
  questions.forEach((q: any) => {
    const sel = userAnswers[q.id];
    const provided = Array.isArray(sel) ? sel : sel ? [sel] : [];
    const expected = q.answers.filter((a: any) => a.isCorrect).map((a: any) => a.id);
    let correct = false;
    if (q.isMultipleChoice) {
      const selSet = new Set(provided);
      const expSet = new Set(expected);
      correct = selSet.size === expSet.size && [...selSet].every((s) => expSet.has(s));
    } else {
      correct = provided.length === 1 && expected.includes(provided[0]);
    }
    if (correct) correctCount++;
    perQuestion[q.id] = { correct, expected, provided };
  });
  return { correctCount, total: questions.length, perQuestion };
}

export default computeQuizResults;
