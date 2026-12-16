import { createClient } from "@/lib/supabase/server";

interface RecordAuditEventInput {
  actorId: string;
  action: string;
  entityType: "sop" | "category" | "team" | "account";
  entityId?: string | null;
  summary: string;
  metadata?: Record<string, unknown>;
}

export async function recordAuditEvent({
  actorId,
  action,
  entityType,
  entityId = null,
  summary,
  metadata = {},
}: RecordAuditEventInput): Promise<void> {
  try {
    const supabase = await createClient();
    await supabase.from("audit_logs").insert({
      actor_id: actorId,
      action,
      entity_type: entityType,
      entity_id: entityId,
      summary,
      metadata,
    });
  } catch {
    // Audit logging is best-effort and must not break primary mutations
  }
}
