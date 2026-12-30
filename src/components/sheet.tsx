"use client";
import { useCallback, useRef, useState, type ReactNode } from "react";
import { Close } from "./icons";
import { cx } from "./ui";

/** Bottom sheet on phones, centred dialog on larger screens. Uses the native <dialog>. */
export function Sheet({
  trigger,
  title,
  children,
  triggerClassName,
}: {
  trigger: ReactNode;
  title: string;
  children: (close: () => void) => ReactNode;
  triggerClassName?: string;
}) {
  const ref = useRef<HTMLDialogElement>(null);
  // The contents are only built while the sheet is open, so it always opens fresh
  // and two sheets with the same form on one page don't clash.
  const [open, setOpen] = useState(false);
  const close = useCallback(() => ref.current?.close(), []);
  return (
    <>
      <button
        type="button"
        className={triggerClassName}
        onClick={() => {
          setOpen(true);
          ref.current?.showModal();
        }}
      >
        {trigger}
      </button>
      <dialog
        ref={ref}
        aria-label={title}
        onClose={() => setOpen(false)}
        onClick={(e) => e.target === ref.current && close()}
        className={cx(
          "sheet m-0 mt-auto w-full max-w-none rounded-t-3xl border border-line bg-char p-0 text-bone backdrop:bg-black/70",
          "sm:m-auto sm:max-w-md sm:rounded-3xl",
        )}
      >
        <div className="safe-bottom p-5">
          <div className="mx-auto mb-4 h-1.5 w-10 rounded-full bg-line sm:hidden" />
          <div className="mb-4 flex items-center justify-between">
            <h2 className="font-display text-2xl uppercase">{title}</h2>
            <button type="button" onClick={close} className="flex min-h-11 min-w-11 items-center justify-center text-mute hover:text-bone" aria-label="Close">
              <Close size={20} />
            </button>
          </div>
          {open && children(close)}
        </div>
      </dialog>
    </>
  );
}
