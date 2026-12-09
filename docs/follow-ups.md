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
