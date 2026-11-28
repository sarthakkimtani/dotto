import type { ReactNode } from "react";
import { AlignCenter, AlignLeft, AlignRight } from "lucide-react";

import type { Density } from "@shared/protocol";
import { type FontId, TEXT_SIZE_PT, type TextAlign } from "@shared/text";
import { Segmented, type SegmentedOption } from "@/components/segmented";
import { Slider } from "@/components/ui/slider";
import { Switch } from "@/components/ui/switch";
import type { DitherMode } from "@/lib/dither";
import { FONTS } from "@/lib/fonts";
import { dotsToPt } from "@/lib/text";
import { DEFAULT_SETTINGS, DEFAULT_TEXT_SETTINGS, useComposer } from "@/stores/composer";

const STYLES: readonly { value: DitherMode; label: string; hint: string }[] = [
  { value: "photo", label: "Photo", hint: "Fine dots that keep shading in pictures." },
  { value: "text", label: "Text", hint: "Crisp edges for type, logos and line art." },
  { value: "bold", label: "Bold", hint: "Heavy black that keeps faint lines visible." },
];

const DARKNESS: readonly SegmentedOption<Density>[] = [
  { value: 0, label: "Light" },
  { value: 1, label: "Medium" },
  { value: 2, label: "Dark" },
];

const FONT_OPTIONS: readonly SegmentedOption<FontId>[] = FONTS.map((font) => ({
  value: font.id,
  label: (
    <span className="flex flex-col items-center gap-1">
      <span className="text-[17px] leading-none" style={{ fontFamily: `"${font.family}"` }}>
        Aa
      </span>
      <span className="text-[10px] leading-none">{font.label}</span>
    </span>
  ),
  ariaLabel: font.label,
}));

const WEIGHTS: readonly SegmentedOption<"regular" | "bold">[] = [
  { value: "regular", label: "Regular" },
  { value: "bold", label: "Bold" },
];

const ALIGNMENTS: readonly SegmentedOption<TextAlign>[] = [
  { value: "left", label: <AlignLeft className="size-3.5" />, ariaLabel: "Align left" },
  { value: "center", label: <AlignCenter className="size-3.5" />, ariaLabel: "Align centre" },
  { value: "right", label: <AlignRight className="size-3.5" />, ariaLabel: "Align right" },
];

export const SettingsPanel = ({ textSizeDots }: { textSizeDots: number }) => {
  const kind = useComposer((s) => s.kind);
  return (
    <div className="flex flex-col gap-5">
      {kind === "image" ? <ImageSettings /> : <TextSettings sizeDots={textSizeDots} />}
      <PrintSettings />
    </div>
  );
};

const ImageSettings = () => {
  const settings = useComposer((s) => s.settings);
  const update = useComposer((s) => s.updateSettings);
  const style = STYLES.find((s) => s.value === settings.mode) ?? STYLES[0];

  return (
    <>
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
    </>
  );
};

const TextSettings = ({ sizeDots }: { sizeDots: number }) => {
  const settings = useComposer((s) => s.textSettings);
  const update = useComposer((s) => s.updateTextSettings);

  return (
    <>
      <Setting label="Font">
        <Segmented
          label="Font"
          value={settings.font}
          options={FONT_OPTIONS}
          onChange={(font) => update({ font })}
          itemClassName="h-12"
        />
      </Setting>

      <Setting
        label="Size"
        value={settings.fit ? `${Math.round(dotsToPt(sizeDots))} pt` : `${settings.sizePt} pt`}
        onReset={() => update({ sizePt: DEFAULT_TEXT_SETTINGS.sizePt, fit: false })}
      >
        <Slider
          min={TEXT_SIZE_PT.min}
          max={TEXT_SIZE_PT.max}
          step={1}
          value={[settings.sizePt]}
          onValueChange={([sizePt]) => update({ sizePt })}
          disabled={settings.fit}
          aria-label="Text size"
        />
        <div className="flex items-center justify-between pt-0.5 text-xs text-muted-foreground">
          <label htmlFor="fit-width">Fill the paper width</label>
          <Switch
            id="fit-width"
            size="sm"
            checked={settings.fit}
            onCheckedChange={(fit) => update({ fit })}
          />
        </div>
      </Setting>

      <div className="grid grid-cols-[1fr_auto] gap-3">
        <Setting label="Weight">
          <Segmented
            label="Weight"
            value={settings.bold ? "bold" : "regular"}
            options={WEIGHTS}
            onChange={(weight) => update({ bold: weight === "bold" })}
          />
        </Setting>
        <Setting label="Align">
          <Segmented
            label="Align"
            value={settings.align}
            options={ALIGNMENTS}
            onChange={(align) => update({ align })}
            itemClassName="w-8"
          />
        </Setting>
      </div>
    </>
  );
};

const PrintSettings = () => {
  const settings = useComposer((s) => s.settings);
  const update = useComposer((s) => s.updateSettings);

  return (
    <>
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
          max={30}
          step={1}
          value={[settings.feedMm]}
          onValueChange={([feedMm]) => update({ feedMm })}
          aria-label="Blank paper after the print"
        />
        <p className="text-xs leading-snug text-muted-foreground">
          Paper left below the print when you tear it off.
        </p>
      </Setting>
    </>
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
