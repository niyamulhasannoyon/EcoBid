import { NextRequest, NextResponse } from "next/server";
import { getAuthTokenFromRequest, verifyAuthToken } from "@/lib/auth";
import { getDashboardPathForRole } from "@/lib/geo";

export async function middleware(request: NextRequest) {
  const token = getAuthTokenFromRequest(request);
  if (!token || !process.env.JWT_SECRET || process.env.JWT_SECRET.length < 32) {
    return NextResponse.redirect(new URL("/login", request.url));
  }

  try {
    const { role } = await verifyAuthToken(token);
    const path = request.nextUrl.pathname;

    if (
      (path.startsWith("/dashboard/household") && role !== "HOUSEHOLD") ||
      (path.startsWith("/dashboard/recycler") && role !== "RECYCLER") ||
      (path.startsWith("/admin") && role !== "ADMIN")
    ) {
      return NextResponse.redirect(
        new URL(getDashboardPathForRole(role), request.url),
      );
    }

    return NextResponse.next();
  } catch {
    return NextResponse.redirect(new URL("/login", request.url));
  }
}

export const config = {
  matcher: ["/dashboard/:path*", "/admin/:path*"],
};
