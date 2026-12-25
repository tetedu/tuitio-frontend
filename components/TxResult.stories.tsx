import preview from "../.storybook/preview";
import { TxResult } from "./TxResult";

const hash = "3f6c7a5e9d1b2c4a8f0e6d3b7a9c1e5f2d4b6a8c0e1f3d5b7a9c2e4f6d8b0a1c";

const meta = preview.meta({
  title: "Escrow/TxResult",
  component: TxResult,
  tags: ["autodocs"],
  parameters: { layout: "centered" },
});

export default meta;

export const Submitted = meta.story({
  args: { hash },
});

export const Indexed = meta.story({
  args: { hash, confirm: async () => true },
});
