import { notFound } from "next/navigation";

// Any /el/... or /en/... URL that matches no other route lands here. More
// specific routes (/el/equipment, /el/login, ...) always win over a
// catch-all, so this only sees genuinely unknown URLs. Calling notFound()
// shows (app)/not-found.tsx inside the normal app layout, in the right
// language, instead of Next's default unstyled 404.
export default function UnknownPage(): never {
  notFound();
}
