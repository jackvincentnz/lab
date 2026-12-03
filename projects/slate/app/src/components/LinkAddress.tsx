import { useEffect, useState } from "react";
import { Text } from "@mantine/core";

/** Shows where the link under the pointer, or with focus, goes, as a browser does. */
export function LinkAddress() {
  const [address, setAddress] = useState<string>();

  useEffect(() => {
    function show(event: Event) {
      const href =
        event.target instanceof Element
          ? event.target.closest("a[href]")?.getAttribute("href")
          : undefined;
      setAddress(href ? readable(href) : undefined);
    }
    function hide(event: FocusEvent | MouseEvent) {
      if (event.relatedTarget === null) {
        setAddress(undefined);
      }
    }
    document.addEventListener("mouseover", show);
    document.addEventListener("focusin", show);
    document.addEventListener("mouseout", hide);
    document.addEventListener("focusout", hide);
    return () => {
      document.removeEventListener("mouseover", show);
      document.removeEventListener("focusin", show);
      document.removeEventListener("mouseout", hide);
      document.removeEventListener("focusout", hide);
    };
  }, []);

  if (address === undefined) {
    return null;
  }
  return (
    <Text
      aria-hidden
      size="xs"
      truncate="end"
      px={6}
      py={2}
      bg="var(--mantine-color-body)"
      bd="1px solid var(--mantine-color-default-border)"
      maw="60%"
      style={{
        position: "fixed",
        left: 0,
        bottom: 0,
        zIndex: "var(--mantine-z-index-max)",
        pointerEvents: "none",
        borderTopRightRadius: "var(--mantine-radius-sm)",
      }}
    >
      {address}
    </Text>
  );
}

function readable(href: string): string {
  try {
    return decodeURIComponent(href);
  } catch {
    return href;
  }
}
