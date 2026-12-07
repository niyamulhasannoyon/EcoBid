import { NextRequest } from "next/server";
import {
  errorResponse,
  getErrorMessage,
  successResponse,
} from "@/lib/api-response";
import { listUserChatThreads, toChatErrorResponse } from "@/lib/chat-service";
import { authenticateRequest } from "@/lib/server-auth";

export async function GET(request: NextRequest) {
  const auth = await authenticateRequest(request, ["HOUSEHOLD", "COLLECTOR"]);
  if (auth.error) return auth.error;

  try {
    const data = await listUserChatThreads({
      userId: auth.user.id,
      role: auth.user.role,
      isSuspended: auth.rawUser.isSuspended,
    });
    return successResponse(data);
  } catch (error) {
    const handled = toChatErrorResponse(error);
    if (handled) return handled;
    console.error("Failed to list pickup chats:", getErrorMessage(error));
    return errorResponse("CHATS_FETCH_FAILED", "Unable to load chats.", 500);
  }
}
