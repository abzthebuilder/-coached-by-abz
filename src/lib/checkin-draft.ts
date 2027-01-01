/**
 * Unfinished check-in answers, kept on the client's own phone so nothing is lost if they tap another
 * tab halfway through. Never sent anywhere until they press Submit. Cleared when the check-in is sent
 * or they log out.
 */
import { applyDraftValues, clearDraft, clearDraftsStartingWith, DAY_MS, loadDraft, readDraftValues, saveDraft, type Draft } from "./form-draft";

const PREFIX = "abz-checkin-draft:";
/** Long enough to cover a monthly check-in, short enough that an abandoned draft doesn't linger. */
const MAX_AGE_MS = 35 * DAY_MS;

export type CheckInDraft = Draft;

export const saveCheckInDraft = (profileId: string, form: HTMLFormElement) => saveDraft(PREFIX + profileId, readDraftValues(form));
export const loadCheckInDraft = (profileId: string) => loadDraft(PREFIX + profileId, MAX_AGE_MS);
export const applyCheckInDraft = (form: HTMLFormElement, d: CheckInDraft) => applyDraftValues(form, d.values);
export const clearCheckInDraft = (profileId: string) => clearDraft(PREFIX + profileId);
/** Is there an unfinished check-in on this phone? */
export const hasCheckInDraft = (profileId: string) => loadCheckInDraft(profileId) !== null;

/** On log out: remove every check-in draft on this phone, whoever's it was. */
export const clearAllCheckInDrafts = () => clearDraftsStartingWith(PREFIX);
