import type { ReactNode } from "react";
import { cn } from "cn";
import { ToggleGroup } from "radix-ui";

interface SegmentedProps<T extends string | number> {
  label: string;
  value: T;
  options: readonly SegmentedOption<T>[];
  onChange: (value: T) => void;
  disabled?: boolean;
  className?: string;
  itemClassName?: string;
}

export interface SegmentedOption<T> {
  value: T;
  label: ReactNode;
  /** For options whose label is an icon. */
  ariaLabel?: string;
}

export const Segmented = <T extends string | number>({
  label,
  value,
  options,
  onChange,
  disabled,
  className,
  itemClassName,
}: SegmentedProps<T>) => {
  return (
    <ToggleGroup.Root
      disabled={disabled}
      type="single"
      aria-label={label}
      value={String(value)}
      onValueChange={(next) => {
        const option = options.find((o) => String(o.value) === next);
        if (option) onChange(option.value);
      }}
      className={cn(
        "grid auto-cols-fr grid-flow-col gap-0.5 rounded-xl bg-black/5.5 p-0.5 dark:bg-white/[0.07]",
        className,
      )}
    >
      {options.map((option) => (
        <ToggleGroup.Item
          key={option.value}
          value={String(option.value)}
          aria-label={option.ariaLabel}
          className={cn(
            "flex h-6.5 items-center justify-center rounded-[6px] text-[12px] font-medium text-muted-foreground transition-[color,background-color,box-shadow] duration-150 outline-none hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring/50 disabled:opacity-50 data-[state=on]:bg-background data-[state=on]:text-foreground data-[state=on]:shadow-[0_1px_2px_rgb(0_0_0/0.1),0_0_0_0.5px_rgb(0_0_0/0.06)] dark:data-[state=on]:bg-white/[0.14] dark:data-[state=on]:shadow-[0_1px_2px_rgb(0_0_0/0.3)]",
            itemClassName,
          )}
        >
          {option.label}
        </ToggleGroup.Item>
      ))}
    </ToggleGroup.Root>
  );
};
