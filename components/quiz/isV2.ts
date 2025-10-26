export function isV2Quiz(x: any): x is { topic: string; questions: any[] } {
  return !!x && typeof x.topic === "string" && Array.isArray(x.questions);
}

