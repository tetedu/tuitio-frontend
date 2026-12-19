import preview from "../.storybook/preview";
import { SponsorPortfolio } from "./SponsorPortfolio";

const meta = preview.meta({
  title: "Sponsor/SponsorPortfolio",
  component: SponsorPortfolio,
  tags: ["autodocs"],
});

export default meta;

export const Disconnected = meta.story({});
