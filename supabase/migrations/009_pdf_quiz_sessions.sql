-- Migration: PDF Quiz Sessions
-- Description: Create table for storing student PDF quiz sessions with results and feedback

-- Create pdf_quiz_sessions table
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

-- Create index for faster student lookups
CREATE INDEX IF NOT EXISTS idx_pdf_quiz_sessions_student_id 
  ON pdf_quiz_sessions(student_id);

-- Create index for completed sessions
CREATE INDEX IF NOT EXISTS idx_pdf_quiz_sessions_completed 
  ON pdf_quiz_sessions(student_id, completed_at DESC);

-- Enable RLS
ALTER TABLE pdf_quiz_sessions ENABLE ROW LEVEL SECURITY;

-- RLS Policy: Students can only view/modify their own quiz sessions
CREATE POLICY "Students can manage their own PDF quiz sessions"
  ON pdf_quiz_sessions
  FOR ALL
  USING (auth.uid() = student_id)
  WITH CHECK (auth.uid() = student_id);

-- Add comments for documentation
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

