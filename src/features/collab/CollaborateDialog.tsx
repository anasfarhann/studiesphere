"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { Banner } from "@astryxdesign/core/Banner";
import { Divider } from "@astryxdesign/core/Divider";
import { HStack } from "@astryxdesign/core/HStack";
import { SegmentedControl, SegmentedControlItem } from "@astryxdesign/core/SegmentedControl";
import { Text } from "@astryxdesign/core/Text";
import { VisuallyHidden } from "@astryxdesign/core/VisuallyHidden";
import { VStack } from "@astryxdesign/core/VStack";
import QRCode from "qrcode";
import { planCopy } from "@/features/plans/copy";
import { planLimitOf } from "@/features/plans/limits";
import { t } from "@/i18n/en";
import { Dialog } from "@/ui/Dialog";
import { Button } from "@/ui/kit";
import { pagePeople, removeMember, resetShare, setRole, sharePage, type Person, type Role } from "./api";
import { MAX_PEOPLE, shareUrl } from "./share-link";
import styles from "./CollaborateDialog.module.css";

/** The slice of the collaboration API the dialog uses; tests pass a fake. */
export interface CollabApi {
  share(targetId: string): Promise<string>;
  reset(targetId: string): Promise<string>;
  people(targetId: string): Promise<Person[]>;
  setRole(targetId: string, userId: string, role: Role): Promise<void>;
  remove(targetId: string, userId: string): Promise<void>;
}

/** What the dialog says about the shared thing; a page's words unless the caller passes others. */
export type CollabWords = { intro: string; memberIntro: string; viewerIntro: string; leave: string; qrAlt: string; resetHint: string };

const pageWords = (): CollabWords => ({
  intro: t("collabIntro"),
  memberIntro: t("collabMemberIntro"),
  viewerIntro: t("collabViewerIntro"),
  leave: t("collabLeave"),
  qrAlt: t("collabQrAlt"),
  resetHint: t("collabResetHint"),
});

/** The real API over a Supabase client. */
export function collabApi(db: Parameters<typeof sharePage>[0]): CollabApi {
  return {
    share: (p) => sharePage(db, p),
    reset: (p) => resetShare(db, p),
    people: (p) => pagePeople(db, p),
    setRole: (p, u, r) => setRole(db, p, u, r),
    remove: (p, u) => removeMember(db, p, u),
  };
}

function QrImage({ url, alt }: { url: string; alt: string }) {
  const [src, setSrc] = useState<string | null>(null);
  useEffect(() => {
    let live = true;
    QRCode.toDataURL(url, { margin: 1, width: 480, errorCorrectionLevel: "M" }).then(
      (d) => {
        if (live) setSrc(d);
      },
      () => {},
    );
    return () => {
      live = false;
    };
  }, [url]);
  // A data URL drawn here, not a remote picture, so next/image does not apply.
  // eslint-disable-next-line @next/next/no-img-element
  return src ? <img src={src} alt={alt} className={styles.qr} data-testid="collab-qr" /> : <div className={styles.qr} aria-hidden="true" />;
}

function CopyLinkButton({ url }: { url: string }) {
  const [copied, setCopied] = useState(false);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  useEffect(() => () => {
    if (timer.current) clearTimeout(timer.current);
  }, []);
  const copy = async () => {
    try {
      await navigator.clipboard.writeText(url);
      setCopied(true);
      if (timer.current) clearTimeout(timer.current);
      timer.current = setTimeout(() => setCopied(false), 2000);
    } catch {
      // Clipboard blocked: the link stays visible and selectable.
    }
  };
  return (
    <>
      <Button variant="primary" size="lg" icon={copied ? "check" : "link"} onClick={copy}>
        {copied ? t("collabCopied") : t("collabCopyLink")}
      </Button>
      <VisuallyHidden as="span" aria-live="polite">
        {copied ? t("collabCopied") : ""}
      </VisuallyHidden>
    </>
  );
}

/**
 * "Open collaborate" for a page, a timetable or a deck (`targetId` is whatever `api` understands). The owner (the page's admin) gets the QR code, the invite link, and the people
 * on the page with a Viewer/Editor switch and Remove for each. A member sees who is on the page and can leave.
 */
