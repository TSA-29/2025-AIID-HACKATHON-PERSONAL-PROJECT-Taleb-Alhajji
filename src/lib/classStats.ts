export type AttemptLite = {
  blockId: string;
  blockType: "fill_blank" | "multiple_choice" | "ordering";
  correct: boolean;
  hintUsed: boolean;
  timeMs: number;
  ts: number;
};

export function loadRoster(classId: string) {
  const key = `students-${classId}`;
  const roster = JSON.parse(localStorage.getItem(key) || "[]") as Array<{ name: string; score?: number }>;
  // dedupe by lowercase name
  const seen = new Set<string>();
  return roster.filter((s) => {
    const k = (s.name || "").trim().toLowerCase();
    if (seen.has(k)) return false;
    seen.add(k);
    return true;
  });
}

export function loadStudentAttempts(classId: string, name: string): AttemptLite[] {
  const key = `attempts-${classId}-${name.trim().toLowerCase()}`;
  return JSON.parse(localStorage.getItem(key) || "[]");
}

export function computeStudentStats(attempts: AttemptLite[]) {
  const total = attempts.length;
  const correct = attempts.filter((a) => a.correct).length;
  const avgTime = total ? attempts.reduce((s, a) => s + (a.timeMs || 0), 0) / total : 0;

  const missByType: Record<string, number> = {};
  attempts.forEach((a) => {
    if (!a.correct) missByType[a.blockType] = (missByType[a.blockType] || 0) + 1;
  });
  const weakness = Object.entries(missByType).sort((a, b) => b[1] - a[1])[0]?.[0] ?? "—";

  const score = attempts.reduce((s, a) => s + (a.correct ? (a.hintUsed ? 0.5 : 1) : 0), 0);
  const accuracy = total ? correct / total : 0;

  return { total, correct, accuracy, avgTime, weakness, score };
}

export function computeClassStats(classId: string, names: string[]) {
  const perStudent = names.map((n) => {
    const attempts = loadStudentAttempts(classId, n);
    return { name: n, ...computeStudentStats(attempts) };
  });
  const avgScore = perStudent.length
    ? perStudent.reduce((s, p) => s + p.score, 0) / perStudent.length
    : 0;
  const avgAcc = perStudent.length
    ? perStudent.reduce((s, p) => s + p.accuracy, 0) / perStudent.length
    : 0;
  return { perStudent, avgScore, avgAcc };
}