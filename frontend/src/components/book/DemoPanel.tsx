// Прототип для реакции — issue #21. Не продакшн.
// Демо-панель: управляемые сценарии плохих исходов POST и сброс мока.
// Видимый триггер честнее скрытого — прототип нужен для реакции.

import type { DemoControls } from "@/book/api";
import { Button } from "@/components/ui/button";

type DemoPanelProps = {
  value: DemoControls;
  onChange: (patch: Partial<DemoControls>) => void;
  onReset: () => void;
};

export function DemoPanel({ value, onChange, onReset }: DemoPanelProps) {
  return (
    <aside
      aria-label="Демо-панель прототипа"
      className="fixed right-4 bottom-4 z-50 w-72 rounded-xl border bg-card p-3 shadow-lg"
    >
      <p className="text-sm font-medium">Демо-панель прототипа</p>
      <p className="mt-1 text-xs text-muted-foreground">
        Данные — мок в памяти. Сценарий срабатывает один раз, при следующем подтверждении.
      </p>
      <div className="mt-3 grid gap-2 text-sm">
        <label className="flex items-start gap-2">
          <input
            type="checkbox"
            className="mt-0.5 size-4"
            checked={value.forceConflictOnce}
            onChange={(event) => onChange({ forceConflictOnce: event.target.checked })}
          />
          <span>Следующее подтверждение вернёт 409 «время занято»</span>
        </label>
        <label className="flex items-start gap-2">
          <input
            type="checkbox"
            className="mt-0.5 size-4"
            checked={value.forcePastOnce}
            onChange={(event) => onChange({ forcePastOnce: event.target.checked })}
          />
          <span>Следующее подтверждение вернёт 422 «время прошло»</span>
        </label>
        <Button variant="outline" size="sm" className="mt-1 w-fit" onClick={onReset}>
          Сбросить данные мока
        </Button>
      </div>
    </aside>
  );
}
