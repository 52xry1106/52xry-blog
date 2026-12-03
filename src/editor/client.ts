import DOMPurify from 'dompurify';
import { marked } from 'marked';
import { get, update } from 'idb-keyval';
import { imageDirectory, MAX_IMAGES, MAX_IMAGE_BYTES, type Article, type ArticleVersion, type AttachedImage } from './article';

interface Draft extends ArticleVersion { images: AttachedImage[]; slug: string; id?: string }

const form = document.querySelector<HTMLFormElement>('#editor-form')!;
const status = document.querySelector('#editor-status')!;
const articles = document.querySelector<HTMLSelectElement>('#editor-articles')!;
const titles: Record<string, string> = JSON.parse(articles.dataset.titles ?? '{}');
const newButton = document.querySelector<HTMLButtonElement>('#editor-new')!;
const publish = document.querySelector<HTMLButtonElement>('#editor-publish')!;
const deleteButton = document.querySelector<HTMLButtonElement>('#editor-delete')!;
const preview = document.querySelector<HTMLButtonElement>('#editor-preview')!;
const rendered = document.querySelector<HTMLElement>('#editor-render')!;
const bodyLabel = document.querySelector<HTMLElement>('#editor-body-label')!;
const picker = document.querySelector<HTMLInputElement>('#editor-file')!;
const fields = ['title', 'description', 'pubDate', 'category', 'tags', 'heroImage', 'body'] as const;
const field = (name: string) => form.elements.namedItem(name) as HTMLInputElement & HTMLTextAreaElement;
const storage = '52xry-editor-drafts';
const selectedKey = '52xry-editor-active';
const mimeExtensions: Record<string, string> = { 'image/jpeg': 'jpg', 'image/png': 'png', 'image/webp': 'webp', 'image/gif': 'gif' };

let active: Draft;
let connected = false;
let busy = false;
let uploadTarget = 'inline';
let saveQueue = Promise.resolve();

function tell(message: string) { status.textContent = message; }

async function api<T>(query = '', options?: RequestInit): Promise<T> {
  const response = await fetch(`/api/editor${query}`, options);
  if (!response.headers.get('content-type')?.includes('application/json')) {
    throw new Error(response.redirected ? '登录已失效，请重新打开编辑器登录。' : '当前只能在本机写草稿，在线发布需要连接正式站点。');
  }
  const data = await response.json();
  if (!response.ok) throw new Error(data.message);
  return data;
}

function blank(): Draft {
  return { path: '', sha: '', images: [], slug: '', id: crypto.randomUUID().slice(0, 8), article: {
    title: '', description: '', pubDate: new Intl.DateTimeFormat('sv-SE', { timeZone: 'Asia/Shanghai' }).format(),
    category: '日常随记', tags: '', heroImage: '', body: '',
  } };
}

function current(): Draft {
  const article = Object.fromEntries(fields.map((name) => [name, field(name).value])) as unknown as Article;
  return { ...active, article, slug: field('slug').value.trim() };
}

function save() {
  active = current();
  const saved = active;
  saveQueue = saveQueue.catch(() => {}).then(() => update<Record<string, Draft>>(storage, (drafts) => ({ ...drafts, [saved.path]: saved })));
  return saveQueue;
}

function autosave() {
  void save().catch(() => tell('浏览器无法保存草稿。请复制正文备份，再关闭页面。'));
}

function show(draft: Draft) {
  active = draft;
  for (const name of fields) field(name).value = draft.article[name];
  field('slug').value = draft.slug;
  field('slug').readOnly = Boolean(draft.path);
  articles.value = draft.path;
  deleteButton.hidden = !draft.path;
  deleteButton.disabled = busy || !connected || !draft.path;
  try { localStorage.setItem(selectedKey, draft.path); } catch {}
  showPreview(false);
}

function lock(locked: boolean) {
  busy = locked;
  publish.disabled = locked || !connected;
  deleteButton.disabled = locked || !connected || !active.path;
  articles.disabled = locked || !connected;
  newButton.disabled = locked;
  for (const element of form.querySelectorAll<HTMLInputElement | HTMLTextAreaElement | HTMLButtonElement>('input, textarea, button')) {
    element.disabled = locked;
  }
}

async function refreshArticles() {
  const { articles: paths } = await api<{ articles: string[] }>();
  articles.replaceChildren(new Option('选择文章', ''));
  for (const path of paths) articles.add(new Option(titles[path] ?? path.replace(/\.mdx?$/, ''), path));
  articles.value = active.path;
  connected = true;
  tell('已连接文章库。');
}

