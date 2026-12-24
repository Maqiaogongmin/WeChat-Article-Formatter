import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { createRoot } from 'react-dom/client';
import {
  Bold, Check, ChevronDown, Copy, FilePlus2, Heading2, History, Image, Italic,
  Link, Monitor, Moon, SlidersHorizontal, Smartphone, Star, Sun, Trash2, Upload, X
} from 'lucide-react';
import { Editor, insertText } from './Editor.jsx';
import { ThemeDialog } from './ThemeDialog.jsx';
import { copyArticle, copyForX, darkPreviewHtml, imageMarkdown, isGif, matchLocalImages, renderArticle, richTextToMarkdown } from './article.js';
import { storeImages } from './images.js';
import sample from './sample.js';
import './style.css';

const defaultTheme = 'wechat-default';
const emptyTheme = { id: defaultTheme, name: '默认主题', swatch: '#245b49', styles: {} };
const storageKey = 'wenjian.workspace';
const tabs = { all: '全部', favorites: '收藏', custom: '我的' };
const skillLocation = 'https://github.com/Maqiaogongmin/WeChat-Article-Formatter/tree/main/.agents/skills/wenjian-theme-manager';
const initialLibrary = { themes: [], errors: [] };
const visibleRows = 8;
const minSplit = 35;
const maxSplit = 70;

function readView() {
  const params = new URLSearchParams(window.location.search);
  const tab = params.get('themes');
  return {
    themes: Object.hasOwn(tabs, tab) ? tab : 'all',
    preview: params.get('preview') === 'phone' ? 'phone' : 'desktop',
    darkPreview: params.get('appearance') === 'dark',
    pane: params.get('pane') === 'preview' ? 'preview' : 'source',
    themeOpen: params.get('panel') === 'themes'
  };
}

