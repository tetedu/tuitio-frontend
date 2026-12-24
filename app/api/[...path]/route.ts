// Runtime proxy to the tuitio-backend service. The browser only ever talks
// to this app's origin, so the backend can move (tunnel URL changes, PaaS
// migration) without rebuilding the frontend: the target is read from the
// environment at request time.
//
// The public REST API remains directly usable at its own URL; this proxy
// exists so the web app is origin-independent.

import { NextRequest, NextResponse } from "next/server";
import { serverTimeoutMs } from "@/lib/api";
import { CACHE_CONTROL } from "@/lib/cacheStrategy";

const backendBase = () =>
  process.env.API_URL?.trim() ||
  process.env.NEXT_PUBLIC_API_URL?.trim() ||
  "http://127.0.0.1:8080";

async function forward(target: string, init: RequestInit = {}) {
  try {
    // Bound the wait: a cold or unreachable backend must fail fast as a 502
    // rather than tie up this function until the platform times it out.
    const res = await fetch(target, {
      ...init,
      cache: "no-store",
      signal: AbortSignal.timeout(serverTimeoutMs),
    });
    const body = await res.text();
    return new NextResponse(body, {
      status: res.status,
      headers: {
        "Content-Type": res.headers.get("Content-Type") ?? "application/json",
        "Cache-Control": CACHE_CONTROL.api,
      },
    });
  } catch {
    return NextResponse.json(
      { error: "backend unavailable" },
      { status: 502, headers: { "Cache-Control": CACHE_CONTROL.api } },
    );
  }
}

export async function GET(
  req: NextRequest,
  { params }: { params: Promise<{ path: string[] }> },
) {
  const { path } = await params;
  const target = `${backendBase()}/api/${path.join("/")}${req.nextUrl.search}`;
  return forward(target);
}

// Messages are the only write the backend accepts, so they are the only path
// forwarded; everything else stays read-only through this proxy.
const WRITABLE_PATH = /^grants\/\d+\/messages$/;
const MAX_BODY_BYTES = 32 * 1024;

export async function POST(
  req: NextRequest,
  { params }: { params: Promise<{ path: string[] }> },
) {
  const path = (await params).path.join("/");
  if (!WRITABLE_PATH.test(path)) {
    return NextResponse.json({ error: "method not allowed" }, { status: 405 });
  }
  const payload = await req.arrayBuffer();
  if (payload.byteLength > MAX_BODY_BYTES) {
    return NextResponse.json({ error: "message too large" }, { status: 413 });
  }
  return forward(`${backendBase()}/api/${path}`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: payload,
  });
}
