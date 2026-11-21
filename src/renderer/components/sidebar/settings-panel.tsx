import type { ReactNode } from "react";

import type { Density } from "@shared/protocol";
import { Segmented } from "@/components/segmented";
import { Slider } from "@/components/ui/slider";
import type { DitherMode } from "@/lib/dither";
import { DEFAULT_SETTINGS, useComposer } from "@/stores/composer";

const STYLES: readonly { value: DitherMode; label: string; hint: string }[] = [
  { value: "photo", label: "Photo", hint: "Fine dots that keep shading in pictures." },
  { value: "text", label: "Text", hint: "Crisp edges for type, logos and line art." },
  { value: "bold", label: "Bold", hint: "Heavy black that keeps faint lines visible." },
];

const DARKNESS: readonly { value: Density; label: string }[] = [
  { value: 0, label: "Light" },
  { value: 1, label: "Medium" },
  { value: 2, label: "Dark" },
];

export const SettingsPanel = () => {
  const settings = useComposer((s) => s.settings);
  const update = useComposer((s) => s.updateSettings);
  const style = STYLES.find((s) => s.value === settings.mode) ?? STYLES[0];

  return (
    <div className="flex flex-col gap-5">
      <Setting label="Style">
        <Segmented
          label="Style"
          value={settings.mode}
          options={STYLES}
          onChange={(mode) => update({ mode })}
        />
        <p className="text-xs leading-snug text-muted-foreground">{style.hint}</p>
      </Setting>

      <Setting
        label="Brightness"
        value={
          settings.brightness === 0
            ? "0"
            : `${settings.brightness > 0 ? "+" : "−"}${Math.abs(settings.brightness)}`
        }
        onReset={() => update({ brightness: DEFAULT_SETTINGS.brightness })}
      >
        <Slider
          min={-100}
          max={100}
          step={5}
          value={[settings.brightness]}
          onValueChange={([brightness]) => update({ brightness })}
          aria-label="Brightness"
        />
      </Setting>

      <Setting label="Darkness">
        <Segmented
          label="Darkness"
          value={settings.darkness}
          options={DARKNESS}
          onChange={(darkness) => update({ darkness })}
        />
      </Setting>

      <Setting
        label="Blank after print"
        value={`${settings.feedMm} mm`}
        onReset={() => update({ feedMm: DEFAULT_SETTINGS.feedMm })}
      >
        <Slider
          min={0}
          max={40}
          step={1}
          value={[settings.feedMm]}
          onValueChange={([feedMm]) => update({ feedMm })}
          aria-label="Blank paper after the print"
        />
      </Setting>
    </div>
  );
};

const Setting = ({
  label,
  value,
  onReset,
  children,
}: {
  label: string;
  value?: string;
  onReset?: () => void;
  children: ReactNode;
}) => {
  return (
    <div className="flex flex-col gap-2">
      <div className="flex items-baseline justify-between">
        <span className="font-medium">{label}</span>
        {value !== undefined && (
          <button
            type="button"
            onDoubleClick={onReset}
            title="Double-click to reset"
            className="cursor-default rounded-sm text-xs text-muted-foreground tabular-nums outline-none"
          >
            {value}
          </button>
        )}
      </div>
      {children}
    </div>
  );
};
