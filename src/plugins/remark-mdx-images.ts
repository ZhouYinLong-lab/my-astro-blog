import type { Plugin } from "unified";
import type { Root } from "mdast";
import { imageSize } from "../utils/imageSize";

interface Attribute { type: string; name?: string; value?: unknown }
interface Node {
  type: string;
  name?: string | null;
  attributes?: Attribute[];
  children?: Node[];
}

// JSX <img> elements bypass the Markdown image renderer. Preserve explicitly
// authored dimensions and skip dynamic values and spread props.
async function visit(node: Node): Promise<void> {
  const attrs = node.attributes;
  if (node.name === "img" && attrs && attrs.every(a => a.type === "mdxJsxAttribute")) {
    const has = (name: string) => attrs.some(a => a.name === name);
    if (!has("width") && !has("height")) {
      const size = await imageSize(attrs.find(a => a.name === "src")?.value);
      if (size) {
        for (const [name, value] of Object.entries(size)) {
          attrs.push({ type: "mdxJsxAttribute", name, value: String(value) });
        }
        if (!has("loading")) attrs.push({ type: "mdxJsxAttribute", name: "loading", value: "lazy" });
      }
    }
  }
  if (node.children) await Promise.all(node.children.map(visit));
}

export const remarkMdxImages: Plugin<[], Root> = () => async tree => { await visit(tree); };
