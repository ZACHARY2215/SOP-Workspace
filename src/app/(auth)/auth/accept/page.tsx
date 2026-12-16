"use client";

import { Suspense, useEffect, useState } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import type { EmailOtpType } from "@supabase/supabase-js";
import { AlertCircle, Loader2 } from "lucide-react";
import { BrandMark } from "@/components/ui/brand-mark";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { createClient } from "@/lib/supabase/client";
import { sanitizeRedirectPath } from "@/lib/validations/auth";

function AuthAcceptHandler() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;

    const completeAuth = async () => {
      const supabase = createClient();
      const queryCode = searchParams.get("code");
      const queryTokenHash = searchParams.get("token_hash");
      const queryType = searchParams.get("type") as EmailOtpType | null;
      const nextPath = sanitizeRedirectPath(searchParams.get("next"));

      const hashRaw =
        typeof window !== "undefined" && window.location.hash.startsWith("#")
          ? window.location.hash.slice(1)
          : "";
      const hashParams = new URLSearchParams(hashRaw);
      const accessToken = hashParams.get("access_token");
      const refreshToken = hashParams.get("refresh_token");
      const hashType = hashParams.get("type");
      const hashErrorDesc =
        hashParams.get("error_description") ?? searchParams.get("error_description");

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

      try {
        if (accessToken && refreshToken) {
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
          }
          router.replace(shouldSetPassword ? "/auth/set-password" : nextPath);
          router.refresh();
          return;
        }

        if (queryTokenHash && queryType) {
          const { error } = await supabase.auth.verifyOtp({
            token_hash: queryTokenHash,
            type: queryType,
          });
          if (error) {
            if (!cancelled) setErrorMessage(error.message);
            return;
          }
          router.replace(shouldSetPassword ? "/auth/set-password" : nextPath);
          router.refresh();
          return;
        }

        if (queryCode) {
          const { error } = await supabase.auth.exchangeCodeForSession(queryCode);
          if (error) {
            if (!cancelled) setErrorMessage(error.message);
            return;
          }
          router.replace(shouldSetPassword ? "/auth/set-password" : nextPath);
          router.refresh();
          return;
        }

        const {
          data: { user },
        } = await supabase.auth.getUser();
        if (user) {
          router.replace(shouldSetPassword ? "/auth/set-password" : nextPath);
          router.refresh();
          return;
        }

        if (!cancelled) {
          setErrorMessage(
            "This verification or invitation link is invalid or has expired. Ask your CEO to send a fresh invitation."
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

    void completeAuth();
    return () => {
      cancelled = true;
    };
  }, [router, searchParams]);

  return (
    <Card className="w-full max-w-md shadow-[0_8px_28px_var(--shadow-color-strong)]">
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
            : "Confirming your credentials and preparing your workspace session."}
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
            <span>Completing sign-in...</span>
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
            <span>Verifying invitation...</span>
          </CardContent>
        </Card>
      }
    >
      <AuthAcceptHandler />
    </Suspense>
  );
}
