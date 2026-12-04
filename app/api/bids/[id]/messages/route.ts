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
  getBidChatMessages,
  sendBidChatMessage,
  toChatErrorResponse,
} from "@/lib/chat-service";
import { authenticateRequest } from "@/lib/server-auth";

const sendMessageSchema = z.object({
  body: z
    .string()
    .trim()
    .min(1, "Write a message first")
    .max(
      BID_CHAT_MAX_LENGTH,
      `Message must be ${BID_CHAT_MAX_LENGTH} characters or less`,
    ),
});

export async function GET(
  request: NextRequest,
  context: { params: Promise<{ id: string }> },
) {
  const auth = await authenticateRequest(request, ["HOUSEHOLD", "RECYCLER"]);
  if (auth.error) return auth.error;

  const { id: bidId } = await context.params;
  const rawLimit = Number(request.nextUrl.searchParams.get("limit") ?? "100");
  const limit = Number.isFinite(rawLimit)
    ? Math.max(1, Math.min(200, Math.floor(rawLimit)))
    : 100;

  try {
    const data = await getBidChatMessages({
      bidId,
      viewer: {
        userId: auth.user.id,
        isSuspended: auth.rawUser.isSuspended,
      },
      limit,
    });
    return successResponse(data);
  } catch (error) {
    const handled = toChatErrorResponse(error);
    if (handled) return handled;
    console.error("Failed to fetch bid messages:", getErrorMessage(error));
    return errorResponse("CHAT_FETCH_FAILED", "Unable to load messages.", 500);
  }
}

export async function POST(
  request: NextRequest,
  context: { params: Promise<{ id: string }> },
) {
  const auth = await authenticateRequest(request, ["HOUSEHOLD", "RECYCLER"]);
  if (auth.error) return auth.error;

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return errorResponse("INVALID_JSON", "Request body must be valid JSON.", 400);
  }

  const parsed = sendMessageSchema.safeParse(body);
  if (!parsed.success) return validationErrorResponse(parsed.error);

  const { id: bidId } = await context.params;
  try {
    const result = await sendBidChatMessage({
      bidId,
      viewer: {
        userId: auth.user.id,
        fullName: auth.user.fullName,
        isSuspended: auth.rawUser.isSuspended,
      },
      body: parsed.data.body,
    });
    return successResponse(result, 201);
  } catch (error) {
    const handled = toChatErrorResponse(error);
    if (handled) return handled;
    console.error("Failed to send bid message:", getErrorMessage(error));
    return errorResponse("CHAT_SEND_FAILED", "Unable to send message.", 500);
  }
}
