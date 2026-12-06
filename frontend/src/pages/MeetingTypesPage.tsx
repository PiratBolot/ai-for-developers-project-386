// Прототип для реакции — issue #22. Не продакшн.
// Список Типов встреч и создание: поля ADR-0005, id — серверный UUIDv7,
// редактирования и удаления нет — операций не существует (ADR-0005).

import { useEffect, useState } from "react";

import {
  createMeetingType,
  fieldErrorsToRecord,
  isApiError,
  listMeetingTypes,
  resetMockData,
  validateMeetingTypeInput,
  type MeetingTypeDto,
} from "@/owner/api";
import { DemoPanel } from "@/components/owner/DemoPanel";
import {
  TypeCreateForm,
  type TypeFieldErrors,
  type TypeFormValues,
} from "@/components/owner/TypeCreateForm";
import { Badge } from "@/components/ui/badge";

type TypesState = { status: "loading" } | { status: "ready"; types: MeetingTypeDto[] };

const emptyValues: TypeFormValues = { name: "", description: "", durationMinutes: "" };

export function MeetingTypesPage() {
  const [typesState, setTypesState] = useState<TypesState>({ status: "loading" });
  const [values, setValues] = useState<TypeFormValues>(emptyValues);
  const [errors, setErrors] = useState<TypeFieldErrors>({});
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    let cancelled = false;
    listMeetingTypes().then((types) => {
      if (!cancelled) {
        setTypesState({ status: "ready", types });
      }
    });
    return () => {
      cancelled = true;
    };
  }, []);

  const handleChange = (patch: Partial<TypeFormValues>): void => {
    setValues((prev) => ({ ...prev, ...patch }));
    // Правка поля снимает его ошибку — ошибка живёт до нового ввода
    setErrors((prev) => {
      const next = { ...prev };
      for (const key of Object.keys(patch) as Array<keyof TypeFormValues>) {
        delete next[key];
      }
      return next;
    });
  };

  const handleSubmit = async (): Promise<void> => {
    if (submitting) {
      return;
    }
    const input = {
      name: values.name,
      description: values.description,
      durationMinutes: Number(values.durationMinutes),
    };
    // Зеркало правил клиента — сообщаем об ошибке до полёта запроса
    const clientErrors = validateMeetingTypeInput(input);
    if (clientErrors.length > 0) {
      setErrors(fieldErrorsToRecord(clientErrors));
      return;
    }
    setSubmitting(true);
    try {
      await createMeetingType(input);
      setValues(emptyValues);
      setErrors({});
      const types = await listMeetingTypes();
      setTypesState({ status: "ready", types });
    } catch (error) {
      // Подстраховка: серверные ошибки полей — инлайн
      if (isApiError(error) && error.status === 400 && error.errors !== undefined) {
        setErrors(fieldErrorsToRecord(error.errors));
      }
    } finally {
      setSubmitting(false);
    }
  };

  const handleReset = (): void => {
    resetMockData();
    setValues(emptyValues);
    setErrors({});
    listMeetingTypes().then((types) => setTypesState({ status: "ready", types }));
  };

  return (
    <section className="flex flex-col gap-6 py-2">
      <div className="flex flex-col items-start gap-3">
        <Badge variant="secondary">Прототип для реакции · данные из мока</Badge>
        <h1 className="font-heading text-3xl font-semibold tracking-tight">Типы встреч</h1>
        <p className="max-w-xl text-muted-foreground">
          Название, описание и длительность в минутах. Длительность задаёт Шаг стартов Слотов
          (ADR-0001). Id генерирует сервер.
        </p>
      </div>

      {typesState.status === "loading" ? (
        <div className="grid max-w-2xl gap-3" aria-label="Загружаем Типы встреч">
          {Array.from({ length: 3 }, (_, index) => (
            <div key={index} className="h-20 animate-pulse rounded-xl bg-muted" />
          ))}
        </div>
      ) : typesState.types.length === 0 ? (
        <p className="max-w-2xl rounded-xl border border-dashed p-6 text-center text-muted-foreground">
          Типов встреч пока нет — создайте первый.
        </p>
      ) : (
        <div className="grid max-w-2xl gap-3">
          {typesState.types.map((type) => (
            <div
              key={type.id}
              className="flex flex-col gap-2 rounded-xl bg-card p-4 ring-1 ring-foreground/10"
            >
              <span className="flex items-center justify-between gap-3">
                <span className="font-medium">{type.name}</span>
                <Badge variant="secondary">{type.durationMinutes} мин</Badge>
              </span>
              <span className="text-sm text-muted-foreground">{type.description}</span>
            </div>
          ))}
        </div>
      )}

      <div className="flex max-w-2xl flex-col gap-3 border-t pt-6">
        <h2 className="font-heading text-lg font-medium">Создать Тип встречи</h2>
        <TypeCreateForm
          values={values}
          errors={errors}
          submitting={submitting}
          onChange={handleChange}
          onSubmit={() => void handleSubmit()}
        />
      </div>

      <DemoPanel onReset={handleReset} />
    </section>
  );
}
