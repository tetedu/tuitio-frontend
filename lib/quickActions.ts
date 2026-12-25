// Which shortcuts the quick actions toolbar offers to the connected wallet
// (#119). Kept free of React so the role rules can be tested on their own.

export type Role = "sponsor" | "institution" | "admin";

export interface QuickAction {
  id: "create-grant" | "attest-term" | "sweep" | "view-disputes";
  label: string;
  href: string;
}

/// Anchor of the dashboard's settlement queue, where the sweep button lives.
export const SETTLEMENT_QUEUE_ID = "ready-to-settle";

const ACTIONS: (QuickAction & { role?: Role })[] = [
  { id: "create-grant", label: "Create grant", href: "/sponsor", role: "sponsor" },
  { id: "attest-term", label: "Attest term", href: "/institution", role: "institution" },
  // No role: sweeping due terms is permissionless.
  { id: "sweep", label: "Sweep due terms", href: `/#${SETTLEMENT_QUEUE_ID}` },
  { id: "view-disputes", label: "View disputes", href: "/admin", role: "admin" },
];

/**
 * A wallet can hold several roles at once. Funding a grant needs no
 * registration, so a wallet with no other role is a (prospective) sponsor.
 */
export function rolesFor(facts: {
  isInstitution: boolean;
  isAdmin: boolean;
  hasFundedGrants: boolean;
}): Role[] {
  const roles: Role[] = [];
  if (facts.isInstitution) roles.push("institution");
  if (facts.isAdmin) roles.push("admin");
  if (facts.hasFundedGrants || roles.length === 0) roles.unshift("sponsor");
  return roles;
}

export function quickActionsFor(roles: readonly Role[]): QuickAction[] {
  return ACTIONS.filter((a) => !a.role || roles.includes(a.role)).map(({ id, label, href }) => ({
    id,
    label,
    href,
  }));
}
