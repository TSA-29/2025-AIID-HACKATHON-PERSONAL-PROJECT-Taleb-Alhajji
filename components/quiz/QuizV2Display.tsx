"use client";

import { useState } from "react";

export type V2Question = {
  id: string;
  type: "multiple_choice" | "true_false" | "short_answer";
  difficulty: "easy" | "medium" | "hard";
  question: string;
  options?: string[];        // MCQ only (4)
  answer_key?: string;       // not shown to students
};

export type V2Quiz = {
  topic: string;
  questions: V2Question[];
};

type Props = {
  quiz: V2Quiz;
  onSubmit: (answers: { id: string; answer: string }[]) => Promise<void> | void;
};

export default function QuizV2Display({ quiz, onSubmit }: Props) {
  const [answers, setAnswers] = useState<Record<string, string>>({});
  const [submitting, setSubmitting] = useState(false);

  function set(id: string, val: string) {
    setAnswers(prev => ({ ...prev, [id]: val }));
  }

  async function handleSubmit() {
    setSubmitting(true);
    try {
      const out = quiz.questions.map(q => ({ id: q.id, answer: answers[q.id] ?? "" }));
      await onSubmit(out);
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="space-y-6">
      <h2 className="text-xl font-semibold">Topic: {quiz.topic}</h2>

      {quiz.questions.map((q, idx) => (
        <div key={q.id} className="rounded-lg border p-4 space-y-3">
          <div className="text-sm text-gray-500">Q{idx + 1} • {q.type} • {q.difficulty}</div>
          <div className="font-medium">{q.question}</div>

          {q.type === "multiple_choice" && (
            <div className="grid sm:grid-cols-2 gap-2">
              {(q.options ?? []).map((opt, i) => {
                const val = ["A","B","C","D"][i] ?? String(i);
                return (
                  <label key={i} className="flex items-center gap-2 border rounded p-2 cursor-pointer">
                    <input
                      type="radio"
                      name={q.id}
                      value={val}
                      checked={(answers[q.id] ?? "") === val}
                      onChange={(e) => set(q.id, e.target.value)}
                    />
                    <span>{val}. {opt}</span>
                  </label>
                );
              })}
            </div>
          )}

          {q.type === "true_false" && (
            <div className="flex gap-3">
              {["true", "false"].map(val => (
                <label key={val} className="flex items-center gap-2 border rounded p-2 cursor-pointer">
                  <input
                    type="radio"
                    name={q.id}
                    value={val}
                    checked={(answers[q.id] ?? "") === val}
                    onChange={(e) => set(q.id, e.target.value)}
                  />
                  <span>{val.toUpperCase()}</span>
                </label>
              ))}
            </div>
          )}

          {q.type === "short_answer" && (
            <input
              className="w-full border rounded p-2"
              placeholder="Your answer"
              value={answers[q.id] ?? ""}
              onChange={(e) => set(q.id, e.target.value)}
            />
          )}
        </div>
      ))}

      <button
        onClick={handleSubmit}
        disabled={submitting}
        className="px-4 py-2 rounded bg-indigo-600 text-white disabled:opacity-60"
      >
        {submitting ? "Submitting..." : "Submit Answers"}
      </button>
    </div>
  );
}

