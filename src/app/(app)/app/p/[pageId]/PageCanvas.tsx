"use client";

import { useState, type ReactNode } from "react";
import { createBrowserClient } from "@/lib/supabase/client";
import { AttachmentService, supabaseAttachmentStorage } from "@/canvas/attachments/upload";
import { IdbRecordingOutbox } from "@/canvas/attachments/recording-outbox";
import { IdbOfflineQueue } from "@/canvas/persistence/idb-queue";
import { SupabaseSnapshotStore } from "@/canvas/persistence/supabase-snapshot-store";
import { SupabaseElementStore } from "@/canvas/persistence/supabase-store";
import { SupabaseLiveSource } from "@/canvas/persistence/live";
import { PersistentCanvas } from "@/canvas/react/PersistentCanvas";
import type { PreviewSink } from "@/canvas/preview/preview-scheduler";
import { touchPage } from "@/features/library/previews";

/**
 * The page's canvas, saved to Supabase with an IndexedDB offline queue. Others' saved changes arrive live, so a
 * shared page draws together. `ownerId` is the page owner's (files live under their folder, whoever adds them).
 * Version history and the card preview are the owner's; a viewer only looks. `userId` is the signed-in person's: their
 * copies and tool settings are kept on the device under it, whoever owns the page.
 */
export function PageCanvas({
  pageId,
  ownerId,
  userId,
  isOwner = true,
  readOnly = false,
  shared = false,
  header,
}: {
  pageId: string;
  ownerId: string;
  userId: string;
  isOwner?: boolean;
  readOnly?: boolean;
  /** Saves sooner, so the others see each stroke quickly. */
  shared?: boolean;
  header?: ReactNode;
}) {
  const [client] = useState(() => createBrowserClient());
  const [store] = useState(() => new SupabaseElementStore(client));
  const [snapshots] = useState(() => (isOwner ? new SupabaseSnapshotStore(client) : undefined));
  const [live] = useState(() => new SupabaseLiveSource(client));
  const [attachments] = useState(() => ({
    service: new AttachmentService(supabaseAttachmentStorage(client)),
    ownerId,
    pageId,
  }));
  const [queue] = useState(() => new IdbOfflineQueue(pageId));
  const [outbox] = useState(() => new IdbRecordingOutbox(pageId));
  // The card preview: upserted at {owner}/{page}/preview.jpg; a re-upload bumps pages.updated_at so cards re-fetch.
  const [preview] = useState<PreviewSink>(() => ({
    save: async (blob, { touch }) => {
      await attachments.service.uploadPreview(blob, { ownerId, pageId });
      if (touch) await touchPage(client, ownerId, pageId);
    },
    remove: () => attachments.service.removePreview({ ownerId, pageId }),
    exists: () => attachments.service.previewExists({ ownerId, pageId }),
  }));
  return (
    <PersistentCanvas
      key={pageId}
      pageId={pageId}
      store={store}
      queue={queue}
      attachments={attachments}
      outbox={outbox}
      snapshots={snapshots}
      header={header}
      preview={isOwner ? preview : undefined}
      live={live}
      liveSave={shared}
      readOnly={readOnly}
      userId={userId}
    />
  );
}
