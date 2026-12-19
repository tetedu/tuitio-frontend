import preview from "../.storybook/preview";
import { CreateGrantForm } from "./CreateGrantForm";

const meta = preview.meta({
  title: "Sponsor/CreateGrantForm",
  component: CreateGrantForm,
  tags: ["autodocs"],
});

export default meta;

export const Disconnected = meta.story({});
