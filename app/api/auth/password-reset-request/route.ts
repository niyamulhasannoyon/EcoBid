import { NextRequest } from "next/server";
import {
  errorResponse,
  successResponse,
  validationErrorResponse,
} from "@/lib/api-response";
import { passwordResetRequestSchema } from "@/lib/validations/auth";

export async function POST(request: NextRequest) {
  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return errorResponse("INVALID_JSON", "Request body must be valid JSON.", 400);
  }

  const parsed = passwordResetRequestSchema.safeParse(body);
  if (!parsed.success) return validationErrorResponse(parsed.error);

  return successResponse({
    submitted: true,
    message:
      "If an account matches those details, EcoBid support will reach out via registered phone or email to verify and reset access.",
  });
}
