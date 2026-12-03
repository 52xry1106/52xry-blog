import fs from 'fs';
import path from 'path';

const distDir = path.resolve('dist');

console.log('--- 开始 52xry.com 静态产物与功能验证 ---');

if (!fs.existsSync(distDir)) {
  console.error('❌ dist 目录不存在，请先执行 npm run build');
  process.exit(1);
}

const requiredFiles = [
  'index.html',
  '404.html',
  'rss.xml',
  'sitemap-index.xml',
  'posts/index.html',
  'gallery/index.html',
  'about/index.html',
  'tags/index.html',
  'posts/autumn-morning-coffee/index.html',
  'posts/city-dusk-and-thoughts/index.html',
  'posts/weekend-mountains/index.html',
  'posts/rainy-day-reading/index.html',
  'posts/hello-world/index.html',
  'images/posts/coffee-morning.svg',
  'images/posts/city-sunset.svg',
  'images/posts/mountain-travel.svg',
  'images/posts/books-and-tea.svg',
];

let allPassed = true;

for (const file of requiredFiles) {
  const filePath = path.join(distDir, file);
  if (fs.existsSync(filePath)) {
    const stats = fs.statSync(filePath);
    console.log(`✅ [存在] ${file} (${stats.size} 字节)`);
  } else {
    console.error(`❌ [缺失] ${file}`);
    allPassed = false;
  }
}

// 检查首页关键标签和内容
const indexHtml = fs.readFileSync(path.join(distDir, 'index.html'), 'utf8');
const checks = [
  { name: '暗黑模式防闪烁脚本', pass: indexHtml.includes('localStorage.getItem(\'theme\')') },
  { name: 'RSS Link 头部声明', pass: indexHtml.includes('type="application/rss+xml"') },
  { name: '站点标题 52xry', pass: indexHtml.includes('52xry') },
  { name: '相册导航与链接', pass: indexHtml.includes('/gallery') },
  { name: '文章详情链接', pass: indexHtml.includes('/posts/autumn-morning-coffee') },
  { name: '首页最近文章', pass: indexHtml.includes('id="recent-posts"') },
  { name: '全局搜索快捷键与弹窗', pass: indexHtml.includes('search-modal') },
];

console.log('\n--- 核心功能与关键结构检查 ---');
for (const c of checks) {
  if (c.pass) {
    console.log(`✅ [通过] ${c.name}`);
  } else {
    console.error(`❌ [失败] ${c.name}`);
    allPassed = false;
  }
}

// 检查相册与图片灯箱
const galleryHtml = fs.readFileSync(path.join(distDir, 'gallery/index.html'), 'utf8');
const galleryChecks = [
  { name: '生活相册页面展示', pass: galleryHtml.includes('生活相册') },
  { name: '相册图片预览', pass: galleryHtml.includes('id="image-dialog"') },
  { name: '相册照片加载', pass: galleryHtml.includes('/images/posts/city-sunset.svg') },
];

console.log('\n--- 相册与图片功能检查 ---');
for (const c of galleryChecks) {
  if (c.pass) {
    console.log(`✅ [通过] ${c.name}`);
  } else {
    console.error(`❌ [失败] ${c.name}`);
    allPassed = false;
  }
}

// 检查文章阅读页图片灯箱
const postHtml = fs.readFileSync(path.join(distDir, 'posts/rainy-day-reading/index.html'), 'utf8');
const postChecks = [
  { name: '配图说明与指南', pass: postHtml.includes('配图') },
  { name: '文章图片预览', pass: postHtml.includes('id="image-dialog"') },
  { name: '文章内目录', pass: postHtml.includes('class="article-contents"') },
  { name: '阅读进度条', pass: postHtml.includes('class="reading-progress"') },
];

console.log('\n--- 文章阅读页与配图体验检查 ---');
for (const c of postChecks) {
  if (c.pass) {
    console.log(`✅ [通过] ${c.name}`);
  } else {
    console.error(`❌ [失败] ${c.name}`);
    allPassed = false;
  }
}

if (!allPassed) {
  process.exit(1);
}

console.log('\n🎉 52xry.com 所有检查项 100% 通过！完全符合日常记录与多图展示需求。');
