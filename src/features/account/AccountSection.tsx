"use client";

import { forwardRef, useId, useState, useTransition, type AnchorHTMLAttributes, type FormEvent, type ReactNode } from "react";
import { Banner } from "@astryxdesign/core/Banner";
import { Heading } from "@astryxdesign/core/Heading";
import { HStack } from "@astryxdesign/core/HStack";
import { Text } from "@astryxdesign/core/Text";
import { TextInput } from "@astryxdesign/core/TextInput";
import { useToast } from "@astryxdesign/core/Toast";
import { VStack } from "@astryxdesign/core/VStack";
import { unstable_rethrow } from "next/navigation";
import { PasswordField } from "@/app/(auth)/fields";
import { clearDeviceData } from "@/canvas/device-data";
import { t } from "@/i18n/en";
import { Dialog } from "@/ui/Dialog";
import { Button, ButtonLink } from "@/ui/kit";
import { nativeInputProps } from "@/ui/nativeProps";
import { accountCopy as copy } from "./copy";
import styles from "./AccountSection.module.css";

/**
 * Server actions, injected so a dev fixture can pass fakes. Each returns an error, or redirects / resolves `{}` on
 * success. A successful password change may carry a `notice` that replaces the usual confirmation.
 */
export type AccountActions = {
  changeEmail: (form: FormData) => Promise<{ error?: string }>;
  changePassword: (form: FormData) => Promise<{ error?: string; notice?: string }>;
  signOutEverywhere: () => Promise<{ error?: string }>;
  deleteAccount: (form: FormData) => Promise<{ error?: string }>;
};

type Open = "email" | "password" | "sessions" | "delete" | null;

const EXPORT_URL = "/app/settings/export";

/**
 * A plain anchor with `download`: the export is a file, so no client-side navigation and no prefetch (a prefetch
 * would build the whole export just because the link scrolled into view).
 */
const DownloadAnchor = forwardRef<HTMLAnchorElement, AnchorHTMLAttributes<HTMLAnchorElement>>(function DownloadAnchor(props, ref) {
  return <a ref={ref} {...props} download="" />;
});

/** Settings > Account and security: change email or password, sign out everywhere, download data, delete the account. */
/** `hostedRooms`: quiz rooms the person hosts, or null when the count failed (the delete dialog then warns in general terms). */
export function AccountSection({ email, hostedRooms, actions }: { email: string; hostedRooms: number | null; actions: AccountActions }) {
  const [open, setOpen] = useState<Open>(null);
  const [emailNotice, setEmailNotice] = useState(false);
  const close = () => setOpen(null);

  return (
    <VStack gap={5}>
      <Row heading={copy.emailHeading} body={<Text className={styles.wrap}>{email}</Text>}>
        <Button variant="secondary" size="lg" onClick={() => setOpen("email")}>
          {copy.changeEmail}
        </Button>
      </Row>
      {emailNotice && <Banner status="success" title={copy.emailNotice} role="status" />}
      <Row heading={copy.passwordHeading} body={<Text color="secondary">{copy.passwordBody}</Text>}>
        <Button variant="secondary" size="lg" onClick={() => setOpen("password")}>
          {copy.changePassword}
        </Button>
      </Row>
      <Row heading={copy.sessionsHeading} body={<Text color="secondary">{copy.sessionsBody}</Text>}>
        <Button variant="secondary" size="lg" onClick={() => setOpen("sessions")}>
          {copy.signOutEverywhere}
        </Button>
      </Row>
      <Row heading={copy.exportHeading} body={<Text color="secondary">{copy.exportBody}</Text>}>
        <ButtonLink href={EXPORT_URL} variant="secondary" size="lg" {...{ as: DownloadAnchor }}>
          {copy.exportLink}
        </ButtonLink>
      </Row>
      <Row heading={copy.deleteHeading} body={<Text color="secondary">{copy.deleteBody}</Text>}>
        <Button variant="danger" size="lg" onClick={() => setOpen("delete")}>
          {copy.deleteButton}
        </Button>
      </Row>

      {open === "email" && (
        <EmailDialog
          action={actions.changeEmail}
          onClose={close}
          onSent={() => {
            setEmailNotice(true);
            close();
          }}
        />
      )}
      {open === "password" && <PasswordDialog action={actions.changePassword} onClose={close} />}
      {open === "sessions" && <SessionsDialog action={actions.signOutEverywhere} onClose={close} />}
      {open === "delete" && <DeleteDialog email={email} hostedRooms={hostedRooms} action={actions.deleteAccount} onClose={close} />}
    </VStack>
  );
}

