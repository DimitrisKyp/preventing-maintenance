import { afterEach, describe, expect, it, vi } from "vitest";
import { liveHrefFromOffline, offlineHref, parseOfflineView } from "./routes";
import { snapshotUpcoming, type OfflineSnapshot } from "./snapshot";
import { clearSnapshot, extractAssetUrls, lastSyncTime, syncSnapshot } from "./store";

describe("offline routes", () => {
  it("round-trips live paths", () => {
    for (const path of ["", "/upcoming?status=overdue&q=a+b", "/equipment/12", "/equipment?model=A%26B"]) {
      const url = new URL(offlineHref("en")(path), "https://x.test");
      expect(url.pathname).toBe("/en/offline");
      expect(liveHrefFromOffline("en", url.searchParams)).toBe(`/en${path}`);
    }
  });

  it("maps pages that don't exist offline to the nearest view", () => {
    expect(parseOfflineView(null)).toEqual({ page: "dashboard" });
    expect(parseOfflineView("users/3")).toEqual({ page: "dashboard" });
    expect(parseOfflineView("equipment/12/edit")).toEqual({ page: "equipmentDetail", id: 12 });
    expect(parseOfflineView("equipment/new")).toEqual({ page: "equipment" });
    expect(parseOfflineView("services/5/edit")).toEqual({ page: "services" });
  });
});

describe("snapshotUpcoming", () => {
  const snapshot = {
    savedAt: "2026-01-01T00:00:00Z",
    equipment: [{ id: 1, status: "active", frequencyMonths: 12 }],
    services: [
      { equipmentId: 1, serviceDate: "2025-06-01" },
      { equipmentId: 1, serviceDate: "2024-06-01" },
    ],
  } as OfflineSnapshot;

  it("uses the latest service and the day of viewing", () => {
    expect(snapshotUpcoming(snapshot, "2026-01-01")[0].status).toBe("normal");
    expect(snapshotUpcoming(snapshot, "2026-05-01")[0].status).toBe("upcoming");
    expect(snapshotUpcoming(snapshot, "2026-06-02")[0].status).toBe("overdue");
  });
});

it("extractAssetUrls finds tags and escaped RSC payload references once", () => {
  const html = `<link href="/_next/static/a.css"/><script src="/_next/static/b.js?dpl=1&amp;x=2"></script>
    <script>push("[\\"/_next/static/c.js\\",\\"/_next/static/a.css\\"]")</script>`;
  expect(extractAssetUrls(html).sort()).toEqual([
    "/_next/static/a.css",
    "/_next/static/b.js?dpl=1&x=2",
    "/_next/static/c.js",
  ]);
});

describe("syncSnapshot", () => {
  const put = vi.fn(async () => {});
  function fakeBrowser(onOpen = () => {}) {
    const caches = {
      open: async () => {
        onOpen();
        return { put };
      },
      delete: async () => true,
    };
    vi.stubGlobal("caches", caches);
    vi.stubGlobal("window", { caches });
    vi.stubGlobal("fetch", async () => new Response("{}"));
  }
  afterEach(async () => {
    await clearSnapshot();
    vi.unstubAllGlobals();
    put.mockClear();
  });

  it("records the time only once a copy is saved, and resets it on delete", async () => {
    fakeBrowser();
    expect(lastSyncTime()).toBe(0);
    await syncSnapshot(new AbortController().signal);
    expect(put).toHaveBeenCalledOnce();
    expect(lastSyncTime()).toBeGreaterThan(0);
    await clearSnapshot();
    expect(lastSyncTime()).toBe(0);
  });

  it("saves nothing if the user logs out at the last moment", async () => {
    const abort = new AbortController();
    fakeBrowser(() => abort.abort());
    await expect(syncSnapshot(abort.signal)).rejects.toThrow();
    expect(put).not.toHaveBeenCalled();
    expect(lastSyncTime()).toBe(0);
  });
});
