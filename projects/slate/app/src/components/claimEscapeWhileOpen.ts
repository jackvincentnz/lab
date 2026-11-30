import type { KeyboardEvent } from "react";

// Use as onKeyDownCapture: Mantine closes a dropdown before the bubbling keydown arrives, so only the capture phase still sees it open.
export function claimEscapeWhileOpen(opened: boolean) {
  return (event: KeyboardEvent) => {
    if (event.key === "Escape" && opened) {
      event.preventDefault();
    }
  };
}
