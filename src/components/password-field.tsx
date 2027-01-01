"use client";
import { useId, useState, type ComponentProps } from "react";

/** A labelled password box with a Show/Hide button, so people can check what they typed on a phone. */
export function PasswordField({ label, hint, ...input }: { label: string; hint?: string } & Omit<ComponentProps<"input">, "type" | "id" | "className">) {
  const id = useId();
  const [show, setShow] = useState(false);
  return (
    <div>
      <label htmlFor={id} className="label">
        {label}
      </label>
      <div className="relative">
        <input
          id={id}
          {...input}
          type={show ? "text" : "password"}
          className="field pr-[4.75rem]"
          autoCapitalize="none"
          autoCorrect="off"
          spellCheck={false}
          aria-describedby={[hint ? `${id}-hint` : "", input["aria-describedby"] ?? ""].filter(Boolean).join(" ") || undefined}
        />
        <button
          type="button"
          onClick={() => setShow((s) => !s)}
          className="absolute inset-y-0 right-0 flex min-w-[4.5rem] items-center justify-center px-3 text-sm font-semibold text-gold"
        >
          {show ? "Hide" : "Show"}
          <span className="sr-only"> password</span>
        </button>
      </div>
      {hint && (
        <p id={`${id}-hint`} className="mt-1 text-xs text-faint">
          {hint}
        </p>
      )}
    </div>
  );
}
