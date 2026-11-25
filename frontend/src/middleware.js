import { NextResponse } from "next/server";

// An explicit matcher would inherit /studio and miss public URLs.
export function middleware(request) {
  const url = new URL(request.url);

  if (url.pathname === "/") {
    url.pathname = "/studio/dashboard";
    return NextResponse.redirect(url);
  }

  if (url.pathname === "/display" || url.pathname.startsWith("/display/")) {
    url.pathname = "/studio" + url.pathname;
    return NextResponse.rewrite(url);
  }

  if (url.pathname === "/studio/display" || url.pathname.startsWith("/studio/display/")) {
    url.pathname = url.pathname.slice("/studio".length);
    return NextResponse.redirect(url);
  }

  if (url.pathname === "/auth/login") {
    url.pathname = "/studio/auth/login";
    return NextResponse.rewrite(url);
  }

  if (url.pathname === "/studio/auth/login") {
    url.pathname = "/auth/login";
    return NextResponse.redirect(url);
  }

  return NextResponse.next();
}
