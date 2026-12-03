# 52xry 个人生活随笔博客 (52xry.com)

## 网页编辑器

本地启动项目后打开 `/editor/`，可以写作、插图和预览。草稿保存在当前浏览器。正式站的发布按钮会把文章和本次使用的图片作为同一次提交写入 GitHub，随后由 Cloudflare Pages 自动部署。

正式启用时，在 Cloudflare Access 为 `52xry.com/editor`、`52xry.com/editor/*` 和 `52xry.com/api/editor` 添加同一个自托管应用，只允许博主邮箱登录。在 Cloudflare Pages 的 `52xry-blog` 生产环境配置以下值，再重新部署。

| 名称 | 用途 |
| --- | --- |
| `EDITOR_ACCESS_ISSUER` | Access 团队地址，例如 `https://your-team.cloudflareaccess.com` |
| `EDITOR_ACCESS_AUDIENCE` | 同一个 Access 应用的 AUD 标签 |
| `EDITOR_EMAIL` | 唯一允许使用编辑接口的登录邮箱 |
| `EDITOR_GITHUB_TOKEN` | 以密钥形式保存。使用只对 `52xry1106/52xry-blog` 开放、具有 Contents 读写权限的细粒度令牌 |

配置完成后，用允许的邮箱打开 `https://52xry.com/editor/`。发布前先确认文章列表正常加载，再用一篇准备公开的文章验证从编辑器到正式站的流程。

基于 **Astro 5 + Tailwind CSS v4** 构建的极简典雅个人生活记录博客。深度对标经典独立博客（如 *sinyalee.com/blog*）的报刊式单列排版，专注于日常琐细、随笔感悟、光影瞬间与思考记录，原生支持图片插入与全屏高清灯箱放大。

---

## 🌟 核心特色与板块

- 📰 **居中报刊式版式**：居中品牌展示与典雅横向导航栏，舒适的文字行距与衬线标题排版。
- 📝 **日常随笔单列流**：分类徽章、记录日期、精选封面图与摘要导读，还原最纯粹的独立博文阅读体验。
- 📸 **深度图片支持与生活相册**：
  - 支持给文章设置专属封面（`heroImage`）。
  - 支持正文通过标准 Markdown 插入日常照片。
  - **全屏图片灯箱 (Lightbox)**：点击文章或相册中的任意图片即可全屏放大预览。
  - **生活相册专属页 (`/gallery`)**：记录生活微小切片与拍摄地点。
- 🌓 **暗黑/明亮双主题**：首屏防闪烁（Zero-flash），支持本地存储持久化与系统偏好响应。
- 🔍 **全局实时搜索**：快捷键 `Cmd+K` / `Ctrl+K`，毫秒级实时筛选文章。
- 📡 **RSS 订阅与自动 Sitemap**：标准 RSS 2.0 输出在 `/rss.xml`，搜索引擎站点地图在 `/sitemap-index.xml`。

---

## 📸 如何在日常记录中添加图片？

1. **放置图片**：将您的生活抓拍、手机随手拍照片放入项目中的：
   ```text
   public/images/posts/
   ```
2. **正文中插入图片**：在任意 Markdown 文章中书写：
   ```markdown
   ![照片描述，如：清晨的窗台](/images/posts/morning.jpg)
   ```
3. **设置文章封面（可选）**：在文章开头的头部元数据（Frontmatter）中加入：
   ```yaml
   ---
   title: "今天的日记"
   pubDate: 2026-09-10
   heroImage: "/images/posts/morning.jpg"
   ---
   ```

---

## 🚀 本地开发与管理命令

```bash
# 启动本地开发热重载服务
npm run dev

# 编译打包纯静态产物
npm run build

# 运行自动化完整性测试
node scripts/verify.js

# 本地模拟生产环境预览
node scripts/serve.js
```

---

## ☁️ GitHub 提交与 Cloudflare Pages 自动部署

本项目已为您完成 Git 初始化并提交到了 `main` 分支。

### 1. 推送到您的 GitHub

```bash
git remote add origin https://github.com/YOUR_GITHUB_USERNAME/personal-blog.git
git push -u origin main
```

### 2. 在 Cloudflare Pages 中连接仓库

1. 登录 [Cloudflare 控制台](https://dash.cloudflare.com/) ➔ 点击 **Workers 和 Pages (Workers & Pages)**。
2. 点击 **创建 (Create application)** ➔ **Pages** ➔ **连接到 Git (Connect to Git)**。
3. 选择您刚才推送的 GitHub 仓库，填写参数：
   - **框架预设**：选择 `Astro`
   - **构建命令**：`npm run build`
   - **构建输出目录**：`dist`
   - **环境变量**：添加 `NODE_VERSION = 22`
4. 点击 **保存并部署 (Save and Deploy)**。

### 3. 绑定域名 `52xry.com`

- 在 Pages 项目页面点击 **Custom domains (自定义域)** ➔ **Set up a custom domain**。
- 输入 `52xry.com`（以及 `www.52xry.com`），Cloudflare 将自动配置 DNS 解析并签发免费 SSL 证书。
