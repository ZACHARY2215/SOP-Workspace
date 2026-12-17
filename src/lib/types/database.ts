export type UserRole = "ceo" | "manager" | "worker";

export type AccountStatus = "invited" | "active";

export type SopStatus = "draft" | "published";

export type SopFlagStatus = "open" | "resolved";

export type ChatChannelType = "public" | "leadership" | "dm";

export type ChatReactionEmoji = "👍" | "✅" | "👀" | "🔥";

export type WorkspaceNotificationType =
  | "chat_mention"
  | "chat_dm"
  | "sop_flagged"
  | "sop_updated";

export interface Profile {
  id: string;
  full_name: string | null;
  email: string | null;
  avatar_url: string | null;
  role: UserRole;
  account_status?: AccountStatus;
  invited_at?: string | null;
  activated_at?: string | null;
  created_at: string;
}

export interface Category {
  id: string;
  name: string;
  created_by: string | null;
  created_at: string;
}

export interface Sop {
  id: string;
  title: string;
  category_id: string;
  status: SopStatus;
  created_by: string | null;
  is_pinned: boolean;
  verified_at: string | null;
  verified_by: string | null;
  current_version: number;
  created_at: string;
  updated_at: string;
}

export interface StepCalloutBox {
  x: number; // normalized 0..1
  y: number; // normalized 0..1
  w: number; // normalized 0..1
  h: number; // normalized 0..1
  label?: string;
}

export interface SopStep {
  id: string;
  sop_id: string;
  step_order: number;
  title: string;
  description: string | null;
  image_path: string | null;
  image_hint?: string | null;
  narration_script?: string | null;
  callout_box?: StepCalloutBox | null;
}

export interface SopQuizQuestion {
  id: string;
  sop_id: string;
  question_order: number;
  question: string;
  options: string[];
  correct_index: number;
  explanation: string | null;
  created_at: string;
}

export interface SopQuizAttempt {
  id: string;
  sop_id: string;
  sop_version: number;
  user_id: string;
  entered_name: string;
  score: number;
  total_questions: number;
  passed: boolean;
  attempt_number: number;
  answers: number[];
  created_at: string;
}

export interface SopAcknowledgment {
  id: string;
  sop_id: string;
  user_id: string;
  acknowledged_version: number;
  acknowledged_at: string;
}

export interface SopStepFlag {
  id: string;
  sop_id: string;
  step_id: string | null;
  step_title_snapshot: string;
  reported_by: string | null;
  note: string;
  status: SopFlagStatus;
  resolved_by: string | null;
  resolved_at: string | null;
  created_at: string;
}

export interface SopVersionStepSnapshot {
  id: string;
  step_order: number;
  title: string;
  description: string | null;
  image_path: string | null;
  image_hint?: string | null;
  narration_script?: string | null;
  callout_box?: StepCalloutBox | null;
}

export interface SopVersion {
  id: string;
  sop_id: string;
  version_number: number;
  title: string;
  category_id: string | null;
  status: SopStatus;
  steps_snapshot: SopVersionStepSnapshot[];
  created_by: string | null;
  change_note: string | null;
  created_at: string;
}

export interface ChatChannel {
  id: string;
  slug: string | null;
  name: string;
  description: string | null;
  type: ChatChannelType;
  is_announcement: boolean;
  dm_key: string | null;
  created_by: string | null;
  created_at: string;
  last_message_at: string;
}

export interface ChatMessage {
  id: string;
  channel_id: string;
  sender_id: string | null;
  body: string;
  reply_to_id: string | null;
  referenced_sop_id: string | null;
  attachment_path: string | null;
  edited_at: string | null;
  created_at: string;
}

export interface ChatReaction {
  id: string;
  message_id: string;
  user_id: string;
  emoji: ChatReactionEmoji;
  created_at: string;
}

export interface WorkspaceNotification {
  id: string;
  user_id: string;
  actor_id: string | null;
  type: WorkspaceNotificationType;
  title: string;
  body: string | null;
  href: string;
  is_read: boolean;
  created_at: string;
}

export interface SopBookmark {
  user_id: string;
  sop_id: string;
  created_at: string;
}

export interface AuditLog {
  id: string;
  actor_id: string | null;
  action: string;
  entity_type: string;
  entity_id: string | null;
  summary: string;
  metadata: Record<string, unknown>;
  created_at: string;
}

export interface TrainingTrack {
  id: string;
  title: string;
  description: string | null;
  created_by: string | null;
  created_at: string;
  updated_at: string;
}

export interface TrainingTrackSop {
  id: string;
  track_id: string;
  sop_id: string;
  item_order: number;
}

export interface TrainingTrackAssignment {
  id: string;
  track_id: string;
  target_role: UserRole | null;
  target_user_id: string | null;
  due_date: string | null;
  assigned_by: string | null;
  created_at: string;
}

export type SopRunStatus = "in_progress" | "completed";

export interface SopRun {
  id: string;
  sop_id: string | null;
  sop_version: number;
  sop_title_snapshot: string;
  run_label: string;
  started_by: string;
  status: SopRunStatus;
  total_steps: number;
  completed_steps: number;
  signoff_name: string | null;
  started_at: string;
  completed_at: string | null;
  updated_at: string;
}

export interface SopRunStep {
  id: string;
  run_id: string;
  step_id: string | null;
  step_order: number;
  step_title_snapshot: string;
  is_completed: boolean;
  note: string | null;
  completed_at: string | null;
}