function showPreview(open: boolean) {
  rendered.hidden = !open;
  bodyLabel.hidden = open;
  preview.textContent = open ? '返回写作' : '预览正文';
  preview.setAttribute('aria-expanded', String(open));
  if (!open) return;
  const draft = current();
  const heading = document.createElement('h1');
  heading.textContent = draft.article.title || '未命名文章';
  const summary = document.createElement('p');
  summary.textContent = draft.article.description;
  const body = document.createElement('div');
  body.innerHTML = DOMPurify.sanitize(marked.parse(draft.article.body, { async: false }), { USE_PROFILES: { html: true }, FORBID_TAGS: ['style', 'input', 'form'], FORBID_ATTR: ['style'] });
  if (draft.article.heroImage) {
    const image = document.createElement('img');
    image.alt = '文章封面';
    if (/^\/(?![/\\])[^\s\\]+$|^https:\/\/[^\s\\]+$/u.test(draft.article.heroImage)) image.src = draft.article.heroImage;
    body.prepend(image);
  }
  for (const image of body.querySelectorAll('img')) {
    const source = image.getAttribute('src');
    const attachment = draft.images.find(({ name }) => source === `${imageDirectory}${name}`);
    if (attachment) {
      const mime = Object.keys(mimeExtensions).find((type) => attachment.name.endsWith(`.${mimeExtensions[type]}`));
      image.src = `data:${mime};base64,${attachment.data}`;
    }
  }
  rendered.replaceChildren(heading, summary, body);
}

function insert(before: string, after = '', fallback = '') {
  showPreview(false);
  const body = field('body');
  const start = body.selectionStart;
  const end = body.selectionEnd;
  const selection = body.value.slice(start, end) || fallback;
  body.setRangeText(before + selection + after, start, end, 'end');
  body.focus();
  if (fallback && start === end) body.setSelectionRange(start + before.length, start + before.length + fallback.length);
  autosave();
}

form.addEventListener('input', autosave);
preview.addEventListener('click', () => showPreview(Boolean(rendered.hidden)));

articles.addEventListener('change', async () => {
  const path = articles.value;
  if (!path || busy) return;
  lock(true);
  try {
    await save();
    const drafts = await get<Record<string, Draft>>(storage);
    const remote = await api<ArticleVersion>(`?path=${encodeURIComponent(path)}`);
    const local = drafts?.[path];
    show(local ?? { ...remote, images: [], slug: path.replace(/\.mdx?$/, '') });
    tell(local && local.sha !== remote.sha ? '已恢复本机草稿。线上文章更新过，请先备份草稿，再重新加载线上版本。' : local ? '已恢复本机草稿。' : '已打开文章。');
    if (local && local.sha !== remote.sha) {
      const reload = document.createElement('button');
      reload.type = 'button';
      reload.textContent = '重新加载线上版本';
      reload.addEventListener('click', () => {
        if (!confirm('用线上版本替换这篇文章的本机草稿？')) return;
        show({ ...remote, images: [], slug: path.replace(/\.mdx?$/, '') });
        autosave();
        tell('已打开线上版本。');
      });
      status.append(' ', reload);
    }
  } catch (error) {
    articles.value = active.path;
    tell(error instanceof Error ? error.message : '暂时无法打开文章。');
  } finally { lock(false); }
});

newButton.addEventListener('click', async () => {
  if (busy) return;
  if (!active.path) {
    if (!confirm('清空当前未发布的新文章，开始一篇新文章？')) return;
    show(blank());
    autosave();
  } else {
    lock(true);
    try {
      await save();
      const drafts = await get<Record<string, Draft>>(storage);
      show(drafts?.[''] ?? blank());
      tell(drafts?.[''] ? '已恢复未发布的新文章。' : '可以开始写新文章。');
    } catch { tell('无法保存当前草稿，请先复制正文备份。'); }
    finally { lock(false); }
  }
  field('title').focus();
});

deleteButton.addEventListener('click', async () => {
  if (busy || !connected || !active.path) return;
  const { path, sha } = active;
  const title = titles[path] ?? (field('title').value || path);
  if (!confirm(`删除《${title}》？\n\n网站更新后，原链接将无法打开。这篇文章在当前浏览器中的草稿也会被清除。`)) return;

  lock(true);
  tell('正在删除文章…');
  try {
    await saveQueue.catch(() => {});
    await api(`?path=${encodeURIComponent(path)}`, { method: 'DELETE', headers: { 'If-Match': `"${sha}"` } });
    Array.from(articles.options).find((option) => option.value === path)?.remove();
    delete titles[path];
    show(blank());
    try {
      const drafts = await update<Record<string, Draft>>(storage, (stored) => {
        const remaining = { ...stored };
        delete remaining[path];
        return remaining;
      }).then(() => get<Record<string, Draft>>(storage));
      if (drafts?.['']) show(drafts['']);
      tell('文章已删除。Cloudflare 正在更新博客。');
    } catch { tell('文章已删除，网站正在更新。浏览器里的草稿暂时无法清除。'); }
  } catch (error) {
    tell(error instanceof Error ? error.message : '暂时无法删除文章，请稍后重试。');
  } finally {
    lock(false);
    if (!active.path) articles.focus();
  }
});

