export type GradeItem = {
  id: string;
  question: string;
  user_answer: string;
  correct_answer: string;
  is_correct: boolean;
};

export function gradeQuiz(quiz: any, userAnswers: { id: string; answer: string }[]) {
  if (!quiz?.questions) throw new Error("Invalid quiz");
  const result = quiz.questions.map((q: any) => {
    const ans = userAnswers.find(a => a.id === q.id)?.answer ?? "";
    const correct = (q.answer_key ?? "").toString().trim().toLowerCase();
    const given   = ans.toString().trim().toLowerCase();
    return {
      id: q.id,
      question: q.question,
      user_answer: ans,
      correct_answer: q.answer_key,
      is_correct: given === correct
    } as GradeItem;
  });
  const correct = result.filter((r: GradeItem) => r.is_correct).length;
  return { total: quiz.questions.length, correct, per_question: result };
}

