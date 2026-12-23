import { describe, expect, it } from "vitest";
import { paginate, withPage } from "./pager";

const rows = Array.from({ length: 250 }, (_, i) => i + 1);

describe("paginate", () => {
  it("slices one page and reports the range", () => {
    const p = paginate(rows, 2);
    expect(p).toMatchObject({ page: 2, pages: 3, from: 101, total: 250 });
    expect(p.rows).toHaveLength(100);
    expect(p.rows[0]).toBe(101);
  });

  it("clamps page numbers from the URL", () => {
    expect(paginate(rows, 0).page).toBe(1);
    expect(paginate(rows, NaN).page).toBe(1);
    expect(paginate(rows, -3).page).toBe(1);
    expect(paginate(rows, 2.7).page).toBe(2);
    const last = paginate(rows, 9999);
    expect(last.page).toBe(3);
    expect(last.rows).toHaveLength(50);
  });

  it("has one page when empty", () => {
    expect(paginate([], 5)).toMatchObject({ page: 1, pages: 1, rows: [], total: 0 });
  });
});

describe("withPage", () => {
  it("keeps the filters and drops page=1", () => {
    expect(withPage("/equipment", "status=active&q=abc", 3)).toBe("/equipment?status=active&q=abc&page=3");
    expect(withPage("/equipment", "status=active&page=3", 1)).toBe("/equipment?status=active");
    expect(withPage("/services", "", 1)).toBe("/services");
  });
});
