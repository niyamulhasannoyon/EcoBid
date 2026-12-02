import { NextRequest, NextResponse } from "next/server";
import { AUTH_COOKIE, verifyAuthToken } from "@/lib/auth";

export async function middleware(request: NextRequest) {
  const token = request.cookies.get(AUTH_COOKIE)?.value;
  if (!token || !process.env.JWT_SECRET || process.env.JWT_SECRET.length < 32) {
    return NextResponse.redirect(new URL("/login", request.url));
  }

  try {
    const { role } = await verifyAuthToken(token);
    const path = request.nextUrl.pathname;
    if (
      (path.startsWith("/dashboard/household") && role !== "HOUSEHOLD") ||
      (path.startsWith("/dashboard/recycler") && role !== "RECYCLER")
    ) {
      return NextResponse.redirect(
        new URL(
          role === "HOUSEHOLD" ? "/dashboard/household" : "/dashboard/recycler",
          request.url,
        ),
      );
    }
    return NextResponse.next();
  } catch {
    return NextResponse.redirect(new URL("/login", request.url));
  }
}

export const config = {
  matcher: ["/dashboard/:path*"],
};
