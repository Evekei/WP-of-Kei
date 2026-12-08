import React from 'react';
import { useEditorState } from '@tiptap/react';
import { Toolbar, ToolbarGroup, ToolbarSeparator } from './tiptap-ui/toolbar.jsx';
import {
  AlignCenterIcon, AlignJustifyIcon, AlignLeftIcon, AlignRightIcon, BlockquoteIcon,
  BoldIcon, Code2Icon, HeadingIcon, HighlighterIcon, ImagePlusIcon, ItalicIcon,
  ListIcon, ListOrderedIcon, Redo2Icon, StrikeIcon, UnderlineIcon, Undo2Icon,
} from './tiptap-ui/icons.jsx';

const actions = [
  [[Undo2Icon, '撤销', 'undo'], [Redo2Icon, '重做', 'redo']],
  [[HeadingIcon, '小标题', 'toggleHeading', 'heading', { level: 3 }],
    [ListIcon, '无序列表', 'toggleBulletList', 'bulletList'],
    [ListOrderedIcon, '有序列表', 'toggleOrderedList', 'orderedList'],
    [BlockquoteIcon, '引用', 'toggleBlockquote', 'blockquote']],
  [[BoldIcon, '粗体', 'toggleBold', 'bold'], [ItalicIcon, '斜体', 'toggleItalic', 'italic'],
    [StrikeIcon, '删除线', 'toggleStrike', 'strike'], [Code2Icon, '行内代码', 'toggleCode', 'code'],
    [UnderlineIcon, '下划线', 'toggleUnderline', 'underline']],
  [[AlignLeftIcon, '左对齐', 'setTextAlign', { textAlign: 'left' }, 'left'],
    [AlignCenterIcon, '居中', 'setTextAlign', { textAlign: 'center' }, 'center'],
    [AlignRightIcon, '右对齐', 'setTextAlign', { textAlign: 'right' }, 'right'],
    [AlignJustifyIcon, '两端对齐', 'setTextAlign', { textAlign: 'justify' }, 'justify']],
];

function ToolbarActions({ editor, group, state }) {
  return actions[group].map(([Icon, label, command, active, argument]) => (
    <button key={label} type="button" className="tiptap-button" title={label} aria-label={label}
      disabled={!state?.enabled[label]} aria-pressed={active ? state?.active[label] : undefined}
      onClick={() => editor?.chain().focus()[command](argument).run()}>
      <Icon aria-hidden="true" />
    </button>
  ));
}

export default function DescriptionToolbar({ editor, onChoosePhoto, saved }) {
  const state = useEditorState({ editor, selector: ({ editor }) => ({
    active: Object.fromEntries(actions.flat().filter(item => item[3]).map(([, label, , active]) => [label, editor?.isActive(active)])),
    enabled: Object.fromEntries(actions.flat().map(([, label, command, , argument]) => [label, editor?.can()[command](argument)])),
    color: editor?.getAttributes('textStyle').color,
    size: editor?.getAttributes('textStyle').fontSize,
  }) });

  return (
    <Toolbar className="description-toolbar" aria-label="简介格式">
      {[0, 1, 2].map(group => (
        <React.Fragment key={group}>
          <ToolbarGroup><ToolbarActions editor={editor} state={state} group={group} /></ToolbarGroup>
          <ToolbarSeparator />
        </React.Fragment>
      ))}
      <ToolbarGroup>
        <label className="tiptap-button description-color" title="文字颜色">
          <HighlighterIcon aria-hidden="true" />
          <input type="color" aria-label="文字颜色"
            value={/^#[a-f0-9]{6}$/i.test(state?.color || '') ? state.color : '#24242d'}
            onChange={event => editor?.chain().focus().setColor(event.target.value).run()} />
        </label>
        <select aria-label="字号" title="字号" value={state?.size || ''} onChange={event => {
          const chain = editor?.chain().focus();
          if (event.target.value) chain?.setFontSize(event.target.value).run();
          else chain?.unsetFontSize().run();
        }}>
          <option value="">字号</option>
          {[12, 14, 16, 18, 20, 24, 28, 32, 40, 48].map(size => <option key={size} value={size + 'px'}>{size} px</option>)}
        </select>
      </ToolbarGroup>
      <ToolbarSeparator />
      <ToolbarGroup><ToolbarActions editor={editor} state={state} group={3} /></ToolbarGroup>
      <ToolbarSeparator />
      <ToolbarGroup>
        <button className="tiptap-button" type="button" title="插入照片" aria-label="插入照片" disabled={!saved}
          onClick={onChoosePhoto}><ImagePlusIcon aria-hidden="true" /></button>
      </ToolbarGroup>
    </Toolbar>
  );
}
