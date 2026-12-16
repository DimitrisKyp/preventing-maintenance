import type { Metadata } from "next";
import { Suspense } from "react";
import { OfflineApp } from "@/components/offline/offline-app";
import { TableSkeleton } from "@/components/ui";
import { toLocale } from "@/i18n/config";
import { getDictionary } from "@/i18n/dictionaries";

export async function generateMetadata({
  params,
}: PageProps<"/[lang]/offline">): Promise<Metadata> {
  return { title: getDictionary(toLocale((await params).lang)).offline.title };
}

// Must stay fully static (no cookies, no DB): this HTML is saved on the device
// and contains no customer data. The data comes from the browser's own copy.
export default async function OfflinePage({ params }: PageProps<"/[lang]/offline">) {
  const lang = toLocale((await params).lang);
  return (
    <Suspense fallback={<TableSkeleton />}>
      <OfflineApp lang={lang} d={getDictionary(lang)} />
    </Suspense>
  );
}
