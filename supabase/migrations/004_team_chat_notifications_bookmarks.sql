-- ============================================================================
-- SOP Workspace - Realtime Team Chat, Notifications & Bookmarks
-- Migration: 004_team_chat_notifications_bookmarks.sql
-- ============================================================================

-- ----------------------------------------------------------------------------
-- 1. TABLES
-- ----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.chat_channels (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  slug text UNIQUE CHECK (slug IS NULL OR btrim(slug) <> ''),
  name text NOT NULL CHECK (btrim(name) <> ''),
  description text,
  type text NOT NULL DEFAULT 'public' CHECK (type IN ('public', 'leadership', 'dm')),
  is_announcement boolean NOT NULL DEFAULT false,
  dm_key text UNIQUE,
  created_by uuid REFERENCES public.profiles(id) ON DELETE SET NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  last_message_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS public.chat_channel_members (
  channel_id uuid NOT NULL REFERENCES public.chat_channels(id) ON DELETE CASCADE,
  user_id uuid NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  last_read_at timestamptz NOT NULL DEFAULT now(),
  joined_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (channel_id, user_id)
);

CREATE TABLE IF NOT EXISTS public.chat_messages (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  channel_id uuid NOT NULL REFERENCES public.chat_channels(id) ON DELETE CASCADE,
  sender_id uuid REFERENCES public.profiles(id) ON DELETE SET NULL,
  body text NOT NULL DEFAULT '',
  reply_to_id uuid REFERENCES public.chat_messages(id) ON DELETE SET NULL,
  referenced_sop_id uuid REFERENCES public.sops(id) ON DELETE SET NULL,
  attachment_path text,
  edited_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT chat_messages_non_empty CHECK (
    btrim(body) <> ''
    OR attachment_path IS NOT NULL
    OR referenced_sop_id IS NOT NULL
  )
);

CREATE TABLE IF NOT EXISTS public.chat_message_reactions (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  message_id uuid NOT NULL REFERENCES public.chat_messages(id) ON DELETE CASCADE,
  user_id uuid NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  emoji text NOT NULL CHECK (emoji IN ('👍', '✅', '👀', '🔥')),
  created_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (message_id, user_id, emoji)
);

CREATE TABLE IF NOT EXISTS public.notifications (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  actor_id uuid REFERENCES public.profiles(id) ON DELETE SET NULL,
  type text NOT NULL CHECK (type IN ('chat_mention', 'chat_dm', 'sop_flagged', 'sop_updated')),
  title text NOT NULL CHECK (btrim(title) <> ''),
  body text,
  href text NOT NULL CHECK (btrim(href) <> ''),
  is_read boolean NOT NULL DEFAULT false,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS public.sop_bookmarks (
  user_id uuid NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  sop_id uuid NOT NULL REFERENCES public.sops(id) ON DELETE CASCADE,
  created_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (user_id, sop_id)
);

-- ----------------------------------------------------------------------------
-- 2. PRIVATE ACCESS HELPER & CHANNEL ACTIVITY TRIGGER
-- ----------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION private.can_access_chat_channel(target_channel_id uuid)
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT EXISTS (
    SELECT 1
    FROM public.chat_channels c
    WHERE c.id = target_channel_id
      AND (
        c.type = 'public'
        OR (
          c.type = 'leadership'
          AND private.get_my_role() IN ('manager', 'ceo')
        )
        OR (
          c.type = 'dm'
          AND EXISTS (
            SELECT 1
            FROM public.chat_channel_members m
            WHERE m.channel_id = c.id
              AND m.user_id = (SELECT auth.uid())
          )
        )
      )
  );
$$;

REVOKE ALL ON FUNCTION private.can_access_chat_channel(uuid) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION private.can_access_chat_channel(uuid) TO authenticated, service_role;

CREATE OR REPLACE FUNCTION public.touch_chat_channel_last_message()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  UPDATE public.chat_channels
  SET last_message_at = NEW.created_at
  WHERE id = NEW.channel_id;
  RETURN NEW;
END;
$$;

REVOKE ALL ON FUNCTION public.touch_chat_channel_last_message() FROM PUBLIC, anon, authenticated;

DROP TRIGGER IF EXISTS trg_chat_messages_touch_channel ON public.chat_messages;
CREATE TRIGGER trg_chat_messages_touch_channel
  AFTER INSERT ON public.chat_messages
  FOR EACH ROW
  EXECUTE FUNCTION public.touch_chat_channel_last_message();

-- ----------------------------------------------------------------------------
-- 3. RLS POLICIES (Single policy per action + scalar initPlan wrappers)
-- ----------------------------------------------------------------------------

-- chat_channels
ALTER TABLE public.chat_channels ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS chat_channels_select_rbac ON public.chat_channels;
CREATE POLICY chat_channels_select_rbac
  ON public.chat_channels
  FOR SELECT
  TO authenticated
  USING ((SELECT private.can_access_chat_channel(id)));

DROP POLICY IF EXISTS chat_channels_insert_rbac ON public.chat_channels;
CREATE POLICY chat_channels_insert_rbac
  ON public.chat_channels
  FOR INSERT
  TO authenticated
  WITH CHECK (
    (
      (SELECT private.get_my_role()) IN ('manager', 'ceo')
      AND type IN ('public', 'leadership')
    )
    OR (
      type = 'dm'
      AND created_by = (SELECT auth.uid())
    )
  );

DROP POLICY IF EXISTS chat_channels_update_manager_ceo ON public.chat_channels;
CREATE POLICY chat_channels_update_manager_ceo
  ON public.chat_channels
  FOR UPDATE
  TO authenticated
  USING ((SELECT private.get_my_role()) IN ('manager', 'ceo'))
  WITH CHECK ((SELECT private.get_my_role()) IN ('manager', 'ceo'));

DROP POLICY IF EXISTS chat_channels_delete_ceo ON public.chat_channels;
CREATE POLICY chat_channels_delete_ceo
  ON public.chat_channels
  FOR DELETE
  TO authenticated
  USING (
    (SELECT private.get_my_role()) = 'ceo'
    AND slug IS DISTINCT FROM 'general'
  );

-- chat_channel_members
ALTER TABLE public.chat_channel_members ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS chat_channel_members_select_rbac ON public.chat_channel_members;
CREATE POLICY chat_channel_members_select_rbac
  ON public.chat_channel_members
  FOR SELECT
  TO authenticated
  USING (
    user_id = (SELECT auth.uid())
    OR (SELECT private.can_access_chat_channel(channel_id))
  );

DROP POLICY IF EXISTS chat_channel_members_insert_own ON public.chat_channel_members;
CREATE POLICY chat_channel_members_insert_own
  ON public.chat_channel_members
  FOR INSERT
  TO authenticated
  WITH CHECK (
    user_id = (SELECT auth.uid())
    AND (SELECT private.can_access_chat_channel(channel_id))
  );

DROP POLICY IF EXISTS chat_channel_members_update_own ON public.chat_channel_members;
CREATE POLICY chat_channel_members_update_own
  ON public.chat_channel_members
  FOR UPDATE
  TO authenticated
  USING (user_id = (SELECT auth.uid()))
  WITH CHECK (user_id = (SELECT auth.uid()));

-- chat_messages
ALTER TABLE public.chat_messages ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS chat_messages_select_rbac ON public.chat_messages;
CREATE POLICY chat_messages_select_rbac
  ON public.chat_messages
  FOR SELECT
  TO authenticated
  USING ((SELECT private.can_access_chat_channel(channel_id)));

DROP POLICY IF EXISTS chat_messages_insert_rbac ON public.chat_messages;
CREATE POLICY chat_messages_insert_rbac
  ON public.chat_messages
  FOR INSERT
  TO authenticated
  WITH CHECK (
    sender_id = (SELECT auth.uid())
    AND (SELECT private.can_access_chat_channel(channel_id))
    AND (
      NOT EXISTS (
        SELECT 1
        FROM public.chat_channels c
        WHERE c.id = chat_messages.channel_id
          AND c.is_announcement = true
      )
      OR (SELECT private.get_my_role()) IN ('manager', 'ceo')
    )
  );

DROP POLICY IF EXISTS chat_messages_update_own ON public.chat_messages;
CREATE POLICY chat_messages_update_own
  ON public.chat_messages
  FOR UPDATE
  TO authenticated
  USING (sender_id = (SELECT auth.uid()))
  WITH CHECK (sender_id = (SELECT auth.uid()));

DROP POLICY IF EXISTS chat_messages_delete_rbac ON public.chat_messages;
CREATE POLICY chat_messages_delete_rbac
  ON public.chat_messages
  FOR DELETE
  TO authenticated
  USING (
    sender_id = (SELECT auth.uid())
    OR (SELECT private.get_my_role()) = 'ceo'
  );

-- chat_message_reactions
ALTER TABLE public.chat_message_reactions ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS chat_reactions_select_rbac ON public.chat_message_reactions;
CREATE POLICY chat_reactions_select_rbac
  ON public.chat_message_reactions
  FOR SELECT
  TO authenticated
  USING (
    EXISTS (
      SELECT 1
      FROM public.chat_messages m
      WHERE m.id = chat_message_reactions.message_id
        AND (SELECT private.can_access_chat_channel(m.channel_id))
    )
  );

DROP POLICY IF EXISTS chat_reactions_insert_rbac ON public.chat_message_reactions;
CREATE POLICY chat_reactions_insert_rbac
  ON public.chat_message_reactions
  FOR INSERT
  TO authenticated
  WITH CHECK (
    user_id = (SELECT auth.uid())
    AND EXISTS (
      SELECT 1
      FROM public.chat_messages m
      WHERE m.id = chat_message_reactions.message_id
        AND (SELECT private.can_access_chat_channel(m.channel_id))
    )
  );

DROP POLICY IF EXISTS chat_reactions_delete_own ON public.chat_message_reactions;
CREATE POLICY chat_reactions_delete_own
  ON public.chat_message_reactions
  FOR DELETE
  TO authenticated
  USING (user_id = (SELECT auth.uid()));

-- notifications
ALTER TABLE public.notifications ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS notifications_select_own ON public.notifications;
CREATE POLICY notifications_select_own
  ON public.notifications
  FOR SELECT
  TO authenticated
  USING (user_id = (SELECT auth.uid()));

DROP POLICY IF EXISTS notifications_insert_actor ON public.notifications;
CREATE POLICY notifications_insert_actor
  ON public.notifications
  FOR INSERT
  TO authenticated
  WITH CHECK (actor_id = (SELECT auth.uid()));

DROP POLICY IF EXISTS notifications_update_own ON public.notifications;
CREATE POLICY notifications_update_own
  ON public.notifications
  FOR UPDATE
  TO authenticated
  USING (user_id = (SELECT auth.uid()))
  WITH CHECK (user_id = (SELECT auth.uid()));

DROP POLICY IF EXISTS notifications_delete_own ON public.notifications;
CREATE POLICY notifications_delete_own
  ON public.notifications
  FOR DELETE
  TO authenticated
  USING (user_id = (SELECT auth.uid()));

-- sop_bookmarks
ALTER TABLE public.sop_bookmarks ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS sop_bookmarks_select_own ON public.sop_bookmarks;
CREATE POLICY sop_bookmarks_select_own
  ON public.sop_bookmarks
  FOR SELECT
  TO authenticated
  USING (user_id = (SELECT auth.uid()));

DROP POLICY IF EXISTS sop_bookmarks_insert_own ON public.sop_bookmarks;
CREATE POLICY sop_bookmarks_insert_own
  ON public.sop_bookmarks
  FOR INSERT
  TO authenticated
  WITH CHECK (user_id = (SELECT auth.uid()));

DROP POLICY IF EXISTS sop_bookmarks_delete_own ON public.sop_bookmarks;
CREATE POLICY sop_bookmarks_delete_own
  ON public.sop_bookmarks
  FOR DELETE
  TO authenticated
  USING (user_id = (SELECT auth.uid()));

-- ----------------------------------------------------------------------------
-- 4. PRIVATE STORAGE BUCKET FOR CHAT ATTACHMENTS
-- ----------------------------------------------------------------------------
INSERT INTO storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
VALUES (
  'chat-attachments',
  'chat-attachments',
  false,
  10485760, -- 10 MB
  ARRAY['image/png', 'image/jpeg', 'image/webp', 'image/gif']
)
ON CONFLICT (id) DO UPDATE SET
  public = EXCLUDED.public,
  file_size_limit = EXCLUDED.file_size_limit,
  allowed_mime_types = EXCLUDED.allowed_mime_types;

DROP POLICY IF EXISTS chat_attachments_select_rbac ON storage.objects;
CREATE POLICY chat_attachments_select_rbac
  ON storage.objects
  FOR SELECT
  TO authenticated
  USING (
    bucket_id = 'chat-attachments'
    AND (storage.foldername(name))[1] ~* '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$'
    AND (SELECT private.can_access_chat_channel(((storage.foldername(name))[1])::uuid))
  );

DROP POLICY IF EXISTS chat_attachments_insert_rbac ON storage.objects;
CREATE POLICY chat_attachments_insert_rbac
  ON storage.objects
  FOR INSERT
  TO authenticated
  WITH CHECK (
    bucket_id = 'chat-attachments'
    AND (storage.foldername(name))[1] ~* '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$'
    AND (SELECT private.can_access_chat_channel(((storage.foldername(name))[1])::uuid))
  );

DROP POLICY IF EXISTS chat_attachments_delete_rbac ON storage.objects;
CREATE POLICY chat_attachments_delete_rbac
  ON storage.objects
  FOR DELETE
  TO authenticated
  USING (
    bucket_id = 'chat-attachments'
    AND (
      owner = (SELECT auth.uid())
      OR (SELECT private.get_my_role()) = 'ceo'
    )
  );

-- ----------------------------------------------------------------------------
-- 5. SUPABASE REALTIME PUBLICATION
-- ----------------------------------------------------------------------------
ALTER TABLE public.chat_messages REPLICA IDENTITY FULL;
ALTER TABLE public.chat_message_reactions REPLICA IDENTITY FULL;

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_publication_tables
    WHERE pubname = 'supabase_realtime' AND schemaname = 'public' AND tablename = 'chat_messages'
  ) THEN
    ALTER PUBLICATION supabase_realtime ADD TABLE public.chat_messages;
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM pg_publication_tables
    WHERE pubname = 'supabase_realtime' AND schemaname = 'public' AND tablename = 'chat_message_reactions'
  ) THEN
    ALTER PUBLICATION supabase_realtime ADD TABLE public.chat_message_reactions;
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM pg_publication_tables
    WHERE pubname = 'supabase_realtime' AND schemaname = 'public' AND tablename = 'notifications'
  ) THEN
    ALTER PUBLICATION supabase_realtime ADD TABLE public.notifications;
  END IF;
