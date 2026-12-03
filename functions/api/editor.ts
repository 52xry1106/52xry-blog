import type { PagesFunction, Response as PagesResponse } from '@cloudflare/workers-types';
import { createRemoteJWKSet, jwtVerify } from 'jose';
import { articlePath, imageDirectory, MAX_IMAGE_BYTES, MAX_IMAGES, postsDirectory, readArticle, writeArticle, type Article } from '../../src/editor/article';
import { EditorError, github } from '../../src/editor/github';

interface Env {
  EDITOR_GITHUB_TOKEN?: string;
  EDITOR_ACCESS_ISSUER?: string;
  EDITOR_ACCESS_AUDIENCE?: string;
  EDITOR_EMAIL?: string;
}

const keysByIssuer = new Map<string, ReturnType<typeof createRemoteJWKSet>>();
const responseHeaders = { 'Cache-Control': 'private, no-store', 'X-Robots-Tag': 'noindex' };

function json(data: unknown, status = 200) {
  return Response.json(data, { status, headers: responseHeaders }) as unknown as PagesResponse;
}

async function authorize(request: Request, env: Env) {
  const issuer = env.EDITOR_ACCESS_ISSUER?.replace(/\/$/, '');
  const audience = env.EDITOR_ACCESS_AUDIENCE?.trim();
  const email = env.EDITOR_EMAIL?.trim().toLowerCase();
  if (!issuer || !/^https:\/\/[a-z\d-]+\.cloudflareaccess\.com$/.test(issuer) || !audience || !email || !env.EDITOR_GITHUB_TOKEN) {
    throw new EditorError(503, '在线发布尚未配置。你仍然可以在本机写作并保存草稿。');
  }
  const token = request.headers.get('Cf-Access-Jwt-Assertion');
  if (!token) throw new EditorError(401, '请从正式网址重新打开编辑器并登录。');
  let keys = keysByIssuer.get(issuer);
  if (!keys) {
    keys = createRemoteJWKSet(new URL('/cdn-cgi/access/certs', issuer));
    keysByIssuer.set(issuer, keys);
  }
  const { payload } = await jwtVerify(token, keys, { issuer, audience, algorithms: ['RS256'], requiredClaims: ['exp'] })
    .catch(() => { throw new EditorError(401, '登录已失效，请重新打开编辑器登录。'); });
  if (typeof payload.email !== 'string' || payload.email.toLowerCase() !== email) {
    throw new EditorError(403, '这个账号没有编辑权限。');
  }
  return env.EDITOR_GITHUB_TOKEN;
}

function validPath(path: unknown): path is string {
  return typeof path === 'string' && path.length <= 240 && articlePath.test(path) &&
    path.split('/').every((part) => part !== '.' && part !== '..' && !part.startsWith('.'));
}

function validateArticle(value: unknown): Article {
  if (!value || typeof value !== 'object') throw new EditorError(400, '缺少文章内容。');
  const article = {} as Article;
  const limits = { title: 180, description: 600, pubDate: 10, category: 60, tags: 400, heroImage: 500, body: 250000 };
  for (const [key, limit] of Object.entries(limits) as Array<[keyof Article, number]>) {
    const text = (value as Record<string, unknown>)[key];
    if (typeof text !== 'string' || text.length > limit) throw new EditorError(400, '有文章内容缺失或超出长度限制。');
    article[key] = key === 'body' ? text : text.trim();
  }
  const date = new Date(article.pubDate);
  if (!article.title || !article.description || !article.body.trim() || !/^\d{4}-\d{2}-\d{2}$/.test(article.pubDate) ||
    Number.isNaN(date.getTime()) || date.toISOString().slice(0, 10) !== article.pubDate) {
    throw new EditorError(400, '请填好标题、摘要、有效的日期和正文。');
  }
  if (article.heroImage && !/^\/(?![/\\])[^\s\\]+$|^https:\/\/[^\s\\]+$/u.test(article.heroImage)) {
    throw new EditorError(400, '封面请使用上传图片、站内图片路径或 HTTPS 地址。');
  }
  if ([article.category, ...article.tags.split(/[，,\n]/)].some((tag) => /[/\\]/.test(tag) || /^\.{1,2}$/.test(tag.trim()))) {
    throw new EditorError(400, '分类和标签里请不要使用斜杠，也不要单独使用点号。');
  }
  return article;
}

