"use client";

import { useState, type FormEvent } from "react";
import { Banner } from "@astryxdesign/core/Banner";
import { HStack } from "@astryxdesign/core/HStack";
import { Text } from "@astryxdesign/core/Text";
import { TextInput } from "@astryxdesign/core/TextInput";
import { VStack } from "@astryxdesign/core/VStack";
import { t } from "@/i18n/en";
import { PillButton } from "@/ui/Button";
import { Dialog } from "@/ui/Dialog";
import { nativeInputProps } from "@/ui/nativeProps";
import { joinPath, tokenFromInput } from "./share-link";

/**
 * "Join shared page": paste an invite link (or its code) and go to the join route, which adds the person and opens
 * the page. Scanning a QR code happens in the iPad's own camera, which opens the same link.
 */
export function JoinDialog({ onClose, onJoin }: { onClose: () => void; onJoin: (path: string) => void }) {
  const [link, setLink] = useState("");
  const [invalid, setInvalid] = useState(false);
  const submit = (e: FormEvent) => {
    e.preventDefault();
    const token = tokenFromInput(link);
    if (!token) {
      setInvalid(true);
      return;
    }
    onJoin(joinPath(token));
  };
  return (
    <Dialog title={t("joinTitle")} onClose={onClose} purpose="form">
      <form onSubmit={submit}>
        <VStack gap={4}>
          <Text type="body" color="secondary">
            {t("joinIntro")}
          </Text>
          <TextInput
            label={t("joinLinkLabel")}
            htmlName="link"
            value={link}
            onChange={(v) => {
              setLink(v);
              setInvalid(false);
            }}
            size="lg"
            {...nativeInputProps({ required: true, spellCheck: false })}
          />
          {invalid ? <Banner status="error" title={t("joinInvalid")} role="alert" /> : null}
          <HStack>
            <PillButton type="submit">{t("joinButton")}</PillButton>
          </HStack>
        </VStack>
      </form>
    </Dialog>
  );
}
