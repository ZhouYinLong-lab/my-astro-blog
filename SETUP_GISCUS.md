# Giscus 评论

文章与会客间共用 `src/components/comments/Giscus.astro`。点击「查看评论」才加载 Giscus。访客可以直接阅读公开讨论，发言需要登录 GitHub。

当前使用仓库 `ZhouYinLong-lab/my-astro-blog`、分类 `Announcements` 和 `pathname` 映射。保留文章 URL 可以沿用原来的讨论。

## 更换仓库或讨论分类

1. 在目标仓库启用 Discussions，并为该仓库安装 [Giscus App](https://github.com/apps/giscus)。
2. 用 [Giscus 配置页](https://giscus.app/zh-CN) 选择仓库、pathname 映射及讨论分类。
3. 更新评论组件中的 `repo`、`repoId`、`category`、`categoryId` 和讨论区备用链接。
4. 若会客间对应的 Discussion 发生变化，在 `.github/workflows/deploy.yml` 中同步更新编号、仓库和标题判断。当前编号是 46，标题是 `/backyard/`。
5. 在预览页打开评论，核对文章与会客间显示各自的讨论，再切换深浅主题。
