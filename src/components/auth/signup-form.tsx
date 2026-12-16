"use client";

import { useState, useTransition } from "react";
import Link from "next/link";
import { zodResolver } from "@hookform/resolvers/zod";
import { AlertCircle, CheckCircle2, Eye, EyeOff, Loader2, Shield } from "lucide-react";
import { useForm } from "react-hook-form";
import { toast } from "sonner";
import { signUpAction } from "@/app/(auth)/actions";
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
import type { SignupPolicy } from "@/lib/auth/signup-policy";
import { useErrorShake } from "@/lib/hooks/use-shake";
import { cn } from "@/lib/utils";
import { signupSchema, type SignupInput } from "@/lib/validations/auth";

interface SignupFormProps {
  supabaseConfigured: boolean;
  signupPolicy: SignupPolicy;
}

export function SignupForm({
  supabaseConfigured,
  signupPolicy,
}: SignupFormProps) {
  const [showPassword, setShowPassword] = useState(false);
  const [serverError, setServerError] = useState<string | null>(null);
  const [confirmationEmail, setConfirmationEmail] = useState<string | null>(
    null
  );
  const [isPending, startTransition] = useTransition();
  const { isShaking, triggerShake } = useErrorShake();

  const {
    register,
    handleSubmit,
    formState: { errors },
  } = useForm<SignupInput>({
    resolver: zodResolver(signupSchema),
    mode: "onTouched",
    defaultValues: {
      fullName: "",
      email: "",
      password: "",
    },
  });

  if (!signupPolicy.allowed) {
    return (
      <Card>
        <CardHeader className="items-center text-center">
          <div className="mb-2 flex h-11 w-11 items-center justify-center rounded-full border border-border bg-surface-elevated">
            <Shield className="h-5 w-5 text-accent-indigo" aria-hidden="true" />
          </div>
          <CardTitle>Invite-only workspace</CardTitle>
          <CardDescription>
            Public self-registration is disabled. Ask your workspace CEO to send
            you an invitation link from the Team panel.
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

  const onSubmit = (values: SignupInput) => {
    setServerError(null);
    startTransition(async () => {
      try {
        const result = await signUpAction(values);
        if (result?.error) {
          setServerError(result.error);
          triggerShake();
          return;
        }
        if (result?.requiresEmailConfirmation && result.email) {
          setConfirmationEmail(result.email);
        }
      } catch (err) {
        if (err instanceof Error && err.message.includes("NEXT_REDIRECT")) {
          return;
        }
        const message =
          "Unable to create your account right now. Please try again.";
        setServerError(message);
        triggerShake();
        toast.error(message);
      }
    });
  };

  if (confirmationEmail) {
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
            We sent a confirmation link to{" "}
            <span className="font-medium text-foreground">
              {confirmationEmail}
            </span>
            . Open the link to activate your workspace account.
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
        <CardTitle>Create account</CardTitle>
        <CardDescription>
          {signupPolicy.mode === "bootstrap_ceo"
            ? "Create the initial CEO account for this SOP Workspace."
            : signupPolicy.mode === "domain_restricted"
              ? `Register with an approved email (${signupPolicy.domains
                  .map((d) => `@${d}`)
                  .join(", ")}).`
              : "Join your team's SOP Workspace."}
        </CardDescription>
      </CardHeader>

      <CardContent className="space-y-4">
        {!supabaseConfigured && (
          <div
            role="status"
            className="rounded-xl border border-border bg-surface-elevated px-3.5 py-3 text-xs leading-relaxed text-muted-foreground"
          >
            Supabase credentials are not configured. Copy{" "}
            <code className="font-mono text-foreground">.env.example</code> to{" "}
            <code className="font-mono text-foreground">.env.local</code> and add
            your project keys.
          </div>
        )}

        {serverError && (
          <div
            role="alert"
            className="flex items-start gap-2.5 rounded-xl border border-[var(--destructive-border)] bg-[var(--destructive-bg)] px-3.5 py-3 text-xs leading-relaxed text-[var(--destructive-text)]"
          >
            <AlertCircle
              className="mt-0.5 h-4 w-4 shrink-0"
              aria-hidden="true"
            />
            <span>{serverError}</span>
          </div>
        )}

        <form
          onSubmit={handleSubmit(onSubmit, () => triggerShake())}
          noValidate
          className={cn("space-y-4", isShaking && "animate-field-shake")}
        >
          <div className="space-y-2">
            <Label htmlFor="fullName">Full name</Label>
            <Input
              id="fullName"
              type="text"
              autoComplete="name"
              enterKeyHint="next"
              placeholder="Alex Mercer"
              disabled={isPending}
              aria-invalid={errors.fullName ? "true" : "false"}
              aria-describedby={errors.fullName ? "fullName-error" : undefined}
              {...register("fullName")}
            />
            {errors.fullName && (
              <p
                id="fullName-error"
                className="flex items-center gap-1.5 text-xs text-[var(--destructive-text)]"
              >
                <AlertCircle className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                <span>{errors.fullName.message}</span>
              </p>
            )}
          </div>

          <div className="space-y-2">
            <Label htmlFor="email">Email</Label>
            <Input
              id="email"
              type="email"
              autoComplete="username"
              spellCheck={false}
              enterKeyHint="next"
              placeholder="name@company.com"
              disabled={isPending}
              aria-invalid={errors.email ? "true" : "false"}
              aria-describedby={errors.email ? "email-error" : undefined}
              {...register("email")}
            />
            {errors.email && (
              <p
                id="email-error"
                className="flex items-center gap-1.5 text-xs text-[var(--destructive-text)]"
              >
                <AlertCircle className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                <span>{errors.email.message}</span>
              </p>
            )}
          </div>

          <div className="space-y-2">
            <div className="flex items-baseline justify-between gap-2">
              <Label htmlFor="password">Password</Label>
              <span id="password-hint" className="text-xs text-muted-foreground">
                At least 8 characters
              </span>
            </div>
            <div className="relative">
              <Input
                id="password"
                type={showPassword ? "text" : "password"}
                autoComplete="new-password"
                enterKeyHint="done"
                placeholder="Create a password"
                disabled={isPending}
                className="pr-10"
                aria-invalid={errors.password ? "true" : "false"}
                aria-describedby={
                  errors.password
                    ? "password-hint password-error"
                    : "password-hint"
                }
                {...register("password")}
              />
              <button
                type="button"
                onClick={() => setShowPassword((prev) => !prev)}
                aria-label={showPassword ? "Hide password" : "Show password"}
                aria-pressed={showPassword}
                className="absolute right-2.5 top-1/2 -translate-y-1/2 rounded-lg p-1 text-muted-foreground transition-colors hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring cursor-pointer"
              >
                {showPassword ? (
                  <EyeOff className="h-4 w-4" aria-hidden="true" />
                ) : (
                  <Eye className="h-4 w-4" aria-hidden="true" />
                )}
              </button>
            </div>
            {errors.password && (
              <p
                id="password-error"
                className="flex items-center gap-1.5 text-xs text-[var(--destructive-text)]"
              >
                <AlertCircle className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                <span>{errors.password.message}</span>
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
                <span>Creating account...</span>
              </>
            ) : (
              "Create account"
            )}
          </Button>
        </form>
      </CardContent>

      <CardFooter className="justify-center border-t border-border pt-4 pb-5">
        <p className="text-xs text-muted-foreground">
          Already have an account?{" "}
          <Link
            href="/login"
            className="font-medium text-foreground underline-offset-4 hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring rounded-sm"
          >
            Sign in
          </Link>
        </p>
      </CardFooter>
    </Card>
  );
}
