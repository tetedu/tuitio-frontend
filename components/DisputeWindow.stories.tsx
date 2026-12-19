import preview from "../.storybook/preview";
import { DisputeWindow } from "./DisputeWindow";

const nowSec = Math.floor(Date.now() / 1000);

const meta = preview.meta({
  title: "Escrow/DisputeWindow",
  component: DisputeWindow,
  tags: ["autodocs"],
  parameters: { layout: "centered" },
});

export default meta;

export const Open = meta.story({
  args: { releaseAfter: nowSec + 3720 },
});

export const Closed = meta.story({
  args: { releaseAfter: nowSec - 60 },
});

export const Unset = meta.story({
  args: { releaseAfter: 0 },
});
