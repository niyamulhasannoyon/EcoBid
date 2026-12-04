import type { Prisma, WasteCategory } from "@prisma/client";

const BENGALI_TO_ASCII_DIGITS: Record<string, string> = {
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

const ASCII_TO_BENGALI_DIGITS: Record<string, string> = {
  "0": "০",
  "1": "১",
  "2": "২",
  "3": "৩",
  "4": "৪",
  "5": "৫",
  "6": "৬",
  "7": "৭",
  "8": "৮",
  "9": "৯",
};

const CATEGORY_SYNONYM_GROUPS: Array<{
  category: WasteCategory;
  terms: string[];
}> = [
  {
    category: "PLASTIC",
    terms: [
      "plastic",
      "pet",
      "hdpe",
      "bottle",
      "bottles",
      "container",
      "jug",
      "pvc",
      "প্লাস্টিক",
      "বোতল",
      "বতল",
      "জার",
      "কন্টেইনার",
    ],
  },
  {
    category: "PAPER_CARDBOARD",
    terms: [
      "paper",
      "cardboard",
      "carton",
      "cartons",
      "newspaper",
      "book",
      "books",
      "kagoj",
      "কাগজ",
      "কার্টন",
      "খবরের",
      "পত্রিকা",
      "বই",
      "খাতা",
    ],
  },
  {
    category: "METAL_IRON",
    terms: [
      "metal",
      "iron",
      "steel",
      "tin",
      "aluminum",
      "aluminium",
      "copper",
      "rod",
      "loha",
      "লোহা",
      "টিন",
      "ধাতু",
      "তামা",
      "স্টিল",
      "অ্যালুমিনিয়াম",
    ],
  },
  {
    category: "GLASS",
    terms: [
      "glass",
      "jar",
      "jars",
      "kach",
      "কাচ",
      "কাঁচ",
      "বয়াম",
      "গ্লাস",
    ],
  },
  {
    category: "E_WASTE",
    terms: [
      "ewaste",
      "e-waste",
      "electronic",
      "electronics",
      "phone",
      "mobile",
      "laptop",
      "computer",
      "battery",
      "charger",
      "cable",
      "pcb",
      "router",
      "tv",
      "ই-ওয়েস্ট",
      "ইওয়েস্ট",
      "ইলেকট্রনিক",
      "মোবাইল",
      "ফোন",
      "ল্যাপটপ",
      "ব্যাটারি",
      "চার্জার",
      "রাউটার",
    ],
  },
];

const AREA_SYNONYM_GROUPS: string[][] = [
  ["dhaka", "ঢাকা"],
  ["dhanmondi", "ধানমন্ডি", "ধানমণ্ডি"],
  ["mirpur", "মিরপুর"],
  ["uttara", "উত্তরা"],
  ["gulshan", "গুলশান"],
  ["banani", "বনানী"],
  ["mohammadpur", "মোহাম্মদপুর"],
  ["badda", "বাড্ডা"],
  ["motijheel", "মতিঝিল"],
  ["khilgaon", "খিলগাঁও"],
  ["jatrabari", "যাত্রাবাড়ী", "যাত্রাবাড়ী"],
  ["bashundhara", "বসুন্ধরা"],
  ["wari", "ওয়ারী", "ওয়ারী"],
  ["farmgate", "ফার্মগেট"],
  ["rampura", "রামপুরা"],
  ["malibagh", "মালিবাগ"],
  ["mugda", "মুগদা"],
  ["savar", "সাভার"],
];

export interface SearchSuggestionPreset {
  query: string;
  labelEn: string;
  labelBn: string;
  kind: "material" | "area";
  category?: WasteCategory;
}

export const SEARCH_SUGGESTION_PRESETS: SearchSuggestionPreset[] = [
  {
    query: "Plastic",
    labelEn: "Plastic bottles",
    labelBn: "প্লাস্টিক বোতল",
    kind: "material",
    category: "PLASTIC",
  },
  {
    query: "Paper",
    labelEn: "Paper & cardboard",
    labelBn: "কাগজ ও কার্টন",
    kind: "material",
    category: "PAPER_CARDBOARD",
  },
  {
    query: "Metal",
    labelEn: "Metal & iron",
    labelBn: "লোহা ও ধাতু",
    kind: "material",
    category: "METAL_IRON",
  },
  {
    query: "Glass",
    labelEn: "Glass bottles",
    labelBn: "কাচের বোতল",
    kind: "material",
    category: "GLASS",
  },
  {
    query: "E-Waste",
    labelEn: "E-Waste & electronics",
    labelBn: "ই-ওয়েস্ট ও ইলেকট্রনিক্স",
    kind: "material",
    category: "E_WASTE",
  },
  {
    query: "Badda",
    labelEn: "Badda, Dhaka",
    labelBn: "বাড্ডা, ঢাকা",
    kind: "area",
  },
  {
    query: "Mirpur",
    labelEn: "Mirpur, Dhaka",
    labelBn: "মিরপুর, ঢাকা",
    kind: "area",
  },
  {
    query: "Dhanmondi",
    labelEn: "Dhanmondi, Dhaka",
    labelBn: "ধানমন্ডি, ঢাকা",
    kind: "area",
  },
  {
    query: "Uttara",
    labelEn: "Uttara, Dhaka",
    labelBn: "উত্তরা, ঢাকা",
    kind: "area",
  },
  {
    query: "Gulshan",
    labelEn: "Gulshan, Dhaka",
    labelBn: "গুলশান, ঢাকা",
    kind: "area",
  },
];

export function toAsciiDigits(text: string): string {
  return text.replace(/[০-৯]/g, (d) => BENGALI_TO_ASCII_DIGITS[d] ?? d);
}

export function toBengaliDigits(text: string): string {
  return text.replace(/[0-9]/g, (d) => ASCII_TO_BENGALI_DIGITS[d] ?? d);
}

/**
 * Splits a raw user search string into normalized, deduplicated search tokens.
 * Capped at 6 tokens to keep database queries bounded and fast.
 */
export function tokenizeSearchQuery(rawQuery: string): string[] {
  const cleaned = rawQuery
    .trim()
    .replace(/[,;|]+/g, " ")
    .replace(/\s+/g, " ");
  if (!cleaned) return [];

  const tokens: string[] = [];
  const seen = new Set<string>();
  for (const part of cleaned.split(" ")) {
    const trimmed = part
      .trim()
      .replace(/^[^\p{L}\p{M}\p{N}]+|[^\p{L}\p{M}\p{N}]+$/gu, "");
    if (!trimmed) continue;
    const key = toAsciiDigits(trimmed).toLowerCase();
    if (seen.has(key)) continue;
    seen.add(key);
    tokens.push(trimmed);
    if (tokens.length >= 6) break;
  }
  return tokens;
}

export interface ExpandedSearchToken {
  raw: string;
  textVariants: string[];
  categories: WasteCategory[];
}

export function expandSearchToken(token: string): ExpandedSearchToken {
  const lower = token.toLowerCase();
  const asciiLower = toAsciiDigits(lower);
  const bengaliLower = toBengaliDigits(lower);

  const variants = new Set<string>([token, asciiLower, bengaliLower]);
  const categories = new Set<WasteCategory>();

  for (const group of CATEGORY_SYNONYM_GROUPS) {
    const matchesGroup = group.terms.some(
      (term) =>
        term === lower ||
        (asciiLower.length >= 3 && (term.includes(asciiLower) || asciiLower.includes(term))),
    );
    if (matchesGroup) {
      categories.add(group.category);
      for (const term of group.terms) {
        variants.add(term);
      }
    }
  }

  for (const areaGroup of AREA_SYNONYM_GROUPS) {
    const matchesArea = areaGroup.some(
      (alias) =>
        alias === lower ||
        (lower.length >= 3 && (alias.includes(lower) || lower.includes(alias))),
    );
    if (matchesArea) {
      for (const alias of areaGroup) {
        variants.add(alias);
      }
    }
  }

  return {
    raw: token,
    textVariants: Array.from(variants).filter((v) => v.length > 0),
    categories: Array.from(categories),
  };
}

/**
 * Expands an area filter (e.g., "বাড্ডা" or "Badda, Dhaka") into bilingual search variants.
 */
export function buildAreaFilterWhere(rawArea: string): Prisma.WastePostWhereInput {
  const trimmed = rawArea.trim();
  const primarySegment = trimmed.split(",")[0]?.trim() ?? trimmed;
  const expanded = expandSearchToken(primarySegment);
  const variants = Array.from(
    new Set([trimmed, primarySegment, ...expanded.textVariants]),
  ).filter((v) => v.length >= 2);

  if (variants.length <= 1) {
    return { area: { contains: trimmed, mode: "insensitive" } };
  }

  return {
    OR: variants.map((variant) => ({
      area: { contains: variant, mode: "insensitive" as const },
    })),
  };
}

/**
 * Builds a multi-token AND + multi-field OR Prisma filter supporting English,
 * Bangla, Banglish areas, digit conversion (10 <-> ১০), and category synonyms.
 */
export function buildWastePostSearchWhere(
  rawQuery: string,
  options?: { includeSellerPhone?: boolean },
): Prisma.WastePostWhereInput | null {
  const tokens = tokenizeSearchQuery(rawQuery);
  if (tokens.length === 0) return null;

  const tokenConditions: Prisma.WastePostWhereInput[] = tokens.map((token) => {
    const expanded = expandSearchToken(token);
    const orBranches: Prisma.WastePostWhereInput[] = [];

    for (const variant of expanded.textVariants) {
      orBranches.push(
        { title: { contains: variant, mode: "insensitive" } },
        { description: { contains: variant, mode: "insensitive" } },
        { area: { contains: variant, mode: "insensitive" } },
      );
    }

    orBranches.push(
      { pickupWindow: { contains: expanded.raw, mode: "insensitive" } },
      { seller: { fullName: { contains: expanded.raw, mode: "insensitive" } } },
    );

    if (options?.includeSellerPhone) {
      orBranches.push({
        seller: { phone: { contains: expanded.raw, mode: "insensitive" } },
      });
    }

    if (expanded.categories.length > 0) {
      orBranches.push({ category: { in: expanded.categories } });
    }

    return { OR: orBranches };
  });

  return tokenConditions.length === 1
    ? tokenConditions[0]!
    : { AND: tokenConditions };
}

/**
 * Computes a deterministic relevance score for ranking matching WastePosts.
 * Higher score = closer match (exact title phrase > title token > area/category > description/seller).
 */
export function scoreWastePostSearchMatch(
  post: {
    title: string;
    description: string;
    area: string;
    category: WasteCategory;
    pickupWindow?: string | null;
    seller?: { fullName?: string | null; displayName?: string | null } | null;
  },
  rawQuery: string,
): number {
  const trimmed = rawQuery.trim();
  if (!trimmed) return 0;

  const tokens = tokenizeSearchQuery(trimmed);
  if (tokens.length === 0) return 0;

  const fullLower = toAsciiDigits(trimmed).toLowerCase();
  const titleNorm = toAsciiDigits(post.title).toLowerCase();
  const descNorm = toAsciiDigits(post.description).toLowerCase();
  const areaNorm = toAsciiDigits(post.area).toLowerCase();
  const sellerNorm = toAsciiDigits(
    post.seller?.displayName ?? post.seller?.fullName ?? "",
  ).toLowerCase();
  const pickupNorm = toAsciiDigits(post.pickupWindow ?? "").toLowerCase();

  let score = 0;

  if (titleNorm === fullLower) score += 120;
  else if (titleNorm.startsWith(fullLower)) score += 70;
  else if (titleNorm.includes(fullLower)) score += 50;

  if (areaNorm.includes(fullLower)) score += 35;

  for (const token of tokens) {
    const expanded = expandSearchToken(token);
    const variants = expanded.textVariants.map((v) => toAsciiDigits(v).toLowerCase());

    if (variants.some((v) => titleNorm.includes(v))) {
      score += 24;
    }
    if (expanded.categories.includes(post.category)) {
      score += 18;
    }
    if (variants.some((v) => areaNorm.includes(v))) {
      score += 16;
    }
    if (variants.some((v) => descNorm.includes(v))) {
      score += 8;
    }
    if (variants.some((v) => sellerNorm.includes(v))) {
      score += 6;
    }
    if (variants.some((v) => pickupNorm.includes(v))) {
      score += 4;
    }
  }

  return score;
}

function escapeRegExp(value: string): string {
  return value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

export interface HighlightSegment {
  text: string;
  highlighted: boolean;
}

/**
 * Splits text into highlighted/plain segments matching the search tokens
 * (and their Bangla/English digit & synonym variants) safely without HTML injection.
 */
export function splitTextForHighlight(
  text: string,
  rawQuery: string,
): HighlightSegment[] {
  if (!text) return [{ text: "", highlighted: false }];
  const tokens = tokenizeSearchQuery(rawQuery);
  if (tokens.length === 0) return [{ text, highlighted: false }];

  const patternTerms = new Set<string>();
  for (const token of tokens) {
    const expanded = expandSearchToken(token);
    for (const variant of expanded.textVariants) {
      if (variant.length >= 2 || /[\p{N}]/u.test(variant)) {
        patternTerms.add(variant);
      }
    }
  }

  if (patternTerms.size === 0) return [{ text, highlighted: false }];

  const sorted = Array.from(patternTerms)
    .sort((a, b) => b.length - a.length)
    .slice(0, 40);
  const regex = new RegExp(`(${sorted.map(escapeRegExp).join("|")})`, "giu");

  const segments: HighlightSegment[] = [];
  let lastIndex = 0;
  for (const match of text.matchAll(regex)) {
    const idx = match.index ?? 0;
    const matchedText = match[0];
    if (!matchedText) continue;
    if (idx > lastIndex) {
      segments.push({ text: text.slice(lastIndex, idx), highlighted: false });
    }
    segments.push({ text: matchedText, highlighted: true });
    lastIndex = idx + matchedText.length;
  }

  if (lastIndex < text.length) {
    segments.push({ text: text.slice(lastIndex), highlighted: false });
  }

  return segments.length > 0 ? segments : [{ text, highlighted: false }];
}
