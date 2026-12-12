"use client";

import { useState } from "react";
import { t } from "@/i18n/en";
import { createBrowserClient } from "@/lib/supabase/client";
import { Button } from "@/ui/kit";
import { CollaborateDialog } from "./CollaborateDialog";
import { itemCollabApi, itemTarget, itemWords, type ItemKind } from "./item-api";

/**
 * "Open collaborate" for a timetable or a deck, as a text button for the page header. `leftHref` is where a
 * member goes after leaving.
 */
export function ShareItemButton({
  kind,
  itemId,
  meId,
  isOwner,
  leftHref,
}: {
  kind: ItemKind;
  itemId: string;
  meId: string;
  isOwner: boolean;
  leftHref: string;
}) {
  const [open, setOpen] = useState(false);
  const [api] = useState(() => itemCollabApi(createBrowserClient()));
  return (
    <>
      <Button icon="users" variant="secondary" size="lg" onClick={() => setOpen(true)}>
        {t("collabOpen")}
      </Button>
      {open ? (
        <CollaborateDialog
          targetId={itemTarget(kind, itemId)}
          words={itemWords(kind)}
          meId={meId}
          isOwner={isOwner}
          api={api}
          origin={window.location.origin}
          onClose={() => setOpen(false)}
          // A full load: the member's lists change on the server.
          onLeft={() => window.location.assign(leftHref)}
        />
      ) : null}
    </>
  );
}
