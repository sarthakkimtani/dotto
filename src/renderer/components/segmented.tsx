import { ToggleGroup } from "radix-ui";

interface SegmentedProps<T extends string | number> {
  label: string;
  value: T;
  options: readonly { value: T; label: string }[];
  onChange: (value: T) => void;
}

export const Segmented = <T extends string | number>({
  label,
  value,
  options,
  onChange,
}: SegmentedProps<T>) => {
  return (
    <ToggleGroup.Root
      type="single"
      aria-label={label}
      value={String(value)}
      onValueChange={(next) => {
        const option = options.find((o) => String(o.value) === next);
        if (option) onChange(option.value);
      }}
      className="grid auto-cols-fr grid-flow-col gap-0.5 rounded-xl bg-black/5.5 p-0.5 dark:bg-white/[0.07]"
    >
      {options.map((option) => (
        <ToggleGroup.Item
          key={option.value}
          value={String(option.value)}
          className="h-6.5 rounded-[6px] text-[12px] font-medium text-muted-foreground transition-[color,background-color,box-shadow] duration-150 outline-none hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring/50 data-[state=on]:bg-background data-[state=on]:text-foreground data-[state=on]:shadow-[0_1px_2px_rgb(0_0_0/0.1),0_0_0_0.5px_rgb(0_0_0/0.06)] dark:data-[state=on]:bg-white/[0.14] dark:data-[state=on]:shadow-[0_1px_2px_rgb(0_0_0/0.3)]"
        >
          {option.label}
        </ToggleGroup.Item>
      ))}
    </ToggleGroup.Root>
  );
};
