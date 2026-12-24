import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import { readdir, readFile, mkdir, writeFile, rename, unlink } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import { join } from 'node:path';
import { randomUUID } from 'node:crypto';
import { themeLibrary, validateTheme } from './src/theme.js';

const library = fileURLToPath(new URL('./themes', import.meta.url));
const custom = join(library, 'custom');
const isTheme = /^[a-z0-9][a-z0-9-]*\.json$/;

async function loadThemes(kind) {
  const directory = join(library, kind);
  const entries = await readdir(directory);
  return Promise.all(entries.filter(name => isTheme.test(name) &&
    (kind === 'builtin' || name.startsWith('custom-'))).map(async name => {
    const id = name.slice(0, -5);
    try {
      const theme = validateTheme(JSON.parse(await readFile(join(directory, name), 'utf8')));
      return { ...theme, id, custom: kind === 'custom' };
    } catch (error) {
      return { id, error: kind + '/' + name + ' · ' + error.message };
    }
  }));
}

async function themeApi(req, res, next) {
  const path = (req.url ?? '').split('?')[0];
  if (!(path === '/api/themes' || path.startsWith('/api/themes/'))) return next();
  function reply(status, body) {
    res.writeHead(status, { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store' });
    res.end(JSON.stringify(body));
  }

  try {
    await mkdir(custom, { recursive: true });
    if (path === '/api/themes' && req.method === 'GET') {
      const themes = (await Promise.all([loadThemes('builtin'), loadThemes('custom')])).flat();
      return reply(200, themeLibrary(themes));
    }

    const match = path.match(/^\/api\/themes\/(custom-[a-z0-9][a-z0-9-]*)$/);
    if (!match) return reply(404, { error: '没有这个自定义主题' });
    const [, id] = match;
    const builtinFiles = await readdir(join(library, 'builtin'));
    if (builtinFiles.includes(id + '.json')) {
      return reply(409, { error: '内置主题只能另存为自定义主题' });
    }
    const target = join(custom, id + '.json');
    if (req.method === 'DELETE') {
      await unlink(target);
      return reply(200, { id });
    }
    if (req.method !== 'PUT') return reply(405, { error: '不支持这个操作' });

    let body = '';
    for await (const chunk of req.setEncoding('utf8')) body += chunk;
    let theme;
    try {
      theme = validateTheme(JSON.parse(body));
    } catch (error) {
      return reply(400, { error: error.message });
    }
    const temp = join(custom, '.' + randomUUID() + '.tmp');
    await writeFile(temp, JSON.stringify(theme, null, 2) + '\n');
    await rename(temp, target);
    return reply(200, { ...theme, id, custom: true });
  } catch (error) {
    if (error.code === 'ENOENT') return reply(404, { error: '主题文件已被移除' });
    console.error(error);
    return reply(500, { error: '主题文件读写失败' });
  }
}

export default defineConfig(({ mode }) => ({
  build: {
    rolldownOptions: {
      output: {
        codeSplitting: {
          groups: [
            { name: 'editor-grammar', test: /node_modules\/@lezer\//, priority: 1 },
            { name: 'markdown-editor', test: /node_modules\/@codemirror\// },
            { name: 'syntax-highlighting', test: /node_modules\/highlight\.js\// }
          ]
        }
      }
    }
  },
  plugins: [
    react(),
    {
      name: 'local-theme-library',
      configureServer(server) {
        server.middlewares.use(themeApi);
        server.watcher.add(library);
        const refresh = path => {
          if (path.startsWith(library) && path.endsWith('.json')) {
            server.ws.send({ type: 'custom', event: 'themes:changed' });
          }
        };
        for (const event of ['add', 'change', 'unlink']) server.watcher.on(event, refresh);
      },
      configurePreviewServer(server) {
        server.middlewares.use(themeApi);
      },
      async generateBundle() {
        if (mode !== 'cloudflare') return;
        const library = themeLibrary(await loadThemes('builtin'));
        if (library.errors.length) this.error(library.errors.join('\n'));
        this.emitFile({ type: 'asset', fileName: 'builtin-themes.json', source: JSON.stringify(library) });
      }
    }
  ]
}));
