import { parseDocument, isMap, type Document } from 'yaml';

export const MAX_IMAGE_BYTES = 3 * 1024 * 1024;
export const MAX_IMAGES = 8;
export const articlePath = /^(?:[\p{L}\p{M}\p{N}_. -]+\/)*[\p{L}\p{M}\p{N}_. -]+\.mdx?$/u;
export const postsDirectory = 'src/content/posts/';
export const imageDirectory = '/images/posts/editor/';

export interface Article {
  title: string;
  description: string;
  pubDate: string;
  category: string;
  tags: string;
  heroImage: string;
  body: string;
}

export interface ArticleVersion {
  path: string;
  sha: string;
  article: Article;
}

export interface AttachedImage {
  name: string;
  data: string;
}

export function readArticle(source: string): { document: Document; article: Article } {
  const parts = /^\uFEFF?---[^\S\r\n]*\r?\n([\s\S]*?)^---[^\S\r\n]*(?:\r?\n|$)([\s\S]*)/m.exec(source);
  if (!parts || parts.index !== 0) throw new Error('文章缺少开头的标题和日期信息。');
  const document = parseDocument(parts[1]);
  if (document.errors.length) throw new Error('文章开头的信息格式有误。');
  const data = document.toJS({ maxAliasCount: 20 });
  if (!data || typeof data !== 'object' || Array.isArray(data)) throw new Error('文章开头的信息格式有误。');
  return {
    document,
    article: {
      title: String(data.title ?? ''),
      description: String(data.description ?? ''),
      pubDate: String(data.pubDate ?? '').slice(0, 10),
      category: String(data.category ?? ''),
      tags: Array.isArray(data.tags) ? data.tags.join('，') : '',
      heroImage: String(data.heroImage ?? ''),
      body: parts[2].replace(/^\r?\n/, ''),
    },
  };
}

export function writeArticle(article: Article, oldSource?: string) {
  const previous = oldSource ? readArticle(oldSource) : undefined;
  const document = previous?.document ?? parseDocument('{}');
  if (!previous && isMap(document.contents)) document.contents.flow = false;
  for (const key of ['title', 'description', 'pubDate', 'category', 'heroImage'] as const) {
    if (previous?.article[key] === article[key]) continue;
    if (article[key]) document.set(key, article[key]);
    else document.delete(key);
  }
  if (previous?.article.tags !== article.tags) {
    document.set('tags', [...new Set(article.tags.split(/[，,\n]/).map((tag) => tag.trim()).filter(Boolean))]);
  }
  document.set('draft', false);
  return `---\n${document.toString({ lineWidth: 0 })}---\n\n${article.body.trimEnd()}\n`;
}
