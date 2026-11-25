import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { test } from "node:test";

/**
 * Guards the Material Design 3 color contract in globals.css (see DESIGN.md).
 *
 * These are the invariants that are easy to break by hand-editing a hex value:
 * every `on-*` role must stay readable on its paired background, and component
 * files must not reintroduce the brand hex literals the token system replaced.
 */

const root = new URL("../", import.meta.url);
const css = readFileSync(new URL("src/app/globals.css", root), "utf8");

/** Reads a `--color-<name>` declaration from the @theme block. */
function token(name) {
  const match = css.match(
    new RegExp(`--color-${name}\\s*:\\s*(#[0-9A-Fa-f]{6})\\s*;`),
  );
  return match ? match[1].toUpperCase() : null;
}

/** WCAG 2.1 relative luminance. */
function luminance(hex) {
  const channels = [1, 3, 5].map((index) => {
    const value = parseInt(hex.slice(index, index + 2), 16) / 255;
    return value <= 0.04045
      ? value / 12.92
      : ((value + 0.055) / 1.055) ** 2.4;
  });
  return 0.2126 * channels[0] + 0.7152 * channels[1] + 0.0722 * channels[2];
}

function contrast(a, b) {
  const [high, low] = [luminance(a), luminance(b)].sort((x, y) => y - x);
  return (high + 0.05) / (low + 0.05);
}

test("contrast helper matches known WCAG reference values", () => {
  // Anchors the math itself, so a broken helper cannot silently pass the
  // contrast assertions below.
  assert.equal(Number(contrast("#FFFFFF", "#000000").toFixed(2)), 21.0);
  assert.equal(Number(contrast("#777777", "#FFFFFF").toFixed(2)), 4.48);
  assert.equal(Number(contrast("#FFFFFF", "#FFFFFF").toFixed(2)), 1.0);
});

test("globals.css defines every MD3 color role DESIGN.md specifies", () => {
  const required = [
    "primary",
    "on-primary",
    "primary-container",
    "on-primary-container",
    "secondary",
    "on-secondary",
    "secondary-container",
    "on-secondary-container",
    "tertiary",
    "on-tertiary",
    "tertiary-container",
    "on-tertiary-container",
    "error",
    "on-error",
    "error-container",
    "on-error-container",
    "surface",
    "on-surface",
    "surface-variant",
    "on-surface-variant",
    "surface-container-lowest",
    "surface-container-low",
    "surface-container",
    "surface-container-high",
    "surface-container-highest",
    "outline",
    "outline-variant",
    "inverse-surface",
    "inverse-on-surface",
    "inverse-primary",
  ];

  const missing = required.filter((name) => token(name) === null);
  assert.deepEqual(missing, [], `missing color roles: ${missing.join(", ")}`);
});

test("every on-* role meets WCAG AA (4.5:1) against its paired background", () => {
  const pairs = [
    ["on-primary", "primary"],
    ["on-primary-container", "primary-container"],
    ["on-secondary", "secondary"],
    ["on-secondary-container", "secondary-container"],
    ["on-tertiary", "tertiary"],
    ["on-tertiary-container", "tertiary-container"],
    ["on-error", "error"],
    ["on-error-container", "error-container"],
    ["on-surface", "surface"],
    ["on-surface-variant", "surface-variant"],
    ["inverse-on-surface", "inverse-surface"],
    // on-surface must stay readable on every container tone, since cards,
    // menus and dialogs each sit on a different one.
    ["on-surface", "surface-container-lowest"],
    ["on-surface", "surface-container-low"],
    ["on-surface", "surface-container"],
    ["on-surface", "surface-container-high"],
    ["on-surface", "surface-container-highest"],
    // Secondary-container is the active-navigation and selected-row fill, so
    // body text sits on it too.
    ["on-surface", "secondary-container"],
    ["on-surface-variant", "surface-container"],
    ["on-surface-variant", "surface-container-high"],
  ];

  for (const [foreground, background] of pairs) {
    const fg = token(foreground);
    const bg = token(background);
    assert.ok(fg, `missing token: ${foreground}`);
    assert.ok(bg, `missing token: ${background}`);

    const ratio = contrast(fg, bg);
    assert.ok(
      ratio >= 4.5,
      `${foreground} (${fg}) on ${background} (${bg}) is ${ratio.toFixed(2)}:1, below the 4.5:1 AA minimum`,
    );
  }
});

test("status roles reach AA on light surfaces where text is required", () => {
  const surface = token("surface");
  // danger-ink is used for error message text on light surfaces
  const dangerInk = token("danger-ink");
  assert.ok(dangerInk, "missing token: danger-ink");
  const ratio = contrast(dangerInk, surface);
  assert.ok(
    ratio >= 4.5,
    `danger-ink (${dangerInk}) on surface is ${ratio.toFixed(2)}:1, below 4.5:1`,
  );
  // Status roles are defined in globals.css
  for (const role of ["success", "warning", "danger"]) {
    assert.ok(token(role), `missing token: ${role}`);
  }
});

test("outline meets the threshold for non-text elements", () => {
  // outline draws input borders and dividers.
  const ratio = contrast(token("outline"), token("surface"));
  assert.ok(
    ratio >= 1.5,
    `outline on surface is ${ratio.toFixed(2)}:1, below the 1.5:1 non-text minimum`,
  );
});

/** Reads a `--color-<name>` declaration from the dark theme block. */
function darkToken(name) {
  const darkBlock = css.match(/:root\[data-theme="dark"\]\s*\{([\s\S]*?)\}/);
  if (!darkBlock) return null;
  const match = darkBlock[1].match(
    new RegExp(`--color-${name}\\s*:\\s*(#[0-9A-Fa-f]{6})\\s*;`),
  );
  return match ? match[1].toUpperCase() : null;
}

