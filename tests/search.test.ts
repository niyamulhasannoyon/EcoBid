import { describe, expect, it } from "vitest";
import {
  buildAreaFilterWhere,
  buildWastePostSearchWhere,
  expandSearchToken,
  scoreWastePostSearchMatch,
  splitTextForHighlight,
  toAsciiDigits,
  toBengaliDigits,
  tokenizeSearchQuery,
} from "@/lib/search";

describe("digit conversion and tokenization", () => {
  it("converts Bengali and ASCII digits cleanly", () => {
    expect(toAsciiDigits("১০ কেজি")).toBe("10 কেজি");
    expect(toBengaliDigits("10 kg")).toBe("১০ kg");
  });

  it("tokenizes multi-word queries, strips punctuation, and deduplicates", () => {
    expect(tokenizeSearchQuery("  plastic, bottles; PLASTIC! badda  ")).toEqual([
      "plastic",
      "bottles",
      "badda",
    ]);
    expect(tokenizeSearchQuery("১০ কেজি বাড্ডা 10")).toEqual(["১০", "কেজি", "বাড্ডা"]);
  });
});

describe("bilingual expansion & Prisma query building", () => {
  it("expands Bangla and English material terms and Dhaka areas", () => {
    const plasticBn = expandSearchToken("প্লাস্টিক");
    expect(plasticBn.categories).toContain("PLASTIC");
    expect(plasticBn.textVariants).toContain("plastic");

    const baddaEn = expandSearchToken("badda");
    expect(baddaEn.textVariants).toContain("বাড্ডা");

    const areaWhere = buildAreaFilterWhere("Badda, Dhaka");
    expect(areaWhere).toHaveProperty("OR");
  });

  it("builds multi-token AND + multi-field OR Prisma filters", () => {
    const where = buildWastePostSearchWhere("plastic badda");
    expect(where).not.toBeNull();
    expect(where).toHaveProperty("AND");
    expect((where as { AND: unknown[] }).AND).toHaveLength(2);
  });
});

describe("relevance scoring & keyword highlighting", () => {
  it("ranks exact/title matches higher than description-only matches", () => {
    const titleMatch = {
      title: "10 kg Plastic Bottles",
      description: "Clean PET bottles ready.",
      area: "Badda, Dhaka",
      category: "PLASTIC" as const,
      pickupWindow: "Morning (8 AM – 12 PM)",
      seller: { displayName: "Rahim A." },
    };
    const descMatch = {
      title: "Mixed Household Recyclables",
      description: "Includes some plastic items and paper.",
      area: "Mirpur, Dhaka",
      category: "PAPER_CARDBOARD" as const,
      pickupWindow: "Evening (4 PM – 8 PM)",
      seller: { displayName: "Karim B." },
    };

    expect(scoreWastePostSearchMatch(titleMatch, "plastic badda")).toBeGreaterThan(
      scoreWastePostSearchMatch(descMatch, "plastic badda"),
    );
  });

  it("highlights Bangla, English, and digit-equivalent matches safely", () => {
    const segments = splitTextForHighlight("১০ কেজি প্লাস্টিক বোতল", "10 plastic");
    const highlighted = segments.filter((s) => s.highlighted).map((s) => s.text);
    expect(highlighted).toContain("১০");
    expect(highlighted).toContain("প্লাস্টিক");
  });
});
