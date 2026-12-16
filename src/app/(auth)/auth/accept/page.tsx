"use client";

import { Suspense, useEffect, useRef, useState, useTransition } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import type { EmailOtpType } from "@supabase/supabase-js";
import { AlertCircle, ArrowRight, Loader2, ShieldCheck } from "lucide-react";
import { verifyAuthTokenAction } from "@/app/(auth)/actions";
import { BrandMark } from "@/components/ui/brand-mark";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { useErrorShake } from "@/lib/hooks/use-shake";
import { createClient } from "@/lib/supabase/client";
import { cn } from "@/lib/utils";
import { sanitizeRedirectPath } from "@/lib/validations/auth";

function AuthAcceptHandler() {
  const searchParams = useSearchParams();
  const queryCode = searchParams.get("code");
  const queryTokenHash = searchParams.get("token_hash");
  const queryType = searchParams.get("type") as EmailOtpType | null;
  const rawNext = searchParams.get("next");
  const nextPath = sanitizeRedirectPath(rawNext);

  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [statusLabel, setStatusLabel] = useState<string>(
    "Confirming your credentials..."
  );
  const [isVerifyingOtp, startVerifyTransition] = useTransition();
  const handledRef = useRef(false);
  const { isShaking, triggerShake } = useErrorShake();

  const needsManualTokenConfirm = Boolean(queryTokenHash && queryType);

  const isInviteOrRecovery =
    queryType === "invite" ||
    queryType === "recovery" ||
    nextPath === "/auth/set-password";

  useEffect(() => {
    // Never auto-consume one-time token_hash links on mount — link previewers,
    // mail scanners, and browser prefetchers would burn the single-use OTP.
    if (needsManualTokenConfirm || handledRef.current) return;
    handledRef.current = true;

    let cancelled = false;

    const completeRedirectAuth = async () => {
      const supabase = createClient();

      const hashRaw =
        typeof window !== "undefined" && window.location.hash.startsWith("#")
          ? window.location.hash.slice(1)
          : "";
      const hashParams = new URLSearchParams(hashRaw);
      const accessToken = hashParams.get("access_token");
      const refreshToken = hashParams.get("refresh_token");
      const hashType = hashParams.get("type");
      const hashErrorDesc =
        hashParams.get("error_description") ??
        searchParams.get("error_description");

      if (hashErrorDesc) {
        if (!cancelled) {
          setErrorMessage(hashErrorDesc);
        }
        return;
      }

      const effectiveType = queryType ?? hashType;
      const shouldSetPassword =
        effectiveType === "invite" ||
        effectiveType === "recovery" ||
        nextPath === "/auth/set-password";
      const targetUrl = shouldSetPassword ? "/auth/set-password" : nextPath;

      try {
        if (accessToken && refreshToken) {
          setStatusLabel("Completing workspace sign-in...");
          const { error } = await supabase.auth.setSession({
            access_token: accessToken,
            refresh_token: refreshToken,
          });
          if (error) {
            if (!cancelled) setErrorMessage(error.message);
            return;
          }
          if (typeof window !== "undefined") {
            window.history.replaceState(
              null,
              "",
              window.location.pathname + window.location.search
            );
            window.location.assign(targetUrl);
          }
          return;
        }

        if (queryCode) {
          setStatusLabel("Exchanging verification code...");
          const { error } = await supabase.auth.exchangeCodeForSession(
            queryCode
          );
          if (error) {
            if (!cancelled) setErrorMessage(error.message);
            return;
          }
          if (typeof window !== "undefined") {
            window.location.assign(targetUrl);
          }
          return;
        }

        const {
          data: { user },
        } = await supabase.auth.getUser();
        if (user && typeof window !== "undefined") {
          window.location.assign(targetUrl);
          return;
        }

        if (!cancelled) {
          setErrorMessage(
            "This verification or invitation link is invalid or has expired. Ask your CEO to send a fresh invitation or copy a new link."
          );
        }
      } catch {
        if (!cancelled) {
          setErrorMessage(
            "Could not complete authentication. Ask your CEO to resend your invite."
          );
        }
      }
    };

    void completeRedirectAuth();
    return () => {
      cancelled = true;
    };
  }, [needsManualTokenConfirm, nextPath, queryCode, queryType, searchParams]);

  const handleConfirmOneTimeLink = () => {
    if (!queryTokenHash || !queryType) return;
    setErrorMessage(null);

    startVerifyTransition(async () => {
      const result = await verifyAuthTokenAction({
        tokenHash: queryTokenHash,
        type: queryType,
        next: nextPath,
      });

      if (result.error || !result.redirectTo) {
        setErrorMessage(
          result.error ??
            "This invitation or verification link has expired or was already used."
        );
        triggerShake();
        return;
      }

      window.location.assign(result.redirectTo);
    });
  };

  if (needsManualTokenConfirm && !errorMessage) {
    return (
      <Card
        className={cn(
          "w-full max-w-md shadow-[0_8px_28px_var(--shadow-color-strong)]",
          isShaking && "animate-field-shake"
        )}
      >
        <CardHeader className="space-y-3 text-center">
          <div className="mx-auto flex items-center justify-center gap-2">
            <BrandMark className="h-7 w-7" />
            <span className="text-sm font-semibold tracking-tight text-foreground">
              SOP Workspace
            </span>
          </div>
          <div className="mx-auto flex h-11 w-11 items-center justify-center rounded-full bg-[var(--indigo-badge-bg)]">
            <ShieldCheck
              className="h-5 w-5 text-[var(--indigo-badge-text)]"
              aria-hidden="true"
            />
          </div>
          <CardTitle className="text-xl">
            {isInviteOrRecovery
              ? "You're invited to SOP Workspace"
              : "Verify your email"}
          </CardTitle>
          <CardDescription>
            {isInviteOrRecovery
              ? "Click below to confirm your invitation and choose your workspace password."
              : "Click below to finish verifying your account."}
          </CardDescription>
        </CardHeader>

        <CardContent className="space-y-3">
          <Button
            type="button"
            disabled={isVerifyingOtp}
            onClick={handleConfirmOneTimeLink}
            className="w-full"
          >
            {isVerifyingOtp ? (
              <>
                <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
                <span>Confirming link...</span>
              </>
            ) : (
              <>
                <span>
                  {isInviteOrRecovery
                    ? "Accept Invitation & Continue"
                    : "Verify & Continue"}
                </span>
                <ArrowRight className="h-4 w-4" aria-hidden="true" />
              </>
            )}
          </Button>
          <p className="text-center text-xs text-muted-foreground">
            One-time security confirmation prevents email scanners from expiring
            your link.
          </p>
        </CardContent>
      </Card>
    );
  }

  return (
    <Card
      className={cn(
        "w-full max-w-md shadow-[0_8px_28px_var(--shadow-color-strong)]",
        isShaking && "animate-field-shake"
      )}
    >
      <CardHeader className="space-y-3 text-center">
        <div className="mx-auto flex items-center justify-center gap-2">
          <BrandMark className="h-7 w-7" />
          <span className="text-sm font-semibold tracking-tight text-foreground">
            SOP Workspace
          </span>
        </div>
        <CardTitle className="text-xl">
          {errorMessage ? "Link expired or invalid" : "Verifying your link..."}
        </CardTitle>
        <CardDescription>
          {errorMessage
            ? "We could not confirm your workspace invitation or verification link."
            : statusLabel}
        </CardDescription>
      </CardHeader>

      <CardContent className="space-y-4 text-center">
        {errorMessage ? (
          <>
            <div
              role="alert"
              className="flex items-start gap-2.5 rounded-lg bg-[var(--destructive-bg)] p-3.5 text-left text-xs text-[var(--destructive-text)]"
            >
              <AlertCircle
                className="mt-0.5 h-4 w-4 shrink-0"
                aria-hidden="true"
              />
              <span>{errorMessage}</span>
            </div>
            <Link
              href="/login"
              className="inline-flex h-9 w-full items-center justify-center rounded-md bg-primary px-4 text-sm font-medium text-primary-foreground transition-colors hover:bg-primary-hover focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
            >
              Back to Sign In
            </Link>
          </>
        ) : (
          <div className="flex items-center justify-center gap-2 py-4 text-sm text-muted-foreground">
            <Loader2
              className="h-4 w-4 animate-spin text-accent-indigo"
              aria-hidden="true"
            />
            <span>Preparing your session...</span>
          </div>
        )}
      </CardContent>
    </Card>
  );
}

export default function AuthAcceptPage() {
  return (
    <Suspense
      fallback={
        <Card className="w-full max-w-md shadow-[0_8px_28px_var(--shadow-color-strong)]">
          <CardContent className="flex items-center justify-center gap-2 py-12 text-sm text-muted-foreground">
            <Loader2
              className="h-4 w-4 animate-spin text-accent-indigo"
              aria-hidden="true"
            />
            <span>Loading invitation...</span>
          </CardContent>
        </Card>
      }
    >
      <AuthAcceptHandler />
    </Suspense>
  );
}
