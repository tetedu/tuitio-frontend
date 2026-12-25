import type { Term } from "@/lib/api";
import preview from "../.storybook/preview";
import { TermsTimeline } from "./TermsTimeline";

const base = {
  grant_id: 7,
  attested_at: 1_760_000_000,
  release_after: 1_760_259_200,
};

const terms: Term[] = [
  {
    ...base,
    term_index: 0,
    status: "released",
    attested_at: 1_750_000_000,
    release_after: 1_750_259_200,
  },
  { ...base, term_index: 1, status: "disputed" },
  { ...base, term_index: 2, status: "attested" },
  { ...base, term_index: 3, status: "pending", attested_at: 0, release_after: 0 },
  { ...base, term_index: 4, status: "refunded" },
];

const meta = preview.meta({
  title: "Escrow/TermsTimeline",
  component: TermsTimeline,
  tags: ["autodocs"],
});

export default meta;

export const AllStates = meta.story({
  args: { terms },
});

export const Pending = meta.story({
  args: {
    terms: [{ ...base, term_index: 0, status: "pending", attested_at: 0, release_after: 0 }],
  },
});

export const Empty = meta.story({
  args: { terms: [] },
});
