import { useEffect, useState } from "react";
import { Text } from "@mantine/core";

/** Lets the user see what a link opens before clicking it, as a browser does. */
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

// Reserved characters stay escaped and each query value is shown on its own, so that an escaped
// "/", "@" or "&" cannot make the address look like it goes somewhere else.
function readable(href: string): string {
  const url = URL.parse(href);
  if (url === null || url.search === "") {
    return decoded(href);
  }
  const values = [...url.searchParams].map(
    ([name, value]) => `${name}: ${value}`,
  );
  url.search = "";
  return [decoded(url.href), ...values].join(" · ");
}

function decoded(href: string): string {
  try {
    return decodeURI(href);
  } catch {
    return href;
  }
}
