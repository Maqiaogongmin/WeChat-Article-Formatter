import { forwardRef, useEffect, useImperativeHandle, useRef } from 'react';
import { EditorState } from '@codemirror/state';
import { EditorView, keymap, placeholder } from '@codemirror/view';
import { defaultKeymap, history, historyKeymap } from '@codemirror/commands';
import { markdown } from '@codemirror/lang-markdown';
import { HighlightStyle, syntaxHighlighting } from '@codemirror/language';
import { tags } from '@lezer/highlight';

const highlight = HighlightStyle.define([
  { tag: tags.heading, color: '#245b49', fontWeight: '700' },
  { tag: tags.processingInstruction, color: '#7a6d5e' },
  { tag: tags.strong, fontWeight: '700' },
  { tag: tags.emphasis, fontStyle: 'italic' },
  { tag: tags.quote, color: '#527458', fontStyle: 'italic' },
  { tag: tags.monospace, color: '#875638' },
  { tag: tags.link, color: '#245b49', textDecoration: 'underline' }
]);

export const Editor = forwardRef(function Editor({ initial, onChange, onTransfer, hidden }, ref) {
  const host = useRef(null);
  const view = useRef(null);
  const callbacks = useRef({ onChange, onTransfer });

  useEffect(() => {
    callbacks.current = { onChange, onTransfer };
  }, [onChange, onTransfer]);

  useEffect(() => {
    const editor = new EditorView({
      parent: host.current,
      state: EditorState.create({
        doc: initial,
        extensions: [
          EditorView.lineWrapping,
          EditorView.contentAttributes.of({ 'aria-label': 'Markdown 正文', spellcheck: 'false' }),
          markdown(),
          syntaxHighlighting(highlight),
          history(),
          keymap.of([...defaultKeymap, ...historyKeymap]),
          placeholder('在这里写作，或直接粘贴文章与图片…'),
          EditorView.updateListener.of(update => {
            if (update.docChanged) callbacks.current.onChange(update.state.doc.toString());
          }),
          EditorView.domEventHandlers({
            paste(event, current) {
              return callbacks.current.onTransfer(event.clipboardData, current);
            },
            drop(event, current) {
              if (!event.dataTransfer?.files.length) return false;
              const pos = current.posAtCoords({ x: event.clientX, y: event.clientY });
              return callbacks.current.onTransfer(event.dataTransfer, current, pos);
            }
          })
        ]
      })
    });
    view.current = editor;
    return () => {
      editor.destroy();
      view.current = null;
    };
  }, [initial]);

  useImperativeHandle(ref, () => ({
    format(before, after = '', example = '') {
      const editor = view.current;
      if (!editor) return;
      const selection = editor.state.selection.main;
      const selected = editor.state.sliceDoc(selection.from, selection.to);
      const text = selected || example;
      editor.dispatch({
        changes: { from: selection.from, to: selection.to, insert: before + text + after },
        selection: { anchor: selection.from + before.length, head: selection.from + before.length + text.length },
        scrollIntoView: true
      });
      editor.focus();
    },
    current() {
      return view.current;
    }
  }), []);

  return <div className="editor-host" ref={host} hidden={hidden} />;
});

export function insertText(editor, text, position) {
  const { from, to } = position ?? editor.state.selection.main;
  editor.dispatch({
    changes: { from, to, insert: text },
    selection: { anchor: from + text.length },
    scrollIntoView: true,
    userEvent: 'input.paste'
  });
  editor.focus();
}
