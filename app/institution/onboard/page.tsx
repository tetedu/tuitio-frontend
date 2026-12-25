import { InstitutionOnboarding } from "@/components/InstitutionOnboarding";

export const metadata = {
  title: "Register your institution — Tuitio",
  description:
    "A guided walkthrough for institutions: connect a wallet, register, and learn your role in the escrow lifecycle.",
};

export default function InstitutionOnboardPage() {
  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-semibold tracking-tight">Register your institution</h1>
        <p className="mt-2 max-w-2xl text-sm text-neutral-400">
          Four short steps to receive tuition through Tuitio. You can leave and come back at any
          time — progress is picked up from the registry.
        </p>
      </div>
      <InstitutionOnboarding />
    </div>
  );
}
