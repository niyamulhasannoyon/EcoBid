import { afterEach, describe, expect, it, vi } from "vitest";
import {
  analyzeAudioToJsonWithMistral,
  generateStructuredJsonFromText,
} from "@/lib/ai";
import { encodeMonoPcm16Wav } from "@/lib/audio";
import { voiceToPostResponseSchema } from "@/lib/validations/ai";

describe("encodeMonoPcm16Wav", () => {
  it("writes a valid 16kHz mono 16-bit RIFF WAVE buffer", () => {
    const samples = new Float32Array([0, 0.5, -0.5, 2, -2]);
    const wav = encodeMonoPcm16Wav(samples, 16_000);
    const view = new DataView(wav);

    expect(wav.byteLength).toBe(44 + samples.length * 2);
    expect(String.fromCharCode(view.getUint8(0), view.getUint8(1), view.getUint8(2), view.getUint8(3))).toBe("RIFF");
    expect(String.fromCharCode(view.getUint8(8), view.getUint8(9), view.getUint8(10), view.getUint8(11))).toBe("WAVE");
    expect(view.getUint16(20, true)).toBe(1); // PCM
    expect(view.getUint16(22, true)).toBe(1); // Mono
    expect(view.getUint32(24, true)).toBe(16_000);
    expect(view.getUint16(34, true)).toBe(16); // Bits per sample
    expect(view.getUint32(40, true)).toBe(samples.length * 2);
    expect(view.getInt16(44, true)).toBe(0);
    expect(view.getInt16(44 + 6, true)).toBe(0x7fff);
    expect(view.getInt16(44 + 8, true)).toBe(-0x8000);
  });
});

describe("voiceToPostResponseSchema", () => {
  it("accepts Bangla output and normalizes missing/string/alias fields", () => {
    const parsed = voiceToPostResponseSchema.parse({
      spokenLanguage: "Bangla",
      transcript: "আমার কাছে ১০ কেজি প্লাস্টিক বোতল আছে",
      isRelevant: true,
      category: "plastic bottles",
      title: "১০ কেজি প্লাস্টিক বোতল",
      description: "বাড্ডায় ১০ কেজি পরিষ্কার প্লাস্টিক বোতল পিকআপের জন্য আছে।",
      estimatedWeightKg: "10",
    });

    expect(parsed.spokenLanguage).toBe("bn");
    expect(parsed.category).toBe("PLASTIC");
    expect(parsed.estimatedWeightKg).toBe(10);
    expect(parsed.rejectionReason).toBeNull();
    expect(parsed.pickupWindow).toBeNull();
    expect(parsed.areaHint).toBeNull();
  });

  it("treats zero or empty weight as null and maps paper/metal aliases", () => {
    const parsed = voiceToPostResponseSchema.parse({
      spokenLanguage: "en",
      transcript: "Old newspapers and cardboard",
      isRelevant: true,
      rejectionReason: null,
      category: "Cardboard & Paper",
      title: "Old newspapers and cardboard",
      description: "Bundle of dry newspapers and cartons ready for pickup.",
      estimatedWeightKg: 0,
      pickupWindow: "Morning (8 AM – 12 PM)",
      areaHint: "",
    });

    expect(parsed.spokenLanguage).toBe("en");
    expect(parsed.category).toBe("PAPER_CARDBOARD");
    expect(parsed.estimatedWeightKg).toBeNull();
    expect(parsed.areaHint).toBeNull();
  });
});

describe("AI voice & JSON fallback helpers", () => {
  const origMistralKey = process.env.MISTRAL_API_KEY;
  const origOpenRouterKey = process.env.OPENROUTER_API_KEY;

  afterEach(() => {
    process.env.MISTRAL_API_KEY = origMistralKey;
    process.env.OPENROUTER_API_KEY = origOpenRouterKey;
    vi.restoreAllMocks();
  });

  it("parses direct Mistral audio JSON even when wrapped in think tags or fences", async () => {
    process.env.MISTRAL_API_KEY = "test-mistral-key";
    const fetchMock = vi.spyOn(globalThis, "fetch").mockResolvedValueOnce(
      new Response(
        JSON.stringify({
          choices: [
            {
              message: {
                content: `<think>analyzing bangla audio</think>\n\`\`\`json\n${JSON.stringify({
                  spokenLanguage: "bn",
                  transcript: "আমার কাছে ৫ কেজি লোহা আছে",
                  isRelevant: true,
                  rejectionReason: null,
                  category: "METAL_IRON",
                  title: "৫ কেজি পুরাতন লোহা",
                  description: "৫ কেজি পুরাতন লোহার জিনিস বিক্রির জন্য প্রস্তুত।",
                  estimatedWeightKg: 5,
                  pickupWindow: null,
                  areaHint: null,
                })}\n\`\`\``,
              },
            },
          ],
        }),
        { status: 200, headers: { "Content-Type": "application/json" } },
      ),
    );

    const res = await analyzeAudioToJsonWithMistral({
      audioBytes: new Uint8Array([1, 2, 3, 4]),
      mimeType: "audio/wav",
      prompt: "test prompt",
      zodSchema: voiceToPostResponseSchema,
    });

    expect(fetchMock).toHaveBeenCalledTimes(1);
    expect(res.spokenLanguage).toBe("bn");
    expect(res.category).toBe("METAL_IRON");
    expect(res.title).toBe("৫ কেজি পুরাতন লোহা");
  });

  it("falls back to secondary provider when primary text provider fails", async () => {
    process.env.MISTRAL_API_KEY = "test-mistral-key";
    process.env.OPENROUTER_API_KEY = "test-openrouter-key";

    const fetchMock = vi
      .spyOn(globalThis, "fetch")
      .mockResolvedValueOnce(new Response("rate limited", { status: 429 }))
      .mockResolvedValueOnce(
        new Response(
          JSON.stringify({
            choices: [
              {
                message: {
                  content: JSON.stringify({
                    spokenLanguage: "en",
                    transcript: "10 kg plastic bottles, morning pickup",
                    isRelevant: true,
                    rejectionReason: null,
                    category: "PLASTIC",
                    title: "10 kg Plastic Bottles",
                    description: "10 kg plastic bottles available for morning pickup.",
                    estimatedWeightKg: 10,
                    pickupWindow: "Morning (8 AM – 12 PM)",
                    areaHint: null,
                  }),
                },
              },
            ],
          }),
          { status: 200, headers: { "Content-Type": "application/json" } },
        ),
      );

    const res = await generateStructuredJsonFromText({
      prompt: "test prompt",
      zodSchema: voiceToPostResponseSchema,
    });

    expect(fetchMock).toHaveBeenCalledTimes(2);
    expect(res.spokenLanguage).toBe("en");
    expect(res.title).toBe("10 kg Plastic Bottles");
  });
});
