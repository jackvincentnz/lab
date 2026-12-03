import { useSyncExternalStore } from "react";

interface HistoryAvailability {
  canGoBack: boolean;
  canGoForward: boolean;
}

// Without the Navigation API the app cannot tell where its history ends, so both ways stay open.
export function useHistoryAvailability(): HistoryAvailability {
  const canGoBack = useSyncExternalStore(
    subscribe,
    () => currentNavigation()?.canGoBack ?? true,
  );
  const canGoForward = useSyncExternalStore(
    subscribe,
    () => currentNavigation()?.canGoForward ?? true,
  );
  return { canGoBack, canGoForward };
}

export function previousEntryIs(href: string): boolean {
  const navigation = currentNavigation();
  const index = navigation?.currentEntry?.index ?? 0;
  if (navigation === undefined || index < 1) {
    return false;
  }
  const previous = navigation.entries()[index - 1];
  return (
    previous?.sameDocument === true &&
    previous.url === new URL(href, window.location.origin).href
  );
}

function currentNavigation(): Navigation | undefined {
  return "navigation" in window ? window.navigation : undefined;
}

function subscribe(onChange: () => void): () => void {
  const navigation = currentNavigation();
  navigation?.addEventListener("currententrychange", onChange);
  return () => navigation?.removeEventListener("currententrychange", onChange);
}
