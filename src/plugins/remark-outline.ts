import type { Heading, Root } from "mdast";
import { toString } from "mdast-util-to-string";
import type { Plugin } from "unified";

// The layout supplies the document title. Keep authored text and anchors,
// but make a Markdown outline starting at e.g. ### follow the title directly.
export const remarkOutline: Plugin<[], Root> = () => (tree, file) => {
  const title = file.data.astro?.frontmatter?.title;
  const stack: number[] = [];
  for (const item of tree.children) {
    if (item.type !== "heading") continue;
    if (!stack.length && item.depth === 1 && toString(item).trim() === title) continue;
    const level = item.depth;
    while (stack.length && stack[stack.length - 1] >= level) stack.pop();
    stack.push(level);
    item.depth = Math.min(stack.length + 1, 6) as Heading["depth"];
  }
};
