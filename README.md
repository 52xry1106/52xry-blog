# 个人博客系统 (Personal Blog on Cloudflare Pages)

基于 **Astro 5 + Tailwind CSS v4** 构建的现代化、极速、极简美学个人博客。默认零 JavaScript 运行时，完美契合 Cloudflare 全球边缘网络，支持暗黑模式、全局实时搜索、文章目录导航、RSS 订阅与自动 Sitemap。

---

## 🌟 核心板块与特性

- **首页 (Home)**：个人形象展示、Slogan、精选博文、最新发布、开源项目卡片与关注领域标签。
- **文章板块 (Blog)**：
  - 文章列表页：按分类与标签筛选，支持阅读时间预估。
  - 文章详情页：优雅的排版、右侧文章目录（TOC）、代码块语法高亮、顶部阅读进度条、上一篇/下一篇跳转、读者交流区。
- **开源项目 (Projects)**：分门别类展示个人作品、技术栈标签、GitHub 与在线演示链接。
- **关于我 (About)**：个人简介、成长与职业轨迹时间轴（Career Timeline）、技能树矩阵、我的日常生产力软硬件装备（Uses & Setup）。
- **标签索引 (Tags)**：全站标签聚合云与统计。
- **全局功能**：
  - 🌓 **暗黑/明亮双主题**：首屏防闪烁，支持持久化记忆与系统偏好自动响应。
  - 🔍 **全局快捷搜索**：支持快捷键 `Cmd+K` / `Ctrl+K`，毫秒级实时筛选匹配文章。
  - 📡 **RSS 订阅与 SEO Sitemap**：自动生成 `/rss.xml` 与 `/sitemap-index.xml`。

---

## 🚀 本地开发与管理

```bash
# 启动本地开发服务 (支持热重载)
npm run dev

# 编译打包静态产物
npm run build

# 本地完整性验证
node scripts/verify.js

# 启动本地生产预览
npm run preview
# 或运行我们准备的高性能静态服务
node scripts/serve.js
```

### 如何修改站点信息与博主昵称？
编辑 [`src/config.ts`](src/config.ts)，修改 `title`, `author`, `bio`, `siteUrl`, `socials` 等字段即可，全站自动同步。

### 如何发布一篇新文章？
在 [`src/content/posts/`](src/content/posts/) 目录下创建一个新的 `.md` 文件，例如 `my-new-post.md`：

```markdown
---
title: "我的新文章标题"
description: "文章的简短摘要或前导语"
pubDate: 2026-09-10
category: "技术"
tags: ["Web开发", "思考"]
featured: true
draft: false
---

正文内容...
```

---

## ☁️ Cloudflare Pages 部署与设置指南

### 方式一：连接 GitHub 仓库自动部署（强烈推荐，全自动 CI/CD）

1. 将当前项目推送到您的 GitHub 个人私有或公开仓库。
2. 登录 [Cloudflare 控制台](https://dash.cloudflare.com/)，在左侧菜单点击 **Workers 和 Pages (Workers & Pages)**。
3. 点击 **创建 (Create application)** -> 选择 **Pages** -> 点击 **连接到 Git (Connect to Git)**。
4. 授权并选中您的博客仓库，配置构建设置：
   - **框架预设 (Framework preset)**：选择 `Astro`
   - **构建命令 (Build command)**：`npm run build`
   - **构建输出目录 (Build output directory)**：`dist`
   - **Node.js 版本 (环境变量)**：在“环境变量 (Environment variables)”中添加 `NODE_VERSION = 22`
5. 点击 **保存并部署 (Save and Deploy)**。此后只要在本地通过 Git 提交新文章，Cloudflare 会在全球边缘自动构建并更新发布！

### 方式二：使用 Cloudflare Wrangler 命令行直接发布

在本地终端运行：
```bash
# 首次使用需登录 Cloudflare 账号
npx wrangler login

# 部署构建产物
npx wrangler pages deploy dist --project-name=personal-blog
```

---

## 🛡️ Cloudflare 后台关键优化与安全选项建议

在 Cloudflare 绑定自定义域名后，建议进入域名的控制面板完成以下关键设置：

1. **自定义域名绑定 (Custom Domains)**：
   - 在 Pages 项目详情中，点击 **Custom domains (自定义域)** -> **Set up a custom domain**。
   - 输入您在 Cloudflare 托管的域名（如 `blog.yourdomain.com` 或 `yourdomain.com`）。
   - Cloudflare 会自动添加 CNAME 记录并秒级下发全球专用 SSL/TLS 证书。
2. **SSL/TLS 加密模式**：
   - 路径：`SSL/TLS` -> `Overview (概述)`。
   - 建议选择：**Full (Strict) 完全(严格)**。
3. **强制启用 HTTPS (Always Use HTTPS)**：
   - 路径：`SSL/TLS` -> `Edge Certificates (边缘证书)`。
   - 开启：**Always Use HTTPS** 与 **Automatic HTTPS Rewrites**。
4. **性能与速度优化 (Speed & Optimization)**：
   - 路径：`Speed` -> `Optimization`。
   - 建议开启：**Auto Minify**（勾选 HTML, CSS, JS）和 **Brotli 压缩**。
   - 开启：**Early Hints**（提前向浏览器推送关键 CSS/字体资源）。
5. **安全性 (Security)**：
   - 路径：`Security` -> `WAF` -> `Bot Fight Mode`。
   - 开启 **Bot Fight Mode**，有效阻挡恶意爬虫扫描与垃圾探测。
