"use client";

import { createContext, useContext, type ReactNode } from "react";
import { deleteFolderAction, renameFolderAction } from "./actions";

/** The server actions the folder forms call. A dev fixture (signed out, no database) supplies stand-ins. */
export type FolderActionFns = { rename: typeof renameFolderAction; remove: typeof deleteFolderAction };

const FolderActionsContext = createContext<FolderActionFns | null>(null);

/** The provider's stand-ins, or else the real server actions. */
export const useFolderActionFns = (): FolderActionFns => useContext(FolderActionsContext) ?? { rename: renameFolderAction, remove: deleteFolderAction };

export function FolderActionsProvider({ value, children }: { value: FolderActionFns; children: ReactNode }) {
  return <FolderActionsContext value={value}>{children}</FolderActionsContext>;
}
