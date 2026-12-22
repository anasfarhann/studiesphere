"use client";

import { useSearchParams } from "next/navigation";
import { useState } from "react";

/**
 * A dialog that a link can open: `?<param>=1` on the page's address opens it (the New menu's "Add class"), and so does
 * `setOpen(true)`. Closing it takes the parameter off the address, so a reload, or the same link again, starts afresh.
 */
export function useOpenFromUrl(param: string): [boolean, (open: boolean) => void] {
  const asked = useSearchParams()?.get(param) === "1";
  const [opened, setOpened] = useState(false);
  const setOpen = (open: boolean) => {
    setOpened(open);
    if (open || !asked) return;
    const url = new URL(window.location.href);
    url.searchParams.delete(param);
    window.history.replaceState(null, "", url);
  };
  return [asked || opened, setOpen];
}
