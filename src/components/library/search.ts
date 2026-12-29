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
    results: Array<{ data: () => Promise<{ url: string; excerpt: string }> }>;
  }>;
}

let index: Promise<Pagefind> | undefined;
async function searchIndex(query: string) {
  const path = "/pagefind/pagefind.js";
  index ??= import(/* @vite-ignore */ path) as Promise<Pagefind>;
  const { results } = await (await index).search(query);
  return Promise.all(results.map(result => result.data()));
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
  const hints = document.querySelector<HTMLElement>(".lib-hints")!;
  let revision = 0;
  let timer: number | undefined;

  async function find(query: string, id: number) {
    const matches = new Map<string, string | undefined>();
    const words = query.toLowerCase().split(/\s+/);
    let degraded = false;
    // Literal matches also cover technical tags like C++ and CI/CD.
    for (const post of catalog) {
      const text = [post.title, post.keywords, post.description, post.body].join(" ").toLowerCase();
      if (words.every(word => text.includes(word))) matches.set(post.path, undefined);
    }
    if (!import.meta.env.DEV) {
      try {
        const hits = await searchIndex(query);
        for (const hit of hits) {
          const path = decodeURI(new URL(hit.url, location.origin).pathname)
            .replace(/(?:index\.html)?\/?$/, "").replace(/\/?$/, "/");
          if (articles.has(path)) matches.set(path, hit.excerpt);
        }
      } catch {
        degraded = true;
      }
    }
    if (id !== revision) return;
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
    history.replaceState(history.state, "", url);
    results.replaceChildren();
    status.textContent = query ? "正在查找…" : "";
    hints.hidden = Boolean(query);
    if (query) timer = window.setTimeout(() => find(query, id), delay);
  }

  input.value = new URLSearchParams(location.search).get("q") ?? "";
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
