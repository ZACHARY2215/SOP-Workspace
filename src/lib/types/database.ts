export type UserRole = "ceo" | "manager" | "worker";

export type SopStatus = "draft" | "published";

export type SopFlagStatus = "open" | "resolved";

export interface Profile {
  id: string;
  full_name: string | null;
  email: string | null;
  avatar_url: string | null;
  role: UserRole;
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

export interface SopStep {
  id: string;
  sop_id: string;
  step_order: number;
  title: string;
  description: string | null;
  image_path: string | null;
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
