/** jsdom has no matchMedia. Tests set `prefersDark` to simulate the OS setting. */
export const media = { prefersDark: false };

export function matchMedia(query: string): MediaQueryList {
  return {
    media: query,
    matches: query.includes("dark") && media.prefersDark,
    onchange: null,
    addEventListener: () => {},
    removeEventListener: () => {},
    addListener: () => {},
    removeListener: () => {},
    dispatchEvent: () => false,
  };
}
