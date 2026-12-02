import { cookies } from "next/headers";
import { errorResponse, getErrorMessage, successResponse } from "@/lib/api-response";
import { AUTH_COOKIE, verifyAuthToken } from "@/lib/auth";
import { prisma } from "@/lib/db";
import { toPublicUser } from "@/lib/user";

export async function GET() {
  const cookieStore = await cookies();
  const token = cookieStore.get(AUTH_COOKIE)?.value;
  if (!token) return errorResponse("UNAUTHENTICATED", "Sign in to continue.", 401);

  let userId: string;
  try {
    ({ userId } = await verifyAuthToken(token));
  } catch {
    return errorResponse("UNAUTHENTICATED", "Your session has expired. Please sign in again.", 401);
  }

  try {
    const user = await prisma.user.findUnique({
      where: { id: userId },
      include: { recycler: true },
    });
    if (!user) return errorResponse("UNAUTHENTICATED", "Your account could not be found.", 401);
    return successResponse({ user: toPublicUser(user) });
  } catch (error) {
    console.error("Session lookup failed:", getErrorMessage(error));
    return errorResponse("SESSION_LOOKUP_FAILED", "Unable to load your account right now.", 500);
  }
}
