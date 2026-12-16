import { headers } from "next/headers";

const PRODUCTION_FALLBACK_URL = "https://sop-workspace.vercel.app";

function normalizeOrigin(raw: string | null | undefined): string | null {
  if (!raw) return null;
  const trimmed = raw.trim().replace(/\/$/, "");
  if (!trimmed) return null;
  const withProtocol =
    trimmed.startsWith("http://") || trimmed.startsWith("https://")
      ? trimmed
      : `https://${trimmed}`;
  try {
    const parsed = new URL(withProtocol);
    return parsed.origin;
  } catch {
    return null;
  }
}

function isLocalOrigin(origin: string | null): boolean {
  if (!origin) return false;
  return (
    origin.includes("://localhost") ||
    origin.includes("://127.0.0.1") ||
    origin.includes("://0.0.0.0")
  );
}

/**
 * Resolves the canonical public origin for auth/invite redirect URLs.
 * Never falls back to localhost when running in production.
 */
export async function getAppOrigin(): Promise<string> {
  const isProd =
    process.env.VERCEL_ENV === "production" ||
    process.env.NODE_ENV === "production";

  const configured = normalizeOrigin(process.env.NEXT_PUBLIC_SITE_URL);
  if (configured && (!isProd || !isLocalOrigin(configured))) {
    return configured;
  }

  const headerList = await headers();
  const rawHost = headerList.get("x-forwarded-host") ?? headerList.get("host");
  const rawProto = headerList.get("x-forwarded-proto") ?? (isProd ? "https" : "http");
  if (rawHost) {
    const headerOrigin = normalizeOrigin(`${rawProto}://${rawHost}`);
    if (headerOrigin && (!isProd || !isLocalOrigin(headerOrigin))) {
      return headerOrigin;
    }
  }

  const vercelProd = normalizeOrigin(
    process.env.VERCEL_PROJECT_PRODUCTION_URL
  );
  if (vercelProd && (!isProd || !isLocalOrigin(vercelProd))) {
    return vercelProd;
  }

  const vercelUrl = normalizeOrigin(process.env.VERCEL_URL);
  if (vercelUrl && (!isProd || !isLocalOrigin(vercelUrl))) {
    return vercelUrl;
  }

  return isProd ? PRODUCTION_FALLBACK_URL : "http://localhost:3000";
}
