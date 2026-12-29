// Recognises the audio formats phones record, from the file's first bytes.

/** What the file really is, from its first bytes (not what the phone says it is). */
export function sniffAudio(b: Buffer): { mime: string; ext: string } | null {
  if (b.length > 12 && b.toString("latin1", 4, 8) === "ftyp") return { mime: "audio/mp4", ext: "m4a" }; // iPhone, Safari
  if (b.length > 4 && b[0] === 0x1a && b[1] === 0x45 && b[2] === 0xdf && b[3] === 0xa3) return { mime: "audio/webm", ext: "webm" }; // Chrome, Android
  if (b.length > 4 && b.toString("latin1", 0, 4) === "OggS") return { mime: "audio/ogg", ext: "ogg" }; // Firefox
  return null;
}

