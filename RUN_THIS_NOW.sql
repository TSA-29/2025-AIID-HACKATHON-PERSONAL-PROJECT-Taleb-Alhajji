-- ====================================================================
-- RUN THIS IN SUPABASE SQL EDITOR - It will diagnose AND fix issues
-- ====================================================================

-- STEP 1: Check current state
DO $$
DECLARE
    has_table boolean;
    record_count int := 0;
    policy_count int := 0;
BEGIN
    -- Check if run_submissions exists
    SELECT EXISTS (
        SELECT FROM information_schema.tables 
        WHERE table_schema = 'public' AND table_name = 'run_submissions'
    ) INTO has_table;
    
    RAISE NOTICE '=================================';
    RAISE NOTICE 'DIAGNOSTIC RESULTS:';
    RAISE NOTICE '=================================';
    
    IF has_table THEN
        RAISE NOTICE '✅ run_submissions table EXISTS';
        
        -- Count records
        SELECT COUNT(*) INTO record_count FROM run_submissions;
        RAISE NOTICE 'Records in table: %', record_count;
        
        -- Count policies
        SELECT COUNT(*) INTO policy_count FROM pg_policies WHERE tablename = 'run_submissions';
        RAISE NOTICE 'RLS policies: % (need 2)', policy_count;
        
        IF record_count = 0 THEN
            RAISE NOTICE '';
            RAISE NOTICE '⚠️  TABLE IS EMPTY - No students have submitted yet!';
            RAISE NOTICE '   1. Have a student take the quiz';
            RAISE NOTICE '   2. Make sure they click SUBMIT';
            RAISE NOTICE '   3. Check Supabase Logs for errors';
        ELSE
            RAISE NOTICE '';
            RAISE NOTICE '✅ You have % submission(s)!', record_count;
            RAISE NOTICE '   If Scores Board is empty, check the runId';
        END IF;
        
        IF policy_count < 2 THEN
            RAISE NOTICE '';
            RAISE NOTICE '⚠️  MISSING RLS POLICIES!';
            RAISE NOTICE '   Will fix this below...';
        END IF;
    ELSE
        RAISE NOTICE '❌ run_submissions table DOES NOT EXIST';
        RAISE NOTICE '   Will create it below...';
    END IF;
    
    RAISE NOTICE '=================================';
END $$;

-- STEP 2: Create table if missing
CREATE TABLE IF NOT EXISTS public.run_submissions (
  id uuid primary key default gen_random_uuid(),
  run_id uuid not null references public.classroom_runs(id) on delete cascade,
  student_id uuid not null references public.profiles(id) on delete cascade,
  answers jsonb,
  result jsonb,
  feedback jsonb,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique(run_id, student_id)
);

-- STEP 3: Add indexes
CREATE INDEX IF NOT EXISTS idx_run_submissions_run ON public.run_submissions(run_id);
CREATE INDEX IF NOT EXISTS idx_run_submissions_student ON public.run_submissions(student_id);

-- STEP 4: Enable RLS
ALTER TABLE public.run_submissions ENABLE ROW LEVEL SECURITY;

-- STEP 5: Create policies
DROP POLICY IF EXISTS "students_manage_own" ON public.run_submissions;
CREATE POLICY "students_manage_own" ON public.run_submissions
FOR ALL USING (student_id = auth.uid()) WITH CHECK (student_id = auth.uid());

DROP POLICY IF EXISTS "teachers_read_classroom" ON public.run_submissions;
CREATE POLICY "teachers_read_classroom" ON public.run_submissions
FOR SELECT USING (
  EXISTS (
    SELECT 1 FROM classroom_runs r
    INNER JOIN classrooms c ON c.id = r.classroom_id
    WHERE r.id = run_submissions.run_id AND c.teacher_id = auth.uid()
  )
);

-- STEP 6: Verify setup
DO $$
DECLARE
    has_table boolean;
    policy_count int;
BEGIN
    SELECT EXISTS (
        SELECT FROM information_schema.tables 
        WHERE table_schema = 'public' AND table_name = 'run_submissions'
    ) INTO has_table;
    
    SELECT COUNT(*) INTO policy_count FROM pg_policies WHERE tablename = 'run_submissions';
    
    RAISE NOTICE '';
    RAISE NOTICE '=================================';
    RAISE NOTICE 'SETUP COMPLETE!';
    RAISE NOTICE '=================================';
    
    IF has_table THEN
        RAISE NOTICE '✅ Table: run_submissions';
    END IF;
    
    IF policy_count >= 2 THEN
        RAISE NOTICE '✅ Policies: % policies active', policy_count;
    END IF;
    
    RAISE NOTICE '';
    RAISE NOTICE 'NEXT STEPS:';
    RAISE NOTICE '1. Refresh your browser';
    RAISE NOTICE '2. Have a student submit a quiz';
    RAISE NOTICE '3. Click the Refresh button on Scores Board';
    RAISE NOTICE '=================================';
END $$;

-- BONUS: Show recent classroom runs and their submissions
SELECT 
    cr.id as run_id,
    cr.topic,
    cr.status,
    cr.created_at as run_created,
    c.name as classroom_name,
    (SELECT COUNT(*) FROM run_submissions WHERE run_id = cr.id) as submission_count
FROM classroom_runs cr
INNER JOIN classrooms c ON c.id = cr.classroom_id
ORDER BY cr.created_at DESC
LIMIT 5;

