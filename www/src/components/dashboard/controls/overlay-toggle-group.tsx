import { ToggleGroup, ToggleGroupItem } from "@/components/ui/toggle-group";

export type OverlayOption = {
  value: string;
  label: string;
  color: string;
};

type OverlayToggleGroupProps = {
  options: OverlayOption[];
  value: string[];
  onValueChange: (value: string[]) => void;
  "aria-label": string;
};

export function OverlayToggleGroup({
  options,
  value,
  onValueChange,
  "aria-label": ariaLabel,
}: OverlayToggleGroupProps) {
  return (
    <ToggleGroup
      type="multiple"
      variant="outline"
      size="sm"
      value={value}
      onValueChange={onValueChange}
      aria-label={ariaLabel}
    >
      {options.map((option) => (
        <ToggleGroupItem
          key={option.value}
          value={option.value}
          className="gap-1.5 text-xs data-[state=off]:text-muted-foreground"
        >
          <span
            aria-hidden
            className="h-0.5 w-3 rounded-full"
            style={{ backgroundColor: option.color }}
          />
          {option.label}
        </ToggleGroupItem>
      ))}
    </ToggleGroup>
  );
}
