// Is the backend reachable right now? Resolves true only when the probe
// endpoint answers with a 2xx. A network failure, a timeout, or any error
// status (e.g. the 502 the proxy returns when the backend is cold) all count
// as unreachable, so the caller can tell "the demo backend is waking up" apart
// from "reached, but nothing indexed yet" and show the right message.
export async function probeBackend(
  path = "/api/stats",
  fetchImpl: typeof fetch = fetch,
): Promise<boolean> {
  try {
    const res = await fetchImpl(path, { cache: "no-store" });
    return res.ok;
  } catch {
    return false;
  }
}
