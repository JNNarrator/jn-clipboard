/**
 * Receives design tokens from the host shell (JNClub) and maps them onto this
 * app's CSS variables.
 *
 * Only the chrome the shell owns is overridden — accent, surfaces, text inks,
 * hairlines, font stack and the outer radii. List/detail layout, spacing and
 * component radii stay this app's own, so the bridge can never quietly reflow
 * the page.
 *
 * Protocol (same origin only):
 *   host → iframe: { type: "jn:theme", mode: "light"|"dark", tokens: {...} }
 * Keys are the camelCase names of the host's design tokens; unknown keys are
 * ignored, so the host can add tokens without breaking older builds.
 */
type Mode = "light" | "dark";

const TOKEN_VARS: Record<string, readonly string[]> = {
  accent: ["--accent-color"],
  accentHover: ["--accent-hover"],
  bgWindow: ["--bg-window"],
  surface: ["--bg-panel"],
  textPrimary: ["--text-primary"],
  textSecondary: ["--text-secondary"],
  textMuted: ["--text-muted"],
  lineSoft: ["--line-soft"],
  lineStrong: ["--line-strong"],
  fontMain: ["--font-main"],
  radiusSm: ["--input-radius"],
  radiusMd: ["--shell-radius"],
  radiusLg: ["--shell-radius"],
};

/** `#rrggbb` → "r, g, b"，供 rgba(var(--accent-color-rgb), α) 使用。 */
function hexToRgbTriplet(value: string): string | null {
  const hex = value.trim().replace(/^#/u, "");
  if (!/^[0-9a-f]{6}$/iu.test(hex)) return null;
  const n = Number.parseInt(hex, 16);
  return `${(n >> 16) & 255}, ${(n >> 8) & 255}, ${n & 255}`;
}

function applyMode(mode: Mode): void {
  for (const target of [document.documentElement, document.body]) {
    target.classList.remove("light-mode", "dark-mode");
    target.classList.add(`${mode}-mode`);
  }
}

function applyTokens(tokens: Record<string, string>): void {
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
}

export function installThemeBridge(): void {
  window.addEventListener("message", (event) => {
    if (event.origin !== window.location.origin) return;
    const data = event.data as
      | { type?: string; mode?: Mode; tokens?: Record<string, string> }
      | null;
    if (!data || data.type !== "jn:theme") return;
    if (data.mode === "light" || data.mode === "dark") applyMode(data.mode);
    if (data.tokens) applyTokens(data.tokens);
  });
}
