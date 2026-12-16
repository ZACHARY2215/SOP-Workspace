"use client";

import { useEffect, useId, useRef, useState, useTransition } from "react";
import { AlertCircle, Hash, Loader2, Lock, X } from "lucide-react";
import { toast } from "sonner";
import { createChannelAction } from "@/app/(workspace)/chat/actions";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import type { ChatChannel } from "@/lib/types/database";
import { createChannelSchema } from "@/lib/validations/chat";
import { cn } from "@/lib/utils";

interface CreateChannelDialogProps {
  open: boolean;
  onClose: () => void;
  onCreated: (channel: ChatChannel) => void;
}

export function CreateChannelDialog({
  open,
  onClose,
  onCreated,
}: CreateChannelDialogProps) {
  const dialogRef = useRef<HTMLDialogElement>(null);
  const nameInputRef = useRef<HTMLInputElement>(null);
  const titleId = useId();
  const errorId = useId();

  const [name, setName] = useState("");
  const [description, setDescription] = useState("");
  const [type, setType] = useState<"public" | "leadership">("public");
  const [isAnnouncement, setIsAnnouncement] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [isPending, startTransition] = useTransition();

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;

    if (open && !dialog.open) {
      setName("");
      setDescription("");
      setType("public");
      setIsAnnouncement(false);
      setError(null);
      dialog.showModal();
      nameInputRef.current?.focus();
    } else if (!open && dialog.open) {
      dialog.close();
    }
  }, [open]);

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;
    if ("closedBy" in HTMLDialogElement.prototype) return;

    let pressedOutside = false;
    const isOutside = (event: PointerEvent) => {
      const rect = dialog.getBoundingClientRect();
      return (
        event.clientX < rect.left ||
        event.clientX > rect.right ||
        event.clientY < rect.top ||
        event.clientY > rect.bottom
      );
    };

    const handlePointerDown = (event: PointerEvent) => {
      pressedOutside = isOutside(event);
    };

    const handlePointerUp = (event: PointerEvent) => {
      if (pressedOutside && isOutside(event) && !isPending) {
        onClose();
      }
      pressedOutside = false;
    };

    dialog.addEventListener("pointerdown", handlePointerDown);
    dialog.addEventListener("pointerup", handlePointerUp);
    return () => {
      dialog.removeEventListener("pointerdown", handlePointerDown);
      dialog.removeEventListener("pointerup", handlePointerUp);
    };
  }, [isPending, onClose]);

  const handleSubmit = (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setError(null);

    const parsed = createChannelSchema.safeParse({
      name,
      description,
      type,
      isAnnouncement,
    });

    if (!parsed.success) {
      setError(parsed.error.issues[0]?.message ?? "Enter a channel name.");
      return;
    }

    startTransition(async () => {
      const result = await createChannelAction(parsed.data);
      if (result.error || !result.channel) {
        setError(result.error ?? "Unable to create channel.");
        return;
      }

      toast.success(`Created #${result.channel.name}`);
      onCreated(result.channel);
      onClose();
    });
  };

  return (
    <dialog
      ref={dialogRef}
      aria-labelledby={titleId}
      onClose={onClose}
      onCancel={(event) => {
        if (isPending) event.preventDefault();
      }}
      {...({ closedby: isPending ? "none" : "any" } as Record<string, string>)}
      className="m-auto w-[calc(100%-2rem)] max-w-md rounded-[10px] bg-surface p-6 text-foreground shadow-[0_14px_40px_var(--shadow-color-strong)] ring-1 ring-border"
    >
      <div className="flex items-center justify-between gap-3">
        <h1
          id={titleId}
          className="text-base font-semibold tracking-tight text-foreground"
        >
          New chat channel
        </h1>
        <button
          type="button"
          onClick={onClose}
          disabled={isPending}
          aria-label="Close channel dialog"
          className="rounded-md p-1.5 text-muted-foreground transition-colors hover:bg-surface-hover hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring cursor-pointer"
        >
          <X className="h-4 w-4" aria-hidden="true" />
        </button>
      </div>

      <form onSubmit={handleSubmit} noValidate className="mt-4 space-y-4">
        <div className="space-y-2">
          <Label htmlFor="chat-channel-name">Channel name</Label>
          <Input
            ref={nameInputRef}
            id="chat-channel-name"
            type="text"
            value={name}
            disabled={isPending}
            maxLength={40}
            placeholder="e.g., operations"
            onChange={(event) => {
              setName(event.target.value);
              if (error) setError(null);
            }}
            aria-invalid={error ? "true" : "false"}
            aria-describedby={error ? errorId : undefined}
          />
        </div>

        <div className="space-y-2">
          <Label htmlFor="chat-channel-desc">Description (optional)</Label>
          <Input
            id="chat-channel-desc"
            type="text"
            value={description}
            disabled={isPending}
            maxLength={200}
            placeholder="What is this channel for?"
            onChange={(event) => setDescription(event.target.value)}
          />
        </div>

        <div className="space-y-2">
          <span className="block text-sm font-medium text-foreground">
            Access
          </span>
          <div className="grid grid-cols-2 gap-2">
            {(
              [
                {
                  id: "public",
                  label: "Everyone",
                  icon: Hash,
                },
                {
                  id: "leadership",
                  label: "Managers & CEO",
                  icon: Lock,
                },
              ] as const
            ).map((opt) => {
              const Icon = opt.icon;
              const selected = type === opt.id;
              return (
                <button
                  key={opt.id}
                  type="button"
                  disabled={isPending}
                  onClick={() => setType(opt.id)}
                  className={cn(
                    "flex items-center justify-center gap-1.5 whitespace-nowrap rounded-md px-3 py-2 text-xs font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring cursor-pointer",
                    selected
                      ? "bg-primary text-primary-foreground"
                      : "bg-surface-elevated text-muted-foreground hover:bg-surface-hover hover:text-foreground"
                  )}
                >
                  <Icon className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>{opt.label}</span>
                </button>
              );
            })}
          </div>
        </div>

        <label className="flex items-center gap-2.5 rounded-md bg-surface-elevated px-3 py-2.5 text-xs text-foreground cursor-pointer">
          <input
            type="checkbox"
            checked={isAnnouncement}
            disabled={isPending}
            onChange={(event) => setIsAnnouncement(event.target.checked)}
            className="h-4 w-4 accent-[var(--accent-indigo)]"
          />
          <span>
            Announcement only (only Managers &amp; CEO can post messages)
          </span>
        </label>

        {error && (
          <p
            id={errorId}
            className="flex items-center gap-1.5 text-xs font-medium text-[var(--destructive-text)]"
          >
            <AlertCircle className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
            <span>{error}</span>
          </p>
        )}

        <div className="flex items-center justify-end gap-2">
          <Button
            type="button"
            variant="secondary"
            disabled={isPending}
            onClick={onClose}
          >
            Cancel
          </Button>
          <Button type="submit" disabled={isPending}>
            {isPending ? (
              <>
                <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
                <span>Creating...</span>
              </>
            ) : (
              "Create channel"
            )}
          </Button>
        </div>
      </form>
    </dialog>
  );
}
