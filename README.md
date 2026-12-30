# 寒柳别苑

柳含知的个人博客，写代码，读诗，也记下寻常日子。

[网站](https://zylatent.com/) · [文章归档](https://zylatent.com/blog/archives/) · [RSS](https://zylatent.com/rss.xml) · [GitHub](https://github.com/ZhouYinLong-lab) · [哔哩哔哩](https://space.bilibili.com/511060666)

[查看重构对照、性能数据和合并前验收步骤](docs/atlas-review.md)

## 本地预览

项目使用 Astro 7、Markdown 和 MDX。建议运行 Node 22.23.4 或同一主版本的更新版本。仓库通过 `packageManager` 固定 pnpm 9.15.9。

```sh
corepack enable
pnpm install --frozen-lockfile
pnpm dev
```

开发环境可以阅读草稿。首页选读、RSS 和分享图只使用公开文章。按 `/` 进入搜索，开发模式匹配原文和元数据，生产模式使用 Pagefind 正文索引。

```sh
pnpm check
pnpm build
pnpm verify
pnpm preview
```

`pnpm verify` 检查站内链接与锚点、ARIA 引用、图片尺寸和候选地址、公开文章标题、RSS、分享图和部署文件。如需对照布局，运行 `pnpm test:visual` 生成完整的桌面和手机截图索引。预览生产版本时用 HTTP 访问，直接打开 HTML 文件无法解析站点根路径和搜索索引。

## 发布文章

在 `src/content/blog/` 下新建 Markdown 文件。需要交互组件时使用 `.mdx`。文件名决定链接，修改文件名后请在 `src/blogRedirects.ts` 补上旧地址。

```yaml
---
title: 雨后的校园
description: 记一次傍晚的散步。
pubDate: 2026-12-01
categories: [过日子]
tags: [南京, 散步]
draft: true
---
```

- 确认发布时删除 `draft: true` 或设为 `false`。GitHub 公开仓库里的草稿源文件仍然可见。
- 封面放在 `public/img/`，用 `image: /img/文件名.webp` 引用。
- `badge: Pin` 可以置顶文章。首页选读按 `src/pages/index.astro` 中的 `selections` 顺序展示，最近更新自动按日期排列。
- 项目和实验用 `workSection: case-study` 或 `workSection: experiment`。项目详情字段见 `src/content.config.ts`。
- 文章目录、阅读时间、代码高亮、数学公式和相关文章在构建时生成。字号与阅读足迹仅保存在当前浏览器，可到「游园 → 书房」暂停或清空足迹。

## 部署与服务

GitHub Pages 发布 `dist/`。推送到 `main`、手动运行部署工作流，或会客间对应的 Discussion 发生指定评论事件时会构建并部署。普通功能分支推送不会替换线上页面。

- 站点域名与主题配置在 `frosti.config.yaml`，自定义域名文件为 `public/CNAME`。顶部导航在 `src/layouts/Shell.astro`。
- [Giscus](SETUP_GISCUS.md) 沿用 GitHub Discussions 的 pathname 映射。点击「查看评论」后才连接评论服务。
- 人文十问读取 `PUBLIC_SUPABASE_URL` 和 `PUBLIC_SUPABASE_ANON_KEY`。缺少配置时仍可阅读题目。写入和删除权限应由 Supabase 数据库策略控制。
- 语义花园、足迹地图和 GitHub 近期动态依赖外部服务。博客主体、日历、画廊和建站日志不需要在线接口。

参见 [项目结构与维护说明](PROJECT_STRUCTURE.md)。

## 授权与素材

原创代码与修改按 [MIT](LICENSE) 授权，并保留上游声明。文章和原创图表按 [内容许可](LICENSE-CONTENT.md) 使用，转载及第三方作品遵循各自的授权。

首页柳岸图由 OpenAI 图像工具生成。题字和分享图采用 [Ma Shan Zheng](https://github.com/googlefonts/mashanzheng)，字体许可见 [OFL](public/fonts/OFL-MaShanZheng.txt)。其他字体与画作来源见 [霞鹜文楷](public/fonts/OFL-WenKai.txt)、[别苑画廊](public/background/gallery/README.md) 和 [文章封面](public/img/paintings/README.md)。
