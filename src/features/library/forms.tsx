"use client";

import { useActionState, useState } from "react";
import { Banner } from "@astryxdesign/core/Banner";
import { Heading } from "@astryxdesign/core/Heading";
import { HStack } from "@astryxdesign/core/HStack";
import { RadioList, RadioListItem } from "@astryxdesign/core/RadioList";
import { TextInput } from "@astryxdesign/core/TextInput";
import { VStack } from "@astryxdesign/core/VStack";
import { createFolderAction } from "./actions";
import { SUBJECT_COLORS, subjectHueToken } from "./colors";
import { useFolderActionFns } from "./folder-actions-context";
import type { FormState } from "./form-error";
import { t } from "@/i18n/en";
import { PillButton } from "@/ui/Button";
import { Card } from "@/ui/kit";
import styles from "./forms.module.css";
import { nativeInputProps } from "@/ui/nativeProps";

// The forms below wrap their VStack in a plain <form>: Astryx has no form component and VStack as="form" does not type `action`.
function ErrorText({ state }: { state: FormState }) {
  return state ? <Banner status="error" title={state.error} role="alert" /> : null;
}

/** `bare` drops the heading and the card so the form can sit inside a dialog that supplies its own title. */
export function FolderForm({ bare = false }: { bare?: boolean }) {
  const [state, action, pending] = useActionState(createFolderAction, null);
  const [name, setName] = useState("");
  const [color, setColor] = useState(SUBJECT_COLORS[0].hex);
  const form = (
    <form action={action}>
      <VStack gap={4}>
        {!bare && (
          <Heading level={2} type="display-3">
            {t("newFolder")}
          </Heading>
        )}
        <TextInput label={t("folderName")} htmlName="name" value={name} onChange={setName} {...nativeInputProps({ required: true })} size="lg" />
        <RadioList label={t("folderColor")} htmlName="color" value={color} onChange={setColor} orientation="horizontal" controlClassName={styles.colours}>
          {SUBJECT_COLORS.map((c) => (
            <RadioListItem
              key={c.hex}
              value={c.hex}
              label={t(c.label)}
              // A decorative dot in the folder's hue; the label names the colour.
              startContent={
                <span aria-hidden="true" className={styles.swatch} style={{ background: subjectHueToken(c.hex) }} />
              }
            />
          ))}
        </RadioList>
        <ErrorText state={state} />
        <HStack>
          <PillButton type="submit" disabled={pending}>
            {t("createFolder")}
          </PillButton>
        </HStack>
      </VStack>
    </form>
  );
  return bare ? form : <Card>{form}</Card>;
}

/** Rename form for a dialog; calls `onDone` with the saved name after a successful save. */
export function RenameFolderForm({ folderId, name, onDone }: { folderId: string; name: string; onDone: (name: string) => void }) {
  const { rename } = useFolderActionFns();
  const [state, action, pending] = useActionState(async (prev: FormState, form: FormData) => {
    const result = await rename(folderId, prev, form);
    if (!result) onDone(String(form.get("name") ?? "").trim());
    return result;
  }, null);
  const [value, setValue] = useState(name);
  return (
    <form action={action}>
      <VStack gap={4}>
        <TextInput label={t("folderName")} htmlName="name" value={value} onChange={setValue} {...nativeInputProps({ required: true })} size="lg" />
        <ErrorText state={state} />
        <HStack>
          <PillButton type="submit" disabled={pending}>
            {t("saveName")}
          </PillButton>
        </HStack>
      </VStack>
    </form>
  );
}

/** Confirm-delete form for a dialog. The server refuses (and this shows why) if the folder has pages. */
export function DeleteFolderForm({ folderId, onCancel }: { folderId: string; onCancel: () => void }) {
  const { remove } = useFolderActionFns();
  const [state, action, pending] = useActionState(() => remove(folderId), null);
  return (
    <form action={action}>
      <VStack gap={4}>
        <ErrorText state={state} />
        <HStack wrap="wrap" gap={3}>
          <PillButton type="submit" disabled={pending}>
            {t("deleteFolderButton")}
          </PillButton>
          <PillButton variant="light" onClick={onCancel}>
            {t("cancel")}
          </PillButton>
        </HStack>
      </VStack>
    </form>
  );
}
