import { get, update } from 'idb-keyval';
import { themeLibrary, validateTheme } from './theme.js';

const hosted = import.meta.env.MODE === 'cloudflare';
const browserThemes = 'wenjian.custom-themes';

async function request(path, options) {
  const response = await fetch(path, options);
  const value = await response.json();
  if (!response.ok) throw new Error(value.error || '主题读取失败');
  return value;
}

export async function listThemes() {
  if (!hosted) return request('/api/themes');
  const [library, custom] = await Promise.all([
    request('/builtin-themes.json'),
    get(browserThemes)
  ]);
  return themeLibrary([...library.themes, ...(custom ?? [])]);
}

export async function putTheme(id, value) {
  if (!hosted) return request('/api/themes/' + id, {
    method: 'PUT',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(value)
  });
  const saved = { ...validateTheme(value), id, custom: true };
  await update(browserThemes, (themes = []) => [...themes.filter(theme => theme.id !== id), saved]);
  return saved;
}

export async function deleteTheme(id) {
  if (!hosted) return request('/api/themes/' + id, { method: 'DELETE' });
  await update(browserThemes, (themes = []) => themes.filter(theme => theme.id !== id));
}
