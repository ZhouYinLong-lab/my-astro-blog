export {};

// Both fullscreen embeds have the same navigation and keyboard behaviour.
const frame = document.querySelector<HTMLIFrameElement>("main iframe")!;
const stage = frame.closest("main")!;
const about = document.querySelector<HTMLDetailsElement>("aside details")!;
const summary = about.querySelector("summary")!;

const notice = stage.querySelector<HTMLElement>(".map-status")!;
const message = notice.querySelector("p")!;
let hint: number;
let loader: number;

function hideNotice() {
  if (notice.contains(document.activeElement)) summary.focus();
  notice.hidden = true;
}
function showNotice(text: string) {
  notice.hidden = false;
  message.textContent = text;
}
function stopLoading() {
  clearTimeout(hint);
  clearTimeout(loader);
  stage.classList.add("is-loaded");
}
function offline() {
  stopLoading();
  showNotice("当前已离线。联网后可以重新加载地图。");
}
function startLoading() {
  stopLoading();
  if (!navigator.onLine) return offline();
  hideNotice();
  stage.classList.remove("is-loaded");
  loader = window.setTimeout(() => stage.classList.add("is-loaded"), 2500);
  hint = window.setTimeout(() => showNotice("地图加载较慢，可以继续等待或重试。"), 8000);
}

// A cross-origin frame can emit load even on failure. Always offer a manual
// reload inside the info panel and never assume its contents are available.
frame.addEventListener("load", () => {
  stopLoading();
  if (navigator.onLine) hideNotice();
});
window.addEventListener("offline", offline);
window.addEventListener("online", () => showNotice("已恢复联网，可重新加载地图。"));
notice.querySelector<HTMLButtonElement>("[data-dismiss]")!.onclick = hideNotice;
for (const button of document.querySelectorAll<HTMLButtonElement>("[data-reload]")) {
  button.hidden = false;
  button.onclick = () => {
    about.open = false;
    summary.focus();
    startLoading();
    if (navigator.onLine) frame.src = frame.src;
  };
}
if (document.readyState !== "complete" || !navigator.onLine) startLoading();
else stopLoading();
window.addEventListener("load", stopLoading, { once: true });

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
