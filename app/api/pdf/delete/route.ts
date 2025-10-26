import { NextResponse } from "next/server";
import { createServerClient } from "@/src/lib/supabase/server";

export async function DELETE(req: Request) {
  const supabase = await createServerClient();

  // Auth check
  const {
    data: { user },
    error: authError,
  } = await supabase.auth.getUser();
  
  if (authError || !user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  try {
    const { searchParams } = new URL(req.url);
    const documentId = searchParams.get("id");

    if (!documentId) {
      return NextResponse.json({ error: "Document ID required" }, { status: 400 });
    }

    // Get document details to verify ownership and get file path
    const { data: doc, error: fetchError } = await supabase
      .from("pdf_summaries")
      .select("file_path, user_id")
      .eq("id", documentId)
      .single();

    if (fetchError || !doc) {
      return NextResponse.json({ error: "Document not found" }, { status: 404 });
    }

    // Verify ownership
    if (doc.user_id !== user.id) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 403 });
    }

    // Delete from storage
    const { error: storageError } = await supabase
      .storage
      .from("pdfs")
      .remove([doc.file_path]);

    if (storageError) {
      console.error("Storage deletion error:", storageError);
      // Continue even if storage deletion fails
    }

    // Delete from database
    const { error: deleteError } = await supabase
      .from("pdf_summaries")
      .delete()
      .eq("id", documentId);

    if (deleteError) {
      return NextResponse.json({ error: deleteError.message }, { status: 500 });
    }

    return NextResponse.json({ ok: true, message: "Document deleted successfully" });
  } catch (e: any) {
    return NextResponse.json(
      { error: e?.message || "Unknown error" },
      { status: 500 }
    );
  }
}

