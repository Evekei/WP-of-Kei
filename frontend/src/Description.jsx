import React, { useEffect, useRef } from 'react';
import { EditorContent, useEditor } from '@tiptap/react';
import StarterKit from '@tiptap/starter-kit';
import { Color, FontSize, TextStyle } from '@tiptap/extension-text-style';
import Image from '@tiptap/extension-image';
import FileHandler from '@tiptap/extension-file-handler';
import TextAlign from '@tiptap/extension-text-align';
import DescriptionToolbar from './DescriptionToolbar.jsx';

const photoLine = /^!\[照片\]\(asset:([a-f0-9]{32})\)$/;
const AssetImage = Image.extend({
  addAttributes() {
    return { ...this.parent(), assetId: { default: null, rendered: false } };
  },
  parseHTML() { return []; },
});
const extensions = [StarterKit.configure({ heading: { levels: [3, 4] }, link: false }), TextStyle, Color, FontSize, AssetImage,
  TextAlign.configure({ types: ['heading', 'paragraph'] })];

function textNodes(text, formatted) {
  const parts = formatted ? text.split(/(\*\*[^*]+\*\*|\*[^*]+\*)/g) : [text];
  return parts.flatMap((part, index) => {
    if (!part) return [];
    if (index % 2 === 0) return [{ type: 'text', text: part }];
    const bold = part.startsWith('**');
    return [{ type: 'text', text: bold ? part.slice(2, -2) : part.slice(1, -1),
      marks: [{ type: bold ? 'bold' : 'italic' }] }];
  });
}

function readDocument(value, format) {
  if (format === 'rich') {
    try {
      const doc = JSON.parse(value);
      if (doc?.type === 'doc' && Array.isArray(doc.content)) return doc;
    } catch { /* Display malformed saved content as text. */ }
  }
  const formatted = format === 'formatted';
  const content = [];
  for (const line of (value || '').split(/\r?\n/)) {
    const photo = formatted && line.trim().match(photoLine);
    const heading = formatted && line.match(/^(#{1,2})\s+(.+)/);
    if (photo) content.push({ type: 'image', attrs: { assetId: photo[1] } });
    else if (heading) content.push({ type: 'heading', attrs: { level: heading[1].length + 2 }, content: textNodes(heading[2], true) });
    else if (formatted && line.startsWith('- ')) {
      if (content.at(-1)?.type !== 'bulletList') content.push({ type: 'bulletList', content: [] });
      content.at(-1).content.push({ type: 'listItem', content: [{ type: 'paragraph', content: textNodes(line.slice(2), true) }] });
    } else content.push({ type: 'paragraph', content: textNodes(line, formatted) });
  }
  return { type: 'doc', content };
}

function mapNodes(node, image) {
  if (node.type === 'image') return image(node);
  return node.content ? { ...node, content: node.content.map(child => mapNodes(child, image)).filter(Boolean) } : node;
}

function imageNode(file) {
  return { type: 'image', attrs: { assetId: file.id, src: file.url, alt: file.name } };
}

function displayDocument(value, format, files) {
  const photos = new Map(files.filter(file => file.kind === 'photo').map(file => [file.id, file]));
  return mapNodes(readDocument(value, format), node => {
    const file = photos.get(node.attrs?.assetId);
    return file ? imageNode(file) : null;
  });
}

export function descriptionPhotoIds(value, format) {
  const ids = new Set();
  mapNodes(readDocument(value, format), node => {
    if (node.attrs?.assetId) ids.add(node.attrs.assetId);
    return node;
  });
  return ids;
}

export function replaceDescriptionPhoto(value, format, oldId, newId) {
  if (format === 'formatted') return value.replaceAll('![照片](asset:' + oldId + ')', '![照片](asset:' + newId + ')');
  if (format !== 'rich') return value;
  return value.replaceAll('"assetId":"' + oldId + '"', '"assetId":"' + newId + '"');
}

export function Description({ value, format, files }) {
  const editor = useEditor({
    extensions, content: displayDocument(value, format, files), editable: false,
    editorProps: { attributes: { class: 'description-copy' } },
  }, [value, format, files]);
  return <EditorContent editor={editor} />;
}

export function DescriptionEditor({ value, format, files, onChange, onUploadPhotos, saved, busy }) {
  const photoInput = useRef(null);
  const lastValue = useRef(value);
  const upload = useRef(onUploadPhotos);
  upload.current = onUploadPhotos;

  function insertPhotos(editor, images, selection) {
    if (!editor?.isEditable || !images.length) return;
    upload.current(images, file => {
      if (editor.isDestroyed) return;
      editor.commands.insertContentAt(selection, imageNode(file));
      selection = { from: editor.state.selection.from, to: editor.state.selection.to };
    });
  }

  const editor = useEditor({
    extensions: [...extensions, FileHandler.configure({
      allowedMimeTypes: ['image/png', 'image/jpeg', 'image/webp', 'image/gif', 'image/avif'],
      onPaste: (instance, images) => insertPhotos(instance, images, instance.state.selection),
      onDrop: (instance, images, position) => insertPhotos(instance, images, position),
    })],
    content: displayDocument(value, format, files),
    editorProps: { attributes: { class: 'description-copy description-surface', 'aria-label': '简介', role: 'textbox', 'aria-multiline': 'true' } },
    onUpdate: ({ editor }) => {
      const doc = mapNodes(editor.getJSON(), node => ({ type: 'image', attrs: { assetId: node.attrs.assetId } }));
      lastValue.current = editor.isEmpty ? '' : JSON.stringify(doc);
      onChange(lastValue.current, 'rich');
    },
  });

  useEffect(() => {
    if (!editor || lastValue.current === value) return;
    lastValue.current = value;
    editor.commands.setContent(displayDocument(value, format, files), { emitUpdate: false });
  }, [editor, value, format, files]);

  useEffect(() => { editor?.setEditable(!busy, false); }, [editor, busy]);

  return (
    <section id="project-description" className="description-editor" aria-labelledby="description-label" tabIndex={-1}>
      <span id="description-label">简介</span>
      <div className="description-editor-frame">
        <DescriptionToolbar editor={editor} saved={saved} onChoosePhoto={() => photoInput.current.click()} />
        <input ref={photoInput} hidden type="file" accept="image/png,image/jpeg,image/webp,image/gif,image/avif"
          multiple onChange={event => {
            if (editor) insertPhotos(editor, Array.from(event.target.files), editor.state.selection);
            event.target.value = '';
          }} />
        <EditorContent editor={editor} />
      </div>
      {!saved && <p id="description-help">创建项目后即可插入照片。</p>}
    </section>
  );
}