function titleOf(text) {
  const lines = text.split('\n').map(line => line.trim()).filter(Boolean);
  const title = lines.find(line => /^#\s/.test(line))
    || lines.find(line => !line.startsWith('!['));
  return title?.replace(/^#+\s*/, '').slice(0, 60) || '未命名文章';
}

function readWorkspace() {
  try {
    return JSON.parse(localStorage.getItem(storageKey)) || {};
  } catch {
    return {};
  }
}

function makeDraft(text = '', theme = defaultTheme, demo = false) {
  return { id: crypto.randomUUID(), text, theme, demo, updated: Date.now() };
}

async function themeRequest(path = '', options) {
  const response = await fetch('/api/themes' + path, options);
  const value = await response.json();
  if (!response.ok) throw new Error(value.error || '主题读取失败');
  return value;
}

function App() {
  const [stored] = useState(readWorkspace);
  const [draft, setDraft] = useState(() => stored.draft || makeDraft(sample, defaultTheme, true));
  const [articles, setArticles] = useState(() => stored.articles || []);
  const [favorites, setFavorites] = useState(() => stored.favorites || []);
  const [loadedLibrary, setLibrary] = useState(null);
  const [split, setSplit] = useState(43);
  const [{ themes: tab, preview: view, pane: mobilePane, themeOpen, darkPreview }, setViewOptions] = useState(readView);
  const [themeLimit, setThemeLimit] = useState(visibleRows);
  const [historyLimit, setHistoryLimit] = useState(visibleRows);
  const [historyOpen, setHistoryOpen] = useState(false);
  const [deleteArticleId, setDeleteArticleId] = useState(null);
  const [studio, setStudio] = useState(null);
  const [rendered, setRendered] = useState(null);
  const [openingText, setOpeningText] = useState(draft.text);
  const [notice, setNotice] = useState(null);
  const [copying, setCopying] = useState(false);
  const [includeGif, setIncludeGif] = useState(true);
  const [saveFailed, setSaveFailed] = useState(false);
  const [dragging, setDragging] = useState(false);
  const editor = useRef(null);
  const mdInput = useRef(null);
  const imageInput = useRef(null);
  const toastTimer = useRef(null);
  const historyDialog = useRef(null);
  const library = loadedLibrary ?? initialLibrary;
  const choosingTheme = themeOpen && !studio;

  function updateView(options) {
    const url = new URL(window.location.href);
    for (const [key, value] of Object.entries(options)) {
      if (value === null) url.searchParams.delete(key);
      else url.searchParams.set(key, value);
    }
    window.history.replaceState(null, '', url);
    setViewOptions(readView());
  }

  function resizePanels(value) {
    setSplit(Math.min(maxSplit, Math.max(minSplit, value)));
  }

  const announce = useCallback((message, error = false) => {
    clearTimeout(toastTimer.current);
    setNotice({ message, error });
    toastTimer.current = setTimeout(() => setNotice(null), error ? 5500 : 2900);
  }, []);

  const refreshThemes = useCallback(async () => {
    try {
      setLibrary(await themeRequest());
    } catch {
      setLibrary(previous => previous ?? initialLibrary);
      announce('主题库连接失败，请检查本地服务', true);
    }
  }, [announce]);

  useEffect(() => {
    refreshThemes();
    window.addEventListener('focus', refreshThemes);
    const hot = import.meta.hot;
    hot?.on('themes:changed', refreshThemes);
    return () => {
      window.removeEventListener('focus', refreshThemes);
      hot?.off('themes:changed', refreshThemes);
    };
  }, [refreshThemes]);

  useEffect(() => {
    const restoreView = () => setViewOptions(readView());
    window.addEventListener('popstate', restoreView);
    return () => window.removeEventListener('popstate', restoreView);
  }, []);

  useEffect(() => {
    try {
      localStorage.setItem(storageKey, JSON.stringify({ draft, articles, favorites }));
      setSaveFailed(false);
    } catch {
      setSaveFailed(true);
    }
  }, [draft, articles, favorites]);

  useEffect(() => {
    if (historyOpen) historyDialog.current?.showModal();
  }, [historyOpen]);

  const current = library.themes.find(theme => theme.id === draft.theme)
    || library.themes.find(theme => theme.id === defaultTheme) || emptyTheme;
  const active = studio?.draft ?? current;
  useEffect(() => {
    let canceled = false;
    renderArticle(draft.text, active).then(result => {
      if (!canceled) setRendered({ ...result, html: result.article.outerHTML, text: draft.text, theme: active });
    }).catch(() => {
      if (!canceled) announce('预览无法读取图片，请刷新重试', true);
    });
    return () => { canceled = true; };
  }, [draft.text, active, announce]);

  function archive(article) {
    if (!article.text.trim()) return;
    setArticles(entries => [article, ...entries.filter(item => item.id !== article.id)]);
  }

  function edit(text) {
    const next = { ...draft, text, demo: false, updated: Date.now() };
    setDraft(next);
    if (text.trim()) archive(next);
    else setArticles(entries => entries.filter(item => item.id !== draft.id));
  }

  function openArticle(article) {
    if (!draft.demo) archive(draft);
    setDraft(article);
    setOpeningText(article.text);
    setHistoryOpen(false);
    setStudio(null);
    updateView({ pane: 'source' });
  }

  function removeArticle(id) {
    setArticles(items => items.filter(item => item.id !== id));
    if (draft.id === id) {
      setDraft(makeDraft('', current.id));
      setOpeningText('');
    }
    setDeleteArticleId(null);
    announce('已删除历史稿件');
  }

  function selectTheme(id) {
    const next = { ...draft, theme: id, updated: Date.now() };
    setDraft(next);
    if (!next.demo) archive(next);
    setStudio(null);
    updateView({ pane: 'preview' });
  }

  function toggleFavorite(id) {
    setFavorites(values => values.includes(id) ? values.filter(value => value !== id) : [...values, id]);
  }

  function startStudio() {
    setStudio({
      source: current,
      draft: { ...current, name: current.custom ? current.name : current.name + ' 自定义' }
    });
    updateView({ pane: 'preview' });
  }

  async function saveTheme(value, asCopy) {
    const id = asCopy ? 'custom-' + crypto.randomUUID() : studio.source.id;
    const saved = await themeRequest('/' + id, {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(value)
    });
    setLibrary(previous => ({
      ...previous,
      themes: [...previous.themes.filter(theme => theme.id !== id), saved]
    }));
    selectTheme(id);
    updateView({ themes: 'custom' });
    announce('已保存主题「' + saved.name + '」');
  }

  async function removeTheme() {
    const { id } = studio.source;
    await themeRequest('/' + id, { method: 'DELETE' });
    setLibrary(previous => ({ ...previous, themes: previous.themes.filter(theme => theme.id !== id) }));
    setFavorites(values => values.filter(value => value !== id));
    selectTheme(defaultTheme);
    updateView({ themes: 'all' });
    announce('已删除主题');
  }

  async function insertImages(files, view, position) {
    if (!view) return;
    const selection = position ?? view.state.selection.main;
    const original = view.state.doc;
    try {
      const urls = await storeImages(files);
      if (view !== editor.current?.current()) return;
      const references = matchLocalImages(view.state.doc.toString(), files);
      const matched = new Set(references.map(ref => ref.index));
      const text = urls.flatMap((url, index) => matched.has(index)
        ? []
        : [imageMarkdown(url, files[index].name.replace(/\.[^.]+$/, ''))]).join('\n\n');
      if (references.length) {
        const changes = references.map(({ from, to, index }) => ({ from, to, insert: urls[index] }));
        if (text) changes.push({ from: view.state.doc.length, insert: '\n\n' + text + '\n' });
        view.dispatch({ changes, userEvent: 'input.paste' });
      } else {
        insertText(view, '\n\n' + text + '\n\n', view.state.doc === original ? selection : undefined);
      }
      announce('已插入 ' + urls.length + ' 张图片');
    } catch (error) {
      announce('图片导入失败 · ' + error.message, true);
    }
  }

  function transfer(data, view, pos) {
    if (!data) return false;
    const files = [...data.files];
    const photos = files.filter(file => file.type.startsWith('image/'));
    const position = pos == null ? undefined : { from: pos, to: pos };
    if (photos.length) {
      insertImages(photos, view, position);
      return true;
    }
    if (files.length && /\.(md|markdown)$/i.test(files[0].name)) {
      importMarkdown(files[0]);
      return true;
    }
    const html = data.getData('text/html');
    if (!html) return false;
    const plain = data.getData('text/plain');
    const original = view.state.doc;
    const selection = view.state.selection.main;
    richTextToMarkdown(html).then(text => {
      if (view !== editor.current?.current()) return;
      const converted = text || plain;
      if (converted) insertText(view, converted, view.state.doc === original ? selection : undefined);
    }).catch(() => {
      if (view !== editor.current?.current()) return;
      if (plain) insertText(view, plain, view.state.doc === original ? selection : undefined);
      announce('富文本转换失败，已尝试保留原始文字', true);
    });
    return true;
  }

  async function importMarkdown(file) {
    if (!file) return;
    try {
      const next = makeDraft(await file.text(), current.id);
      openArticle(next);
      if (next.text.trim()) setArticles(entries => [next, ...entries]);
      announce('已导入 ' + file.name);
    } catch {
      announce('Markdown 文件读取失败', true);
    }
  }

  async function copy(destination = 'wechat') {
    if (!ready) return;
    setCopying(true);
    try {
      if (destination === 'x') {
        await copyForX(rendered);
        archive({ ...draft, updated: Date.now() });
        announce('已复制 X Articles 格式');
        return;
      }
      const { remote, gifs } = await copyArticle(rendered, includeGif);
      archive({ ...draft, updated: Date.now() });
      const details = [
        rendered.missing ? rendered.missing + ' 张图片待导入' : '',
        remote ? remote + ' 张网络图片保留原链接' : '',
        gifs ? gifs + ' 张动图请在公众号后台上传' : ''
      ].filter(Boolean);
      announce('已复制到剪贴板，' + (details.length ? details.join('，') : '可以粘贴到公众号'));
    } catch {
      announce('剪贴板写入失败，请允许当前页面访问剪贴板后重试', true);
    } finally {
      setCopying(false);
    }
  }

  async function copySkill() {
    try {
      await navigator.clipboard.writeText(`请从以下 GitHub 地址安装技能，仅安装该技能目录，保留 SKILL.md 和目录结构。安装后确认技能可调用。\n${skillLocation}`);
      announce('已复制技能安装口令，请粘贴给智能体');
    } catch {
      announce('复制失败，请允许当前页面访问剪贴板后重试', true);
    }
  }

  const filteredThemes = useMemo(() => library.themes.filter(theme =>
    tab === 'all' || (tab === 'favorites' ? favorites.includes(theme.id) : theme.custom)
  ), [library.themes, tab, favorites]);
  const activeId = studio?.source.id || current.id;
  const ready = Boolean(draft.text.trim() && rendered?.text === draft.text && rendered.theme === active && !copying);
  const hasGif = rendered && [...rendered.article.querySelectorAll('img')].some(isGif);
  const previewHtml = useMemo(() => {
    if (!rendered) return '';
    return darkPreview ? darkPreviewHtml(rendered.article) : rendered.html;
  }, [darkPreview, rendered]);

  return <div className="shell">
    <header className="topbar">
      <h1 className="brand">文笺</h1>
      <div className="top-actions">
        <button className="btn top-secondary" title="新建文章" onClick={() => openArticle(makeDraft('', current.id))}><FilePlus2 size={16} /><span>新建文章</span></button>
        <button className="btn top-secondary" title="导入 Markdown" onClick={() => mdInput.current.click()}><Upload size={16} /><span>导入 Markdown</span></button>
        <button className="btn top-secondary" title="历史记录" onClick={() => { setHistoryLimit(visibleRows); setHistoryOpen(true); }}><History size={16} /><span>历史记录</span></button>
      </div>
      <button className="btn skill-btn" onClick={copySkill}>复制 AI 技能口令</button>
      <div className="preview-controls" role="group" aria-label="预览设置">
        <button className="btn current-theme" aria-label={`选择主题，当前为${active.name}`} aria-expanded={choosingTheme} aria-controls={choosingTheme ? 'theme-library' : undefined}
          disabled={Boolean(studio)} onClick={() => updateView({ panel: themeOpen ? null : 'themes', pane: 'preview' })}>
          <span className="swatch" style={{ backgroundColor: active.swatch }} aria-hidden="true" />
          <span>{active.name}</span><ChevronDown size={14} aria-hidden="true" />
        </button>
        <div className="switcher viewport-picker" aria-label="预览宽度">
          <button title="桌面端" aria-label="桌面端" aria-pressed={view === 'desktop'} onClick={() => updateView({ preview: 'desktop', pane: 'preview' })}><Monitor size={16} /></button>
          <button title="手机端" aria-label="手机端" aria-pressed={view === 'phone'} onClick={() => updateView({ preview: 'phone', pane: 'preview' })}><Smartphone size={16} /></button>
        </div>
        <div className="preview-actions">
          <button className={'btn copy-btn' + (studio ? '' : ' primary')} disabled={!ready} onClick={() => copy()}><Copy size={15} />{copying ? '正在复制…' : '复制到公众号'}</button>
          <details className="copy-options">
            <summary className="btn" aria-label="其他复制选项" title="其他复制选项"><ChevronDown size={15} /></summary>
            <div className="copy-menu">
              <button className="btn" disabled={!ready} onClick={e => { e.currentTarget.closest('details').open = false; copy('x'); }}>复制到 X</button>
              {hasGif && <label className="gif-option"><input type="checkbox" checked={includeGif} onChange={e => setIncludeGif(e.target.checked)} />复制 GIF</label>}
            </div>
          </details>
        </div>
        <button className="icon-btn preview-appearance" aria-label="深色预览" aria-pressed={darkPreview}
          title={darkPreview ? '切换到浅色预览' : '切换到深色预览'}
          onClick={() => updateView({ appearance: darkPreview ? null : 'dark', pane: 'preview' })}>
          {darkPreview ? <Sun size={17} /> : <Moon size={17} />}
        </button>
      </div>
      <input ref={mdInput} type="file" accept=".md,.markdown,text/markdown" aria-label="导入 Markdown 文件" hidden onChange={e => {
        const file = e.target.files?.[0];
        e.target.value = '';
        importMarkdown(file);
      }} />
      <input ref={imageInput} type="file" accept="image/*" aria-label="导入图片文件" multiple hidden onChange={e => {
        const files = [...e.target.files];
        e.target.value = '';
        if (files.length) insertImages(files, editor.current?.current());
      }} />
    </header>
    <div className="mobile-nav">
      <div className="switcher" aria-label="工作区">
        <button aria-pressed={mobilePane === 'source'} onClick={() => updateView({ pane: 'source' })}>编辑</button>
        <button aria-pressed={mobilePane === 'preview'} onClick={() => updateView({ pane: 'preview' })}>预览</button>
      </div>
    </div>
    <main className={`workbench mobile-${mobilePane}${choosingTheme ? ' choosing-theme' : ''}${studio ? ' editing-theme' : ''}`} style={{ '--split': `${split}%` }}>
      <div className="writing-column" id="writing-column">
        {choosingTheme && <aside className="theme-library" id="theme-library" aria-label="排版主题">
          <header className="pane-head">
            <h2>排版主题</h2>
            <button className="icon-btn" aria-label="关闭主题库" onClick={() => updateView({ panel: null })}><X size={18} /></button>
          </header>
          <div className="theme-tools">
            <div className="switcher theme-tabs" aria-label="筛选主题">
              {Object.entries(tabs).map(([key, label]) => <button key={key} aria-pressed={key === tab} onClick={() => { setThemeLimit(visibleRows); updateView({ themes: key }); }}>{label}</button>)}
            </div>
            <button className="btn customize" onClick={startStudio}><SlidersHorizontal size={15} />调整主题</button>
          </div>
          <div className="theme-list">
            {!loadedLibrary && <div className="theme-skeleton" role="status" aria-label="正在加载主题">{Array.from({ length: visibleRows }, (_, index) => <span key={index} />)}</div>}
            {filteredThemes.slice(0, themeLimit).map(theme => <div key={theme.id} className={'theme-row' + (activeId === theme.id ? ' selected' : '')}>
              <button className="theme-select" onClick={() => selectTheme(theme.id)} aria-pressed={activeId === theme.id}>
                <span aria-hidden="true" className="swatch" style={{ backgroundColor: theme.swatch }} />
                <span>{theme.name}</span>
                {activeId === theme.id && <Check className="theme-selected-icon" size={16} aria-hidden="true" />}
              </button>
              <button className={'icon-btn star' + (favorites.includes(theme.id) ? ' favorited' : '')}
                aria-label={(favorites.includes(theme.id) ? '取消收藏 ' : '收藏 ') + theme.name}
                aria-pressed={favorites.includes(theme.id)} onClick={() => toggleFavorite(theme.id)}><Star size={17} /></button>
            </div>)}
            {loadedLibrary && tab !== 'all' && !filteredThemes.length && <p className="empty-note">{tab === 'favorites' ? '收藏的主题会显示在这里。' : '保存的自定义主题会显示在这里。'}</p>}
            {filteredThemes.length > themeLimit && <button className="btn more-rows" onClick={() => setThemeLimit(limit => limit + visibleRows)}>显示更多主题</button>}
            {library.errors.length > 0 && <details className="library-empty"><summary>{library.errors.length} 个主题无法读取</summary>{library.errors.map(error => <p key={error}>{error}</p>)}</details>}
          </div>
        </aside>}
        {studio && <ThemeDialog key={studio.source.id} source={studio.source} draft={studio.draft}
          onDraft={next => setStudio(previous => ({ ...previous, draft: next }))}
          onClose={() => setStudio(null)} onSave={saveTheme} onDelete={removeTheme} announce={announce} />}
        <section className="source-pane" aria-label="Markdown 编辑区">
          <header className="pane-head">
            <h2>Markdown</h2>
            <div className="editor-actions">
              <button className="icon-btn" aria-label="加粗" onClick={() => editor.current.format('**', '**', '文字')}><Bold size={16} /></button>
              <button className="icon-btn" aria-label="斜体" onClick={() => editor.current.format('*', '*', '文字')}><Italic size={16} /></button>
              <button className="icon-btn" aria-label="插入标题" onClick={() => editor.current.format('## ', '', '小标题')}><Heading2 size={18} /></button>
              <button className="icon-btn" aria-label="插入链接" onClick={() => editor.current.format('[', '](https://)', '链接标题')}><Link size={16} /></button>
              <button className="icon-btn" aria-label="插入图片" onClick={() => imageInput.current.click()}><Image size={17} /></button>
            </div>
          </header>
          <div className={'source-body' + (dragging ? ' dragging' : '')} onDragOver={e => {
            if (!e.dataTransfer.types.includes('Files')) return;
            e.preventDefault();
            setDragging(true);
          }} onDragLeave={e => {
            if (!e.currentTarget.contains(e.relatedTarget)) setDragging(false);
          }} onDrop={e => {
            setDragging(false);
            if (!e.defaultPrevented && e.dataTransfer.files.length) {
              e.preventDefault();
              transfer(e.dataTransfer, editor.current?.current());
            }
          }}>
            <Editor key={draft.id} ref={editor} initial={openingText} onChange={edit} onTransfer={transfer} />
            {dragging && <div className="drop-target">松开以导入图片或 Markdown</div>}
          </div>
          {saveFailed && <p className="save-error" role="alert">本地空间不足，文章未保存。</p>}
        </section>
      </div>
      <div className="panel-divider" role="separator" tabIndex={0} aria-label="调整左侧面板宽度"
        aria-orientation="vertical" aria-controls="writing-column" aria-valuemin={minSplit} aria-valuemax={maxSplit} aria-valuenow={split}
        onPointerDown={e => {
          if (e.button === 0) e.currentTarget.setPointerCapture(e.pointerId);
        }}
        onPointerMove={e => {
          if (!e.currentTarget.hasPointerCapture(e.pointerId)) return;
          const { left, width } = e.currentTarget.parentElement.getBoundingClientRect();
          resizePanels(Math.round(100 * (e.clientX - left) / width));
        }}
        onKeyDown={e => {
          const widths = { ArrowLeft: split - 2, ArrowRight: split + 2, Home: minSplit, End: maxSplit };
          if (!Object.hasOwn(widths, e.key)) return;
          e.preventDefault();
          resizePanels(widths[e.key]);
        }} />
      <section className={'preview-pane' + (darkPreview ? ' dark-preview' : '')} aria-label="公众号预览区">
        {rendered?.missing > 0 && <div className="missing-images">
          <span>{rendered.missing} 张图片待导入</span>
          <button className="text-btn" onClick={() => imageInput.current.click()}>选择图片</button>
        </div>}
        <div className="preview-scroll">
          <div className={'paper ' + view}>
            {draft.text.trim()
              ? <div className="article" dangerouslySetInnerHTML={{ __html: previewHtml }} />
              : <p className="article-empty">输入或导入 Markdown 后即可预览。</p>}
          </div>
        </div>
      </section>
    </main>
    {historyOpen && <dialog className="history-dialog" ref={historyDialog} onClose={() => {
      setHistoryOpen(false);
      setDeleteArticleId(null);
    }}>
      <header className="drawer-head"><h2>历史记录</h2><button className="icon-btn" aria-label="关闭历史" onClick={() => historyDialog.current.close()}><X size={19} /></button></header>
      <div className="history-items">
        {!articles.length && <p className="empty-note">写过的文章会保存在这里。</p>}
        {articles.slice(0, historyLimit).map(article => <div className="history-row" key={article.id}>
          <button className="history-open" onClick={() => openArticle(article)}>
            <strong>{titleOf(article.text)}</strong>
            <span>{new Date(article.updated).toLocaleString('zh-CN', { dateStyle: 'medium', timeStyle: 'short' })}</span>
          </button>
          {deleteArticleId === article.id
            ? <button className="text-btn danger" onClick={() => removeArticle(article.id)}>确认删除</button>
            : <button className="icon-btn" aria-label={'删除 ' + titleOf(article.text)}
              onClick={() => setDeleteArticleId(article.id)}><Trash2 size={15} /></button>}
        </div>)}
        {articles.length > historyLimit && <button className="btn more-rows" onClick={() => setHistoryLimit(limit => limit + visibleRows)}>显示更多文章</button>}
      </div>
    </dialog>}
    {notice && <div className={'toast' + (notice.error ? ' error' : '')} role={notice.error ? 'alert' : 'status'}>
      {!notice.error && <Check size={16} />}{notice.message}
    </div>}
  </div>;
}

createRoot(document.getElementById('root')).render(<App />);
