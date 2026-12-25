import type { Activity } from "@/lib/api";
import preview from "../.storybook/preview";
import { ActivityFeed } from "./ActivityFeed";

const activity: Activity[] = [
  {
    ledger: 512_340,
    tx_hash: "a1b2c3",
    contract: "escrow",
    event: "grant_created",
    payload: { grant_id: 7, total_funded: 150_000_000 },
    seen_at: "2026-12-17T08:00:00Z",
  },
  {
    ledger: 512_338,
    tx_hash: "d4e5f6",
    contract: "escrow",
    event: "term_attested",
    payload: { grant_id: 7, term_index: 1 },
    seen_at: "2026-12-17T07:58:00Z",
  },
  {
    ledger: 512_331,
    tx_hash: "a7b8c9",
    contract: "registry",
    event: "institution_verified",
    payload: { institution: "GABCDEFGHIJKLMNOPQRSTUVWXYZ234567ABCDEFGHIJKLMNOPQRST" },
    seen_at: "2026-12-17T07:50:00Z",
  },
];

const meta = preview.meta({
  title: "Core/ActivityFeed",
  component: ActivityFeed,
  tags: ["autodocs"],
});

export default meta;

export const Populated = meta.story({
  args: { activity },
});

export const Empty = meta.story({
  args: { activity: [] },
});