form.addEventListener('click', (event) => {
  const button = (event.target as HTMLElement).closest<HTMLButtonElement>('button');
  if (!button) return;
  switch (button.dataset.format) {
    case 'heading': insert('\n\n## ', '\n', '小标题'); break;
    case 'bold': insert('**', '**', '加粗文字'); break;
    case 'quote': insert('\n\n> ', '\n', '引用内容'); break;
    case 'list': insert('\n\n- ', '\n', '列表内容'); break;
  }
  if (button.dataset.upload) {
    uploadTarget = button.dataset.upload;
    picker.click();
  }
});

picker.addEventListener('change', async () => {
  const file = picker.files?.[0];
  picker.value = '';
  if (!file || busy) return;
  const extension = mimeExtensions[file.type];
  if (!extension || file.size > MAX_IMAGE_BYTES || !file.size) {
    tell('请选择 3 MB 以内的 JPG、PNG、WebP 或 GIF 图片。');
    return;
  }
  const draft = current();
  const images = draft.images.filter(({ name }) => draft.article.body.includes(name) || (uploadTarget !== 'cover' && draft.article.heroImage.endsWith(name)));
  if (images.length >= MAX_IMAGES) { tell('每篇草稿一次最多加入 8 张新图片。'); return; }
  const alt = uploadTarget === 'inline' ? prompt('写一句话描述这张图片（可留空）') : '';
  if (alt === null) return;
  lock(true);
  try {
    const data = await new Promise<string>((resolve, reject) => {
      const reader = new FileReader();
      reader.onerror = reject;
      reader.onload = () => resolve(String(reader.result).split(',')[1]);
      reader.readAsDataURL(file);
    });
    const name = `${crypto.randomUUID()}.${extension}`;
    active.images = [...images, { name, data }];
    const source = `${imageDirectory}${name}`;
    if (uploadTarget === 'cover') field('heroImage').value = source;
    else {
      showPreview(false);
      const body = field('body');
      body.setRangeText(`\n\n![${alt.replace(/[\\[\]\r\n]/g, ' ')}](${source})\n\n`, body.selectionEnd, body.selectionEnd, 'end');
    }
    await save();
    tell('图片已加入草稿，发布时会随文章一起上传。');
  } catch { tell('图片保存失败，请重试。'); }
  finally { lock(false); }
});

form.addEventListener('submit', async (event) => {
  event.preventDefault();
  if (busy || !connected) return;
  const draft = current();
  if (!draft.article.body.trim() || !draft.article.title.trim() || !draft.article.description.trim()) {
    tell('请填好标题、摘要和正文。');
    return;
  }
  if (!draft.path && draft.slug && !/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(draft.slug)) {
    tell('链接后缀只能用小写英文字母、数字和连字符，也可以留空。');
    return;
  }
  if (!confirm(`把《${draft.article.title}》发布到 52xry.com？`)) return;
  lock(true);
  tell('正在提交文章和图片…');
  active.id ??= crypto.randomUUID().slice(0, 8);
  const path = draft.path || `${draft.slug || `post-${draft.article.pubDate}-${active.id}`}.md`;
  let submitted = false;
  try {
    await save();
    const remote = await api<ArticleVersion>('', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ path, sha: draft.sha || null, article: draft.article, images: draft.images }) });
    submitted = true;
    titles[remote.path] = remote.article.title;
    await update<Record<string, Draft>>(storage, (drafts) => {
      const remaining = { ...drafts };
      delete remaining[draft.path];
      remaining[remote.path] = { ...remote, images: [], slug: path.replace(/\.mdx?$/, '') };
      return remaining;
    });
    show({ ...remote, images: [], slug: path.replace(/\.mdx?$/, '') });
    await refreshArticles();
    tell('文章已提交。Cloudflare 正在更新博客，通常很快就能看到。');
    const link = document.createElement('a');
    link.className = 'text-link';
    link.href = '/posts/';
    link.textContent = '打开文章列表 ↗';
    status.append(' ', link);
  } catch (error) {
    showPreview(false);
    tell(submitted ? '文章已提交，但暂时无法刷新编辑器。请重新打开页面查看。' : error instanceof Error ? error.message : '发布失败，草稿已保留。');
  } finally { lock(false); }
});

async function initialize() {
  try {
    const drafts = await get<Record<string, Draft>>(storage);
    show(drafts?.[localStorage.getItem(selectedKey) ?? ''] ?? drafts?.[''] ?? blank());
  } catch { show(blank()); }
  form.hidden = false;
  lock(true);
  try { await refreshArticles(); }
  catch (error) { tell(error instanceof Error ? error.message : '暂时无法连接文章库。'); }
  finally { lock(false); }
}

void initialize();
