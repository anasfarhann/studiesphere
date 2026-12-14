"use client";

import type { ReactNode } from "react";
import { FolderActionsProvider } from "@/features/library/folder-actions-context";
import { t } from "@/i18n/en";

/**
 * The fixture is signed out with no database, so the folder forms get stand-ins for the server actions: Rename
 * "saves" any non-blank name (the card then shows it) and Delete does nothing.
 */
export function DevFolderActions({ children }: { children: ReactNode }) {
  return (
    <FolderActionsProvider
      value={{
        rename: async (_id, _prev, form) => (String(form.get("name") ?? "").trim() ? null : { error: t("nameRequired") }),
        remove: async () => null,
      }}
    >
      {children}
    </FolderActionsProvider>
  );
}
