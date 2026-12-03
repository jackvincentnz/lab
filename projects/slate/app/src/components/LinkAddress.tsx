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
        zIndex: "var(--mantine-z-index-popover)",
        pointerEvents: "none",
        borderTopRightRadius: "var(--mantine-radius-sm)",
      }}
    >
      {address}
    </Text>
  );
}

// So that no part of a link, such as a user name, an escape or a query value, can make its address
// look like it goes somewhere else.
function readable(href: string): string {
  const url = URL.parse(href);
  if (url === null) {
    return shown(decoded(href, decodeURI));
  }
  const values = url.search
    .slice(1)
    .split("&")
    .filter((pair) => pair !== "")
    .map((pair) => {
      const [name = "", ...value] = pair.split("=");
      return `${shown(decoded(name))}: ${shown(decoded(value.join("=")))}`;
    });
  url.username = "";
  url.password = "";
  url.search = "";
  return [shown(decoded(url.href, decodeURI)), ...values].join(" · ");
}

function shown(text: string): string {
  return text.replace(
    /[·\u061C\u200E\u200F\u202A-\u202E\u2066-\u2069]/g,
    (mark) => encodeURIComponent(mark),
  );
}

function decoded(text: string, decode = decodeURIComponent): string {
  try {
    return decode(text);
  } catch {
    return text;
  }
}
