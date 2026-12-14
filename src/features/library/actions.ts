"use server";

import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { getUser } from "@/lib/auth";
import { createServerClient } from "@/lib/supabase/server";
import { SUBJECT_COLORS } from "./colors";
import { toFormError, type FormState } from "./form-error";
import { deletePage, duplicatePage, movePage, renamePage } from "./page-ops";
import { t } from "@/i18n/en";
import { ensureFolderNotebook, ensureQuickNotebook, QUICK_SUBJECT } from "./quick-notes";
import { SupabaseLibraryRepo } from "./supabase-repo";

async function repo() {
  await getUser(); // redirects to /login when signed out
  return new SupabaseLibraryRepo(await createServerClient());
}

const text = (f: FormData, k: string) => String(f.get(k) ?? "");

// redirect() throws, so it must stay outside the try blocks.
export async function createFolderAction(_prev: FormState, form: FormData): Promise<FormState> {
  const color = text(form, "color");
  const valid = SUBJECT_COLORS.some((c) => c.hex === color) ? color : SUBJECT_COLORS[0].hex;
  const r = await repo(); // auth redirect happens outside the try
  let id: string;
  try {
    id = (await r.createSubject({ name: text(form, "name"), color: valid })).id;
  } catch (e) {
    return toFormError(e);
  }
  revalidatePath("/app");
  redirect(`/app/s/${id}`);
}

/**
 * Renames one of the signed-in person's folders (RLS limits the update to their own rows; the repo trims the name
 * and refuses a blank one). Returns null on success so the dialog can close.
 */
export async function renameFolderAction(folderId: string, _prev: FormState, form: FormData): Promise<FormState> {
  const r = await repo(); // auth redirect happens outside the try
  const name = text(form, "name");
  // The quick notes folder is found by its name, so a second folder by that name would take its place.
  if (name.trim() === QUICK_SUBJECT) return { error: t("folderNameReserved") };
  try {
    await r.renameSubject(folderId, name);
  } catch (e) {
    return toFormError(e);
  }
  // The name shows on Home, My notes, the folder and its pages' headers: refresh every /app page.
  revalidatePath("/app", "layout");
  return null;
}

/** Deletes an empty folder and goes home; refused with a message while the folder has pages. */
export async function deleteFolderAction(folderId: string): Promise<FormState> {
  const r = await repo(); // auth redirect happens outside the try
  try {
    await r.deleteSubject(folderId);
  } catch (e) {
    return toFormError(e);
  }
  revalidatePath("/app");
  redirect("/app");
}

/** "New page" inside a folder: a dated page in the folder's hidden notebook, then open it. */
// The (state, form) pair is useActionState's signature; a new page needs neither.
export async function createFolderPageAction(folderId: string): Promise<FormState> {
  const user = await getUser(); // redirects to /login when signed out
  const supabase = await createServerClient();
  let id: string;
  try {
    const notebookId = await ensureFolderNotebook(supabase, user.id, folderId);
    id = (await new SupabaseLibraryRepo(supabase).createPage(notebookId, t("untitledPage"))).id;
  } catch (e) {
    return toFormError(e);
  }
  revalidatePath("/app");
  redirect(`/app/p/${id}`);
}

/** One-tap "New page": a page in the user's Quick notes folder, created on demand. */
export async function createQuickPageAction(): Promise<FormState> {
  const user = await getUser(); // redirects to /login when signed out
  const supabase = await createServerClient();
  let id: string;
  try {
    const notebookId = await ensureQuickNotebook(supabase, user.id);
    id = (await new SupabaseLibraryRepo(supabase).createPage(notebookId, t("untitledPage"))).id;
  } catch (e) {
    // Shown inline next to the button (NewPageForm).
    return toFormError(e);
  }
  revalidatePath("/app");
  redirect(`/app/p/${id}`);
}

/*
 * Page actions (the page menu on home cards and folder rows). Each returns FormState (null = success, so the
 * dialog or menu can close) and refreshes every /app view that lists pages. Auth runs before any try.
 */
async function pageOp(run: (db: Awaited<ReturnType<typeof createServerClient>>, ownerId: string) => Promise<unknown>): Promise<FormState> {
  const user = await getUser(); // redirects to /login when signed out
  const supabase = await createServerClient();
  try {
    await run(supabase, user.id);
  } catch (e) {
    return toFormError(e);
  }
  revalidatePath("/app", "layout");
  return null;
}

export async function renamePageAction(pageId: string, _prev: FormState, form: FormData): Promise<FormState> {
  return pageOp((db, owner) => renamePage(db, owner, pageId, text(form, "title")));
}

export async function movePageAction(pageId: string, _prev: FormState, form: FormData): Promise<FormState> {
  return pageOp((db, owner) => movePage(db, owner, pageId, text(form, "folderId")));
}

export async function duplicatePageAction(pageId: string): Promise<FormState> {
  return pageOp((db, owner) => duplicatePage(db, owner, pageId));
}

export async function deletePageAction(pageId: string): Promise<FormState> {
  return pageOp((db, owner) => deletePage(db, owner, pageId));
}
