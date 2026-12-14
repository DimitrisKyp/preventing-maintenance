import { NextResponse, type NextRequest } from "next/server";
import { defaultLocale, isLocale } from "@/i18n/config";
import {
  SESSION_COOKIE,
  SESSION_MAX_AGE_SECONDS,
} from "@/lib/auth/constants";

// Runs before every page request. Keep it cheap: no database calls here.
// The *real* session check happens in the Data Access Layer (lib/auth/dal.ts).
export function proxy(request: NextRequest) {
  const { pathname, search } = request.nextUrl;
  const firstSegment = pathname.split("/")[1];

  // 1) Ensure every URL starts with a locale: /upcoming -> /el/upcoming
  if (!isLocale(firstSegment)) {
    const url = new URL(`/${defaultLocale}${pathname}${search}`, request.url);
    return NextResponse.redirect(url);
  }

  const token = request.cookies.get(SESSION_COOKIE)?.value;
  const isLoginPage = pathname === `/${firstSegment}/login`;

  // 2) Optimistic check: no cookie at all -> straight to the login page.
  if (!token && !isLoginPage) {
    return NextResponse.redirect(new URL(`/${firstSegment}/login`, request.url));
  }

  const response = NextResponse.next();

  // 3) Sliding cookie: refresh max-age on page navigations so active users
  //    stay signed in (the DB expiry is extended in validateSession()).
  if (token && request.method === "GET") {
    response.cookies.set(SESSION_COOKIE, token, {
      httpOnly: true,
      secure: process.env.NODE_ENV === "production",
      sameSite: "lax",
      path: "/",
      maxAge: SESSION_MAX_AGE_SECONDS,
    });
  }
  return response;
}

export const config = {
  // Skip API routes, Next internals and any file with an extension.
  matcher: ["/((?!api|_next/static|_next/image|favicon.ico|.*\\..*).*)"],
};
