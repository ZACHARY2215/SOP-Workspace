"use client";

import { useState, useTransition } from "react";
import Link from "next/link";
import { zodResolver } from "@hookform/resolvers/zod";
import { AlertCircle, CheckCircle2, Loader2 } from "lucide-react";
import { useForm } from "react-hook-form";
import { requestPasswordResetAction } from "@/app/(auth)/actions";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardFooter,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { useErrorShake } from "@/lib/hooks/use-shake";
import { cn } from "@/lib/utils";
import {
  forgotPasswordSchema,
  type ForgotPasswordInput,
} from "@/lib/validations/auth";

export function ForgotPasswordForm({
  supabaseConfigured,
}: {
  supabaseConfigured: boolean;
}) {
  const [serverError, setServerError] = useState<string | null>(null);
  const [sentEmail, setSentEmail] = useState<string | null>(null);
  const [isPending, startTransition] = useTransition();
  const { isShaking, triggerShake } = useErrorShake();

  const {
    register,
    handleSubmit,
    formState: { errors },
  } = useForm<ForgotPasswordInput>({
    resolver: zodResolver(forgotPasswordSchema),
    mode: "onTouched",
    defaultValues: { email: "" },
  });

  const onSubmit = (values: ForgotPasswordInput) => {
    setServerError(null);
    startTransition(async () => {
      const result = await requestPasswordResetAction(values);
      if (result.error) {
        setServerError(result.error);
        triggerShake();
        return;
      }
      setSentEmail(result.email ?? values.email);
    });
  };

  if (sentEmail) {
    return (
      <Card>
        <CardHeader className="items-center text-center">
          <div className="mb-2 flex h-11 w-11 items-center justify-center rounded-full border border-[var(--emerald-badge-border)] bg-[var(--emerald-badge-bg)]">
            <CheckCircle2
              className="h-5 w-5 text-[var(--emerald-badge-text)]"
              aria-hidden="true"
            />
          </div>
          <CardTitle>Check your email</CardTitle>
          <CardDescription>
            If an account exists for{" "}
            <span className="font-medium text-foreground">{sentEmail}</span>, we
            sent a password reset link.
          </CardDescription>
        </CardHeader>
        <CardFooter className="justify-center border-t border-border pt-4 pb-5">
          <Link
            href="/login"
            className="text-xs font-medium text-foreground underline-offset-4 hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring rounded-sm"
          >
            Back to sign in
          </Link>
        </CardFooter>
      </Card>
    );
  }

  return (
    <Card>
      <CardHeader>
        <CardTitle>Reset password</CardTitle>
        <CardDescription>
          Enter your account email and we&apos;ll send you a reset link.
        </CardDescription>
      </CardHeader>

      <CardContent className="space-y-4">
        {serverError && (
          <div
            role="alert"
            className="flex items-start gap-2.5 rounded-xl border border-[var(--destructive-border)] bg-[var(--destructive-bg)] px-3.5 py-3 text-xs leading-relaxed text-[var(--destructive-text)]"
          >
            <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
            <span>{serverError}</span>
          </div>
        )}

        <form
          onSubmit={handleSubmit(onSubmit, () => triggerShake())}
          noValidate
          className={cn("space-y-4", isShaking && "animate-field-shake")}
        >
          <div className="space-y-2">
            <Label htmlFor="reset-email">Email</Label>
            <Input
              id="reset-email"
              type="email"
              autoComplete="username"
              spellCheck={false}
              enterKeyHint="done"
              placeholder="name@company.com"
              disabled={isPending}
              aria-invalid={errors.email ? "true" : "false"}
              aria-describedby={errors.email ? "reset-email-error" : undefined}
              {...register("email")}
            />
            {errors.email && (
              <p
                id="reset-email-error"
                className="flex items-center gap-1.5 text-xs text-[var(--destructive-text)]"
              >
                <AlertCircle className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                <span>{errors.email.message}</span>
              </p>
            )}
          </div>

          <Button
            type="submit"
            disabled={isPending || !supabaseConfigured}
            className="w-full"
          >
            {isPending ? (
              <>
                <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
                <span>Sending link...</span>
              </>
            ) : (
              "Send reset link"
            )}
          </Button>
        </form>
      </CardContent>

      <CardFooter className="justify-center border-t border-border pt-4 pb-5">
        <Link
          href="/login"
          className="text-xs font-medium text-foreground underline-offset-4 hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring rounded-sm"
        >
          Back to sign in
        </Link>
      </CardFooter>
    </Card>
  );
}
