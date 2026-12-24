import { useMemo, useState } from 'react';
import { Download, Upload, X } from 'lucide-react';
import { slots, validateTheme } from './theme.js';

function changedStyle(declaration, property, value) {
  const style = document.createElement('span').style;
  style.cssText = declaration || '';
  style.setProperty(property, value, style.getPropertyPriority(property));
  return style.cssText;
}

export function ThemeDialog({ source, draft, onDraft, onClose, onSave, onDelete, announce }) {
  const [slot, setSlot] = useState('h2');
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [busy, setBusy] = useState(false);
  const typography = useMemo(() => {
    const style = document.createElement('span').style;
    style.cssText = draft.styles.p || '';
    const root = document.createElement('span').style;
    root.cssText = draft.styles.container || '';
    return {
      size: parseFloat(style.fontSize || root.fontSize) || 16,
      line: parseFloat(style.lineHeight || root.lineHeight) || 1.8
    };
  }, [draft.styles]);

  function update(next) {
    onDraft({ ...draft, ...next });
  }

  function replaceColor(swatch) {
    const prior = draft.swatch;
    const styles = Object.fromEntries(Object.entries(draft.styles).map(([selector, value]) => [
      selector,
      value.replace(/#(?:[\da-f]{6}|[\da-f]{3})\b/gi, color => {
        const hex = color.slice(1).toLowerCase();
        const expanded = hex.length === 3 ? [...hex].map(char => char + char).join('') : hex;
        return '#' + expanded === prior.toLowerCase() ? swatch : color;
      })
    ]));
    update({ swatch, styles });
  }

  function adjust(property, value) {
    const styles = { ...draft.styles };
    for (const selector of ['container', 'p', 'li']) {
      styles[selector] = changedStyle(styles[selector], property, value);
    }
    update({ styles });
  }

  function download() {
    try {
      const theme = validateTheme(draft);
      const url = URL.createObjectURL(new Blob([JSON.stringify(theme, null, 2) + '\n'], { type: 'application/json' }));
      const link = document.createElement('a');
      link.href = url;
      link.download = (source.custom ? source.id : 'custom-' + source.id) + '.json';
      link.click();
      setTimeout(() => URL.revokeObjectURL(url), 1000);
      announce('已导出主题 JSON');
    } catch (error) {
      announce(error.message, true);
    }
  }

  async function save(asCopy) {
    setBusy(true);
    try {
      await onSave(validateTheme(draft), asCopy);
    } catch (error) {
      announce(error.message, true);
    } finally {
      setBusy(false);
    }
  }

  async function remove() {
    setBusy(true);
    try {
      await onDelete();
    } catch (error) {
      announce(error.message, true);
    } finally {
      setBusy(false);
    }
  }

  return <aside className="theme-dialog" aria-label="主题调整">
    <header className="drawer-head">
      <div><h2>{source.custom ? '编辑主题' : '制作主题'}</h2><p>基于「{source.name}」 · 实时预览</p></div>
      <button className="icon-btn" onClick={onClose} aria-label="关闭主题调整"><X size={19} /></button>
    </header>
    <div className="theme-fields">
      <label>主题名称<input value={draft.name} onChange={e => update({ name: e.target.value })} /></label>
      <div className="theme-knobs">
        <label>主题色<input className="color-picker" type="color" value={draft.swatch} onChange={e => replaceColor(e.target.value)} /></label>
        <label>正文字号<input type="number" min="12" max="32" value={typography.size} onChange={e => {
          if (e.target.value && e.target.validity.valid) adjust('font-size', e.target.value + 'px');
        }} /></label>
        <label>正文行距<input type="number" min="1" max="3" step="0.05" value={typography.line} onChange={e => {
          if (e.target.value && e.target.validity.valid) adjust('line-height', e.target.value);
        }} /></label>
      </div>
      <div className="theme-io">
        <button className="btn" onClick={() => update({ styles: {
          ...draft.styles,
          container: changedStyle(draft.styles.container, 'background-color', 'transparent')
        } })}>去掉文章底色</button>
        <button className="text-btn" onClick={() => update({ swatch: source.swatch, styles: source.styles })}>重置样式</button>
      </div>
      <label>排版元素<select value={slot} onChange={e => setSlot(e.target.value)}>
        {Object.entries(slots).map(([selector, name]) => <option value={selector} key={selector}>{name} · {selector}</option>)}
      </select></label>
      <label>CSS 样式<textarea rows={7} spellCheck={false} placeholder="例如 color: #245b49;" value={draft.styles[slot] ?? ''}
        onChange={e => update({ styles: { ...draft.styles, [slot]: e.target.value } })} /></label>
      <div className="theme-io">
        <button className="btn" onClick={download}><Download size={16} />导出 JSON</button>
        <label className="btn file-btn"><Upload size={16} />导入 JSON<input type="file" accept=".json,application/json" onChange={async e => {
          const file = e.target.files?.[0];
          e.target.value = '';
          if (!file) return;
          try {
            const value = validateTheme(JSON.parse(await file.text()));
            onDraft(value);
          } catch (error) {
            announce(error.message, true);
          }
        }} /></label>
      </div>
    </div>
    <footer className="drawer-actions">
      {source.custom && (confirmDelete
        ? <button className="btn danger" onClick={remove} disabled={busy}>确认删除</button>
        : <button className="text-btn danger" onClick={() => setConfirmDelete(true)}>删除</button>)}
      {source.custom && <button className="btn" onClick={() => save(true)} disabled={busy}>另存副本</button>}
      <button className="btn primary" onClick={() => save(!source.custom)} disabled={busy}>
        {source.custom ? '保存修改' : '保存为我的主题'}
      </button>
    </footer>
  </aside>;
}
