import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const read = path => readFileSync(new URL("../" + path, import.meta.url), "utf8");

test("app download installs the web app and never points to an app store", () => {
  const section = read("src/components/home/app-download.tsx"), actions = read("src/components/home/install-actions.tsx");
  assert.match(section, /id="app"/);
  assert.match(section, /QRCode\.toDataURL\(origin/);
  assert.doesNotMatch(section, /dangerouslySetInnerHTML/);
  assert.doesNotMatch(section + actions, /apps\.apple\.com|play\.google\.com|App Store|Google Play/);
  assert.match(actions, /beforeinstallprompt/);
  assert.match(actions, /Adicionar à Tela de Início/);
  assert.match(actions, /display-mode: standalone/);
});

test("scroll reveal keeps content visible without JS and for reduced motion", () => {
  const reveal = read("src/components/home/reveal.tsx"), css = read("src/components/home/home.module.css");
  assert.match(reveal, /prefers-reduced-motion: reduce/);
  assert.match(reveal, /IntersectionObserver/);
  assert.match(reveal, /revealDone/);
  // The hidden state is gated on the ready flag that only the effect sets.
  assert.match(css, /\.home\[data-reveal-ready\] \[data-reveal-group\]>:not\(\[data-revealed\]\)\{opacity:0/);
  assert.doesNotMatch(css, /^\[data-reveal-group\][^{]*\{opacity:0/m);
  assert.match(read("src/app/page.tsx"), /data-reveal-root>\s*<RevealOnScroll\/>/);
});

test("footer carries the outlined ROMAM wordmark as decoration only", () => {
  const footer = read("src/components/landing/footer.tsx");
  assert.match(footer, /<p className=\{s\.footerWord\} aria-hidden="true">ROMAM<\/p>/);
  assert.match(read("src/components/home/home.module.css"), /-webkit-text-stroke:1px/);
});
