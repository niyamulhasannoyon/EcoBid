const TARGET_WAV_SAMPLE_RATE = 16_000;

function writeAsciiString(view: DataView, offset: number, str: string): void {
  for (let i = 0; i < str.length; i += 1) {
    view.setUint8(offset + i, str.charCodeAt(i));
  }
}

/**
 * Encodes mono float32 PCM samples (-1..1) into a standard 16-bit PCM WAV buffer.
 */
export function encodeMonoPcm16Wav(
  samples: Float32Array,
  sampleRate = TARGET_WAV_SAMPLE_RATE,
): ArrayBuffer {
  const safeRate = Math.max(8_000, Math.min(48_000, Math.round(sampleRate)));
  const dataByteLength = samples.length * 2;
  const buffer = new ArrayBuffer(44 + dataByteLength);
  const view = new DataView(buffer);

  writeAsciiString(view, 0, "RIFF");
  view.setUint32(4, 36 + dataByteLength, true);
  writeAsciiString(view, 8, "WAVE");
  writeAsciiString(view, 12, "fmt ");
  view.setUint32(16, 16, true); // PCM chunk size
  view.setUint16(20, 1, true); // PCM format
  view.setUint16(22, 1, true); // Mono
  view.setUint32(24, safeRate, true);
  view.setUint32(28, safeRate * 2, true); // Byte rate
  view.setUint16(32, 2, true); // Block align
  view.setUint16(34, 16, true); // Bits per sample
  writeAsciiString(view, 36, "data");
  view.setUint32(40, dataByteLength, true);

  let offset = 44;
  for (let i = 0; i < samples.length; i += 1) {
    const clamped = Math.max(-1, Math.min(1, samples[i] ?? 0));
    view.setInt16(
      offset,
      clamped < 0 ? Math.round(clamped * 0x8000) : Math.round(clamped * 0x7fff),
      true,
    );
    offset += 2;
  }

  return buffer;
}

function mixAudioBufferToMono(audioBuffer: AudioBuffer): Float32Array {
  const length = audioBuffer.length;
  const channels = audioBuffer.numberOfChannels;
  if (channels <= 1) {
    return audioBuffer.getChannelData(0);
  }
  const mixed = new Float32Array(length);
  for (let ch = 0; ch < channels; ch += 1) {
    const channelData = audioBuffer.getChannelData(ch);
    for (let i = 0; i < length; i += 1) {
      mixed[i] += channelData[i]! / channels;
    }
  }
  return mixed;
}

function resolveFallbackExt(mimeType: string): string {
  if (mimeType.includes("mp4") || mimeType.includes("m4a")) return "mp4";
  if (mimeType.includes("ogg")) return "ogg";
  if (mimeType.includes("mpeg") || mimeType.includes("mp3")) return "mp3";
  if (mimeType.includes("wav")) return "wav";
  return "webm";
}

/**
 * Converts a browser-recorded audio Blob (WebM/MP4/OGG) into a compact 16 kHz mono WAV
 * so speech-understanding models can process Bangla & English audio directly.
 * Falls back cleanly to the original Blob if Web Audio decoding is unsupported.
 */
export async function prepareVoiceUploadBlob(
  blob: Blob,
  mimeType: string,
): Promise<{ blob: Blob; mimeType: string; ext: string }> {
  const normalizedMime = mimeType.split(";")[0]?.trim().toLowerCase() || "audio/webm";
  if (
    normalizedMime === "audio/wav" ||
    normalizedMime === "audio/x-wav" ||
    normalizedMime === "audio/wave"
  ) {
    return { blob, mimeType: "audio/wav", ext: "wav" };
  }

  if (typeof window === "undefined") {
    return { blob, mimeType: normalizedMime, ext: resolveFallbackExt(normalizedMime) };
  }

  const AudioCtx =
    window.AudioContext ??
    (window as unknown as { webkitAudioContext?: typeof AudioContext })
      .webkitAudioContext;

  if (!AudioCtx) {
    return { blob, mimeType: normalizedMime, ext: resolveFallbackExt(normalizedMime) };
  }

  let audioCtx: AudioContext | null = null;
  try {
    audioCtx = new AudioCtx();
    const rawBuffer = await blob.arrayBuffer();
    const decoded = await audioCtx.decodeAudioData(rawBuffer);

    let monoSamples: Float32Array;
    let outputSampleRate = decoded.sampleRate;

    if (typeof OfflineAudioContext !== "undefined" && decoded.duration > 0) {
      const targetFrames = Math.max(
        1,
        Math.ceil(decoded.duration * TARGET_WAV_SAMPLE_RATE),
      );
      const offline = new OfflineAudioContext(1, targetFrames, TARGET_WAV_SAMPLE_RATE);
      const source = offline.createBufferSource();
      source.buffer = decoded;
      source.connect(offline.destination);
      source.start(0);
      const rendered = await offline.startRendering();
      monoSamples = rendered.getChannelData(0);
      outputSampleRate = TARGET_WAV_SAMPLE_RATE;
    } else {
      monoSamples = mixAudioBufferToMono(decoded);
    }

    if (monoSamples.length === 0) {
      return { blob, mimeType: normalizedMime, ext: resolveFallbackExt(normalizedMime) };
    }

    const wavBuffer = encodeMonoPcm16Wav(monoSamples, outputSampleRate);
    return {
      blob: new Blob([wavBuffer], { type: "audio/wav" }),
      mimeType: "audio/wav",
      ext: "wav",
    };
  } catch {
    return { blob, mimeType: normalizedMime, ext: resolveFallbackExt(normalizedMime) };
  } finally {
    if (audioCtx && audioCtx.state !== "closed") {
      await audioCtx.close().catch(() => {});
    }
  }
}
