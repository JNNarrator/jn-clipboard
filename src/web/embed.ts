/**
 * Embed contract with the host shell (JNClub).
 *
 * The web build is served two ways: standalone (its own URL) and as an iframe
 * inside JNClub's `/clipboard` tab, which requests `?embed=1&theme=light|dark`.
 *
 * Two things make embedding work, and both are easy to get wrong:
 *
 * 1. Dark mode needs BOTH classes. This app colours itself from
 *    `theme-{macos|mica|acrylic}` plus a `light-mode`/`dark-mode` class; the
 *    dark tokens live in `:root.dark-mode.theme-macos`. Adding `dark-mode`
 *    alone leaves every token at its light value — the page stays white.
 * 2. The host's mode must win over this app's own `app.color_mode` setting.
 *    `useSettingsApply` re-derives the mode class from settings after load
 *    (default `system`, i.e. the OS), so a user whose OS is light but whose
 *    JNClub is dark would snap back to light a moment later. `lockMode` is
 *    consulted there so the embed mode wins for the lifetime of the frame.
 */
const EMBED_PARAM = "embed";
const THEME_PARAM = "theme";

type Mode = "light" | "dark";

/** Set once by applyEmbedBootstrap; `useSettingsApply` refuses to overrule it. */
let lockedMode: Mode | null = null;

/** Host-supplied mode, or null when standalone / no param. */
export function embeddedMode(): Mode | null {
  return lockedMode;
}

export function isEmbedded(): boolean {
  return new URLSearchParams(window.location.search).get(EMBED_PARAM) === "1";
}

function readEmbedTheme(): Mode | null {
  const raw = new URLSearchParams(window.location.search).get(THEME_PARAM);
  return raw === "dark" || raw === "light" ? raw : null;
}

/**
 * Picks a theme class the embed has not been told about. The host only
 * communicates light/dark, so the theme family is this app's own default —
 * but it has to be *present*, otherwise the dark token block never matches.
 */
function ensureThemeClass(): void {
  const root = document.documentElement;
  if ([...root.classList].some((c) => c.startsWith("theme-"))) return;
  const isMac = /Mac|iPhone|iPad|iPod/i.test(navigator.userAgent) || /Mac/i.test(navigator.platform);
  root.classList.add(isMac ? "theme-macos" : "theme-mica");
}

/** Applies a mode the way this app expects: `dark-mode` + a theme class. */
export function applyEmbeddedMode(mode: Mode): void {
  lockedMode = mode;
  ensureThemeClass();
  for (const target of [document.documentElement, document.body]) {
    target.classList.remove("light-mode", "dark-mode");
    target.classList.add(`${mode}-mode`);
  }
}

/**
 * Runs before React mounts: the first frame must already carry the host's mode,
 * because a postMessage after mount is one paint too late — a dark shell would
 * flash a light iframe on every navigation into the tab.
 */
export function applyEmbedBootstrap(): void {
  if (!isEmbedded()) return;
  document.documentElement.classList.add("embed-mode");
  document.body.classList.add("embed-mode");

  const mode = readEmbedTheme();
  if (mode) applyEmbeddedMode(mode);
}
