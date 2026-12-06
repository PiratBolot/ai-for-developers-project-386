// Прототип для реакции — issue #22. Не продакшн.
// Все плохие состояния экранов владельца воспроизводятся естественно
// (400 — вводом, предупреждение — усечением Доступности, смешение поясов —
// сменой пояса), поэтому из панели нужен только сброс мока.

import { Button } from "@/components/ui/button";

type DemoPanelProps = {
  onReset: () => void;
};

export function DemoPanel({ onReset }: DemoPanelProps) {
  return (
    <aside
      aria-label="Демо-панель прототипа"
      className="fixed right-4 bottom-4 z-50 w-72 rounded-xl border bg-card p-3 shadow-lg"
    >
      <p className="text-sm font-medium">Демо-панель прототипа</p>
      <p className="mt-1 text-xs text-muted-foreground">
        Данные — мок в памяти. Плохие состояния воспроизводятся вводом: ошибки полей, пересечение
        интервалов, усечение Доступности, смена пояса.
      </p>
      <Button variant="outline" size="sm" className="mt-3 w-fit" onClick={onReset}>
        Сбросить данные мока
      </Button>
    </aside>
  );
}