END
$$;

-- ----------------------------------------------------------------------------
-- 6. SEED DEFAULT WORKSPACE CHANNELS
-- ----------------------------------------------------------------------------
INSERT INTO public.chat_channels (slug, name, description, type, is_announcement)
VALUES
  ('general', 'general', 'Team-wide discussions, quick questions, and daily handoffs.', 'public', false),
  ('announcements', 'announcements', 'Official updates and SOP rollouts from Managers & CEO.', 'public', true),
  ('leadership', 'leadership', 'Private coordination channel for Managers and CEO.', 'leadership', false)
ON CONFLICT (slug) DO NOTHING;

-- ----------------------------------------------------------------------------
-- 7. INDEXES FOR ALL FOREIGN KEYS & QUERY HOT PATHS
-- ----------------------------------------------------------------------------
CREATE INDEX IF NOT EXISTS idx_chat_channels_created_by
  ON public.chat_channels (created_by);
CREATE INDEX IF NOT EXISTS idx_chat_channels_type_last_msg
  ON public.chat_channels (type, last_message_at DESC);
CREATE INDEX IF NOT EXISTS idx_chat_channel_members_user
  ON public.chat_channel_members (user_id, last_read_at);
CREATE INDEX IF NOT EXISTS idx_chat_messages_channel_created
  ON public.chat_messages (channel_id, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_chat_messages_sender_id
  ON public.chat_messages (sender_id);
CREATE INDEX IF NOT EXISTS idx_chat_messages_reply_to_id
  ON public.chat_messages (reply_to_id);
CREATE INDEX IF NOT EXISTS idx_chat_messages_referenced_sop_id
  ON public.chat_messages (referenced_sop_id);
CREATE INDEX IF NOT EXISTS idx_chat_reactions_message_id
  ON public.chat_message_reactions (message_id);
CREATE INDEX IF NOT EXISTS idx_chat_reactions_user_id
  ON public.chat_message_reactions (user_id);
CREATE INDEX IF NOT EXISTS idx_notifications_user_unread_created
  ON public.notifications (user_id, is_read, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_notifications_actor_id
  ON public.notifications (actor_id);
CREATE INDEX IF NOT EXISTS idx_sop_bookmarks_sop_id
  ON public.sop_bookmarks (sop_id);
