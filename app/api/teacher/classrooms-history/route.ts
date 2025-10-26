import { NextRequest, NextResponse } from "next/server";
import { createServerClient } from "@/src/lib/supabase/server";

/**
 * Simplified Classroom History API
 * Returns basic classroom information with scores
 */
export async function GET(_req: NextRequest) {
  const supabase = await createServerClient();
  const { data: { session } } = await supabase.auth.getSession();
  if (!session) return NextResponse.json({ error: "unauthorized" }, { status: 401 });

  try {
    console.log("🔍 Fetching simple classroom history for teacher:", session.user.id);

    // Get all classrooms for this teacher
    const { data: classrooms, error: classroomErr } = await supabase
      .from("classrooms")
      .select("id, name, join_code, created_at")
      .eq("teacher_id", session.user.id)
      .order("created_at", { ascending: false });

    if (classroomErr) {
      console.error("Classrooms error:", classroomErr);
      return NextResponse.json({ error: classroomErr.message }, { status: 400 });
    }

    if (!classrooms || classrooms.length === 0) {
      return NextResponse.json({ classrooms: [] });
    }

    const classroomIds = classrooms.map(c => c.id);

    // Get all runs for these classrooms
    const { data: runs, error: runsErr } = await supabase
      .from("classroom_runs")
      .select("id, classroom_id, topic, status, created_at")
      .in("classroom_id", classroomIds)
      .order("created_at", { ascending: false });

    if (runsErr) {
      console.error("Runs error:", runsErr);
      return NextResponse.json({ error: runsErr.message }, { status: 400 });
    }

    // Get all submissions for these runs
    let submissions: any[] = [];
    if (runs && runs.length > 0) {
      const runIds = runs.map(r => r.id);

      // Try run_submissions first
      const { data: subData, error: subErr } = await supabase
        .from("run_submissions")
        .select("id, run_id, student_id, result, created_at")
        .in("run_id", runIds);

      if (!subErr && subData) {
        submissions = subData;
        console.log(`Using run_submissions table: ${submissions.length} records`);
      } else {
        // Try run_participants as fallback
        const { data: partData, error: partErr } = await supabase
          .from("run_participants")
          .select("id, run_id, student_id, score_stars, answers, submitted_at")
          .in("run_id", runIds);

        if (!partErr && partData) {
          console.log(`Using run_participants table: ${partData.length} records`);
          // Transform run_participants data to match run_submissions format
          submissions = partData.map((p: any) => {
            let score = p.score_stars || 0;
            let total = 10;
            
            if (p.answers && Array.isArray(p.answers)) {
              total = p.answers.length;
              score = p.answers.filter((a: any) => a?.correct).length;
            }
            
            return {
              id: p.id,
              run_id: p.run_id,
              student_id: p.student_id,
              result: { correct: score, total: total },
              created_at: p.submitted_at
            };
          });
        }
      }
    }

    // Group runs by classroom and calculate scores
    const result = classrooms.map(classroom => {
      const classroomRuns = runs?.filter(r => r.classroom_id === classroom.id) || [];
      const classroomSubmissions = submissions.filter(s =>
        classroomRuns.some(r => r.id === s.run_id)
      );
      
      // Calculate average score for this classroom
      let totalScore = 0;
      let totalPossible = 0;
      let submissionCount = 0;
      
      classroomSubmissions.forEach(sub => {
        if (sub.result) {
          totalScore += sub.result.correct || 0;
          totalPossible += sub.result.total || 0;
          submissionCount++;
        }
      });
      
      const averageScore = totalPossible > 0 ? Math.round((totalScore / totalPossible) * 100) : 0;
      
      return {
        id: classroom.id,
        name: classroom.name,
        join_code: classroom.join_code,
        created_at: classroom.created_at,
        runs_count: classroomRuns.length,
        submissions_count: submissionCount,
        average_score: averageScore,
        runs: classroomRuns.map(run => {
          const runSubmissions = submissions.filter(s => s.run_id === run.id);
          let runTotalScore = 0;
          let runTotalPossible = 0;
          
          runSubmissions.forEach(sub => {
            if (sub.result) {
              runTotalScore += sub.result.correct || 0;
              runTotalPossible += sub.result.total || 0;
            }
          });
          
          const runAverageScore = runTotalPossible > 0 ? Math.round((runTotalScore / runTotalPossible) * 100) : 0;
          
          return {
            id: run.id,
            topic: run.topic,
            status: run.status,
            created_at: run.created_at,
            submissions_count: runSubmissions.length,
            average_score: runAverageScore
          };
        })
      };
    });

    console.log(`✅ Returning ${result.length} classrooms with history`);
    return NextResponse.json({ classrooms: result });
  } catch (e: any) {
    console.error("Unexpected error:", e);
    return NextResponse.json({ error: e?.message || "unexpected_error" }, { status: 500 });
  }
}

