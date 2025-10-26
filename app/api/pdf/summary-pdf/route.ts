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
    const documentId = searchParams.get("id");

    if (!documentId) {
      return NextResponse.json({ error: "Document ID required" }, { status: 400 });
    }

    // Get document details
    const { data: doc, error: fetchError } = await supabase
      .from("pdf_summaries")
      .select("*")
      .eq("id", documentId)
      .single();

    if (fetchError || !doc) {
      return NextResponse.json({ error: "Document not found" }, { status: 404 });
    }

    // Verify ownership
    if (doc.user_id !== user.id) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 403 });
    }

    if (!doc.summary) {
      return NextResponse.json({ error: "No summary available" }, { status: 404 });
    }

    // Generate HTML for PDF-like display
    const html = `
<!DOCTYPE html>
<html>
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <title>${doc.title || doc.file_name} - AI Summary</title>
  <style>
    * {
      margin: 0;
      padding: 0;
      box-sizing: border-box;
    }
    
    body {
      font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, 'Helvetica Neue', Arial, sans-serif;
      line-height: 1.6;
      color: #1a1a1a;
      background: #f5f5f5;
      padding: 20px;
    }
    
    .container {
      max-width: 850px;
      margin: 0 auto;
      background: white;
      padding: 60px;
      box-shadow: 0 2px 8px rgba(0,0,0,0.1);
      border-radius: 8px;
    }
    
    .header {
      border-bottom: 3px solid #8b5cf6;
      padding-bottom: 20px;
      margin-bottom: 30px;
    }
    
    .header h1 {
      font-size: 28px;
      color: #1a1a1a;
      margin-bottom: 10px;
      font-weight: 700;
    }
    
    .metadata {
      display: flex;
      flex-wrap: wrap;
      gap: 20px;
      margin-top: 15px;
      font-size: 14px;
      color: #666;
    }
    
    .metadata-item {
      display: flex;
      align-items: center;
      gap: 5px;
    }
    
    .badge {
      display: inline-block;
      padding: 4px 12px;
      background: #8b5cf6;
      color: white;
      border-radius: 12px;
      font-size: 12px;
      font-weight: 600;
      text-transform: uppercase;
      letter-spacing: 0.5px;
    }
    
    .summary-section {
      margin-top: 30px;
    }
    
    .summary-label {
      display: flex;
      align-items: center;
      gap: 10px;
      font-size: 20px;
      font-weight: 700;
      color: #8b5cf6;
      margin-bottom: 20px;
    }
    
    .summary-content {
      font-size: 16px;
      line-height: 1.8;
      color: #333;
      white-space: pre-wrap;
      padding: 20px;
      background: #f9fafb;
      border-left: 4px solid #8b5cf6;
      border-radius: 4px;
    }
    
    .footer {
      margin-top: 40px;
      padding-top: 20px;
      border-top: 1px solid #e5e7eb;
      text-align: center;
      font-size: 12px;
      color: #999;
    }
    
    .print-button {
      position: fixed;
      top: 20px;
      right: 20px;
      padding: 12px 24px;
      background: #8b5cf6;
      color: white;
      border: none;
      border-radius: 8px;
      font-size: 14px;
      font-weight: 600;
      cursor: pointer;
      box-shadow: 0 2px 8px rgba(139, 92, 246, 0.3);
      transition: all 0.2s;
    }
    
    .print-button:hover {
      background: #7c3aed;
      transform: translateY(-1px);
      box-shadow: 0 4px 12px rgba(139, 92, 246, 0.4);
    }
    
    @media print {
      body {
        background: white;
        padding: 0;
      }
      
      .container {
        box-shadow: none;
        padding: 40px;
      }
      
      .print-button {
        display: none;
      }
    }
    
    @media (max-width: 768px) {
      .container {
        padding: 30px 20px;
      }
      
      .header h1 {
        font-size: 22px;
      }
      
      .summary-content {
        font-size: 14px;
        padding: 15px;
      }
    }
  </style>
</head>
<body>
  <button class="print-button" onclick="window.print()">🖨️ Print / Save as PDF</button>
  
  <div class="container">
    <div class="header">
      <h1>${escapeHtml(doc.title || doc.file_name)}</h1>
      <div class="metadata">
        <div class="metadata-item">
          <span>📄 Original File:</span>
          <strong>${escapeHtml(doc.file_name)}</strong>
        </div>
        <div class="metadata-item">
          <span>📅 Created:</span>
          <strong>${new Date(doc.created_at).toLocaleDateString()}</strong>
        </div>
        ${doc.model ? `
        <div class="metadata-item">
          <span>🤖 AI Model:</span>
          <strong>${escapeHtml(doc.model)}</strong>
        </div>
        ` : ''}
      </div>
      <div style="margin-top: 15px;">
        <span class="badge">AI Generated Summary</span>
      </div>
    </div>
    
    <div class="summary-section">
      <div class="summary-label">
        <span>⚡</span>
        <span>AI Summary</span>
      </div>
      <div class="summary-content">${escapeHtml(doc.summary)}</div>
    </div>
    
    ${doc.prompt ? `
    <div style="margin-top: 30px; padding: 15px; background: #fef3c7; border-left: 4px solid #f59e0b; border-radius: 4px;">
      <strong style="color: #92400e;">AI Instructions Used:</strong>
      <p style="margin-top: 5px; color: #78350f;">${escapeHtml(doc.prompt)}</p>
    </div>
    ` : ''}
    
    <div class="footer">
      <p>Generated by AI Document Summarizer</p>
      <p style="margin-top: 5px;">Use the print button above to save this summary as a PDF</p>
    </div>
  </div>
</body>
</html>`;

    // Return HTML
    return new NextResponse(html, {
      headers: {
        'Content-Type': 'text/html; charset=utf-8',
      },
    });
  } catch (e: any) {
    return NextResponse.json(
      { error: e?.message || "Unknown error" },
      { status: 500 }
    );
  }
}

// Helper function to escape HTML
function escapeHtml(text: string): string {
  const map: { [key: string]: string } = {
    '&': '&amp;',
    '<': '&lt;',
    '>': '&gt;',
    '"': '&quot;',
    "'": '&#039;'
  };
  return text.replace(/[&<>"']/g, (m) => map[m]);
}

