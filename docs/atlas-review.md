# 寒柳别苑 · 合并前预览

[查看与 main 的全部差异](https://github.com/ZhouYinLong-lab/my-astro-blog/compare/main...redesign/atlas) · [按提交查看改动](https://github.com/ZhouYinLong-lab/my-astro-blog/commits/redesign/atlas/) · [维护指南](../PROJECT_STRUCTURE.md)

这次重构从 `c2249cd` 开始，保留了此前的 476 次提交。原有 18 份 Markdown 和 61 份 MDX 的 Git 目录树未变。63 篇进入正式构建，16 份标为草稿，含模板。没有部署、迁移数据或改写线上记录。

## 先看这五处

| 入口 | 推荐操作 | 重点看什么 |
| --- | --- | --- |
| [首页](http://127.0.0.1:4383/) | 切换明暗，翻一组选读，调窄窗口 | 柳岸题图、三栏转单栏、最近更新和分类。九篇选读在首页源文件中按文章 ID 指定 |
| [技术文章](http://127.0.0.1:4383/blog/bayesian-mcmc/) | 切换字号，用目录跳转，Tab 选中宽代码块后按左右键 | 公式、行号、正文宽度、阅读进度和字号记忆 |
| [归档](http://127.0.0.1:4383/blog/archives/) | 按 `/` 搜“抛硬币”，再搜 `C++`、`A*`、`CI/CD` | 正文检索和技术标签精确匹配。浏览列表时切换紧凑模式再翻页 |
| [四季庭院](http://127.0.0.1:4383/world/) | 手动切换时令和昼夜，打开书房或池塘 | 手机可按名称前往八处地点。阅读足迹可暂停或清空，只保存在本机 |
| [画廊](http://127.0.0.1:4383/chores/gallery/) | 打开画作，左右键切换，Esc 返回 | 81 幅原有画作分日景、夜景，先看预览图，点开再载入原图 |

还可检查 [造物录](http://127.0.0.1:4383/chores/making/)、[居士自序](http://127.0.0.1:4383/about/)、[友链](http://127.0.0.1:4383/friend/)、[会客间](http://127.0.0.1:4383/backyard/)、[写作日历](http://127.0.0.1:4383/chores/heatmap/)、[语义花园](http://127.0.0.1:4383/chores/garden/) 和 [旅蚁足迹](http://127.0.0.1:4383/chores/map/)。上面的链接都指向本机。

## 从干净目录复现

使用 Node 22.23.4 和仓库固定的 pnpm 9.15.9。预览静态构建无需配置数据库密钥。开发服务器会显示草稿，验收搜索和发布范围请使用生产构建。

```sh
git clone --branch redesign/atlas https://github.com/ZhouYinLong-lab/my-astro-blog.git
cd my-astro-blog
corepack enable
pnpm install --frozen-lockfile
pnpm check
pnpm build
pnpm verify
pnpm preview --host 127.0.0.1 --port 4383
```

若端口被占用，以命令行实际打印的地址为准。浏览器测试会自行在回环地址选择临时端口，并拦截外部请求。第一次运行前安装对应的 Chromium，或将环境变量 `CHROME_PATH` 指向本机浏览器可执行文件。

```sh
pnpm exec playwright-core install --only-shell chromium
pnpm test:browser
pnpm test:articles
pnpm audit --audit-level=moderate
git diff --exit-code c2249cd HEAD -- src/content/blog
git merge-base --is-ancestor c2249cd HEAD
```

最后两个命令正常时没有输出。原文目录的 Git 树为 `e00cea36e63b42fc6995e56e835c553313f328d6`，可用 `git rev-parse HEAD:src/content/blog` 核对。

## 在其他浏览器上验收

默认使用 Chromium。本地也可以单独安装 Playwright 的 Firefox 与 WebKit，运行相同的操作流程。构建产物可复用。

```sh
pnpm exec playwright-core install firefox webkit
pnpm test:browser --engine=firefox
pnpm test:browser --engine=webkit
pnpm test:articles --engine=firefox
pnpm test:articles --engine=webkit
```

测试先校准 CSS 视口宽度。庭院额外检查 256 像素，覆盖 Windows 上 320 像素窗口放大到 125% 的情形。WebKit 若默认仅允许表单控件进入 Tab 顺序，测试会直接聚焦「跳至正文」，再用 Enter 检查目标。布局偏移断言只在支持相应性能记录的引擎中执行。

## 重做全页截图

在 `pnpm build` 后运行 `pnpm test:visual`。打开 `test-results/pages/index.html`，点击缩略图可查看完整页面。脚本会在 390 × 844 和 1440 × 960 下分别运行浅色、深色检查，生成 22 组、共 88 张截图，并检查索引中的链接、图片解码、实际宽高及窄屏排版。Windows WebKit 使用非整数显示缩放时，截图边界可能多出一个像素。

另可运行 `pnpm test:visual --engine=firefox` 和 `pnpm test:visual --engine=webkit`。它们各自写入 `test-results/pages-firefox/` 和 `test-results/pages-webkit/`，不会覆盖 Chromium 的截图。

截图清单和视口在 `scripts/screenshots.mjs`。脚本打开地图的说明面板，外部 iframe 使用离线占位页。画廊和长文在截图前会加载所有可见的本地图片，因此这组请求量不能用于测量首屏。生成物留在本机，已加入 Git 忽略清单。

## 性能实测

首页采用 Lighthouse 13.9.1 默认移动端模拟，Chromium 159，本机 HTTP 静态服务，未启用传输压缩。每版独立运行三次，取中位数。这里比较的是本分支首页资源优化前后的两个提交。原版 main 仅参与界面截图对照。

| 首页指标 | 优化前 ec6856b | 优化后 8abfbd4 |
| --- | ---: | ---: |
| 首次内容绘制 FCP | 1.7 秒 | 1.1 秒 |
| 最大内容绘制 LCP | 4.1 秒 | 1.6 秒 |
| 累积布局偏移 CLS | 0.002 | 0.002 |
| 总阻塞时间 TBT | 0 毫秒 | 0 毫秒 |
| 总传输量 | 708 KiB | 113 KiB |
| 性能评分 | 86 | 100 |

浏览器按宽度选择柳岸题图，手机首先载入一张选读图，桌面载入三张。关闭脚本后仍能看到九个链接。普通页面不再加载整套 MDX 样式。画廊在 1440 × 960 下的初始资源传输从约 2606 KiB 降至 608 KiB，春日庭院在 390 × 844 下从约 1559 KiB 降至 169 KiB。这两项取自浏览器资源记录，采样在滚动和截图前完成。

另用 Chromium 的 PerformanceObserver 检查脚本慢于正文到达的场景。在 390 × 840 下将脚本延迟 440 毫秒，贝叶斯文章首屏无操作时的布局偏移累计值从 0.222 降到 0.001 以下。该场景覆盖目录默认折叠和工具栏预留位置。浏览器回归测试对首屏偏移设定 0.05 的上限。

[迷宫寻路实验](http://127.0.0.1:4383/blog/smart-agent/) 改为点击后加载。旧版在 390 和 1440 像素宽度下，打开文章就请求 5 个实验文件，响应体合计 38,048,319 字节。新版初读时为 0，点击后启动原有 Godot 实验，也可以在新窗口打开。自动回归用本地占位页测试启动和关闭，避免在 CI 启动图形引擎。另在本地 Chromium 用鼠标验证了 4∶3 画布上的绘墙和设置起点操作。原 Godot 导出包启动时会报告找不到内部图标 res://icon.svg，画布仍可用，未修改实验包。

本地结果不代表线上访客体验。没有采集真实用户 INP、线上第 75 百分位数据或第三方嵌入页内部指标。

## 搜索检查

带符号的技术词会用原始词形复核，忽略英文字母大小写。搜索 [C++](http://127.0.0.1:4383/blog/search/?q=C%2B%2B) 时可以检查技术文章正文中的高亮。正文索引请求失败或等待超过 6 秒，会保留标题、标签和摘要的匹配结果。恢复网络后按「重新检索正文」即可再次搜索，不必刷新页面。

## 庭院的静态后备页面

禁用 JavaScript 或阻止庭院脚本模块时，庭院会显示春日或春夜图和八个可直接使用的导航链接。此时不显示需要脚本的荐文与四时设置。屏幕宽度不超过 768 个 CSS 像素且像素密度不超过 1.5 时，后备图采用 768 像素版本。以禁用脚本的 390 像素视口为例，春日图从 1,201,802 字节降至 149,808 字节，春夜图为 108,532 字节。

## 本地偏好与阅读足迹

同时打开书房和一篇文章，可在书房看到另一标签页的访问记录。暂停记录后，新阅读不会加入列表。清空足迹不会解除暂停。浏览器禁用本地存储时，书房会显示说明，仍能荐文。手动主题、文章字号和列表紧凑模式在当前页照常可用，刷新后可能恢复默认值。

## 打印检查

从深色或浅色主题打开 [五子棋文章](http://127.0.0.1:4383/blog/gomoku-search/)，用浏览器打印预览查看 A4 纵向版式。页边距设为 15 毫米时，正文可用宽度约 680 个 CSS 像素。关闭背景图形后，代码和公式应依然清晰。行号与每行代码同页，长行自动折行。页末保留原文地址。导航、复制按钮和评论区不进入打印稿。

## 验证范围与合并决策

- `pnpm verify` 校验 HTML 站内链接、响应式图片候选地址、本地图片尺寸、替代文本、重复 ID、锚点和 ARIA 引用，再比对文章标题、订阅和分享图。它还会解析 RSS 和站点地图 XML，核对规范网址、结构化数据、分享卡片及旧地址的跳转目标。搜索页、404 和跳转页不列入站点地图。当前构建为 277 个 HTML、896 处本地图片引用和 63 篇发布文章。
- `pnpm test:browser` 覆盖 320、390、768、932 和 1440 像素宽度下的明暗模式。包含无脚本手机导航、手机横屏、目录跳转焦点、搜索与菜单焦点、日历后退、图库按键、地图断网与恢复、四时切换及媒体延迟请求。
- `pnpm test:articles` 使用 360 × 800 扫描 63 篇文章的两种主题，共 126 个样本。自动检查只覆盖 axe 能识别的问题。本地额外使用 Windows 上的 Playwright Firefox 和 WebKit 跑完同一批文章，三个引擎合计 378 个样本。真实读屏软件、苹果设备上的 Safari 和触屏手势仍需单独验收。
- 旧版构建的 276 个 HTML 路径全部保留，新增独立画廊。旧地址 `/project/` 跳转至造物录的实验部分。项目和实验筛选都能通过地址栏分享，禁用脚本后锚点仍能定位首项。
- 旧侧栏和访客统计入口已移除。题图、选读次序、造物录单列项目案例、画廊独立成页是这次改版的编辑选择。合并前可重点确认这些取舍。
- 评论延迟至点击后加载，沿用 Giscus 的 pathname 映射。可以收起再展开，GitHub 讨论区链接始终可用。自动化测试用本地模拟响应检查首次失败、键盘重试、折叠和主题同步。没有发布评论、提交问卷或测试线上写入。人文十问仍需部署环境提供 Supabase 配置，权限由数据库端控制。
- 语义花园和旅蚁足迹使用外部 iframe，侧栏主题与嵌入内容可以不同。跨域页面可能触发 load 事件却没有绘制成功，说明面板内可手动重载。
- CI 运行于 PR 和 main 推送。本分支只做了本地验证。合并进 main 将触发 Pages 部署，普通功能分支推送不会发布。若决定保留各轮提交历史，合并时选用 merge commit。
