"use client";

import { Microscope, WifiOff } from "lucide-react";
import { useSearchParams } from "next/navigation";
import { useEffect, useState } from "react";
import { BottomNav, NavLinks, type NavItem } from "@/components/nav-links";
import { PreferencesMenu } from "@/components/preferences";
import { TableSkeleton } from "@/components/ui";
import { DashboardView } from "@/components/views/dashboard";
import { EquipmentDetailView } from "@/components/views/equipment-detail";
import { EquipmentListView } from "@/components/views/equipment-list";
import { ServicesListView } from "@/components/views/services-list";
import { UpcomingView } from "@/components/views/upcoming";
import type { Locale } from "@/i18n/config";
import type { Dictionary } from "@/i18n/dictionaries";
import { todayISO } from "@/lib/dates";
import { parseEquipmentFilters } from "@/lib/equipment-filters";
import { equipmentStats } from "@/lib/equipment-stats";
import { liveHrefFromOffline, offlineHref, parseOfflineView } from "@/lib/offline/routes";
import { snapshotUpcoming, type OfflineSnapshot } from "@/lib/offline/snapshot";
import { readSnapshot } from "@/lib/offline/store";
import { matchesEquipment, matchesService } from "@/lib/search";
import { useOnline } from "./use-online";

type Props = { lang: Locale; d: Dictionary };

/**
 * The whole app, read-only, from the copy saved on this device. It's read-only
 * by construction: the views get no `actions`, so there's nothing to submit.
 */
export function OfflineApp({ lang, d }: Props) {
  const params = useSearchParams();
  const online = useOnline();
  const href = offlineHref(lang);
  const view = parseOfflineView(params.get("view"));
  const section = view.page === "equipmentDetail" ? "equipment" : view.page;

  // undefined = still reading, null = nothing saved on this device
  const [snapshot, setSnapshot] = useState<OfflineSnapshot | null | undefined>(undefined);
  useEffect(() => {
    let ignore = false;
    readSnapshot()
      .catch(() => null)
      .then((s) => {
        if (!ignore) setSnapshot(s);
      });
    return () => {
      ignore = true;
    };
  }, []);

  const savedAt =
    snapshot &&
    new Intl.DateTimeFormat(lang === "el" ? "el" : "en-GB", {
      dateStyle: "short",
      timeStyle: "short",
      hourCycle: "h23",
    }).format(new Date(snapshot.savedAt));

  const nav: NavItem[] = [
    { href: "", label: d.nav.dashboard, short: d.nav.short.dashboard },
    { href: "/upcoming", label: d.nav.upcoming, short: d.nav.short.upcoming },
    { href: "/equipment", label: d.nav.equipment, short: d.nav.short.equipment },
    { href: "/services", label: d.nav.services, short: d.nav.short.services },
  ];
  const navProps = {
    lang,
    items: nav,
    label: d.nav.mainNav,
    current: section === "dashboard" ? "" : `/${section}`,
    linkTo: href,
  };

  return (
    <>
      <header className="sticky top-0 z-30 border-b border-neutral-200 bg-white pt-[var(--safe-t)]">
        <div className="mx-auto flex h-14 max-w-7xl items-center gap-2 px-safe sm:gap-4">
          <span className="flex min-w-0 items-center gap-2 whitespace-nowrap text-base font-semibold tracking-tight text-neutral-900">
            <span className="inline-flex size-8 shrink-0 items-center justify-center rounded-lg bg-brand-700 text-white">
              <Microscope aria-hidden className="size-4" />
            </span>
            <span className="truncate">{d.app.title}</span>
          </span>
          <NavLinks {...navProps} />
          <div className="ml-auto shrink-0">
            <PreferencesMenu lang={lang} t={d.prefs} />
          </div>
        </div>
        <div
          role="status"
          className="flex flex-wrap items-center justify-center gap-x-3 gap-y-1 border-t border-amber-200 bg-amber-50 px-safe py-2 text-sm font-medium text-amber-900"
        >
          <WifiOff aria-hidden className="size-4 shrink-0" />
          <span>
            {online ? d.offline.viewingSaved : d.offline.viewOnly}
            {savedAt && ` ${d.offline.savedAt.replace("{date}", savedAt)}`}
          </span>
          {/* Plain <a>: a full page load. If there's still no connection, the
              service worker brings the user straight back here. */}
          <a href={liveHrefFromOffline(lang, params)} className="underline">
            {online ? d.offline.openLive : d.offline.retry}
          </a>
        </div>
      </header>
      <main
        id="main"
        className="mx-auto max-w-7xl px-safe pb-[calc(6rem+var(--safe-b))] pt-6 lg:pb-[calc(1.5rem+var(--safe-b))]"
      >
        {snapshot === undefined ? (
          <TableSkeleton />
        ) : snapshot === null ? (
          <p className="py-16 text-center text-neutral-600">{d.offline.noSnapshot}</p>
        ) : (
          <OfflineContent lang={lang} d={d} snapshot={snapshot} />
        )}
      </main>
      <BottomNav {...navProps} />
    </>
  );
}

/** Same views as the live pages; only the data source differs. */
function OfflineContent({ lang, d, snapshot }: Props & { snapshot: OfflineSnapshot }) {
  const params = useSearchParams();
  const href = offlineHref(lang);
  const view = parseOfflineView(params.get("view"));
  const q = params.get("q") ?? "";
  const today = todayISO();

  switch (view.page) {
    case "dashboard":
      return (
        <DashboardView
          d={d}
          stats={equipmentStats(snapshot.equipment)}
          rows={snapshotUpcoming(snapshot, today)}
          href={href}
        />
      );
    case "upcoming":
      return (
        <UpcomingView
          d={d}
          today={today}
          rows={snapshotUpcoming(snapshot, today).filter((r) => matchesEquipment(q, r.equipment))}
          q={q}
          statusParam={params.get("status") ?? ""}
          href={href}
          formFields={{ view: "upcoming" }}
        />
      );
    case "equipment":
      return (
        <EquipmentListView
          d={d}
          equipment={snapshot.equipment}
          filters={parseEquipmentFilters((key) => params.get(key))}
          page={Number(params.get("page")) || 1}
          href={href}
          formFields={{ view: "equipment" }}
        />
      );
    case "services":
      return (
        <ServicesListView
          d={d}
          rows={snapshot.services.filter((s) => matchesService(q, s))}
          q={q}
          page={Number(params.get("page")) || 1}
          href={href}
          formFields={{ view: "services" }}
        />
      );
    case "equipmentDetail": {
      const item = snapshot.equipment.find((e) => e.id === view.id);
      if (!item) return <p className="py-16 text-center text-neutral-600">{d.errors.notFound}</p>;
      return (
        <EquipmentDetailView
          d={d}
          item={item}
          history={snapshot.services.filter((s) => s.equipmentId === item.id)}
          today={today}
          href={href}
        />
      );
    }
  }
}