function Row({ heading, body, children }: { heading: string; body: ReactNode; children: ReactNode }) {
  return (
    <VStack gap={2} hAlign="start" className={styles.row}>
      <Heading level={3}>{heading}</Heading>
      {body}
      {children}
    </VStack>
  );
}

/**
 * Runs a server action from a form; a thrown action (dropped connection) shows the generic error instead of crashing.
 * An action that redirects rejects with Next's redirect error while the router navigates: that one is rethrown for Next.
 */
function useSubmit<A extends unknown[], R extends { error?: string }>(action: (...args: A) => Promise<R>, onDone?: (result: R) => void) {
  const [error, setError] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();
  const run = (...args: A) => {
    setError(null);
    startTransition(async () => {
      try {
        const result = await action(...args);
        if (result?.error) setError(result.error);
        else onDone?.(result);
      } catch (e) {
        unstable_rethrow(e);
        setError(t("networkError"));
      }
    });
  };
  return { error, setError, pending, run };
}

function FormActions({ onCancel, children }: { onCancel: () => void; children: ReactNode }) {
  return (
    <HStack wrap="wrap" justify="end" gap={2}>
      <Button variant="ghost" size="lg" onClick={onCancel}>
        {copy.cancel}
      </Button>
      {children}
    </HStack>
  );
}

function EmailDialog({ action, onClose, onSent }: { action: AccountActions["changeEmail"]; onClose: () => void; onSent: () => void }) {
  const id = useId();
  const [value, setValue] = useState("");
  const { error, pending, run } = useSubmit(action, onSent);
  const onSubmit = (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    run(new FormData(e.currentTarget));
  };
  return (
    <Dialog title={copy.changeEmailTitle} onClose={onClose} purpose="form">
      <form onSubmit={onSubmit} noValidate>
        <VStack gap={4}>
          <TextInput
            type="email"
            label={copy.newEmail}
            htmlName="email"
            value={value}
            onChange={setValue}
            {...nativeInputProps({ required: true })}
            autoComplete="email"
            placeholder={copy.newEmailPlaceholder}
            size="lg"
          />
          <PasswordField id={`${id}-current`} name="current_password" label={copy.currentPassword} autoComplete="current-password" placeholder={copy.currentPasswordPlaceholder} />
          {error && <Banner status="error" title={error} role="alert" />}
          <FormActions onCancel={onClose}>
            <Button type="submit" size="lg" disabled={pending}>
              {pending ? copy.sending : copy.sendConfirmation}
            </Button>
          </FormActions>
        </VStack>
      </form>
    </Dialog>
  );
}

