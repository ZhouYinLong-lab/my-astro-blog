interface Entry {
  path: string;
  title: string;
  description: string;
  keywords: string;
  date: string;
  body?: string;
}

interface Pagefind {
  search: (query: string) => Promise<{
    results: Array<{ data: () => Promise<{ url: string; excerpt: string; content: string }> }>;
  }>;
}

let attempt = 0;
async function searchIndex(query: string, current: () => boolean) {
  // Failed module imports can remain cached until the URL changes.
  const path = "/pagefind/pagefind.js" + (attempt ? "?retry=" + attempt : "");
  const index: Pagefind = await import(/* @vite-ignore */ path);
  if (!current()) return [];
  const { results } = await index.search(query);
  if (!current()) return [];
  return Promise.all(results.map(result => result.data()));
}

// A tokenizer may reduce "C++" or "C#" to "c". Check the full token in
// the article and build a short context around the actual match.
function literalExcerpt(text: string, term: string) {
  const start = text.toLowerCase().indexOf(term);
  if (start < 0) return;
  const left = Math.max(0, start - 34);
  const end = start + term.length;
  const right = Math.min(text.length, end + 68);
  const escape = (s: string) => s.replaceAll("&", "&amp;").replaceAll("<", "&lt;").replaceAll(">", "&gt;");
  return (left ? "…" : "") + escape(text.slice(left, start)) + "<mark>" + escape(text.slice(start, end))
    + "</mark>" + escape(text.slice(end, right)) + (right < text.length ? "…" : "");
}

function resultElement(post: Entry, excerpt?: string) {
  const link = document.createElement("a");
  link.href = post.path;
  link.className = "lib-result";
  const date = document.createElement("time");
  date.dateTime = post.date;
  date.textContent = post.date.replaceAll("-", ".");
  const title = document.createElement("h2");
  title.textContent = post.title;
  const summary = document.createElement("p");
  // Recreate Pagefind highlights, keeping the rest of the excerpt as inert text.
  if (excerpt) {
    const parts = excerpt.split(/<mark>(.*?)<\/mark>/gs);
    parts.forEach((part, i) => {
      const text = part.replaceAll("&lt;", "<").replaceAll("&gt;", ">").replaceAll("&amp;", "&");
      if (i % 2) {
        const highlight = document.createElement("mark");
        highlight.textContent = text;
        summary.append(highlight);
      } else summary.append(text);
    });
  } else summary.textContent = post.description;
  link.append(date, title, summary);
  return link;
}

export function initSearch() {
  const catalog: Entry[] = JSON.parse(document.querySelector("#article-catalog")!.textContent!);
  const articles = new Map(catalog.map(entry => [entry.path, entry]));
  const form = document.querySelector<HTMLFormElement>(".lib-search")!;
  const input = form.querySelector("input")!;
  const status = document.querySelector("#search-status")!;
  const results = document.querySelector("#search-results")!;
  const retry = document.querySelector<HTMLButtonElement>("#retry-search")!;
  const hints = document.querySelector<HTMLElement>(".lib-hints")!;
  let revision = 0;
  let timer: number | undefined;

  async function find(query: string, id: number) {
    const matches = new Map<string, string | undefined>();
    const words = query.toLowerCase().split(/\s+/);
    const technical = words.filter(word => /[a-z0-9][+#*]|[a-z0-9][./][a-z0-9]/i.test(word));
    let degraded = false;
    // Literal matches also cover technical tags like C++ and CI/CD.
    for (const post of catalog) {
      const text = [post.title, post.keywords, post.description, post.body].join(" ").toLowerCase();
      if (words.every(word => text.includes(word))) matches.set(post.path, undefined);
    }
    if (!import.meta.env.DEV) {
      let timeout: number | undefined;
      try {
        const hits = await Promise.race([
          searchIndex(query, () => id === revision),
          new Promise<never>((_, reject) => {
            timeout = window.setTimeout(() => reject(new Error("Search index timed out")), 6000);
          }),
        ]);
        if (id !== revision) return;
        for (const hit of hits) {
          const path = decodeURI(new URL(hit.url, location.origin).pathname)
            .replace(/(?:index\.html)?\/?$/, "").replace(/\/?$/, "/");
          const article = articles.get(path);
          if (!article) continue;
          if (!technical.length) {
            matches.set(path, hit.excerpt);
            continue;
          }
          const full = [article.title, article.keywords, article.description, hit.content].join(" ").toLowerCase();
          if (!technical.every(term => full.includes(term))) continue;
          matches.set(path, literalExcerpt(hit.content, technical[0]));
        }
      } catch {
        if (id !== revision) return;
        degraded = true;
        attempt++;
      } finally {
        window.clearTimeout(timeout);
      }
    }
    if (id !== revision) return;
    retry.hidden = !degraded;
    const message = matches.size ? `找到 ${matches.size} 篇文章` : "没有找到文章，试试更短的关键词。";
    status.textContent = degraded ? `正文索引暂不可用，已检索标题、标签和摘要。\n${message}` : message;
    results.replaceChildren(...Array.from(matches, ([path, excerpt]) =>
      resultElement(articles.get(path)!, excerpt),
    ));
  }

  function update(delay = 0) {
    window.clearTimeout(timer);
    const id = ++revision;
    const query = input.value.trim();
    const url = new URL(location.href);
    if (query) url.searchParams.set("q", query);
    else url.searchParams.delete("q");
    if (url.href !== location.href) history.replaceState(history.state, "", url);
    retry.hidden = true;
    results.replaceChildren();
    status.textContent = query ? "正在查找…" : "";
    hints.hidden = Boolean(query);
    if (query) timer = window.setTimeout(() => find(query, id), delay);
  }

  input.value = new URLSearchParams(location.search).get("q") ?? "";
  retry.addEventListener("click", () => {
    input.focus();
    update();
  });
  form.addEventListener("submit", event => {
    event.preventDefault();
    update();
  });
  input.addEventListener("input", event => {
    if (!(event as InputEvent).isComposing) update(200);
  });
  input.addEventListener("compositionend", () => update(200));
  if (!input.value) input.focus({ preventScroll: true });
  update();
}
