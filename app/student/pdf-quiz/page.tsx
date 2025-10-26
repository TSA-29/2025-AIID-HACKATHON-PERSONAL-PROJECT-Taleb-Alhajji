"use client";
import { useState } from "react";
import Link from "next/link";
import dynamicImport from "next/dynamic";
import QuizV2Result from "@/components/quiz/QuizV2Result";

const QuizV2Display = dynamicImport(() => import("@/components/quiz/QuizV2Display"), { ssr: false });

// Force dynamic rendering for authenticated pages
export const dynamic = 'force-dynamic';

export default function PDFQuizPage() {
  const [file, setFile] = useState<File | null>(null);
  const [count, setCount] = useState(5);
  const [sessionId, setSessionId] = useState<string | null>(null);
  const [quiz, setQuiz] = useState<any>(null);
  const [result, setResult] = useState<any>(null);
  const [feedback, setFeedback] = useState<any>(null);
  const [loading, setLoading] = useState(false);
  const [uploadProgress, setUploadProgress] = useState("");

  async function start() {
    if (!file) {
      alert("Please select a PDF file first");
      return;
    }

    setLoading(true);
    setUploadProgress("Uploading PDF...");
    
    try {
      const formData = new FormData();
      formData.append("file", file);
      formData.append("count", count.toString());

      setUploadProgress("Extracting text from PDF...");
      
      const r = await fetch("/api/pdf-quiz/start", {
        method: "POST",
        body: formData,
      });
      
      const j = await r.json();
      if (!r.ok) throw new Error(j?.error || "Failed to generate quiz");
      
      setSessionId(j.sessionId);
      setQuiz(j.quiz);
      setResult(null);
      setUploadProgress("");
    } catch (error: any) {
      alert(error.message || "Failed to generate quiz");
      setUploadProgress("");
    } finally {
      setLoading(false);
    }
  }

  async function submit(answers: { id: string; answer: string }[]) {
    if (!sessionId) return;
    
    const r = await fetch("/api/pdf-quiz/submit", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ sessionId, answers }),
    });
    
    const j = await r.json();
    if (!r.ok) return alert(j?.error || "Submit failed");
    
    setResult(j.result);
    setFeedback(j.feedback);
  }

  function handleFileChange(e: React.ChangeEvent<HTMLInputElement>) {
    const selectedFile = e.target.files?.[0];
    if (selectedFile && selectedFile.type === "application/pdf") {
      setFile(selectedFile);
    } else if (selectedFile) {
      alert("Please select a PDF file");
      e.target.value = "";
    }
  }

  return (
    <div className="max-w-3xl mx-auto p-6 space-y-6">
      <div className="flex items-center justify-between">
        <h1 className="text-2xl font-semibold">PDF Quiz Generator</h1>
        <Link href="/student" className="text-sm underline">Back to Dashboard</Link>
      </div>

      {!quiz ? (
        <div className="space-y-4 rounded-lg border-2 border-gray-200 p-6 bg-white shadow-sm">
          <div>
            <h2 className="text-lg font-medium mb-2">Upload Your Study Material</h2>
            <p className="text-sm text-gray-600 mb-4">
              Upload a PDF document and we'll generate quiz questions to test your understanding
            </p>
          </div>

          <div className="space-y-4">
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-2">
                Select PDF File
              </label>
              <input
                type="file"
                accept=".pdf"
                onChange={handleFileChange}
                className="block w-full text-sm text-gray-500 file:mr-4 file:py-2 file:px-4 file:rounded-md file:border-0 file:text-sm file:font-semibold file:bg-orange-50 file:text-orange-700 hover:file:bg-orange-100"
              />
              {file && (
                <p className="mt-2 text-sm text-gray-600">
                  Selected: <span className="font-medium">{file.name}</span>
                </p>
              )}
            </div>

            <div>
              <label className="block text-sm font-medium text-gray-700 mb-2">
                Number of Questions
              </label>
              <input
                type="number"
                min={1}
                max={12}
                className="w-32 border border-gray-300 rounded-md p-2 focus:ring-2 focus:ring-orange-500 focus:border-orange-500"
                value={count}
                onChange={(e) => setCount(Math.max(1, Math.min(12, Number(e.target.value) || 1)))}
              />
              <p className="mt-1 text-xs text-gray-500">Choose between 1-12 questions</p>
            </div>

            {uploadProgress && (
              <div className="bg-blue-50 border border-blue-200 rounded-md p-3">
                <p className="text-sm text-blue-700">{uploadProgress}</p>
              </div>
            )}

            <button
              onClick={start}
              disabled={loading || !file}
              className="w-full px-4 py-3 rounded-md bg-orange-600 text-white font-medium hover:bg-orange-700 disabled:opacity-60 disabled:cursor-not-allowed transition-colors"
            >
              {loading ? "Generating Quiz..." : "Generate Quiz from PDF"}
            </button>
          </div>

          <div className="pt-4 border-t border-gray-200">
            <Link href="/student/pdf-quiz/history" className="text-sm text-orange-600 hover:text-orange-700 underline">
              View Quiz History
            </Link>
          </div>
        </div>
      ) : (
        <>
          <div className="bg-orange-50 border border-orange-200 rounded-lg p-4">
            <p className="text-sm text-orange-800">
              📄 Quiz generated from: <span className="font-medium">{file?.name}</span>
            </p>
          </div>

          <QuizV2Display quiz={quiz} onSubmit={submit} />
          
          {result && (
            <>
              <QuizV2Result 
                total={result.total} 
                correct={result.correct} 
                per_question={result.per_question} 
                feedback={feedback} 
              />
              
              {feedback?.review_topics && feedback.review_topics.length > 0 && (
                <div className="bg-blue-50 border border-blue-200 rounded-lg p-6">
                  <h3 className="text-lg font-semibold text-blue-900 mb-3">
                    📚 Suggested Review Topics
                  </h3>
                  <ul className="space-y-2">
                    {feedback.review_topics.map((topic: string, idx: number) => (
                      <li key={idx} className="flex items-start">
                        <span className="text-blue-600 mr-2">•</span>
                        <span className="text-blue-800">{topic}</span>
                      </li>
                    ))}
                  </ul>
                  <p className="text-sm text-blue-700 mt-4">
                    💡 Review these topics from your PDF to strengthen your understanding.
                  </p>
                </div>
              )}
            </>
          )}
          
          <div className="flex gap-3">
            <button
              onClick={() => { 
                setQuiz(null); 
                setSessionId(null); 
                setResult(null); 
                setFeedback(null); 
                setFile(null); 
              }}
              className="px-4 py-2 rounded-md border border-gray-300 hover:bg-gray-50 transition-colors"
            >
              New Quiz
            </button>
            <Link 
              href="/student/pdf-quiz/history" 
              className="px-4 py-2 rounded-md border border-gray-300 hover:bg-gray-50 transition-colors inline-block"
            >
              View History
            </Link>
            <Link 
              href="/student" 
              className="px-4 py-2 rounded-md border border-gray-300 hover:bg-gray-50 transition-colors inline-block"
            >
              Back to Dashboard
            </Link>
          </div>
        </>
      )}
    </div>
  );
}

