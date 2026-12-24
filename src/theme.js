export const slots = {
  container: '整篇文章', h1: '一级标题', h2: '二级标题', h3: '三级标题',
  h4: '四级标题', h5: '五级标题', h6: '六级标题', p: '正文段落',
  strong: '加粗', em: '斜体', a: '链接', mark: '高亮', del: '删除线',
  ul: '无序列表', ol: '有序列表', li: '列表项', blockquote: '引用',
  code: '行内代码', pre: '代码块', 'pre code': '代码块文字', hr: '分隔线',
  img: '图片', figure: '图片容器', figcaption: '图注', table: '表格',
  th: '表头', td: '单元格', tr: '表格行', '.image-grid': '图片网格',
  '.image-grid td': '网格单元', '.image-grid img': '网格图片', '.footnotes': '脚注区'
};

export function validateTheme(value) {
  if (typeof value?.name !== 'string' || !value.name.trim()) throw new Error('请填写主题名称');
  if (!/^#[\da-f]{6}$/i.test(value.swatch)) throw new Error('主题色请填写六位十六进制颜色');
  if (!value.styles || typeof value.styles !== 'object' || Array.isArray(value.styles)) {
    throw new Error('styles 应为 CSS 样式对象');
  }
  for (const [selector, rules] of Object.entries(value.styles)) {
    if (!Object.hasOwn(slots, selector) || typeof rules !== 'string') {
      throw new Error('无法识别的样式项 ' + selector);
    }
  }

  return {
    name: value.name.trim(),
    ...(Number.isFinite(value.order) ? { order: value.order } : {}),
    swatch: value.swatch,
    styles: value.styles
  };
}

export function themeLibrary(entries) {
  return {
    themes: entries.filter(theme => !theme.error).sort((a, b) =>
      Number(a.custom) - Number(b.custom) || (a.order ?? 0) - (b.order ?? 0) || a.name.localeCompare(b.name, 'zh')),
    errors: entries.flatMap(theme => theme.error ? [theme.error] : [])
  };
}
