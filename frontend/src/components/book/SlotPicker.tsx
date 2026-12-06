// Список Слотов выбранного дня (GLOSSARY): свободные старты «HH:MM»,
// вычисленные сервером. Пустой список — честный ответ занятого дня.

import { cn } from "@/lib/utils";

type SlotPickerProps = {
  starts: string[];
  selected: string | null;
  onSelect: (start: string) => void;
};

export function SlotPicker({ starts, selected, onSelect }: SlotPickerProps) {
  if (starts.length === 0) {
    return (
      <p className="max-w-md rounded-xl border border-dashed p-4 text-sm text-muted-foreground">
        В этот день свободных Слотов нет — выберите другой день.
      </p>
    );
  }
  return (
    <div className="flex max-w-md flex-wrap gap-2">
      {starts.map((start) => (
        <button
          key={start}
          type="button"
          onClick={() => onSelect(start)}
          aria-pressed={start === selected}
          className={cn(
            "h-8 rounded-lg border px-3 text-sm outline-none transition-colors focus-visible:ring-2 focus-visible:ring-ring/50",
            start === selected
              ? "border-primary bg-primary text-primary-foreground"
              : "border-border bg-background hover:bg-muted",
          )}
        >
          {start}
        </button>
      ))}
    </div>
  );
}
