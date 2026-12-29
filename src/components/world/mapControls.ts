export {};

// Both fullscreen embeds have the same navigation and keyboard behaviour.
const frame = document.querySelector<HTMLIFrameElement>("main iframe")!;
const stage = frame.closest("main")!;
const about = document.querySelector<HTMLDetailsElement>("aside details")!;
const summary = about.querySelector("summary")!;

function reveal() {
  stage.classList.add("is-loaded");
}
frame.addEventListener("load", reveal, { once: true });
window.setTimeout(reveal, 2500);

document.addEventListener("keydown", event => {
  if (event.key === "Escape" && about.open) {
    about.open = false;
    summary.focus();
  }
});
function closeOutside(event: Event) {
  if (!about.contains(event.target as Node)) about.open = false;
}
document.addEventListener("pointerdown", closeOutside);
document.addEventListener("focusin", closeOutside);
window.addEventListener("blur", () => {
  if (document.activeElement === frame) about.open = false;
});
