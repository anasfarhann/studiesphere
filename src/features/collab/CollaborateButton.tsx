"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { t } from "@/i18n/en";
import { createBrowserClient } from "@/lib/supabase/client";
import { IconButton } from "@/ui/Button";
import { CollaborateDialog, collabApi } from "./CollaborateDialog";

/** Opens "Collaborate" for a page: a round button showing people, for the canvas header. */
export function CollaborateButton({ pageId, meId, isOwner }: { pageId: string; meId: string; isOwner: boolean }) {
  const [open, setOpen] = useState(false);
  const router = useRouter();
  const [api] = useState(() => collabApi(createBrowserClient()));
  return (
    <>
      <IconButton icon="users" label={t("collabOpen")} tone="panel" onClick={() => setOpen(true)} />
      {open ? (
        <CollaborateDialog
          targetId={pageId}
          meId={meId}
          isOwner={isOwner}
          api={api}
          origin={window.location.origin}
          onClose={() => setOpen(false)}
          onLeft={() => router.push("/app/notes")}
        />
      ) : null}
    </>
  );
}
