"use client";
import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { createClient } from "@/src/lib/supabase/client";
import TeacherGate from "@/src/components/TeacherGate";

// Force dynamic rendering for authenticated pages
export const dynamic = 'force-dynamic';

type Classroom = { id: string; name: string; created_at: string; join_code?: string };

export default function TeacherClassrooms() {
  const router = useRouter();
  const supabase = createClient();
  const [classrooms, setClassrooms] = useState<Classroom[]>([]);
  const [deletingId, setDeletingId] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [newName, setNewName] = useState("");
  const [loadingCreate, setLoadingCreate] = useState(false);

  useEffect(() => {
    loadClassrooms();
  }, []);

  const loadClassrooms = async () => {
    setLoading(true);
    setError(null);
    try {
      const r = await fetch("/api/teacher/my-classrooms");
      const j = await r.json();
      
      if (!r.ok) {
        if (r.status === 401) {
          router.replace("/auth");
          return;
        }
        throw new Error(j?.error || "Failed to load classrooms");
      }
      
      setClassrooms(j.items ?? j.classrooms ?? []);
    } catch (e: any) {
      setError(e.message);
    } finally {
      setLoading(false);
    }
  };

  const createClassroom = async () => {
    setError(null);
    if (!newName.trim() || newName.trim().length < 2) {
      setError("Classroom name required (at least 2 characters)");
      return;
    }

    setLoadingCreate(true);

    try {
      const { data: { session } } = await supabase.auth.getSession();
      if (!session) {
        router.replace("/auth");
        return;
      }

      const join_code = Math.random().toString(36).slice(2, 8).toUpperCase();
      const { data: created, error: insErr } = await supabase
        .from("classrooms")
        .insert({ teacher_id: session.user.id, name: newName.trim(), join_code })
        .select()
        .single();

      if (insErr) {
        throw new Error(insErr.message || "Failed to create classroom");
      }

      setNewName("");
      await loadClassrooms();
    } catch (e: any) {
      setError(e.message);
    } finally {
      setLoadingCreate(false);
    }
  };

  async function deleteClassroom(id: string) {
    if (!confirm("Delete this classroom? This cannot be undone.")) return;
    setDeletingId(id);
    try {
      const r = await fetch("/api/classrooms/delete", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ classroomId: id }),
      });
      const j = await r.json();
      if (!r.ok) throw new Error(j?.error || "delete failed");
      setClassrooms(prev => prev.filter(c => c.id !== id));
    } catch (e: any) {
      alert(e.message);
    } finally {
      setDeletingId(null);
    }
  }

  return (
    <TeacherGate>
      <div className="min-h-screen p-6 bg-gradient-to-br from-purple-50 to-blue-50">
        <div className="max-w-3xl mx-auto space-y-6">
          {/* Header */}
          <div className="flex items-center justify-between">
            <h1 className="text-3xl font-bold text-gray-900">Your Classrooms</h1>
            <Link href="/teacher/dashboard" className="text-sm text-indigo-600 hover:text-indigo-700 underline">
              Back to Dashboard
            </Link>
          </div>

          {/* Error Message */}
          {error && (
            <div className="rounded-xl bg-red-50 border border-red-200 p-3 text-red-700 text-sm">
              {error}
            </div>
          )}

          {/* Create Classroom Card */}
          <div className="rounded-2xl border border-gray-200 bg-white p-6 shadow-lg space-y-3">
            <h2 className="text-xl font-semibold">Create New Classroom</h2>
            <div className="flex gap-3">
              <input
                className="flex-1 border border-gray-300 rounded-xl px-4 py-2 focus:outline-none focus:ring-2 focus:ring-indigo-500"
                placeholder="e.g., Python Basics"
                value={newName}
                onChange={(e) => setNewName(e.target.value)}
                onKeyPress={(e) => e.key === 'Enter' && createClassroom()}
                disabled={loadingCreate}
              />
              <button
                onClick={createClassroom}
                disabled={loadingCreate || newName.trim().length < 2}
                className="px-6 py-2 rounded-xl bg-indigo-600 text-white disabled:opacity-60 hover:bg-indigo-700 transition-colors"
              >
                {loadingCreate ? "Creating..." : "Create"}
              </button>
            </div>
          </div>

          {/* Classrooms List */}
          <div className="rounded-2xl border border-gray-200 bg-white p-6 shadow-lg">
            <h2 className="text-xl font-semibold mb-4">All Classrooms</h2>
            
            {loading ? (
              <p className="text-gray-500">Loading classrooms...</p>
            ) : classrooms.length === 0 ? (
              <div className="text-sm text-gray-600">No classrooms yet. Create your first one above.</div>
            ) : (
              <div className="space-y-3">
                {classrooms.map((c) => (
                  <div key={c.id} className="rounded-xl border border-gray-200 p-4 flex items-center justify-between hover:bg-gray-50 transition-colors">
                    <div>
                      <div className="font-medium text-gray-900">{c.name}</div>
                      <div className="text-xs text-gray-500 mt-1">
                        Created {new Date(c.created_at).toLocaleDateString()}
                        {c.join_code ? <> · Join Code: <span className="font-semibold text-indigo-600">{c.join_code}</span></> : null}
                      </div>
                    </div>
                    <div className="flex items-center gap-2">
                      <Link 
                        href={`/teacher/classroom/${c.id}`} 
                        className="px-4 py-2 rounded-lg border border-gray-300 hover:bg-white transition-colors"
                      >
                        View
                      </Link>
                      <button
                        onClick={() => deleteClassroom(c.id)}
                        disabled={deletingId === c.id}
                        className="px-4 py-2 rounded-lg border border-red-200 text-red-600 hover:bg-red-50 disabled:opacity-60 transition-colors"
                      >
                        {deletingId === c.id ? "Deleting…" : "Delete"}
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      </div>
    </TeacherGate>
  );
}

