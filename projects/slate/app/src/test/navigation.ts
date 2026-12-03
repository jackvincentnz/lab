import type { RouterHistory } from "@tanstack/react-router";
import { vi } from "@lab/test-utils";

// jsdom has no Navigation API, so this one follows the router's memory history the way a browser would.
class FakeNavigation extends EventTarget {
  readonly #urls: string[];
  #index = 0;

  constructor(history: RouterHistory) {
    super();
    this.#urls = [absolute(history.location.href)];
    history.subscribe(({ action }) => {
      const url = absolute(history.location.href);
      switch (action.type) {
        case "PUSH":
          this.#urls.splice(this.#index + 1, Infinity, url);
          this.#index += 1;
          break;
        case "REPLACE":
          this.#urls[this.#index] = url;
          break;
        case "BACK":
          this.#index -= 1;
          break;
        case "FORWARD":
          this.#index += 1;
          break;
        case "GO":
          this.#index += action.index;
          break;
      }
      this.dispatchEvent(new Event("currententrychange"));
    });
  }

  get canGoBack(): boolean {
    return this.#index > 0;
  }

  get canGoForward(): boolean {
    return this.#index < this.#urls.length - 1;
  }

  get currentEntry(): { index: number } {
    return { index: this.#index };
  }

  entries(): { url: string }[] {
    return this.#urls.map((url) => ({ url }));
  }
}

export function installFakeNavigation(history: RouterHistory): void {
  vi.stubGlobal("navigation", new FakeNavigation(history));
}

function absolute(href: string): string {
  return new URL(href, window.location.origin).href;
}
