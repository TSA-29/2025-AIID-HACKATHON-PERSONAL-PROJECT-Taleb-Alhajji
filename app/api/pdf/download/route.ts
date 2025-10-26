import { NextResponse } from "next/server";
import { createServerClient } from "@/src/lib/supabase/server";

export async function GET(req: Request) {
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
    const filePath = searchParams.get("path");

    if (!filePath) {
      return NextResponse.json({ error: "File path required" }, { status: 400 });
    }

    // Verify the file belongs to the user
    if (!filePath.startsWith(user.id)) {
      return NextResponse.json({ error: "Unauthorized access" }, { status: 403 });
    }

    // Get the file from storage
    const { data, error } = await supabase
      .storage
      .from("pdfs")
      .download(filePath);

    if (error) {
      return NextResponse.json({ error: error.message }, { status: 404 });
    }

    // Convert blob to buffer
    const buffer = Buffer.from(await data.arrayBuffer());

    // Determine content type based on file extension
    const contentType = filePath.endsWith('.pdf') 
      ? 'application/pdf' 
      : 'text/plain';

    // Return the file
    return new NextResponse(buffer, {
      headers: {
        'Content-Type': contentType,
        'Content-Disposition': `inline; filename="${filePath.split('/').pop()}"`,
      },
    });
  } catch (e: any) {
    return NextResponse.json(
      { error: e?.message || "Unknown error" },
      { status: 500 }
    );
  }
}

