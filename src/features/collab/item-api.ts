import type { SupabaseClient } from "@supabase/supabase-js";
import type { Database } from "@/lib/supabase/types";
import type { Person, Role } from "./api";
import type { CollabApi, CollabWords } from "./CollaborateDialog";
import { t } from "@/i18n/en";

type Db = SupabaseClient<Database>;

/** Things besides pages that can be shared. A timetable's id is its owner's user id. */
export type ItemKind = "timetable" | "deck" | "quiz_deck";

/** The dialog's target id for an item: "deck:<id>", "quiz_deck:<id>" or "timetable:<owner id>". */
export const itemTarget = (kind: ItemKind, id: string) => `${kind}:${id}`;

function parse(target: string): { kind: ItemKind; id: string } {
  const i = target.indexOf(":");
  const kind = target.slice(0, i);
  if (kind !== "timetable" && kind !== "deck" && kind !== "quiz_deck") throw new Error(`unknown share target ${target}`);
  return { kind, id: target.slice(i + 1) };
}

function check<T>(res: { data: T | null; error: { message: string } | null }): T {
  if (res.error) throw new Error(res.error.message);
  return res.data as T;
}

/** The collaborate dialog's API for timetables and decks. */
export function itemCollabApi(db: Db): CollabApi {
  return {
    async share(target) {
      const { kind, id } = parse(target);
      return check(await db.rpc("share_item", { p_kind: kind, p_item: id }));
    },
    async reset(target) {
      const { kind, id } = parse(target);
      return check(await db.rpc("reset_item_share", { p_kind: kind, p_item: id }));
    },
    async people(target): Promise<Person[]> {
      const { kind, id } = parse(target);
      const rows = check(await db.rpc("item_people", { p_kind: kind, p_item: id })) ?? [];
      return rows.map((r) => ({ userId: r.user_id, name: r.display_name, role: r.role, isOwner: r.is_owner }));
    },
    async setRole(target, userId, role: Role) {
      const { kind, id } = parse(target);
      check(await db.from("item_members").update({ role }).eq("kind", kind).eq("item_id", id).eq("user_id", userId));
    },
    async remove(target, userId) {
      const { kind, id } = parse(target);
      check(await db.from("item_members").delete().eq("kind", kind).eq("item_id", id).eq("user_id", userId));
    },
  };
}

/** The dialog's words for a timetable, a flashcard deck or a quiz deck. */
export function itemWords(kind: ItemKind): CollabWords {
  if (kind === "quiz_deck")
    return {
      intro: t("collabQuizDeckIntro"),
      memberIntro: t("collabQuizDeckMemberIntro"),
      viewerIntro: t("collabQuizDeckViewerIntro"),
      leave: t("collabQuizDeckLeave"),
      qrAlt: t("collabQuizDeckQrAlt"),
      resetHint: t("collabQuizDeckResetHint"),
    };
  return kind === "timetable"
    ? {
        intro: t("collabTimetableIntro"),
        memberIntro: t("collabTimetableMemberIntro"),
        viewerIntro: t("collabTimetableViewerIntro"),
        leave: t("collabTimetableLeave"),
        qrAlt: t("collabTimetableQrAlt"),
        resetHint: t("collabTimetableResetHint"),
      }
    : {
        intro: t("collabDeckIntro"),
        memberIntro: t("collabDeckMemberIntro"),
        viewerIntro: t("collabDeckViewerIntro"),
        leave: t("collabDeckLeave"),
        qrAlt: t("collabDeckQrAlt"),
        resetHint: t("collabDeckResetHint"),
      };
}
