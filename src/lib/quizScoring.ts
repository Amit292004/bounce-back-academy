export interface EvaluableQuestion {
  id: string;
  type: string;
  options?: string | null;
  answer: string;
}

/**
 * Splits pipe-separated MCQ options cleanly while preserving non-empty choices.
 */
export function parseMcqOptions(options?: string | null): string[] {
  if (!options) return [];
  return options
    .split('|')
    .map((o) => o.trim())
    .filter((o) => o.length > 0);
}

/**
 * Resolves the 0-based correct option index for an MCQ question whether `answer`
 * stores a numeric index ("0", "1", ...) or the literal option text.
 */
export function resolveCorrectOptionIndex(question: Pick<EvaluableQuestion, 'type' | 'options' | 'answer'>): number {
  if (question.type !== 'MCQ') return -1;
  const options = parseMcqOptions(question.options);
  const raw = String(question.answer ?? '').trim();

  if (/^\d+$/.test(raw)) {
    const idx = parseInt(raw, 10);
    if (idx >= 0 && idx < options.length) return idx;
  }

  const lower = raw.toLowerCase();
  return options.findIndex((opt) => opt.toLowerCase() === lower);
}

/**
 * Returns a human-readable correct answer string for both MCQ and TEXT questions.
 */
export function resolveCorrectAnswerDisplay(question: Pick<EvaluableQuestion, 'type' | 'options' | 'answer'>): string {
  if (question.type === 'MCQ') {
    const options = parseMcqOptions(question.options);
    const idx = resolveCorrectOptionIndex(question);
    if (idx >= 0 && options[idx]) {
      return options[idx];
    }
  }
  return String(question.answer ?? '').trim();
}

/**
 * Evaluates whether a student's answer (option index or option text for MCQ,
 * normalized text for TEXT questions) matches the question's answer key.
 */
export function evaluateQuizAnswer(
  userAnswer: string | number | null | undefined,
  question: Pick<EvaluableQuestion, 'type' | 'options' | 'answer'> | null | undefined
): boolean {
  if (userAnswer === null || userAnswer === undefined || !question) return false;
  const normalizedUser = String(userAnswer).trim().toLowerCase();
  if (!normalizedUser) return false;

  const normalizedCorrect = String(question.answer ?? '').trim().toLowerCase();

  if (question.type === 'MCQ') {
    const options = parseMcqOptions(question.options).map((o) => o.toLowerCase());
    const correctIndex = resolveCorrectOptionIndex(question);

    if (/^\d+$/.test(normalizedUser)) {
      const userIdx = parseInt(normalizedUser, 10);
      if (correctIndex >= 0) return userIdx === correctIndex;
      return normalizedUser === normalizedCorrect;
    }

    if (normalizedUser === normalizedCorrect) return true;
    if (correctIndex >= 0 && options[correctIndex] === normalizedUser) {
      return true;
    }
    return false;
  }

  return (
    normalizedUser === normalizedCorrect ||
    normalizedUser.replace(/\s+/g, '') === normalizedCorrect.replace(/\s+/g, '')
  );
}

export interface QuizScoreSummary {
  score: number;
  correctCount: number;
  incorrectCount: number;
  unattemptedCount: number;
  totalQuestions: number;
  percentage: number;
}

/**
 * Computes overall quiz scoring totals across a list of questions.
 */
export function calculateQuizScore(
  questions: EvaluableQuestion[],
  answers: Record<string, string | number | null | undefined>,
  negativeMarkingPerQuestion = 0
): QuizScoreSummary {
  let score = 0;
  let correctCount = 0;
  let incorrectCount = 0;
  let unattemptedCount = 0;

  for (const q of questions) {
    const ans = answers[q.id];
    if (ans === undefined || ans === null || String(ans).trim() === '') {
      unattemptedCount++;
      continue;
    }

    if (evaluateQuizAnswer(ans, q)) {
      score += 1;
      correctCount++;
    } else {
      score -= negativeMarkingPerQuestion;
      incorrectCount++;
    }
  }

  return {
    score: Math.max(0, score),
    correctCount,
    incorrectCount,
    unattemptedCount,
    totalQuestions: questions.length,
    percentage: questions.length > 0 ? Math.round((correctCount / questions.length) * 100) : 0,
  };
}
