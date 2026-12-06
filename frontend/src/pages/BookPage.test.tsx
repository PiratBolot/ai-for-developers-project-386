import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { BookPage } from "./BookPage";
import type { MeetingTypeDto } from "@/lib/api";
import { bookingWindow, dayChipParts } from "@/lib/time";

vi.mock("@/lib/api", () => ({
  listMeetingTypes: vi.fn(),
  getAvailability: vi.fn(),
  listSlots: vi.fn(),
}));

import { getAvailability, listMeetingTypes, listSlots } from "@/lib/api";

const mockedTypes = vi.mocked(listMeetingTypes);
const mockedAvailability = vi.mocked(getAvailability);
const mockedSlots = vi.mocked(listSlots);

// 2026-12-07T10:00Z — понедельник, 13:00 по Europe/Moscow
const FIXED_NOW = Date.UTC(2026, 11, 7, 10, 0);
const window = bookingWindow("Europe/Moscow", FIXED_NOW);
const busyDate = window[2];

const types: MeetingTypeDto[] = [
  {
    id: "0198f6a1-7a2b-7000-8000-000000000001",
    name: "Вводный звонок",
    description: "Знакомимся, обсуждаем задачу и договариваемся о следующем шаге.",
    durationMinutes: 30,
  },
  {
    id: "0198f6a1-7a2b-7000-8000-000000000002",
    name: "Разбор кода",
    description: "Совместно смотрим ваш код или архитектуру и собираем рекомендации.",
    durationMinutes: 60,
  },
];

const seededAvailability = {
  timezone: "Europe/Moscow",
  monday: [{ start: "09:00", end: "17:00" }],
  tuesday: [{ start: "09:00", end: "17:00" }],
  wednesday: [{ start: "09:00", end: "17:00" }],
  thursday: [{ start: "09:00", end: "17:00" }],
  friday: [{ start: "09:00", end: "17:00" }],
  saturday: [],
  sunday: [],
};

/** Занят день без Доступности (сб/вс) и день с вычтенными Встречами. */
function startsFor(date: string): string[] {
  const weekday = new Date(`${date}T00:00:00Z`).getUTCDay();
  if (weekday === 0 || weekday === 6 || date === busyDate) {
    return [];
  }
  return ["09:00", "10:00"];
}

function chip(date: string) {
  const parts = dayChipParts(date);
  return screen.getByRole("button", { name: new RegExp(`^${parts.weekday}, ${parts.day} `) });
}

describe("BookPage", () => {
  beforeEach(() => {
    vi.useFakeTimers({ now: FIXED_NOW, shouldAdvanceTime: true });
    mockedTypes.mockResolvedValue(types);
    mockedAvailability.mockResolvedValue(seededAvailability);
    mockedSlots.mockImplementation((_typeId, date) => {
      return Promise.resolve({ date, timezone: "Europe/Moscow", starts: startsFor(date) });
    });
  });

  afterEach(() => {
    vi.useRealTimers();
    cleanup();
    vi.clearAllMocks();
  });

  it("lists meeting types with name, description and duration", async () => {
    render(<BookPage />);

    expect(await screen.findByText("Вводный звонок")).toBeTruthy();
    expect(
      screen.getByText("Знакомимся, обсуждаем задачу и договариваемся о следующем шаге."),
    ).toBeTruthy();
    expect(screen.getByText("30 мин")).toBeTruthy();
    expect(screen.getByText("Разбор кода")).toBeTruthy();
    expect(screen.getByText("60 мин")).toBeTruthy();
  });

  it("after picking a type shows the 14-day window with today labeled as a word", async () => {
    render(<BookPage />);
    fireEvent.click(await screen.findByRole("button", { name: /Разбор кода/ }));

    const chips = await screen.findAllByRole("button", {
      name: /— (Слотов нет|есть Слоты)$/,
    });
    expect(chips.length).toBe(14);
    // «Сегодня» помечена словом вместо месяца
    expect(chip(window[0]).textContent).toContain("сегодня");
    expect(chip(window[0]).getAttribute("aria-label")).toContain("сегодня");
    expect(chip(window[1]).textContent).not.toContain("сегодня");
  });

  it("dims and strikes busy days", async () => {
    render(<BookPage />);
    fireEvent.click(await screen.findByRole("button", { name: /Разбор кода/ }));

    const chips = await screen.findAllByRole("button", { name: /— Слотов нет$/ });
    expect(chips.length).toBe(5); // среда с вычтенными Встречами + два выходных на две недели
    for (const busy of chips) {
      expect(busy.className).toContain("bg-muted"); // приглушен
      expect(busy.querySelector(".line-through")).toBeTruthy(); // зачёркнут
    }
  });

  it("shows free slots of the selected day with the calendar timezone label", async () => {
    render(<BookPage />);
    fireEvent.click(await screen.findByRole("button", { name: /Разбор кода/ }));

    // Первым авто-выбирается первый день с Слотами — сегодня
    expect(await screen.findByRole("button", { name: "09:00" })).toBeTruthy();
    expect(screen.getByRole("button", { name: "10:00" })).toBeTruthy();
    expect(screen.getByText(/Пояс календаря: Europe\/Moscow \(UTC\+3\)/)).toBeTruthy();
    // Карточка выбранного типа: длительность и пометка пояса
    expect(screen.getByText("Длительность: 60 мин")).toBeTruthy();
    expect(screen.getByText("Время — Europe/Moscow (UTC+3)")).toBeTruthy();
  });

  it("honestly shows an empty slot list when a busy day is clicked", async () => {
    render(<BookPage />);
    fireEvent.click(await screen.findByRole("button", { name: /Разбор кода/ }));
    await screen.findByRole("button", { name: "09:00" });

    fireEvent.click(chip(busyDate));

    expect(
      await screen.findByText("В этот день свободных Слотов нет — выберите другой день."),
    ).toBeTruthy();
    // Слоты предыдущего дня ушли — список честно пуст
    expect(screen.queryByRole("button", { name: "09:00" })).toBeNull();
  });
});
