import { NextRequest, NextResponse } from "next/server";
import { createServerClient } from "@/src/lib/supabase/server";

export async function GET(_req: NextRequest) {
  const supabase = await createServerClient();
  const { data: { session } } = await supabase.auth.getSession();
  if (!session) return NextResponse.json({ classrooms: [] });

  try {
    // Get classrooms the student has joined
    const { data: memberships, error: membershipError } = await supabase
      .from("classroom_members")
      .select(`
        joined_at,
        classroom_id,
        classrooms!inner(
          id,
          name,
          join_code,
          created_at
        )
      `)
      .eq("student_id", session.user.id)
      .order("joined_at", { ascending: false });

    if (membershipError) {
      console.error("Error fetching classroom memberships:", membershipError);
      return NextResponse.json({ classrooms: [] });
    }

    // Get all runs for these classrooms
    const classroomIds = memberships?.map(m => m.classroom_id) || [];
    const { data: runs, error: runsError } = await supabase
      .from("classroom_runs")
      .select("id, topic, classroom_id")
      .in("classroom_id", classroomIds);

    if (runsError) {
      console.error("Error fetching classroom runs:", runsError);
      // Continue without runs data
    }

    // Get all submissions for these runs
    const runIds = runs?.map(r => r.id) || [];
    const { data: submissions, error: submissionsError } = await supabase
      .from("run_submissions")
      .select("id, run_id, result, created_at")
      .eq("student_id", session.user.id)
      .in("run_id", runIds)
      .order("created_at", { ascending: false });

    if (submissionsError) {
      console.error("Error fetching submissions:", submissionsError);
      // Continue without submissions data
    }

    // Create a map of run_id to topic and classroom_id
    const runMap = new Map();
    (runs || []).forEach(run => {
      runMap.set(run.id, { topic: run.topic, classroom_id: run.classroom_id });
    });

    // Group submissions by classroom and calculate scores
    const classroomStats = new Map();
    (submissions || []).forEach(sub => {
      const runInfo = runMap.get(sub.run_id);
      if (!runInfo) return; // Skip if we don't have run info
      
      const classroomId = runInfo.classroom_id;
      if (!classroomStats.has(classroomId)) {
        classroomStats.set(classroomId, {
          totalQuizzes: 0,
          totalCorrect: 0,
          totalQuestions: 0,
          lastQuizDate: null,
          topics: []
        });
      }
      
      const stats = classroomStats.get(classroomId);
      stats.totalQuizzes++;
      stats.totalCorrect += sub.result?.correct || 0;
      stats.totalQuestions += sub.result?.total || 0;
      
      if (!stats.lastQuizDate || new Date(sub.created_at) > new Date(stats.lastQuizDate)) {
        stats.lastQuizDate = sub.created_at;
      }
      
      // Handle the topic from our run map
      if (runInfo.topic && !stats.topics.includes(runInfo.topic)) {
        stats.topics.push(runInfo.topic);
      }
    });

    // Format the response
    const formattedClassrooms = (memberships || []).map(membership => {
      const classroom = membership.classrooms as any;
      const stats = classroomStats.get(classroom.id) || {
        totalQuizzes: 0,
        totalCorrect: 0,
        totalQuestions: 0,
        lastQuizDate: null,
        topics: []
      };
      
      const averageScore = stats.totalQuestions > 0 
        ? Math.round((stats.totalCorrect / stats.totalQuestions) * 100) 
        : 0;
      
      return {
        id: classroom.id,
        name: classroom.name,
        joinCode: classroom.join_code,
        joinedAt: membership.joined_at,
        totalQuizzes: stats.totalQuizzes,
        averageScore,
        lastQuizDate: stats.lastQuizDate,
        topics: stats.topics
      };
    });

    return NextResponse.json({ classrooms: formattedClassrooms });
  } catch (error) {
    console.error("Unexpected error in student classrooms API:", error);
    return NextResponse.json({ classrooms: [] });
  }
}