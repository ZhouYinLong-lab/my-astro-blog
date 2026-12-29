# 寒柳别苑维护指南

## 从页面找到代码

| 位置 | 入口 | 相关实现 |
| --- | --- | --- |
| 首页 | `src/pages/index.astro` | 按文章 ID 配置选读，随机入口优先选取未读文章 |
| 共有导航与配色 | `src/layouts/Shell.astro` | `src/styles/ink.css` 定义纸色、文字、字体和深浅主题 |
| 文章与分页 | `src/pages/blog/` | `src/components/library/` 和 `src/styles/library.css` |
| 阅读页 | `src/pages/blog/[...slug].astro` | `src/components/reader/` 和 `src/styles/reader.css` |
| 搜索 | `src/pages/blog/search.astro` | `src/components/library/search.ts` 合并正文索引和精确匹配 |
| 作者、友链、造物录 | `src/pages/about/`、`friend/`、`chores/making/` | 共用 `src/components/folio/Folio.astro` |
| 画廊、日历、日志 | `src/pages/chores/` | 画廊清单为 `src/components/paintings.ts`，日志来自构建时的 Git 历史 |
| 游园、语义花园、足迹地图 | `src/pages/world/`、`chores/garden/`、`chores/map/` | 独立全屏布局 `src/layouts/BaseLayout.astro` |
| 会客间 | `src/pages/backyard/` | 与文章页共用 `src/components/comments/Giscus.astro` |
| 人文十问 | `src/pages/humanities-archive/` | React 组件 `src/components/DossierArchive.jsx` |
| 订阅和分享图 | `src/pages/rss.xml.ts`、`src/pages/og/[...slug].png.ts` | 静态订阅保留文本和图片，互动内容通过原文访问 |

## 内容和资源

`src/content.config.ts` 定义字段。文章列表、标签、年份和阅读时间分别通过 `src/utils/blogUtils.ts`、`src/utils/paginationUtils.ts` 与 `src/plugins/remark-reading-time.ts` 处理。归档包括公开的项目案例，文章主列表将带有 `project` 信息的案例留给造物录。

`public/` 下文件会原样发布。列表封面由 `src/pages/img/thumbs/` 使用 Sharp 缩放，阅读封面可选 `src/pages/img/reading/` 生成的较大版本，保留原图作为后备。首页题图和画廊预览分别由 `src/pages/img/willow/` 和 `src/pages/background/gallery/preview/` 生成。正文图片宽高由 `src/utils/imageSize.ts` 在本地读取。首页只下载题字用的字体子集。分享图的完整 WOFF 字体在构建时读取。

题字更换时，可以使用 FontTools 从 MaShanZheng-Regular.ttf 重新生成字体子集。保留字体许可文件。

```sh
pyftsubset MaShanZheng-Regular.ttf --text="寒柳别苑含知" --flavor=woff2 --output-file=public/fonts/hanliu.woff2
pyftsubset MaShanZheng-Regular.ttf --unicodes="*" --flavor=woff --output-file=src/styles/mashanzheng.woff
```

## 检查清单

1. 运行 `pnpm check`，确认内容字段与组件类型匹配。
2. 运行 `pnpm build && pnpm verify`，检查真实静态产物。脚本不请求外部站点。
3. 运行 `pnpm test:browser` 和 `pnpm test:articles`。首次安装浏览器的步骤见[验收说明](docs/atlas-review.md)。运行 `pnpm preview`，检查移动导航、暗色、中文关键词、目录跳转、代码与公式。打开 `/blog/tag/CI/CD/` 可测试带斜杠的旧标签路径。
4. 修改依赖后运行 `pnpm audit`。CI 与 Pages 均使用锁文件，版本定义在 `package.json`。
5. 部署前核对 `public/CNAME`、文章旧地址、Discussion 路径及问卷配置。建站日志读取最近 100 条本地提交，源码压缩包没有 Git 历史时改为指向 GitHub。
