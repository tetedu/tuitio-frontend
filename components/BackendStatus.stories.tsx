import preview from "../.storybook/preview";
import { BackendStatus } from "./BackendStatus";

const meta = preview.meta({
  title: "Core/BackendStatus",
  component: BackendStatus,
  tags: ["autodocs"],
  beforeEach: () => {
    const originalFetch = globalThis.fetch;
    globalThis.fetch = (async () => {
      throw new Error("offline");
    }) as typeof fetch;
    return () => {
      globalThis.fetch = originalFetch;
    };
  },
});

export default meta;

export const WakingUp = meta.story({});
