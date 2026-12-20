# 别苑四季素材

园林沿用 3:2 鸟瞰构图，建议 1536 × 1024 或等比例更高分辨率。对齐院门、信箱、工坊、书房、回廊、桥、水面与右下的夜鹭。标题、匾额和交互由网页绘制。

将准备好的图放在 `public/world/seasons/`，重新构建即生效。每张图独立选用，缺图时沿用原来的昼夜底图。构建依次识别 webp、avif、jpg、png。

| 时令 | 日景 | 夜景 |
| --- | --- | --- |
| 3 至 5 月 | spring-day.webp | spring-night.webp |
| 6 至 8 月 | summer-day.webp | summer-night.webp |
| 9 至 11 月 | autumn-day.webp | autumn-night.webp |
| 12 至 2 月 | winter-day.webp | winter-night.webp |

自动模式按访客本地时间在 06:00 和 18:00 切换。右上角可手动切换季节与昼夜，选择只保存在当前浏览器，不影响博客主题。

## 在特定日期展示文章

默认会优先显示往年同日发布的文章，其余日期从至少一周前的文章中选取一篇。文章不足一周时从所有有本地封面的公开文章里选取。

需要单独安排时，在 `src/components/world/daily.ts` 的 `occasions` 中写入日期和已有文章的路径。以下仅为写法示例，默认没有启用任何纪念日。

```ts
"2027-09-07": { label: "项目纪念日", href: "/blog/dog-map/" },
"01-19": { label: "旧日雪景", href: "/blog/2025-大雪/" },
```

完整日期只生效一次，月日每年生效。指定文章已移除或没有本地封面时自动跳过。园林不会因发文数量变化。

## 发布与验证

- 书房、工坊与池塘在构建时读取非草稿文章，借景仅收录站内封面。阅读足迹只写入本地存储，可在书房暂停或清空。
- 天气默认为模拟。选择「苏州」后，浏览器向 [Open-Meteo](https://open-meteo.com/en/docs) 查询固定城市的降水状态，不申请定位。请求失败后恢复模拟天气。
- 会客间使用 GitHub 讨论 #46。Pages 工作流在该讨论新增或删除留言时重新构建，只嵌入最新的留言时间。取最近 100 条主留言及各自最新 100 条回复。读取失败不阻碍部署。新访客看到近一周的提示，回访者根据上次进入会客间的时间点灯。
- 正式构建后运行 `python tools/check-world.py`。测试使用 Python Playwright 和 Chromium，已安装 Chrome 的 Windows 环境可以先在 PowerShell 设定 `$env:BROWSER_CHANNEL = "chrome"`。脚本启动临时本机服务，模拟天气和留言，验证三种视口。
