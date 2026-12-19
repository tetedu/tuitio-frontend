import { api } from "@/lib/api";
import { InstitutionsList } from "@/components/InstitutionsList";

export const dynamic = "force-dynamic";

export default async function Institutions() {
  const institutions = await api.institutions().catch(() => []);

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-semibold tracking-tight">Institutions</h1>
        <p className="mt-2 max-w-2xl text-sm text-neutral-400">
          Registration is permissionless, but only the registry admin&apos;s verification makes an
          institution eligible to receive grants.
        </p>
      </div>
      <InstitutionsList institutions={institutions} />
    </div>
  );
}
