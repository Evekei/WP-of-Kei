export async function api(path, options = {}) {
  const response = await fetch('/api' + path, {
    ...options,
    headers: { 'X-Portfolio-Local': '1', ...options.headers },
  });
  if (response.status === 204) return;
  const data = await response.json();
  if (!response.ok) {
    const detail = Array.isArray(data.detail)
      ? data.detail.map(item => item.msg).join('；')
      : data.detail;
    throw new Error(detail || '操作失败');
  }
  return data;
}

export function saveOptions(method, data) {
  return { method, headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(data) };
}

export function projectOrder(a, b) {
  return a.sortOrder - b.sortOrder || a.title.localeCompare(b.title, 'zh-Hans');
}

export function coverUrl(project, base) {
  return project.files.find(file => file.kind === 'cover')?.url || (project.cover && base + project.cover);
}
