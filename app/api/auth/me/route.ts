import { NextRequest } from "next/server";
import { errorResponse, getErrorMessage, successResponse } from "@/lib/api-response";
import { authenticateRequest } from "@/lib/server-auth";

export async function GET(request: NextRequest) {
  try {
    const auth = await authenticateRequest(request);
    if (auth.error) return auth.error;
    return successResponse({ user: auth.user });
  } catch (error) {
    console.error("Session lookup failed:", getErrorMessage(error));
    return errorResponse(
      "SESSION_LOOKUP_FAILED",
      "Unable to load your account right now.",
      500,
    );
  }
}
