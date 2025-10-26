"use client";

type Item = { id: string; question: string; user_answer: string; correct_answer: string; is_correct: boolean };

type Feedback = {
  strengths?: string[];
  weaknesses?: string[];
  tips?: string[];
  resources?: { title: string; url: string }[];
};

export default function QuizV2Result({
  total,
  correct,
  per_question,
  feedback,
}: {
  total: number;
  correct: number;
  per_question: Item[];
  feedback?: Feedback;
}) {
  return (
    <div className="mt-6 space-y-4">
      <div className="rounded-lg border p-4">
        <div className="text-lg font-semibold">Score: {correct} / {total}</div>
      </div>

      {feedback && (
        <div className="rounded border p-4 space-y-2">
          <div className="font-medium">Personalized Feedback</div>

          {!!feedback.strengths?.length && (
            <div>
              <div className="text-sm font-medium">Strengths</div>
              <ul className="list-disc ml-5">
                {feedback.strengths.map((s: string, i: number) => <li key={i}>{s}</li>)}
              </ul>
            </div>
          )}

          {!!feedback.weaknesses?.length && (
            <div>
              <div className="text-sm font-medium">Weaknesses</div>
              <ul className="list-disc ml-5">
                {feedback.weaknesses.map((s: string, i: number) => <li key={i}>{s}</li>)}
              </ul>
            </div>
          )}

          {!!feedback.tips?.length && (
            <div>
              <div className="text-sm font-medium">Tips</div>
              <ul className="list-disc ml-5">
                {feedback.tips.map((s: string, i: number) => <li key={i}>{s}</li>)}
              </ul>
            </div>
          )}

          {!!feedback.resources?.length && (
            <div>
              <div className="text-sm font-medium">Suggested Resources</div>
              <ul className="list-disc ml-5">
                {feedback.resources.map((r: any, i: number) => (
                  <li key={i}>
                    <a className="underline" href={r.url} target="_blank" rel="noreferrer">{r.title}</a>
                  </li>
                ))}
              </ul>
            </div>
          )}
        </div>
      )}

      <div className="space-y-3">
        {per_question.map((r, i) => (
          <div key={r.id} className="rounded border p-3">
            <div className="text-sm text-gray-500">Q{i+1}</div>
            <div className="font-medium mb-2">{r.question}</div>
            <div className="text-sm">
              <span className={r.is_correct ? "text-green-600" : "text-red-600"}>
                {r.is_correct ? "Correct" : "Incorrect"}
              </span>
              {" · "}Your answer: <b>{r.user_answer || "—"}</b>
              {" · "}Correct: <b>{r.correct_answer}</b>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}