export const onRequest: PagesFunction<Env> = async (context) => {
  try {
    const request = context.request as unknown as Request;
    const url = new URL(request.url);
    if (!['GET', 'POST', 'DELETE'].includes(request.method)) throw new EditorError(405, '不支持此操作。');
    if ((request.method !== 'GET' && request.headers.get('origin') !== url.origin) ||
      (request.method === 'POST' && request.headers.get('content-type')?.split(';')[0] !== 'application/json')) {
      throw new EditorError(403, '请从编辑器页面提交。');
    }
    const api = github(await authorize(request, context.env));
    if (request.method === 'DELETE') {
      const path = url.searchParams.get('path');
      const version = request.headers.get('If-Match');
      if (!validPath(path) || !version || !/^"[a-f0-9]{40}"$/.test(version)) {
        throw new EditorError(400, '缺少有效的文章文件名或版本。');
      }
      const { commit, files } = await api.snapshot();
      const file = `${postsDirectory}${path}`;
      const sha = files.get(file);
      if (sha && version !== `"${sha}"`) {
        throw new EditorError(409, '这篇文章已有新版本。请从文章列表重新打开后再删除。');
      }
      if (sha) await api.remove(commit, file);
      return json({ deleted: true });
    }
    if (request.method === 'GET') {
      const { files } = await api.snapshot();
      const path = url.searchParams.get('path');
      if (path === null) {
        const articles = [...files.keys()].filter((name) => name.startsWith(postsDirectory))
          .map((name) => name.slice(postsDirectory.length)).filter(validPath).sort();
        return json({ articles });
      }
      if (!validPath(path)) throw new EditorError(400, '文章文件名不正确。');
      const sha = files.get(`${postsDirectory}${path}`);
      if (!sha) throw new EditorError(404, '这篇文章已不存在。');
      return json({ path, sha, article: readArticle(await api.read(sha)).article });
    }

    const maxRequest = Math.ceil(MAX_IMAGE_BYTES / 3) * 4 * MAX_IMAGES + 1_600_000;
    if (Number(request.headers.get('content-length')) > maxRequest) throw new EditorError(413, '这次上传的文件太大。');
    const reader = request.body?.getReader();
    if (!reader) throw new EditorError(400, '没有收到文章内容。');
    const decoder = new TextDecoder();
    let size = 0;
    let text = '';
    for (;;) {
      const { value, done } = await reader.read();
      if (done) break;
      size += value.byteLength;
      if (size > maxRequest) {
        await reader.cancel();
        throw new EditorError(413, '这次上传的文件太大。');
      }
      text += decoder.decode(value, { stream: true });
    }
    let input;
    try { input = JSON.parse(text + decoder.decode()); }
    catch { throw new EditorError(400, '提交格式有误，请重试。'); }
    if (!input || !validPath(input.path) || (input.sha !== null && !/^[a-f0-9]{40}$/.test(input.sha)) ||
      (input.sha === null && !/^[a-z0-9]+(?:-[a-z0-9]+)*\.md$/.test(input.path))) {
      throw new EditorError(400, '文章文件名不正确。');
    }
    const article = validateArticle(input.article);
    const { commit, files } = await api.snapshot();
    const path = `${postsDirectory}${input.path}`;
    const currentSha = files.get(path) ?? null;
    if (currentSha !== input.sha) throw new EditorError(409, '这篇文章已被更新，或链接已被占用。请先复制当前修改，再重新打开文章。');
    if (currentSha === null && files.has(path.replace(/\.md$/, '.mdx'))) throw new EditorError(409, '这个文章链接已被占用。');
    if (!Array.isArray(input.images) || input.images.length > MAX_IMAGES) throw new EditorError(400, '一次最多上传 8 张图片。');
    const used = new Set<string>();
    const images = input.images.map((image: { name?: unknown; data?: unknown } | null) => {
      const { name, data } = image ?? {};
      if (typeof name !== 'string' || !/^[a-f0-9-]{36}\.(?:jpg|png|gif|webp)$/.test(name) || typeof data !== 'string' ||
        data.length > Math.ceil(MAX_IMAGE_BYTES / 3) * 4 || data.length % 4 !== 0 || !/^[A-Za-z0-9+/]+={0,2}$/.test(data)) {
        throw new EditorError(400, '图片格式无效或超过 3 MB。');
      }
      const prefix = atob(data.slice(0, 16));
      const valid = name.endsWith('.jpg') ? prefix.startsWith('\xff\xd8\xff') :
        name.endsWith('.png') ? prefix.startsWith('\x89PNG\r\n\x1a\n') :
        name.endsWith('.gif') ? /^GIF8[79]a/.test(prefix) : prefix.startsWith('RIFF') && prefix.slice(8, 12) === 'WEBP';
      const publicPath = `${imageDirectory}${name}`;
      if (!valid || used.has(name) || files.has(`public${publicPath}`)) throw new EditorError(400, '图片无效或文件名重复。');
      used.add(name);
      return { path: `public${publicPath}`, data, publicPath };
    }).filter(({ publicPath }: { publicPath: string }) => article.heroImage === publicPath || article.body.includes(publicPath));
    const original = currentSha ? await api.read(currentSha) : undefined;
    const source = writeArticle(article, original);
    const sha = await api.publish(commit, { path, content: source }, images);
    return json({ path: input.path, sha, article: readArticle(source).article });
  } catch (error) {
    const status = error instanceof EditorError ? error.status : 502;
    const message = error instanceof EditorError ? error.message : '暂时无法完成请求，草稿会保留。请稍后重试。';
    return json({ message }, status);
  }
};
