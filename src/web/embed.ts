/**
 * Embed contract with the host shell (JNClub).
 *
 * The web build is served two ways: standalone (its own URL) and as an iframe
 * inside JNClub's `/clipboard` tab, which requests `?embed=1&theme=light|dark`.
 *
 * Embed mode changes only what would duplicate the host: the window-level chrome
 * is hidden by `styles/embed.css`, the first frame adopts the host's light/dark
 * mode, and the service worker is not registered (the shell owns one on this
 * origin). Everything functional — search, filters, sync, settings — stays.
 */
const EMBED_PARAM = "embed";
const THEME_PARAM = "theme";

type Mode = "light" | "dark";

export function isEmbedded(): boolean {
  return new URLSearchParams(window.location.search).get(EMBED_PARAM) === "1";
}

function readEmbedTheme(): Mode | null {
  const raw = new URLSearchParams(window.location.search).get(THEME_PARAM);
  return raw === "dark" || raw === "light" ? raw : null;
}

/**
 * Runs before React mounts: the first frame must already carry the host's mode,
 * because a postMessage after mount is one paint too late — a dark shell would
 * flash a light iframe on every navigation into the tab.
 */
export function applyEmbedBootstrap(): void {
  if (!isEmbedded()) return;
  const root = document.documentElement;
  const body = document.body;
  root.classList.add("embed-mode");
  body.classList.add("embed-mode");

  const mode = readEmbedTheme();
  if (!mode) return;
  for (const target of [root, body]) {
    target.classList.remove("light-mode", "dark-mode");
    target.classList.add(`${mode}-mode`);
  }
}
