import type { Quiz } from '@/sampleData/quizData';

/**
 * Converts a faculty-authored quiz (from MySQL backend or local state)
 * into the shape used by QuizCard / QuizPlayer.
 */
export function facultyQuizToQuiz(facultyQuiz: any): Quiz {
  let rawQuestions = facultyQuiz.questions || [];
  if (typeof rawQuestions === 'string') {
    try {
      rawQuestions = JSON.parse(rawQuestions);
    } catch {
      rawQuestions = [];
    }
  }
  const questionsList = Array.isArray(rawQuestions) ? rawQuestions : [];

  const timeLimitMinutes = Number(
    facultyQuiz.timeLimit ?? facultyQuiz.time_limit ?? 15
  );
  const xpReward = Number(
    facultyQuiz.xpReward ?? facultyQuiz.xp_reward ?? 100
  );
  const passingScore = Number(
    facultyQuiz.passingScore ?? facultyQuiz.passing_score ?? 75
  );

  return {
    id: String(facultyQuiz.id),
    title: facultyQuiz.title || 'Untitled Assessment',
    description: facultyQuiz.description || 'No description provided.',
    category: facultyQuiz.topic || facultyQuiz.category || 'General',
    difficulty: Number(facultyQuiz.difficulty || 2),
    xpReward,
    timeLimit: timeLimitMinutes * 60,
    passingScore,
    questionCount: questionsList.length,
    type: 'solo',
    questions: questionsList.map((q: any, idx: number) => ({
      id: String(q.id || `q-${idx + 1}`),
      type: q.type || 'mcq',
      question: q.question || '',
      options: Array.isArray(q.options) ? q.options : [],
      correctAnswer: q.correctAnswer ?? q.correct_answer ?? 0,
      explanation: q.explanation || '',
      points: Number(q.points || 10),
    })),
  } as Quiz;
}