import Link from "next/link";

// Shown for any unmatched route, and whenever a page calls notFound().
export default function NotFound() {
  return (
    <div className="mx-auto max-w-lg space-y-4 py-16 text-center">
      <h2 className="text-xl font-semibold tracking-tight">Page not found</h2>
      <p className="text-sm text-neutral-400">
        That route doesn&apos;t exist, or the grant or institution it points to
        isn&apos;t in the index.
      </p>
      <Link
        href="/"
        className="inline-block rounded-md border border-neutral-700 bg-neutral-900 px-4 py-2 text-sm text-neutral-100 transition-colors hover:bg-neutral-800"
      >
        Back to dashboard
      </Link>
    </div>
  );
}
