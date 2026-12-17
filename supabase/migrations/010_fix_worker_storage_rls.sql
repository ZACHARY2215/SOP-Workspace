-- 010_fix_worker_storage_rls.sql
-- Allows Workers to SELECT (for upsert conflict checks & signed preview URLs) their own draft SOP visuals.

DROP POLICY IF EXISTS sop_images_select_authenticated ON storage.objects;
CREATE POLICY sop_images_select_authenticated
  ON storage.objects
  FOR SELECT
  TO authenticated
  USING (
    bucket_id = 'sop-images'
    AND (
      (SELECT private.get_my_role()) IN ('manager', 'ceo')
      OR owner = (SELECT auth.uid())
      OR EXISTS (
        SELECT 1
        FROM public.sops s
        WHERE s.id::text = (storage.foldername(name))[1]
          AND (
            s.status = 'published'
            OR s.created_by = (SELECT auth.uid())
          )
      )
    )
  );