function PasswordDialog({ action, onClose }: { action: AccountActions["changePassword"]; onClose: () => void }) {
  const id = useId();
  const showToast = useToast();
  const { error, setError, pending, run } = useSubmit(action, (result) => {
    showToast({ body: result.notice ?? copy.passwordChanged, uniqueID: "settings-password" });
    onClose();
  });
  const onSubmit = (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const form = new FormData(e.currentTarget);
    const current = String(form.get("current_password") ?? "");
    const next = String(form.get("new_password") ?? "");
    // The same checks the server makes, so a slip shows at once.
    if (!current) return setError(copy.currentPasswordRequired);
    if (next.length < 8) return setError(copy.passwordTooShort);
    if (next === current) return setError(t("samePassword"));
    if (form.get("confirm_password") !== next) return setError(t("passwordsDontMatch"));
    run(form);
  };
  return (
    <Dialog title={copy.changePasswordTitle} onClose={onClose} purpose="form">
      <form onSubmit={onSubmit} noValidate>
        <VStack gap={4}>
          <PasswordField id={`${id}-current`} name="current_password" label={copy.currentPassword} autoComplete="current-password" placeholder={copy.currentPasswordPlaceholder} />
          <PasswordField
            id={`${id}-new`}
            name="new_password"
            label={t("newPassword")}
            autoComplete="new-password"
            minLength={8}
            placeholder={t("newPasswordPlaceholder")}
            hint={t("passwordRule")}
          />
          <PasswordField id={`${id}-confirm`} name="confirm_password" label={t("confirmPassword")} autoComplete="new-password" placeholder={t("confirmPasswordPlaceholder")} />
          {error && <Banner status="error" title={error} role="alert" />}
          <FormActions onCancel={onClose}>
            <Button type="submit" size="lg" disabled={pending}>
              {pending ? copy.saving : copy.savePassword}
            </Button>
          </FormActions>
        </VStack>
      </form>
    </Dialog>
  );
}

function SessionsDialog({ action, onClose }: { action: AccountActions["signOutEverywhere"]; onClose: () => void }) {
  const { error, pending, run } = useSubmit(action);
  const onSubmit = (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    clearDeviceData();
    run();
  };
  return (
    <Dialog title={copy.sessionsHeading} onClose={onClose}>
      <form onSubmit={onSubmit}>
        <VStack gap={4}>
          <Text as="p">{copy.signOutEverywhereConfirm}</Text>
          {error && <Banner status="error" title={error} role="alert" />}
          <FormActions onCancel={onClose}>
            <Button type="submit" size="lg" disabled={pending}>
              {pending ? copy.signingOut : copy.signOutEverywhere}
            </Button>
          </FormActions>
        </VStack>
      </form>
    </Dialog>
  );
}

function roomsWarning(hostedRooms: number | null): string | null {
  if (hostedRooms === null) return copy.deleteRoomsWarningUnknown;
  if (hostedRooms === 0) return null;
  return hostedRooms === 1 ? copy.deleteRoomsWarningOne : copy.deleteRoomsWarningMany.replace("{count}", String(hostedRooms));
}

function DeleteDialog({ email, hostedRooms, action, onClose }: { email: string; hostedRooms: number | null; action: AccountActions["deleteAccount"]; onClose: () => void }) {
  const id = useId();
  const [typed, setTyped] = useState("");
  const { error, setError, pending, run } = useSubmit(action);
  const matches = typed.trim().toLowerCase() === email.toLowerCase();
  const warning = roomsWarning(hostedRooms);
  const onSubmit = (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const form = new FormData(e.currentTarget);
    if (!matches) return setError(copy.deleteEmailMismatch);
    if (!form.get("current_password")) return setError(copy.currentPasswordRequired);
    clearDeviceData();
    run(form);
  };
  return (
    <Dialog title={copy.deleteDialogTitle} onClose={onClose} purpose="form">
      <form onSubmit={onSubmit} noValidate>
        <VStack gap={4}>
          <Text as="p">{copy.deleteWarning}</Text>
          {warning && <Banner status="warning" title={warning} />}
          <TextInput
            type="email"
            label={copy.confirmEmailLabel.replace("{email}", email)}
            htmlName="confirm_email"
            value={typed}
            onChange={setTyped}
            {...nativeInputProps({ required: true })}
            autoComplete="off"
            size="lg"
            containerClassName={styles.confirmEmail}
          />
          <PasswordField id={`${id}-current`} name="current_password" label={copy.currentPassword} autoComplete="current-password" placeholder={copy.currentPasswordPlaceholder} />
          {error && <Banner status="error" title={error} role="alert" />}
          <FormActions onCancel={onClose}>
            <Button type="submit" variant="danger" size="lg" disabled={!matches || pending}>
              {pending ? copy.deleting : copy.deleteConfirm}
            </Button>
          </FormActions>
        </VStack>
      </form>
    </Dialog>
  );
}
