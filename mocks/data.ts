import type { Activity, DueTerm, Grant, IndexerStatus, Institution, Stats, Term } from "../lib/api";
import type { GrantMessage } from "../lib/messages";

const NOW = 1_798_245_600;

export const addresses = {
  sponsor: "GCFIRY65OQE7DFP5KLNS2PF2LVZMUZYJX4OZIEQ36N2IQANUB5XVYOJR",
  beneficiary: "GCATS5YOVB6ROX2WUNKGNQ2MP3GMXDMKSG2O4N5CLX3A6W4PZGZZI55U",
  institution: "GDWUSKGGFDI4FRXK5EBTRECZSVQSSWJHHJOGH6JWG3AUMFFMQ435DIAG",
  institutionPayout: "GDFJHLAXAUMHA4OWPOB4P7YO72AQR2HMIUYFOXLXE2DZGM633K7HZDQP",
  secondInstitution: "GBXHUHG5FGYLPD6RHL2MKWMP572O6KUXCZXDZJXS4T57ZTMAKBN7DWXN",
  secondInstitutionPayout: "GCFIOX77D2ZYIUKXPLGVV7XEAVCWK2G5PSE6BEEGHICVPPD26SPRPPVB",
  pendingInstitution: "GDVEU3DD4KOFECV66VIHWEZOYX4ZKR3WV27L464SIIPOU2IUI3JCZA57",
  pendingInstitutionPayout: "GAJZR5RMNUNEK7CRXJVEWXZ5XUXWT7FJGILCDDOITF7EC26RPWJ4UVOE",
  escrowContract: "CAEQSCIJBEEQSCIJBEEQSCIJBEEQSCIJBEEQSCIJBEEQSCIJBEEQTD2L",
} as const;

export const mockInstitutions: Institution[] = [
  {
    address: addresses.institution,
    payout: addresses.institutionPayout,
    name: "Northstar Community College",
    country: "US",
    status: "verified",
    registered_at: NOW - 60 * 86_400,
  },
  {
    address: addresses.secondInstitution,
    payout: addresses.secondInstitutionPayout,
    name: "Bright Futures Academy",
    country: "KE",
    status: "verified",
    registered_at: NOW - 30 * 86_400,
  },
  {
    address: addresses.pendingInstitution,
    payout: addresses.pendingInstitutionPayout,
    name: "Riverside Learning Center",
    country: "GH",
    status: "pending",
    registered_at: NOW - 7 * 86_400,
  },
];

export const mockGrants: Grant[] = [
  {
    grant_id: 104,
    sponsor: addresses.sponsor,
    beneficiary: addresses.beneficiary,
    institution: addresses.institution,
    token: "XLM",
    term_amount: "50000000",
    terms_total: 4,
    next_term: 1,
    status: "active",
    created_at: NOW - 45 * 86_400,
    locked_amount: "150000000",
  },
  {
    grant_id: 105,
    sponsor: addresses.sponsor,
    beneficiary: addresses.beneficiary,
    institution: addresses.secondInstitution,
    token: "XLM",
    term_amount: "75000000",
    terms_total: 3,
    next_term: 0,
    status: "active",
    created_at: NOW - 14 * 86_400,
    locked_amount: "225000000",
  },
  {
    grant_id: 106,
    sponsor: addresses.sponsor,
    beneficiary: addresses.beneficiary,
    institution: addresses.institution,
    token: "XLM",
    term_amount: "40000000",
    terms_total: 2,
    next_term: 2,
    status: "completed",
    created_at: NOW - 120 * 86_400,
    locked_amount: "0",
  },
];

export const mockTerms: Record<number, Term[]> = {
  104: [
    {
      grant_id: 104,
      term_index: 0,
      status: "released",
      attested_at: NOW - 30_000,
      release_after: NOW - 20_000,
    },
    {
      grant_id: 104,
      term_index: 1,
      status: "attested",
      attested_at: NOW - 10_000,
      release_after: NOW - 1_000,
    },
    { grant_id: 104, term_index: 2, status: "pending", attested_at: 0, release_after: 0 },
    { grant_id: 104, term_index: 3, status: "pending", attested_at: 0, release_after: 0 },
  ],
  105: [
    { grant_id: 105, term_index: 0, status: "pending", attested_at: 0, release_after: 0 },
    { grant_id: 105, term_index: 1, status: "pending", attested_at: 0, release_after: 0 },
    { grant_id: 105, term_index: 2, status: "pending", attested_at: 0, release_after: 0 },
  ],
  106: [
    {
      grant_id: 106,
      term_index: 0,
      status: "released",
      attested_at: NOW - 100_000,
      release_after: NOW - 90_000,
    },
    {
      grant_id: 106,
      term_index: 1,
      status: "released",
      attested_at: NOW - 50_000,
      release_after: NOW - 40_000,
    },
  ],
};

export const mockDueTerms: DueTerm[] = [
  {
    grant_id: 104,
    term_index: 1,
    release_after: NOW - 1_000,
    institution: addresses.institution,
    term_amount: "50000000",
    token: "XLM",
  },
];

export const mockActivity: Activity[] = [
  {
    ledger: 55_000_120,
    tx_hash: "a".repeat(64),
    contract: addresses.escrowContract,
    event: "term_released",
    payload: { grant_id: 104, term_index: 0, amount: "50000000" },
    seen_at: "2026-12-26T00:58:00.000Z",
  },
  {
    ledger: 55_000_097,
    tx_hash: "b".repeat(64),
    contract: addresses.escrowContract,
    event: "term_attested",
    payload: { grant_id: 104, term_index: 1 },
    seen_at: "2026-12-26T00:42:00.000Z",
  },
  {
    ledger: 55_000_041,
    tx_hash: "c".repeat(64),
    contract: addresses.escrowContract,
    event: "grant_created",
    payload: { grant_id: 105, total: "225000000" },
    seen_at: "2026-12-26T00:10:00.000Z",
  },
];

export const mockStats: Stats = {
  institutions_total: mockInstitutions.length,
  institutions_live: 2,
  grants_total: mockGrants.length,
  grants_active: mockGrants.filter((grant) => grant.status === "active").length,
  terms_released: 8,
  terms_disputed: 1,
  terms_refunded: 1,
};

export const mockIndexerStatus: IndexerStatus = {
  cursor_ledger: 55_000_120,
  chain_tip: 55_000_123,
  lag_ledgers: 3,
  updated_at: "2026-12-26T00:59:00.000Z",
  stale_seconds: 30,
  last_gap_from: null,
  last_gap_to: null,
  last_gap_at: null,
  last_reconcile_at: "2026-12-25T23:59:00.000Z",
  last_reconcile_repairs: 0,
};

const seedMessages: GrantMessage[] = [
  {
    id: 1,
    grant_id: 104,
    sender: addresses.institution,
    term_index: 1,
    body: "The midterm progress report has been submitted for review.",
    sent_at: NOW - 3_600,
  },
  {
    id: 2,
    grant_id: 104,
    sender: addresses.sponsor,
    term_index: 1,
    body: "Thanks — I have received the report.",
    sent_at: NOW - 1_800,
  },
];

export const mockMessages = new Map<number, GrantMessage[]>();

export function resetMockMessages() {
  mockMessages.clear();
  mockMessages.set(
    104,
    seedMessages.map((message) => ({ ...message })),
  );
}

resetMockMessages();
