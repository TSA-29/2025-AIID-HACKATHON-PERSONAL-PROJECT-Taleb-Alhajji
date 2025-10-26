import { NextResponse } from "next/server";

export async function POST(req: Request) {
  try {
    const { topic, weakness, profile } = await req.json();

    // simple rule-based recs; replace with LLM later
    const byType: Record<string, any[]> = {
      multiple_choice: [
        { title: "Concept check quiz", type: "exercise", url: "https://www.khanacademy.org/search?page_search_query=" + encodeURIComponent(topic), why: "Short, targeted quizzes reinforce recognition." },
        { title: "Key definitions explainer", type: "article", url: "https://en.wikipedia.org/wiki/" + encodeURIComponent(topic), why: "Review precise definitions and examples." },
        { title: "5-minute overview video", type: "video", url: "https://www.youtube.com/results?search_query=" + encodeURIComponent(topic + " basics"), why: "Quick refresher before practice." }
      ],
      fill_blank: [
        { title: "Formula sheet & cloze drills", type: "exercise", url: "https://www.quizlet.com/search?query=" + encodeURIComponent(topic), why: "Cloze practice improves recall of key terms." },
        { title: "Cheat sheet (PDF)", type: "article", url: "https://www.google.com/search?q=" + encodeURIComponent(topic + " cheat sheet pdf"), why: "Condensed references help memorize blanks." },
        { title: "Worked examples", type: "video", url: "https://www.youtube.com/results?search_query=" + encodeURIComponent(topic + " worked examples"), why: "See steps applied end-to-end." }
      ],
      ordering: [
        { title: "Step-by-step walkthrough", type: "article", url: "https://www.google.com/search?q=" + encodeURIComponent("steps for " + topic), why: "Clarifies the exact sequence required." },
        { title: "Interactive procedure practice", type: "exercise", url: "https://www.google.com/search?q=" + encodeURIComponent(topic + " practice steps"), why: "Repetition cements procedural order." },
        { title: "Mini-lecture on process logic", type: "video", url: "https://www.youtube.com/results?search_query=" + encodeURIComponent(topic + " process"), why: "Explains why the order matters." }
      ]
    };

    const pick = byType[String(weakness)] ?? [
      { title: "Overview article", type: "article", url: "https://www.google.com/search?q=" + encodeURIComponent(topic), why: "Start broad, then practice." },
      { title: "Practice set", type: "exercise", url: "https://www.khanacademy.org/search?page_search_query=" + encodeURIComponent(topic), why: "Apply knowledge to problems." },
      { title: "Short video", type: "video", url: "https://www.youtube.com/results?search_query=" + encodeURIComponent(topic + " basics"), why: "Visual reinforcement." }
    ];

    // tiny personalization: if accuracy low or avg time high, reorder
    const resources = [...pick];
    if (profile?.accuracy < 0.5) {
      resources.sort((a, b) => (a.type === "exercise" ? -1 : 1));
    } else if ((profile?.avgTimeMs ?? 0) > 20000) {
      resources.sort((a, b) => (a.type === "article" ? -1 : 1));
    }

    return NextResponse.json({ topic, weakness, resources });
  } catch {
    return NextResponse.json({ error: "bad_request" }, { status: 400 });
  }
}