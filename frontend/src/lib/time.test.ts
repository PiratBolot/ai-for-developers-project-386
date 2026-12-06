import { describe, expect, it } from "vitest";

import {
  addDays,
  bookingWindow,
  dayChipParts,
  formatDateLong,
  todayInZone,
  timeZoneLabel,
} from "./time";

// 2026-12-07T10:00Z — понедельник, 13:00 по Europe/Moscow
const NOW = Date.UTC(2026, 11, 7, 10, 0);

describe("todayInZone", () => {
  it("returns the calendar day in the calendar timezone, not the server zone", () => {
    // Локальная зона среды тестов не совпадает с Europe/Moscow — важен только пояс
    expect(todayInZone("Europe/Moscow", NOW)).toBe("2026-12-07");
  });

  it("rolls the day over at the calendar zone midnight", () => {
    // 2026-12-07T21:00Z = 2026-12-08 00:00 по Europe/Moscow
    expect(todayInZone("Europe/Moscow", Date.UTC(2026, 11, 7, 21, 0))).toBe("2026-12-08");
  });
});

describe("addDays", () => {
  it("adds days within a month and across month and year boundaries", () => {
    expect(addDays("2026-12-07", 13)).toBe("2026-12-20");
    expect(addDays("2026-12-31", 1)).toBe("2027-01-01");
  });
});

describe("bookingWindow", () => {
  it("returns 14 days starting from today in the calendar timezone", () => {
    const days = bookingWindow("Europe/Moscow", NOW);
    expect(days.length).toBe(14);
    expect(days[0]).toBe("2026-12-07");
    expect(days[13]).toBe("2026-12-20");
  });
});

describe("timeZoneLabel", () => {
  it("labels the calendar timezone with its offset", () => {
    expect(timeZoneLabel("Europe/Moscow", NOW)).toBe("Europe/Moscow (UTC+3)");
    expect(timeZoneLabel("Europe/London", NOW)).toBe("Europe/London (UTC+0)");
  });
});

describe("dayChipParts", () => {
  it("splits a date into weekday, day and month chip labels", () => {
    expect(dayChipParts("2026-12-07")).toEqual({ weekday: "пн", day: "7", month: "дек." });
  });
});

describe("formatDateLong", () => {
  it("formats a date as a long weekday-day-month label", () => {
    expect(formatDateLong("2026-12-07")).toBe("понедельник, 7 декабря");
    expect(formatDateLong("2026-12-13")).toBe("воскресенье, 13 декабря");
  });
});