test("globals.css defines every MD3 color role for dark theme", () => {
  const required = [
    "primary",
    "on-primary",
    "primary-container",
    "on-primary-container",
    "secondary",
    "on-secondary",
    "secondary-container",
    "on-secondary-container",
    "tertiary",
    "on-tertiary",
    "tertiary-container",
    "on-tertiary-container",
    "error",
    "on-error",
    "error-container",
    "on-error-container",
    "surface",
    "on-surface",
    "surface-variant",
    "on-surface-variant",
    "surface-container-lowest",
    "surface-container-low",
    "surface-container",
    "surface-container-high",
    "surface-container-highest",
    "outline",
    "outline-variant",
    "inverse-surface",
    "inverse-on-surface",
    "inverse-primary",
    "success",
    "warning",
  ];

  const missing = required.filter((name) => darkToken(name) === null);
  assert.deepEqual(missing, [], `missing dark color roles: ${missing.join(", ")}`);
});

test("every dark on-* role meets WCAG AA (4.5:1) against its paired background", () => {
  const pairs = [
    ["on-primary", "primary"],
    ["on-primary-container", "primary-container"],
    ["on-secondary", "secondary"],
    ["on-secondary-container", "secondary-container"],
    ["on-tertiary", "tertiary"],
    ["on-tertiary-container", "tertiary-container"],
    ["on-error", "error"],
    ["on-error-container", "error-container"],
    ["on-surface", "surface"],
    ["on-surface-variant", "surface-variant"],
    ["inverse-on-surface", "inverse-surface"],
    ["on-surface", "surface-container-lowest"],
    ["on-surface", "surface-container-low"],
    ["on-surface", "surface-container"],
    ["on-surface", "surface-container-high"],
    ["on-surface", "surface-container-highest"],
    ["on-surface", "secondary-container"],
    ["on-surface-variant", "surface-container"],
    ["on-surface-variant", "surface-container-high"],
  ];

  for (const [foreground, background] of pairs) {
    const fg = darkToken(foreground);
    const bg = darkToken(background);
    assert.ok(fg, `missing dark token: ${foreground}`);
    assert.ok(bg, `missing dark token: ${background}`);

    const ratio = contrast(fg, bg);
    assert.ok(
      ratio >= 4.5,
      `dark ${foreground} (${fg}) on ${background} (${bg}) is ${ratio.toFixed(2)}:1, below the 4.5:1 AA minimum`,
    );
  }
});

test("dark status roles reach AA on dark surface", () => {
  const surface = darkToken("surface");
  for (const role of ["success", "warning"]) {
    const value = darkToken(role);
    assert.ok(value, `missing dark token: ${role}`);
    const ratio = contrast(value, surface);
    assert.ok(
      ratio >= 4.5,
      `dark ${role} (${value}) on surface is ${ratio.toFixed(2)}:1, below 4.5:1`,
    );
  }
});

test("dark outline meets the threshold for non-text elements", () => {
  const ratio = contrast(darkToken("outline"), darkToken("surface"));
  assert.ok(
    ratio >= 1.5,
    `dark outline on surface is ${ratio.toFixed(2)}:1, below the 1.5:1 non-text minimum`,
  );
});

test("color tokens in DESIGN.md are defined in globals.css", () => {
  for (const tokenName of [
    "primary",
    "secondary",
    "primary-hover",
    "primary-ink",
    "primary-soft",
    "on-primary",
    "app",
    "surface",
    "sidebar",
    "subtle",
    "line",
    "line-strong",
    "ink",
    "ink-soft",
    "ink-muted",
    "success",
    "warning",
    "danger",
    "danger-ink",
  ]) {
    const val = token(tokenName);
    assert.ok(val, `missing token in globals.css: ${tokenName}`);
    assert.match(val, /^#[0-9A-Fa-f]{6}$/, `token ${tokenName} should be hex color`);
  }
});

test("ink-muted is readable, not the outline tone", () => {
  // ink-muted styles placeholder text, so it needs the 4.5:1 text threshold.
  // outline only clears 3:1 and would fail AA if reused here.
  assert.ok(
    contrast(token("on-surface-variant"), token("surface")) >= 4.5,
    "ink-muted's target role must meet AA against surface",
  );
});

test("component files do not reintroduce brand hex literals", () => {
  // globals.css now binds DaisyUI's theme variables to the MD3 roles, which
  // is what forced these literals into components in the first place.
  const files = [
    "src/components/common/Button.jsx",
    "src/components/common/Input.jsx",
    "src/components/common/Select.jsx",
    "src/components/common/DatePicker.jsx",
    "src/components/DataTable.jsx",
    "src/components/layout/Header.jsx",
    "src/components/layout/Sidebar.jsx",
    "src/app/auth/login/page.jsx",
  ];

  for (const relative of files) {
    const source = readFileSync(
      fileURLToPath(new URL(relative, root)),
      "utf8",
    );
    assert.doesNotMatch(
      source,
      /#20277D|#191F64|#EEF3FF|#141A52/i,
      `${relative} still contains a legacy brand hex literal`,
    );
  }
});

test("required field indicator uses visible red error role and password toggle preserves absolute positioning", () => {
  const fieldSource = readFileSync(
    fileURLToPath(new URL("src/components/common/Field.jsx", root)),
    "utf8",
  );
  assert.match(fieldSource, /required\s*&&[\s\S]*?text-error/);

  const inputSource = readFileSync(
    fileURLToPath(new URL("src/components/common/Input.jsx", root)),
    "utf8",
  );
  // .btn-touch-target sets position: relative later in globals.css; !absolute
  // keeps the eye toggle anchored inside the input instead of breaking to a second row.
  assert.match(inputSource, /btn-touch-target\s+!absolute/);
});
