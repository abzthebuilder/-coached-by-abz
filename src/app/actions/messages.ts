"use server";
import { after } from "next/server";
import { revalidatePath } from "next/cache";
import { db } from "@/lib/db";
import { canAccessClient, requireUser } from "@/lib/auth";
import { fail, text } from "@/lib/parse";
import { readVoiceNote, saveVoiceNote } from "@/lib/audio";
import { deleteObject } from "@/lib/storage";
import { sendPush } from "@/lib/push";

type Result = { ok: true } | { ok: false; error: string };
const PER_MINUTE = 20;

/** Which thread: a client's own, or (for the coach) one of their clients'. Null if not allowed. */
async function threadFor(fd: FormData) {
  const user = await requireUser();
  const clientId = user.role === "CLIENT" ? user.clientProfile?.id : text(fd, "clientId", 64);
  if (!clientId || !(await canAccessClient(user, clientId))) return null;
  const client = await db.clientProfile.findUnique({ where: { id: clientId }, select: { id: true, userId: true, coachId: true, user: { select: { name: true } } } });
  return client ? { user, client } : null;
}

/** Sends a private message (text and/or a voice note) between a client and their coach. */
export async function sendDirectMessageAction(fd: FormData): Promise<Result> {
  const t = await threadFor(fd);
  if (!t) return { ok: false, error: "This conversation isn't available." };
  const { user, client } = t;
  const body = text(fd, "body", 4000);
  const recent = await db.directMessage.count({ where: { authorId: user.id, createdAt: { gt: new Date(Date.now() - 60_000) } } });
  if (recent >= PER_MINUTE) return { ok: false, error: "That's a lot of messages at once. Wait a minute and try again." };
  let audio: { audioKey: string; audioSeconds: number } | null = null;
  try {
    const note = await readVoiceNote(fd);
    if (!body && !note) return { ok: false, error: "Write a message or record a voice note first." };
    if (note) audio = { audioKey: await saveVoiceNote(client.id, note), audioSeconds: note.seconds };
  } catch (e) {
    const r = fail(e);
    return { ok: false, error: r.error ?? "That didn't send. Try again." };
  }
  await db.directMessage.create({ data: { clientId: client.id, authorId: user.id, body, ...audio } });
  // The notification never includes what was said, only who it's from.
  const fromCoach = user.role === "COACH";
  const to = fromCoach ? client.userId : client.coachId;
  after(() =>
    sendPush([{ userId: to, url: fromCoach ? "/app/messages" : `/coach/clients/${client.id}?view=messages` }], {
      title: fromCoach ? "New message from ABZ" : `New message from ${client.user.name}`,
      body: audio ? "They sent you a voice note. Tap to listen." : "Tap to read it.",
      tag: `dm-${client.id}`,
    }),
  );
  revalidatePath(fromCoach ? "/coach" : "/app", "layout");
  return { ok: true };
}

/** Deletes one of your own messages (and its voice note). */
export async function deleteDirectMessageAction(id: string): Promise<Result> {
  const user = await requireUser();
  const m = await db.directMessage.findFirst({ where: { id: String(id).slice(0, 64), authorId: user.id } });
  if (!m) return { ok: false, error: "That message has already gone." };
  await db.directMessage.delete({ where: { id: m.id } });
  if (m.audioKey) await deleteObject(m.audioKey);
  return { ok: true };
}