export function CollaborateDialog({
  targetId,
  words: wordsIn,
  meId,
  isOwner,
  api,
  origin,
  onClose,
  onLeft,
}: {
  targetId: string;
  words?: CollabWords;
  /** The signed-in person's id; the owner's own menus may leave it empty (the owner row is theirs). */
  meId: string;
  isOwner: boolean;
  api: CollabApi;
  /** Where invite links point (the site's own address). */
  origin: string;
  onClose: () => void;
  /** After a member leaves the page. */
  onLeft?: () => void;
}) {
  const words = wordsIn ?? pageWords();
  const [token, setToken] = useState<string | null>(null);
  const [people, setPeople] = useState<Person[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const load = useCallback(async () => {
    setError(null);
    try {
      const [tok, list] = await Promise.all([isOwner ? api.share(targetId) : Promise.resolve(null), api.people(targetId)]);
      setToken(tok);
      setPeople(list);
    } catch (e) {
      // Sharing needs Pro; say so rather than "try again".
      setError(planLimitOf(e instanceof Error ? e.message : null) === "sharing" ? planCopy.limit.sharing : t("collabError"));
    }
  }, [api, targetId, isOwner]);

  useEffect(() => {
    // Fetching on open: the dialog shows "Loading" until both answers are in.
    // eslint-disable-next-line react-hooks/set-state-in-effect
    void load();
  }, [load]);

  const run = async (fn: () => Promise<void>) => {
    if (busy) return;
    setBusy(true);
    setError(null);
    try {
      await fn();
    } catch (e) {
      setError(planLimitOf(e instanceof Error ? e.message : null) === "sharing" ? planCopy.limit.sharing : t("collabActionError"));
    } finally {
      setBusy(false);
    }
  };

  const url = token ? shareUrl(origin, token) : null;
  const me = people?.find((p) => p.userId === meId);

  return (
    <Dialog title={t("collabTitle")} onClose={onClose}>
      <VStack gap={4}>
        <Text type="body" color="secondary">
          {isOwner ? words.intro : me?.role === "viewer" ? words.viewerIntro : words.memberIntro}
        </Text>
        {isOwner && url ? (
          <VStack gap={3} hAlign="center">
            <QrImage url={url} alt={words.qrAlt} />
            <Text as="p" type="supporting" wordBreak="break-all" className={styles.link} aria-label={t("collabLinkLabel")}>
              {url}
            </Text>
            <HStack gap={2} wrap="wrap" justify="center">
              <CopyLinkButton url={url} />
              <Button
                variant="secondary"
                size="lg"
                disabled={busy}
                onClick={() => run(async () => setToken(await api.reset(targetId)))}
              >
                {t("collabResetLink")}
              </Button>
            </HStack>
            <Text type="supporting" color="secondary">
              {words.resetHint}
            </Text>
          </VStack>
        ) : null}
        {error ? <Banner status="error" title={error} role="alert" /> : null}
        <Divider />
        {people ? (
          <VStack gap={2} as="section" aria-label={t("collabPeople", { n: people.length, max: MAX_PEOPLE })}>
            <Text as="h3" type="label" weight="semibold">
              {t("collabPeople", { n: people.length, max: MAX_PEOPLE })}
            </Text>
            <VStack as="ul" gap={2} className={styles.list}>
              {people.map((p) => {
                const name = p.name || t("collabSomeone");
                const mine = p.userId === meId || (isOwner && p.isOwner);
                const shown = mine ? t("collabYou", { name }) : name;
                return (
                  <HStack as="li" key={p.userId} align="center" justify="between" gap={2} wrap="wrap" className={styles.row}>
                    <Text type="body" maxLines={1}>
                      {shown}
                    </Text>
                    {p.isOwner ? (
                      <Text type="supporting" color="secondary">
                        {t("collabAdmin")}
                      </Text>
                    ) : isOwner ? (
                      <HStack align="center" gap={2}>
                        <SegmentedControl
                          label={t("collabRoleLabel", { name })}
                          size="md"
                          value={p.role}
                          onChange={(r) =>
                            run(async () => {
                              const role = r as Role;
                              await api.setRole(targetId, p.userId, role);
                              setPeople((cur) => cur?.map((x) => (x.userId === p.userId ? { ...x, role } : x)) ?? cur);
                            })
                          }
                        >
                          <SegmentedControlItem value="viewer" label={t("collabViewer")} />
                          <SegmentedControlItem value="editor" label={t("collabEditor")} />
                        </SegmentedControl>
                        <Button
                          variant="ghost"
                          disabled={busy}
                          aria-label={t("collabRemoveLabel", { name })}
                          onClick={() =>
                            run(async () => {
                              await api.remove(targetId, p.userId);
                              setPeople((cur) => cur?.filter((x) => x.userId !== p.userId) ?? cur);
                            })
                          }
                        >
                          {t("collabRemove")}
                        </Button>
                      </HStack>
                    ) : (
                      <Text type="supporting" color="secondary">
                        {p.role === "viewer" ? t("collabViewer") : t("collabEditor")}
                      </Text>
                    )}
                  </HStack>
                );
              })}
            </VStack>
          </VStack>
        ) : error ? null : (
          <Text role="status" type="supporting" color="secondary">
            {t("collabLoading")}
          </Text>
        )}
        {!isOwner && me ? (
          <HStack>
            <Button
              variant="danger"
              disabled={busy}
              onClick={() =>
                run(async () => {
                  await api.remove(targetId, meId);
                  onLeft?.();
                })
              }
            >
              {words.leave}
            </Button>
          </HStack>
        ) : null}
      </VStack>
    </Dialog>
  );
}
