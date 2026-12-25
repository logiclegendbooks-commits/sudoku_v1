import { NextResponse, type NextRequest } from "next/server";
import { updateSupabaseSession } from "@/lib/supabase/middleware";

const PROTECTED_PREFIXES = [
  "/dashboard",
  "/puzzles",
  "/my-submissions",
  "/how-do-you-want-to-play",
  "/upload-proof",
  "/settings",
];
const AUTH_PAGES = ["/login", "/signup", "/forgot-password"];

function hasSupabaseAuthCookie(request: NextRequest): boolean {
  return request.cookies
    .getAll()
    .some((c) => c.name.startsWith("sb-") && c.name.includes("auth-token"));
}

export async function middleware(request: NextRequest) {
  const { pathname } = request.nextUrl;

  // Hide guessed /admin path immediately
  if (pathname === "/admin" || pathname.startsWith("/admin/")) {
    return new NextResponse("Not Found", {
      status: 404,
      headers: { "X-Robots-Tag": "noindex, nofollow, noarchive" },
    });
  }

  // Always send noindex headers on admin APIs and admin portal routes
  if (pathname.startsWith("/api/admin")) {
    const res = NextResponse.next();
    res.headers.set("X-Robots-Tag", "noindex, nofollow, noarchive");
    res.headers.set("Cache-Control", "no-store");
    return res;
  }

  if (pathname.startsWith("/admin-portal")) {
    const configured = (process.env.ADMIN_PATH || "").trim().replace(/^\/+|\/+$/g, "");
    const parts = pathname.split("/").filter(Boolean); // ["admin-portal", "<segment>", ...]
    if (!configured || parts[1] !== configured) {
      return new NextResponse("Not Found", {
        status: 404,
        headers: { "X-Robots-Tag": "noindex, nofollow, noarchive" },
      });
    }
    const res = NextResponse.next();
    res.headers.set("X-Robots-Tag", "noindex, nofollow, noarchive");
    res.headers.set("Cache-Control", "no-store");
    return res;
  }

  // Skip middleware Supabase network round-trip on /api/* and public pages
  // (every protected API route performs its own server-side auth check).
  const isProtected = PROTECTED_PREFIXES.some((prefix) =>
    pathname.startsWith(prefix)
  );
  const isAuthPage = AUTH_PAGES.includes(pathname);

  if (!isProtected && !isAuthPage) {
    return NextResponse.next();
  }

  const hasCookie = hasSupabaseAuthCookie(request);

  if (isProtected && !hasCookie) {
    const loginUrl = request.nextUrl.clone();
    loginUrl.pathname = "/login";
    loginUrl.searchParams.set("next", pathname);
    return NextResponse.redirect(loginUrl);
  }

  if (isAuthPage && !hasCookie) {
    return NextResponse.next();
  }

  const { response, user } = await updateSupabaseSession(request);

  if (isProtected && !user) {
    const loginUrl = request.nextUrl.clone();
    loginUrl.pathname = "/login";
    loginUrl.searchParams.set("next", pathname);
    return NextResponse.redirect(loginUrl);
  }

  if (isAuthPage && user?.email_confirmed_at) {
    const dashUrl = request.nextUrl.clone();
    dashUrl.pathname = "/dashboard";
    return NextResponse.redirect(dashUrl);
  }

  return response;
}

export const config = {
  matcher: [
    "/((?!_next/static|_next/image|favicon.ico|images/|api/time).*)",
  ],
};
