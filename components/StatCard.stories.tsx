import preview from "../.storybook/preview";
import { StatCard } from "./StatCard";

const meta = preview.meta({
  title: "Core/StatCard",
  component: StatCard,
  tags: ["autodocs"],
  parameters: { layout: "centered" },
  decorators: [
    (Story) => (
      <div className="w-56">
        <Story />
      </div>
    ),
  ],
});

export default meta;

export const Default = meta.story({
  args: { label: "Active grants", value: 42 },
});

export const Zero = meta.story({
  args: { label: "Disputed terms", value: 0 },
});

export const FormattedAmount = meta.story({
  args: { label: "Still in escrow", value: "1,250,000.00 XLM" },
});
