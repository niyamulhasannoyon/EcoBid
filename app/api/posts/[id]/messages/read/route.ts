import { NextRequest } from "next/server";
import { errorResponse, getErrorMessage, successResponse } from "@/lib/api-response";
import { markPickupChatMessagesRead, toChatErrorResponse } from "@/lib/chat-service";
import { authenticateRequest } from "@/lib/server-auth";

export async function POST(
  request: NextRequest,
  context: { params: Promise<{ id: string }> },
) {
  const auth = await authenticateRequest(request, ["HOUSEHOLD", "COLLECTOR"]);
  if (auth.error) return auth.error;

  const { id } = await context.params;
  try {
    const result = await markPickupChatMessagesRead({
      postId: id,
      viewerId: auth.user.id,
    });
    return successResponse(result);
  } catch (error) {
    const handled = toChatErrorResponse(error);
    if (handled) return handled;
    console.error("Failed to mark messages read:", getErrorMessage(error));
    return errorResponse("CHAT_READ_FAILED", "Unable to update read status.", 500);
  }
}
