import { ErrorView } from "@/components/error-view";

// Shown when a page under (app) calls notFound(), e.g. /el/equipment/999999.
// Inside the app layout, so the header and nav stay.
export default function AppNotFound() {
  return <ErrorView kind="notFound" />;
}
