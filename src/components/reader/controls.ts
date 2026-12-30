import { remember } from "@/components/world/trail";

const content = document.querySelector<HTMLElement>(".reader-body")!;
const tools = document.querySelector<HTMLElement>(".reader-tools")!;
const status = tools.querySelector<HTMLElement>("[role=status]")!;
const sizes = tools.querySelectorAll<HTMLButtonElement>("[data-size]");
const copyButton = tools.querySelector<HTMLButtonElement>("#reader-copy")!;
const bar = document.querySelector<HTMLElement>(".reader-progress")!;
const index = document.querySelector<HTMLDetailsElement>(".reader-index details");
const compact = window.matchMedia("(max-width: 960px)");

if (content.dataset.readingId) remember(content.dataset.readingId);

// Expressive Code adds role="region" and tabindex only when a block overflows.
// Give these regions distinct names, also when resizing or changing type size.
content.querySelectorAll("pre[data-language]").forEach((block, i) => {
  if (!block.hasAttribute("title")) block.setAttribute("title", `代码块 ${i + 1} · ${block.getAttribute("data-language")}`);
});

// Keep short equations and tables out of the tab order. The intrinsic width
// can change after a font swap or a reader zoom, even if the column stays fixed.
const regions = content.querySelectorAll<HTMLElement>("table, .katex-display");
if (regions.length) {
  const refresh = () => {
    for (const region of regions) {
      if (region.scrollWidth > region.clientWidth) region.tabIndex = 0;
      else region.removeAttribute("tabindex");
    }
  };
  const observer = new ResizeObserver(refresh);
  regions.forEach(region => observer.observe(region));
  document.fonts.ready.then(refresh);
}

let size = 0;
try { size = Number(localStorage.getItem("reader.size")); } catch { /* Private browsing. */ }

function applySize() {
  if (!Number.isInteger(size) || Math.abs(size) > 2) size = 0;
  content.style.setProperty("--adjust", `${size * 0.125}rem`);
  for (const button of sizes) {
    button.setAttribute("aria-disabled", String(Math.abs(size + Number(button.dataset.size)) > 2));
  }
}

applySize();
tools.inert = false;
for (const button of sizes) {
  button.addEventListener("click", () => {
    if (button.getAttribute("aria-disabled") === "true") return;
    size += Number(button.dataset.size);
    applySize();
    announce(["最小字号", "较小字号", "默认字号", "较大字号", "最大字号"][size + 2]);
    try { localStorage.setItem("reader.size", String(size)); } catch { /* Keep it for this page. */ }
  });
}

let feedback: number;
function announce(text: string) {
  status.textContent = text;
  clearTimeout(feedback);
  feedback = window.setTimeout(() => { status.textContent = ""; }, 2000);
}

copyButton.addEventListener("click", async () => {
  const url = location.origin + location.pathname;
  try {
    await navigator.clipboard.writeText(url);
    announce("链接已复制");
  } catch {
    window.prompt("复制文章链接", url);
  }
});

if (index) {
  const resize = () => { index.open = !compact.matches; };
  resize();
  compact.addEventListener("change", resize);
  index.addEventListener("click", event => {
    if (compact.matches && event.target instanceof HTMLAnchorElement) index.open = false;
  });
  index.addEventListener("keydown", event => {
    if (event.key === "Escape") {
      index.open = false;
      index.querySelector("summary")?.focus();
    }
  });
}

const links = Array.from(document.querySelectorAll<HTMLAnchorElement>("[data-section]"))
  .map(a => ({ a, heading: document.getElementById(a.dataset.section!) }))
  .filter((item): item is { a: HTMLAnchorElement; heading: HTMLElement } => item.heading !== null);
// A fragment jump should move keyboard and screen-reader focus to its
// heading without adding every heading to the normal tab sequence.
for (const { heading } of links) {
  if (!heading.hasAttribute("tabindex")) heading.tabIndex = -1;
}
let previous: HTMLAnchorElement | undefined;

function update() {
  const rect = content.getBoundingClientRect();
  const ratio = (window.innerHeight - rect.top) / rect.height;
  bar.style.transform = `scaleX(${Math.max(0, Math.min(1, ratio))})`;

  let active: HTMLAnchorElement | undefined;
  for (const { a, heading } of links) {
    if (heading.getBoundingClientRect().top > 155) break;
    active = a;
  }
  if (previous === active) return;
  previous?.removeAttribute("aria-current");
  previous = active;
  if (!active) return;
  active.setAttribute("aria-current", "location");
  const nav = active.parentElement!;
  if (index?.open && !compact.matches) {
    const bounds = nav.getBoundingClientRect();
    const item = active.getBoundingClientRect();
    if (item.top < bounds.top || item.bottom > bounds.bottom) {
      nav.scrollTop += item.top - bounds.top - nav.clientHeight / 3;
    }
  }
}

let pending = false;
window.addEventListener("scroll", () => {
  if (pending) return;
  pending = true;
  requestAnimationFrame(() => { pending = false; update(); });
}, { passive: true });
window.addEventListener("resize", update);
new ResizeObserver(update).observe(content);
update();
