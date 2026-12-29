import { changePasswordAction } from "@/app/actions/auth";
import { ActionForm, SubmitButton } from "./form";
import { PasswordField } from "./password-field";

export function ChangePasswordForm({ minLength }: { minLength: number }) {
  return (
    <ActionForm action={changePasswordAction} resetOnSuccess className="space-y-3">
      <PasswordField label="Current password" name="current" autoComplete="current-password" required />
      <PasswordField label="New password" hint={`At least ${minLength} characters.`} name="password" autoComplete="new-password" minLength={minLength} required />
      <PasswordField label="Confirm new password" name="confirm" autoComplete="new-password" minLength={minLength} required />
      <SubmitButton variant="ghost" className="w-full">
        Change password
      </SubmitButton>
    </ActionForm>
  );
}
