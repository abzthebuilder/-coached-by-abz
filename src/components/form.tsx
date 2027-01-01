"use client";
import { useFormStatus } from "react-dom";
import { createContext, startTransition, useActionState, useCallback, useContext, useEffect, useRef, type FormEvent, type ReactNode } from "react";
import { Button, type BtnVariant } from "./ui";
import { celebrate } from "./celebrate";
import type { Celebration } from "@/lib/celebrate";

export type FormState = { ok?: boolean; error?: string; message?: string; link?: string; ref?: string; celebrate?: Celebration[] } | undefined;

const PendingContext = createContext<boolean | null>(null);

/**
 * Like useActionState, but submits via onSubmit so React doesn't clear the form afterwards.
 * If the server returns an error, everything the person typed is still there.
 */
export function useKeepAction(action: (prev: FormState, fd: FormData) => Promise<FormState>) {
  // If the request itself fails (no signal in the gym, a dropped connection), say so here instead of
  // letting it reach the error page, which would throw away everything typed. Redirects and "not
  // found" (Next.js marks those with a NEXT_ digest) still go through as normal.
  const safeAction = useCallback(
    async (prev: FormState, fd: FormData): Promise<FormState> => {
      try {
        return await action(prev, fd);
      } catch (e) {
        const digest = e && typeof e === "object" && "digest" in e ? String((e as { digest: unknown }).digest) : "";
        if (digest.startsWith("NEXT_")) throw e;
        console.error("[form] request failed", e);
        return {
          error:
            typeof navigator !== "undefined" && navigator.onLine === false
              ? "No signal right now. Nothing is lost: everything you typed is still here. Tap again once you're back online."
              : "That didn't go through. Everything you typed is still here: please try again.",
        };
      }
    },
    [action],
  );
  const [state, dispatch, pending] = useActionState(safeAction, undefined);
  // Something worth marking (a new best lift, a full week, step goal): play it once.
  useEffect(() => celebrate(state?.celebrate), [state]);
  const onSubmit = (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const fd = new FormData(e.currentTarget);
    startTransition(() => dispatch(fd));
  };
  return { state, onSubmit, pending };
}

export function PendingProvider({ pending, children }: { pending: boolean; children: ReactNode }) {
  return <PendingContext.Provider value={pending}>{children}</PendingContext.Provider>;
}

export function SubmitButton({
  children,
  pendingText = "Saving…",
  variant = "gold",
  className,
}: {
  children: ReactNode;
  pendingText?: string;
  variant?: BtnVariant;
  className?: string;
}) {
  const status = useFormStatus();
  const ctx = useContext(PendingContext);
  const pending = ctx ?? status.pending;
  return (
    <Button type="submit" variant={variant} disabled={pending} className={className}>
      {pending ? pendingText : children}
    </Button>
  );
}

/** A form wired to a server action that returns {error|message}. Optionally resets on success. */
export function ActionForm({
  action,
  children,
  className,
  resetOnSuccess = false,
  onSuccess,
  focusOnError,
}: {
  action: (prev: FormState, fd: FormData) => Promise<FormState>;
  children: ReactNode;
  className?: string;
  resetOnSuccess?: boolean;
  onSuccess?: () => void;
  /** After an error, put the cursor back in this field (e.g. the password after a failed login). */
  focusOnError?: string;
}) {
  const { state, onSubmit, pending } = useKeepAction(action);
  const ref = useRef<HTMLFormElement>(null);
  // Kept in a ref so this runs once per result. Callers pass a fresh function each render, and
  // re-running on that (e.g. onSuccess → router.refresh → re-render) kept refreshing the page.
  const latest = useRef({ resetOnSuccess, onSuccess, focusOnError });
  useEffect(() => {
    latest.current = { resetOnSuccess, onSuccess, focusOnError };
  });
  useEffect(() => {
    const { resetOnSuccess, onSuccess, focusOnError } = latest.current;
    if (state?.ok) {
      if (resetOnSuccess) ref.current?.reset();
      onSuccess?.();
    } else if (state?.error && focusOnError) {
      const el = ref.current?.querySelector<HTMLInputElement>(`[name="${focusOnError}"]`);
      el?.focus();
      el?.select();
    }
  }, [state]);
  return (
    <form ref={ref} onSubmit={onSubmit} className={className}>
      <PendingProvider pending={pending}>
        {children}
        <FormMessage state={state} />
      </PendingProvider>
    </form>
  );
}

export function FormMessage({ state }: { state: FormState }) {
  if (!state) return null;
  if (state.error)
    return (
      <p role="alert" className="mt-3 rounded-lg bg-warn/10 px-3 py-2 text-sm text-warn">
        {state.error}
      </p>
    );
  if (state.message)
    return (
      <p role="status" className="mt-3 rounded-lg bg-gold/10 px-3 py-2 text-sm text-gold">
        {state.message}
      </p>
    );
  return null;
}
