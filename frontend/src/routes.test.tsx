import { cleanup, render, screen, within } from "@testing-library/react";
import { afterEach, describe, expect, it } from "vitest";
import { MemoryRouter } from "react-router";

import { RootRoutes } from "./routes";

const stubRoutes = [
  { path: "/book", title: "Запись на встречу" },
  { path: "/owner/meeting-types", title: "Типы встреч" },
  { path: "/owner/availability", title: "Доступность" },
  { path: "/owner/meetings", title: "Предстоящие встречи" },
];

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

  it.each(stubRoutes)("renders stub at $path", ({ path, title }) => {
    renderAt(path);
    expect(screen.getByRole("heading", { name: title })).toBeTruthy();
    expect(screen.getByText(/раздел в разработке/i)).toBeTruthy();
  });

  it("renders 404 page for unknown paths", () => {
    renderAt("/unknown-page");
    expect(screen.getByRole("heading", { name: /страница не найдена/i })).toBeTruthy();
  });

  it("renders site navigation on every page", () => {
    renderAt("/book");
    const nav = screen.getByRole("navigation", { name: /основная навигация/i });
    for (const label of navLabels) {
      expect(within(nav).getByRole("link", { name: label })).toBeTruthy();
    }
  });
});
