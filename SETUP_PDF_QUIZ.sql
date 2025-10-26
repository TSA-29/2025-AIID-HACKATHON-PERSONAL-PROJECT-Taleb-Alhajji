-- ========================================
-- PDF QUIZ FEATURE - QUICK SETUP SCRIPT
-- ========================================
-- Run this script in your Supabase SQL Editor to set up the PDF Quiz feature
-- This will create the necessary table, indexes, and security policies

-- Step 1: Create the pdf_quiz_sessions table
CREATE TABLE IF NOT EXISTS pdf_quiz_sessions (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  student_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  file_name TEXT NOT NULL,
  file_path TEXT NOT NULL,
  count INTEGER NOT NULL DEFAULT 5,
  quiz JSONB NOT NULL,
  pdf_content TEXT,
  result JSONB,
  feedback JSONB,
  completed_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- Step 2: Create indexes for performance
CREATE INDEX IF NOT EXISTS idx_pdf_quiz_sessions_student_id 
  ON pdf_quiz_sessions(student_id);

CREATE INDEX IF NOT EXISTS idx_pdf_quiz_sessions_completed 
  ON pdf_quiz_sessions(student_id, completed_at DESC);

-- Step 3: Enable Row Level Security
ALTER TABLE pdf_quiz_sessions ENABLE ROW LEVEL SECURITY;

-- Step 4: Create RLS Policy (students can only access their own quizzes)
DROP POLICY IF EXISTS "Students can manage their own PDF quiz sessions" ON pdf_quiz_sessions;

CREATE POLICY "Students can manage their own PDF quiz sessions"
  ON pdf_quiz_sessions
  FOR ALL
  USING (auth.uid() = student_id)
  WITH CHECK (auth.uid() = student_id);

-- Step 5: Add helpful comments
COMMENT ON TABLE pdf_quiz_sessions IS 'Stores student quiz sessions generated from uploaded PDFs';
COMMENT ON COLUMN pdf_quiz_sessions.student_id IS 'User ID of the student who created this quiz';
COMMENT ON COLUMN pdf_quiz_sessions.file_name IS 'Original name of the uploaded PDF file';
COMMENT ON COLUMN pdf_quiz_sessions.file_path IS 'Storage path to the uploaded PDF';
COMMENT ON COLUMN pdf_quiz_sessions.count IS 'Number of questions in the quiz';
COMMENT ON COLUMN pdf_quiz_sessions.quiz IS 'Generated quiz questions in JSON format';
COMMENT ON COLUMN pdf_quiz_sessions.pdf_content IS 'Extracted text content from PDF (for feedback generation)';
COMMENT ON COLUMN pdf_quiz_sessions.result IS 'Quiz grading results in JSON format';
COMMENT ON COLUMN pdf_quiz_sessions.feedback IS 'AI-generated feedback and review topics';
COMMENT ON COLUMN pdf_quiz_sessions.completed_at IS 'Timestamp when student completed the quiz';
COMMENT ON COLUMN pdf_quiz_sessions.created_at IS 'Timestamp when quiz was generated';

-- Step 6: Verify the table was created
SELECT 
  'pdf_quiz_sessions table created successfully!' as status,
  COUNT(*) as initial_record_count
FROM pdf_quiz_sessions;

-- Step 7: Check that the storage bucket exists (should exist from PDF summarizer)
SELECT 
  CASE 
    WHEN EXISTS (
      SELECT 1 FROM storage.buckets WHERE name = 'pdfs'
    ) THEN '✅ Storage bucket "pdfs" exists'
    ELSE '❌ ERROR: Storage bucket "pdfs" not found. Please create it.'
  END as storage_status;

-- ========================================
-- SETUP COMPLETE!
-- ========================================
-- 
-- Next steps:
-- 1. Navigate to /student in your app
-- 2. Click on "PDF Quiz" card
-- 3. Upload a PDF and generate your first quiz!
--
-- For troubleshooting, see PDF_QUIZ_SETUP.md
-- ========================================

