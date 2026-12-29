import type { Page as AstroPage } from "astro";
import type { getPostsWithStats } from "@/utils/blogUtils";

type Post = Awaited<ReturnType<typeof getPostsWithStats>>[number];
export type Page = AstroPage<Post>;

export interface ThemeToggleProps {
  className?: string;
}
