import { PROFANITY_WORDS } from "@/lib/profanity-config";

const BENGALI_DIGITS: Record<string, string> = {
  "০": "0",
  "১": "1",
  "২": "2",
  "৩": "3",
  "৪": "4",
  "৫": "5",
  "৬": "6",
  "৭": "7",
  "৮": "8",
  "৯": "9",
};

export function normalizeBengaliDigits(input: string): string {
  return input.replace(/[০-৯]/g, (ch) => BENGALI_DIGITS[ch] ?? ch);
}

const ZERO_WIDTH_REGEX = /[\u200B-\u200D\uFEFF]/g;

// Bangladesh mobile patterns even with spaces, dashes, dots, or parentheses:
// 01[3-9]XXXXXXXX or +8801[3-9]XXXXXXXX or 8801[3-9]XXXXXXXX
const BD_PHONE_REGEX =
  /(?:\+?88\s*[-\s.]*)?0?1[3-9](?:[\s.-]*\d){8}\b/;

// Any 10+ digit sequence separated by punctuation/spaces (catches obfuscated phone numbers)
const LONG_DIGIT_PHONE_REGEX = /(?:\+?\d[\s.-]*){10,14}/;

const EMAIL_REGEX = /[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}/i;

const URL_REGEX =
  /(?:https?:\/\/|www\.|wa\.me\/|t\.me\/|fb\.com\/|facebook\.com\/|instagram\.com\/|bit\.ly\/)/i;

const BARE_DOMAIN_REGEX =
  /\b[a-z0-9-]{2,}\.(?:com|net|org|bd|info|xyz|io|me|ly|co)\b/i;

const SOCIAL_HANDLE_REGEX = /(?:^|[\s,(])@[a-zA-Z0-9_.-]{2,}/;

const MESSAGING_SOLICIT_REGEX =
  /\b(?:whatsapp|whats\s*app|imo|telegram|viber|bkash\s*no|nagad\s*no|call\s*me|inbox\s*me|dm\s*me)\b/i;

export const CONTACT_LEAK_ERROR_MESSAGE =
  "Please keep contact details private; use the in-app bid.";

export function detectContactLeak(rawText: string): {
  leaked: boolean;
  reason?: string;
} {
  const cleaned = normalizeBengaliDigits(rawText.replace(ZERO_WIDTH_REGEX, ""));

  if (BD_PHONE_REGEX.test(cleaned) || LONG_DIGIT_PHONE_REGEX.test(cleaned)) {
    return { leaked: true, reason: "phone" };
  }
  if (EMAIL_REGEX.test(cleaned)) {
    return { leaked: true, reason: "email" };
  }
  if (URL_REGEX.test(cleaned) || BARE_DOMAIN_REGEX.test(cleaned)) {
    return { leaked: true, reason: "url" };
  }
  if (SOCIAL_HANDLE_REGEX.test(cleaned) || MESSAGING_SOLICIT_REGEX.test(cleaned)) {
    return { leaked: true, reason: "social" };
  }
  return { leaked: false };
}

function escapeRegExp(value: string): string {
  return value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

export function detectProfanity(rawText: string): boolean {
  const normalized = rawText
    .replace(ZERO_WIDTH_REGEX, "")
    .toLowerCase()
    .replace(/\s+/g, " ")
    .trim();

  if (!normalized) return false;

  for (const term of PROFANITY_WORDS) {
    const cleanTerm = term.trim().toLowerCase();
    if (!cleanTerm) continue;
    // Use Unicode-aware boundaries so Bengali & English phrases both match cleanly
    const isAscii = /^[\x00-\x7F]+$/.test(cleanTerm);
    if (isAscii) {
      const pattern = new RegExp(`\\b${escapeRegExp(cleanTerm)}\\b`, "i");
      if (pattern.test(normalized)) return true;
    } else if (normalized.includes(cleanTerm)) {
      return true;
    }
  }
  return false;
}

export function normalizeForSpamCheck(text: string): string {
  return text
    .replace(ZERO_WIDTH_REGEX, "")
    .trim()
    .toLowerCase()
    .replace(/\s+/g, " ");
}

export const CHAT_CONTACT_LEAK_ERROR_MESSAGE =
  "Keep phone numbers & external links private until the bid is accepted.";

function moderateTextContent(
  rawBody: string,
  options: {
    allowContactDetails: boolean;
    preserveNewlines: boolean;
    contactLeakMessage: string;
    profanityMessage: string;
  },
):
  | { ok: true; cleanBody: string }
  | { ok: false; code: "CONTACT_LEAK" | "PROFANITY"; message: string } {
  const cleanBody = options.preserveNewlines
    ? rawBody
        .replace(ZERO_WIDTH_REGEX, "")
        .replace(/\r\n/g, "\n")
        .split("\n")
        .map((line) => line.trim().replace(/[ \t]+/g, " "))
        .filter((line, idx, arr) => line.length > 0 || (idx > 0 && arr[idx - 1] !== ""))
        .join("\n")
        .trim()
    : rawBody.trim().replace(/\s+/g, " ");

  if (!options.allowContactDetails) {
    const leak = detectContactLeak(cleanBody);
    if (leak.leaked) {
      return {
        ok: false,
        code: "CONTACT_LEAK",
        message: options.contactLeakMessage,
      };
    }
  }

  if (detectProfanity(cleanBody)) {
    return {
      ok: false,
      code: "PROFANITY",
      message: options.profanityMessage,
    };
  }

  return { ok: true, cleanBody };
}

export function validateCommentContent(rawBody: string):
  | { ok: true; cleanBody: string }
  | { ok: false; code: "CONTACT_LEAK" | "PROFANITY"; message: string } {
  return moderateTextContent(rawBody, {
    allowContactDetails: false,
    preserveNewlines: false,
    contactLeakMessage: CONTACT_LEAK_ERROR_MESSAGE,
    profanityMessage: "Please keep community comments respectful and constructive.",
  });
}

export function validateChatMessageContent(
  rawBody: string,
  allowContactDetails: boolean,
):
  | { ok: true; cleanBody: string }
  | { ok: false; code: "CONTACT_LEAK" | "PROFANITY"; message: string } {
  return moderateTextContent(rawBody, {
    allowContactDetails,
    preserveNewlines: true,
    contactLeakMessage: CHAT_CONTACT_LEAK_ERROR_MESSAGE,
    profanityMessage: "Please keep bid chat messages respectful and constructive.",
  });
}
