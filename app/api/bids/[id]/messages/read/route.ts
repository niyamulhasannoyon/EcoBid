import { NextRequest } from "next/server";
import {
  errorResponse,
  getErrorMessage,
  successResponse,
} from "@/lib/api-response";
import {
  markBidChatMessagesRead,
  toChatErrorResponse,
} from "@/lib/chat-service";
import { authenticateRequest } from "@/lib/server-auth";

export async function POST(
  request: NextRequest,
  context: { params: Promise<{ id: string }> },
) {
  const auth = await authenticateRequest(request, ["HOUSEHOLD", "RECYCLER"]);
  if (auth.error) return auth.error;

  const { id: bidId } = await context.params;
  try {
    const result = await markBidChatMessagesRead({
      bidId,
      viewerId: auth.user.id,
    });
    return successResponse(result);
  } catch (error) {
    const handled = toChatErrorResponse(error);
    if (handled) return handled;
    console.error("Failed to mark bid messages read:", getErrorMessage(error));
    return errorResponse("CHAT_READ_FAILED", "Unable to update read status.", 500);
  }
}
