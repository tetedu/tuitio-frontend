import preview from "../.storybook/preview";
import { WalletButton } from "./WalletButton";

const meta = preview.meta({
  title: "Wallet/WalletButton",
  component: WalletButton,
  tags: ["autodocs"],
  parameters: { layout: "centered" },
});

export default meta;

export const Disconnected = meta.story({});
