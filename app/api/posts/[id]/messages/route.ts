import { NextRequest } from "next/server";
import { z } from "zod";
import {
  errorResponse,
  getErrorMessage,
  successResponse,
  validationErrorResponse,
} from "@/lib/api-response";
import {
  BID_CHAT_MAX_LENGTH,
  getPickupChatMessages,
  sendPickupChatMessage,
  toChatErrorResponse,
} from "@/lib/chat-service";
import { authenticateRequest } from "@/lib/server-auth";

const sendMessageSchema = z.object({
  body: z
    .string()
    .trim()
    .min(1, "Write a message before sending")
    .max(
      BID_CHAT_MAX_LENGTH,
      `Message cannot exceed ${BID_CHAT_MAX_LENGTH} characters`,
    ),
});

export async function GET(
  request: NextRequest,
  context: { params: Promise<{ id: string }> },
) {
  const auth = await authenticateRequest(request, ["HOUSEHOLD", "COLLECTOR"]);
  if (auth.error) return auth.error;

  const { id } = await context.params;
  const markRead =
    new URL(request.url).searchParams.get("markRead") !== "false";

  try {
    const data = await getPickupChatMessages({
      postId: id,
      viewer: {
        userId: auth.user.id,
        isSuspended: auth.rawUser.isSuspended,
      },
      markRead,
    });
    return successResponse(data);
  } catch (error) {
    const handled = toChatErrorResponse(error);
    if (handled) return handled;
    console.error("Failed to load pickup messages:", getErrorMessage(error));
    return errorResponse("CHAT_FETCH_FAILED", "Unable to load messages.", 500);
  }
}

export async function POST(
  request: NextRequest,
  context: { params: Promise<{ id: string }> },
) {
  const auth = await authenticateRequest(request, ["HOUSEHOLD", "COLLECTOR"]);
  if (auth.error) return auth.error;

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return errorResponse("INVALID_JSON", "Request body must be valid JSON.", 400);
  }

  const parsed = sendMessageSchema.safeParse(body);
  if (!parsed.success) return validationErrorResponse(parsed.error);

  const { id } = await context.params;
  try {
    const result = await sendPickupChatMessage({
      postId: id,
      senderId: auth.user.id,
      senderIsSuspended: auth.rawUser.isSuspended,
      body: parsed.data.body,
    });
    return successResponse(result, 201);
  } catch (error) {
    const handled = toChatErrorResponse(error);
    if (handled) return handled;
    console.error("Failed to send pickup message:", getErrorMessage(error));
    return errorResponse("CHAT_SEND_FAILED", "Unable to send message.", 500);
  }
}
