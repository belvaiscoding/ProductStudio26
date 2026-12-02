#!/usr/bin/env node
/**
 * WCAG AA contrast check for Serona Phase 0 tokens (day + night).
 * Reports relative luminance ratios for the pairs we actually use in UI.
 */

function hexToRgb(hex) {
  const h = hex.replace("#", "");
  const n = parseInt(h.length === 3 ? h.split("").map((c) => c + c).join("") : h, 16);
  return { r: (n >> 16) & 255, g: (n >> 8) & 255, b: n & 255 };
}

function lin(c) {
  const s = c / 255;
  return s <= 0.04045 ? s / 12.92 : ((s + 0.055) / 1.055) ** 2.4;
}

function lum(hex) {
  const { r, g, b } = hexToRgb(hex);
  return 0.2126 * lin(r) + 0.7152 * lin(g) + 0.0722 * lin(b);
}

function ratio(a, b) {
  const L1 = lum(a);
  const L2 = lum(b);
  const hi = Math.max(L1, L2);
  const lo = Math.min(L1, L2);
  return (hi + 0.05) / (lo + 0.05);
}

function mixOklabApprox(fg, bg, pct) {
  // Rough sRGB mix for wash approximation (color-mix oklab ≈ blend for our check)
  const a = hexToRgb(fg);
  const b = hexToRgb(bg);
  const t = pct / 100;
  const m = (x, y) => Math.round(x * t + y * (1 - t));
  const toHex = (n) => n.toString(16).padStart(2, "0");
  return `#${toHex(m(a.r, b.r))}${toHex(m(a.g, b.g))}${toHex(m(a.b, b.b))}`;
}

const day = {
  mist: "#F5F4F8",
  surface: "#FFFFFF",
  ink: "#16131F",
  inkMuted: "#6A6575",
  violet: "#5A3EA3",
  rose: "#B8325A",
  periwinkle: "#2F5BC4",
  filed: "#1E7A5E",
  waiting: "#8F6218",
  quarantine: "#7B2E6B",
  frost: "#FFFFFFB8", // ~72% white — treat as near-white for text check
  auroraBright: "#F4B9EC",
  auroraDark: "#6F7F7C",
};

const night = {
  mist: "#111019",
  surface: "#1B1A26",
  ink: "#EEEAF6",
  inkMuted: "#A39DB2",
  violet: "#B9A3FF",
  rose: "#FF7FA3",
  periwinkle: "#8FB0FF",
  filed: "#5ED1A5",
  waiting: "#E8B860",
  quarantine: "#E58BD0",
  auroraBright: "#7A3F79",
  auroraDark: "#1E2A2B",
};

function checkTheme(name, t, washPct) {
  const frostApprox = mixOklabApprox(t.surface, t.mist, 72);
  const pairs = [
    ["ink on mist", t.ink, t.mist, 4.5],
    ["ink on surface", t.ink, t.surface, 4.5],
    ["ink-muted on mist", t.inkMuted, t.mist, 4.5],
    ["ink-muted on surface", t.inkMuted, t.surface, 4.5],
    ["violet on mist (display)", t.violet, t.mist, 3], // large text AA
    ["violet on surface (display)", t.violet, t.surface, 3],
    ["violet on mist (body)", t.violet, t.mist, 4.5],
    ["rose on mist", t.rose, t.mist, 4.5],
    ["periwinkle on mist", t.periwinkle, t.mist, 4.5],
    ["filed on mist", t.filed, t.mist, 4.5],
    ["waiting on mist", t.waiting, t.mist, 4.5],
    ["quarantine on mist", t.quarantine, t.mist, 4.5],
    ["ink on frost≈surface", t.ink, frostApprox, 4.5],
    ["violet on frost≈surface", t.violet, frostApprox, 3],
    ["ink on violet-wash", t.ink, mixOklabApprox(t.violet, t.surface, washPct), 4.5],
    ["violet on violet-wash", t.violet, mixOklabApprox(t.violet, t.surface, washPct), 4.5],
    ["rose on rose-wash", t.rose, mixOklabApprox(t.rose, t.surface, washPct), 4.5],
    ["surface on violet (button)", t.surface, t.violet, 4.5],
    ["ink over aurora-bright (via frost)", t.ink, mixOklabApprox(frostApprox, t.auroraBright, 72), 4.5],
    ["ink over aurora-dark (via frost)", t.ink, mixOklabApprox(frostApprox, t.auroraDark, 72), 4.5],
  ];

  console.log(`\n=== ${name} ===`);
  let fails = 0;
  for (const [label, fg, bg, need] of pairs) {
    const r = ratio(fg, bg);
    const ok = r >= need;
    if (!ok) fails++;
    const mark = ok ? "PASS" : "FAIL";
    console.log(`${mark}  ${r.toFixed(2)}:1 (need ${need})  ${label}`);
  }
  return fails;
}

let fails = 0;
fails += checkTheme("Day", day, 12);
fails += checkTheme("Night shift", night, 18);

console.log(`\n${fails === 0 ? "All pairs meet AA targets." : `${fails} pair(s) below AA — tune within hue.`}`);
process.exit(fails === 0 ? 0 : 1);
