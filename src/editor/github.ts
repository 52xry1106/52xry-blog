const repository = '52xry1106/52xry-blog';
const branch = 'main';

export class EditorError extends Error {
  constructor(public status: number, message: string) { super(message); }
}

export interface TreeEntry { path: string; type: string; sha: string }
interface Tree { sha: string; tree: TreeEntry[]; truncated: boolean }
interface Ref { object: { sha: string } }
interface Commit { sha: string; tree: { sha: string } }
interface TreeChange { path: string; mode: '100644'; type: 'blob'; sha: string | null }

export function github(token: string) {
  async function request<T>(path: string, method = 'GET', body?: unknown, conflict = false): Promise<T> {
    const response = await fetch(`https://api.github.com/repos/${repository}${path}`, {
      method,
      headers: {
        Accept: 'application/vnd.github+json',
        'Content-Type': 'application/json',
        Authorization: `Bearer ${token}`,
        'X-GitHub-Api-Version': '2022-11-28',
        'User-Agent': '52xry-editor',
      },
      body: body === undefined ? undefined : JSON.stringify(body),
      signal: AbortSignal.timeout(15000),
    });
    if (response.ok) return response.json();
    if (conflict && [409, 422].includes(response.status)) {
      throw new EditorError(409, '刚刚有其他更新。请从文章列表重新打开文章后再试。');
    }
    if ([401, 403, 404].includes(response.status)) {
      throw new EditorError(503, '无法访问文章仓库，请检查编辑器的 GitHub 授权。');
    }
    throw new EditorError(502, '文章仓库暂时无法完成请求，请稍后重试。');
  }

  async function snapshot() {
    const ref = await request<Ref>(`/git/ref/heads/${branch}`);
    const commit = await request<Commit>(`/git/commits/${ref.object.sha}`);
    const tree = await request<Tree>(`/git/trees/${commit.tree.sha}?recursive=1`);
    if (tree.truncated) throw new EditorError(503, '文章仓库的文件列表太大，暂时无法读取。');
    return { commit, files: new Map(tree.tree.filter(({ type }) => type === 'blob').map((file) => [file.path, file.sha])) };
  }

  async function read(sha: string) {
    const blob = await request<{ content: string; encoding: string }>(`/git/blobs/${sha}`);
    const bytes = Uint8Array.from(atob(blob.content), (character) => character.charCodeAt(0));
    return new TextDecoder().decode(bytes);
  }

  async function commitChanges(parent: Commit, changes: TreeChange[], message: string) {
    const tree = await request<Tree>('/git/trees', 'POST', {
      base_tree: parent.tree.sha,
      tree: changes,
    });
    const commit = await request<Commit>('/git/commits', 'POST', {
      message,
      tree: tree.sha,
      parents: [parent.sha],
    });
    await request(`/git/refs/heads/${branch}`, 'PATCH', { sha: commit.sha, force: false }, true);
  }

  async function publish(parent: Commit, file: { path: string; content: string }, images: Array<{ path: string; data: string }>) {
    const changes: TreeChange[] = [];
    for (const image of images) {
      const { sha } = await request<{ sha: string }>('/git/blobs', 'POST', { content: image.data, encoding: 'base64' });
      changes.push({ path: image.path, mode: '100644', type: 'blob', sha });
    }
    const { sha } = await request<{ sha: string }>('/git/blobs', 'POST', { content: file.content, encoding: 'utf-8' });
    changes.push({ path: file.path, mode: '100644', type: 'blob', sha });
    await commitChanges(parent, changes, `更新博客文章 ${file.path.split('/').pop()}`);
    return sha;
  }

  async function remove(parent: Commit, path: string) {
    await commitChanges(parent, [{ path, sha: null, mode: '100644', type: 'blob' }], `删除博客文章 ${path.split('/').pop()}`);
  }

  return { snapshot, read, publish, remove };
}
