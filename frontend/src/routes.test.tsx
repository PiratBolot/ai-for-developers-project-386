import { cleanup, render, screen, within } from "@testing-library/react";
import { afterEach, describe, expect, it } from "vitest";
import { MemoryRouter } from "react-router";

import { RootRoutes } from "./routes";

const navLabels = ["Главная", "Записаться", "Типы встреч", "Доступность", "Предстоящие встречи"];

function renderAt(path: string) {
  render(
    <MemoryRouter initialEntries={[path]}>
      <RootRoutes />
    </MemoryRouter>,
  );
}

describe("RootRoutes", () => {
  afterEach(() => cleanup());

  it("renders 404 page for unknown paths", () => {
    renderAt("/unknown-page");
    expect(screen.getByRole("heading", { name: /страница не найдена/i })).toBeTruthy();
  });

  it("renders site navigation on every page", () => {
    renderAt("/owner/meeting-types");
    const nav = screen.getByRole("navigation", { name: /основная навигация/i });
    for (const label of navLabels) {
      expect(within(nav).getByRole("link", { name: label })).toBeTruthy();
    }
  });
});
