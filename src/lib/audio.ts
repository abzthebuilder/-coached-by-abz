import "server-only";
import { randomBytes } from "node:crypto";
import { InputError } from "./parse";
import { putObject, storageProblem } from "./storage";
import { sniffAudio } from "./audio-format";

export const MAX_VOICE_SECONDS = 180;
const MAX_BYTES = 6 * 1024 * 1024; // 3 minutes of phone audio is well under this

export type VoiceNote = { body: Buffer; mime: string; ext: string; seconds: number };

/** Reads an optional voice note from a form ("audio" file + "audioSeconds"). Null if none was attached. */
export async function readVoiceNote(fd: FormData): Promise<VoiceNote | null> {
  const f = fd.get("audio");
  if (!(f instanceof File) || f.size === 0) return null;
  if (f.size > MAX_BYTES) throw new InputError("That voice note is too long. Keep it under 3 minutes.");
  const body = Buffer.from(await f.arrayBuffer());
  const kind = sniffAudio(body);
  if (!kind) throw new InputError("That recording couldn't be read. Try recording it again.");
  const seconds = Math.round(Number(fd.get("audioSeconds")));
  if (!Number.isFinite(seconds) || seconds < 1) throw new InputError("That recording is empty. Try again.");
  if (seconds > MAX_VOICE_SECONDS + 2) throw new InputError("Voice notes can be up to 3 minutes.");
  return { body, ...kind, seconds: Math.min(seconds, MAX_VOICE_SECONDS) };
}

/** Stores a voice note privately and returns its key. */
export async function saveVoiceNote(clientId: string, note: VoiceNote): Promise<string> {
  const problem = storageProblem();
  if (problem) throw new InputError(problem.replace("Photo storage", "Storage"));
  const key = `audio/${clientId.replace(/[^a-z0-9]/gi, "")}/${randomBytes(12).toString("hex")}.${note.ext}`;
  await putObject(key, note.body, note.mime);
  return key;
}

export function audioMime(key: string): string {
  return key.endsWith(".m4a") ? "audio/mp4" : key.endsWith(".webm") ? "audio/webm" : "audio/ogg";
}
