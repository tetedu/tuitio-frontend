import type { Grant, Term } from "@/lib/api";
import preview from "../.storybook/preview";
import { GrantActions } from "./GrantActions";

const grant: Grant = {
  grant_id: 7,
  sponsor: "GSPONSOR7AAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAA",
  beneficiary: "GBENEFICIARY7AAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAA",
  institution: "GINSTITUTION7AAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAA",
  token: "CDLZFC3SYJYDZT7K67VZ75HPJVIEUVNIXF47ZG2FB2RMQQVU2HHGCYSC",
  term_amount: 50_000_000,
  terms_total: 4,
  next_term: 1,
  status: "active",
  created_at: 1_760_000_000,
  locked_amount: 150_000_000,
};

const pending: Term = {
  grant_id: 7,
  term_index: 1,
  status: "pending",
  attested_at: 0,
  release_after: 0,
};

const disputed: Term = {
  ...pending,
  status: "disputed",
  attested_at: 1_760_000_000,
  release_after: 1_760_259_200,
};

const meta = preview.meta({
  title: "Escrow/GrantActions",
  component: GrantActions,
  tags: ["autodocs"],
});

export default meta;

export const AwaitingWallet = meta.story({
  args: { grant, terms: [pending] },
});

export const Disputed = meta.story({
  args: { grant, terms: [disputed] },
});

export const Inactive = meta.story({
  args: {
    grant: { ...grant, status: "completed" },
    terms: [pending],
  },
});
