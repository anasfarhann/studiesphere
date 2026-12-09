# Follow-ups

Known issues parked for a separate fix. Each pinned spec runs with `reducedMotion: "no-preference"` until it is fixed;
remove the pin with the fix.

## Focus does not return to the page menu button after Escape (reduced motion)
- **Reproduce:** turn on the OS "reduce motion" setting. Open `/dev/folder` at 390px, tap a page card's actions button,
  tap **Rename**, press Escape. Focus should return to the actions button; it is lost (the button is not focused).
- **Pinned spec:** `e2e/library-menus.spec.ts` › "page actions: every item fires on tap at 390px, and the dialogs return
  focus to the button".

## Double-clicking a text box with the pen tool opens the editor unfocused (reduced motion)
- **Reproduce:** turn on "reduce motion". Open `/dev/canvas`, pick **Text**, click the paper, type, press Ctrl+Enter;
  pick **Pen**, double-click the text box. The text editor opens with the text, but it does not have focus, so typing
  does nothing until it is clicked.
- **Pinned spec:** `e2e/canvas-text.spec.ts` › "double-click a text box with the pen tool edits it".

## Motion build — small items left (2026-12-09)
- Settings shows the token email for up to an hour after an email change; the delete dialog can refuse the old address.
- `PageActionsMenu` catch around a redirecting action shows a false error banner (add `unstable_rethrow`).
- Timetable week-slide class persists; an empty week that gains its first class slides in.
- Skeleton colour is overridden locally in `PageSkeleton.module.css`; move to the theme.
- Add a nightly Playwright project with `reducedMotion: "no-preference"`; replace `networkidle` waits with a hydration marker.
