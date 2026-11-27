/**
 * Receives design tokens from the host shell (JNClub) and maps them onto this
 * app's CSS variables.
 *
 * Two halves, because this app colours itself two ways:
 *
 * 1. **Theme tokens** (`--bg-window`, `--text-primary`, `--accent-color`, the
 *    hairline / shadow / radius roles). Setting these overrides whatever the
 *    theme family picked, which is what makes the iframe look like a JNClub
 *    surface instead of a macOS/Mica one.
 * 2. **Mode class**, applied with the theme class present so the dark token
 *    block actually matches (see embed.ts).
 *
 * Layout, spacing and component radii are untouched: the bridge can restyle the
 * chrome but can never quietly reflow the page.
 *
 * Protocol (same origin only):
 *   host → iframe: { type: "jn:theme", mode: "light"|"dark", tokens: {...} }
 * Keys are the host's token names; unknown keys are ignored, so the host can add
 * tokens without breaking older builds.
 */
import { applyEmbeddedMode } from "./embed";

type Mode = "light" | "dark";

/**
 * Host token → this app's CSS variables, **each in both its light and dark
 * form**. The host sends the value that is correct for its current mode, so the
 * same variable has to be written regardless of which block is active.
 */
const TOKEN_VARS: Record<string, readonly string[]> = {
  accent: ["--accent-color"],
  accentHover: ["--accent-hover"],
  bgWindow: ["--bg-window", "--shell-background"],
  surface: ["--bg-panel", "--bg-element", "--bg-button"],
  hoverBg: ["--hover-bg"],
  textPrimary: ["--text-primary"],
  textSecondary: ["--text-secondary"],
  lineSoft: ["--line-soft", "--card-border", "--toolbar-border"],
  lineStrong: ["--line-strong", "--input-border", "--button-border"],
  fontMain: ["--font-main"],
  radiusSm: ["--radius-sm", "--input-radius"],
  radiusMd: ["--radius-md"],
  radiusLg: ["--radius-lg", "--shell-radius"],
};

/**
 * Extra roles the theme files define that the host has no exact counterpart for.
 * Left as derived values so the iframe keeps its own hierarchy instead of
 * inheriting a half-applied palette.
 */
const DERIVED_VARS = (mode: Mode): Record<string, string> => ({
  "--bg-body": "transparent",
  "--bg-content": "transparent",
  "--bg-toolbar": "transparent",
  "--bg-input": mode === "dark" ? "rgba(255, 255, 255, 0.10)" : "rgba(255, 255, 255, 0.86)",
  "--text-muted": mode === "dark" ? "rgba(255, 255, 255, 0.52)" : "rgba(0, 0, 0, 0.46)",
  "--on-accent": "#ffffff",
});

/** `#rrggbb` → "r, g, b"，供 rgba(var(--accent-color-rgb), α) 使用。 */
function hexToRgbTriplet(value: string): string | null {
  const hex = value.trim().replace(/^#/u, "");
  if (!/^[0-9a-f]{6}$/iu.test(hex)) return null;
  const n = Number.parseInt(hex, 16);
  return `${(n >> 16) & 255}, ${(n >> 8) & 255}, ${n & 255}`;
}

function applyTokens(tokens: Record<string, string>, mode: Mode): void {
  const style = document.documentElement.style;
  for (const [key, cssVars] of Object.entries(TOKEN_VARS)) {
    const value = tokens[key];
    if (!value) continue;
    for (const cssVar of cssVars) style.setProperty(cssVar, value);
    if (key === "accent") {
      const rgb = hexToRgbTriplet(value);
      if (rgb) style.setProperty("--accent-color-rgb", rgb);
    }
  }
  for (const [cssVar, value] of Object.entries(DERIVED_VARS(mode))) {
    style.setProperty(cssVar, value);
  }
}

export function installThemeBridge(): void {
  window.addEventListener("message", (event) => {
    if (event.origin !== window.location.origin) return;
    const data = event.data as
      | { type?: string; mode?: Mode; tokens?: Record<string, string> }
      | null;
    if (!data || data.type !== "jn:theme") return;
    const mode: Mode | null =
      data.mode === "light" || data.mode === "dark" ? data.mode : null;
    // Mode first: the token block it selects is what the tokens then override.
    if (mode) applyEmbeddedMode(mode);
    if (data.tokens) applyTokens(data.tokens, mode ?? "light");
  });
}
