import React, { useState } from 'react';
import { api, projectOrder, saveOptions } from './api.js';
import { DescriptionEditor, replaceDescriptionPhoto } from './Description.jsx';

const emptyProject = {
  title: '', description: '', descriptionFormat: 'plain', folder: '', launchKind: 'none', entry: '', openUrl: '', runUrl: '',
  sortOrder: 0, featuredOrder: 0, hidden: false, demoEntry: '', files: [],
};
const fileTypes = [
  { kind: 'cover', label: '封面', accept: 'image/jpeg,image/png,image/webp,image/gif,image/avif' },
  { kind: 'photo', label: '照片', accept: 'image/jpeg,image/png,image/webp,image/gif,image/avif', multiple: true },
  { kind: 'attachment', label: '附件（含 Word）', multiple: true },
  { kind: 'demo', label: '公开试用成品（ZIP / HTML）', accept: '.zip,.html,.htm' },
];

export default function ManageProjects({ projects: initialProjects }) {
  const [projects, setProjects] = useState(initialProjects);
  const [selected, setSelected] = useState(initialProjects[0]?.id || '');
  const project = projects.find(item => item.id === selected);

  function update(project, isNew = false) {
    setProjects(items => [...items.filter(item => item.id !== project.id), project].sort(projectOrder));
    if (isNew) setSelected(current => current || project.id);
  }

  function selectProject(id) {
    if (id === selected) return;
    setSelected(id);
    window.scrollTo({ top: 0, behavior: 'instant' });
  }

  return (
    <main className="wrap local-page manage-page">
      <header className="manage-header">
        <a className="view-control" href="/">← 返回作品集</a>
      </header>
      <h1>管理项目</h1>
      <div className="manage-layout">
        <nav className="manage-list" aria-label="项目列表">
          <button type="button" className="local-button primary" onClick={() => selectProject('')}>＋ 新建项目</button>
          {projects.map(item => (
            <button key={item.id} type="button" aria-current={item.id === selected ? 'true' : undefined}
              onClick={() => selectProject(item.id)}>{item.title}</button>
          ))}
        </nav>
        <ProjectEditor key={selected} project={project} onSave={update} onDelete={() => {
          setProjects(items => items.filter(item => item.id !== selected));
          setSelected(current => current === selected ? '' : current);
        }} />
      </div>
    </main>
  );
}

function ProjectEditor({ project, onSave, onDelete }) {
  const [fields, setFields] = useState({ ...emptyProject, ...project });
  const [busy, setBusy] = useState(false);
  const [feedback, setFeedback] = useState(null);
  const [saveHint, setSaveHint] = useState(null);
  const [dragKind, setDragKind] = useState(null);
  const path = '/projects' + (project ? '/' + project.id : '');
  const demoFile = project?.files.find(file => file.kind === 'demo');
  const standaloneDemo = /\.html?$/i.test(demoFile?.name || '');

  function field(name) {
    return {
      value: fields[name],
      onChange: event => {
        const { type, value } = event.target;
        setFields(current => ({ ...current, [name]: type === 'number' ? Number(value) : value }));
      },
    };
  }

  async function action(operation, message, saving = false) {
    setBusy(true);
    setFeedback(null);
    setSaveHint(null);
    try {
      await operation();
      if (saving) setSaveHint({ failed: false });
      else if (message) setFeedback({ message });
    } catch (error) {
      if (saving) setSaveHint({ failed: true, detail: error.message });
      else setFeedback({ message: error.message, error: true });
    } finally {
      setBusy(false);
    }
  }

  function save(event) {
    event.preventDefault();
    action(async () => onSave(await api(path, saveOptions(project ? 'PUT' : 'POST', fields)), !project), undefined, Boolean(project));
  }

  function deleteProject() {
    if (window.confirm('删除项目「' + project.title + '」及作品集内的文件？关联文件夹和已启动的程序会保留。')) {
      action(async () => { await api(path, { method: 'DELETE' }); onDelete(); });
    }
  }

  function upload(files, kind, multiple, replaceId) {
    if (busy || !files.length) return;
    if (!multiple && files.length > 1) {
      setFeedback({ message: '此区域每次接收一个文件', error: true });
      return;
    }
    action(async () => {
      const target = path + '/files/' + kind + (replaceId ? '?replaceId=' + encodeURIComponent(replaceId) : '');
      for (const file of files) {
        const body = new FormData();
        body.set('file', file);
        const updated = await api(target, { method: 'POST', body });
        if (replaceId && updated.replacementPhotoId) {
          setFields(current => ({
            ...current,
            description: replaceDescriptionPhoto(current.description, current.descriptionFormat, replaceId, updated.replacementPhotoId),
          }));
        }
        onSave(updated);
      }
    }, '已上传');
  }

  function uploadDescriptionPhotos(images, insert) {
    if (busy) return;
    if (!project) {
      setFeedback({ message: '请先创建项目，再插入照片', error: true });
      return;
    }
    action(async () => {
      for (const image of images) {
        const body = new FormData();
        body.set('file', image);
        const updated = await api(path + '/files/photo', { method: 'POST', body });
        onSave(updated);
        insert(updated.files.at(-1));
      }
    }, '照片已插入简介，请保存修改');
  }

  function dropTarget(key, onFiles) {
    return {
      'data-dragging': !busy && dragKind === key,
      onDragOver: event => {
        if (!Array.from(event.dataTransfer.types).includes('Files')) return;
        event.preventDefault();
        event.stopPropagation();
        event.dataTransfer.dropEffect = busy ? 'none' : 'copy';
        if (!busy) setDragKind(key);
      },
      onDragLeave: event => {
        const next = event.relatedTarget;
        if (!(next instanceof Node) || !event.currentTarget.contains(next)) {
          setDragKind(current => current === key ? null : current);
        }
      },
      onDrop: event => {
        event.preventDefault();
        event.stopPropagation();
        setDragKind(null);
        onFiles(Array.from(event.dataTransfer.files));
      },
    };
  }

  function removeFile(file) {
    if (!window.confirm('移除文件「' + file.name + '」？')) return;
    action(async () => {
      await api(path + '/files/' + file.id, { method: 'DELETE' });
      onSave({ ...project, files: project.files.filter(item => item.id !== file.id) });
    }, '已移除文件');
  }

  function fileBox({ kind, label, accept, multiple }) {
    const files = project.files.filter(file => file.kind === kind);
    const image = kind === 'cover' || kind === 'photo';
    const addFiles = selected => upload(selected, kind, multiple);
    return (
      <div key={kind} className="asset-drop" {...dropTarget(kind, addFiles)}>
        <label className="asset-picker">
          {label}
          <span>{files.length && !multiple ? '拖放文件或点击替换' : '拖放文件或点击选择'}</span>
          <FileInput accept={accept} multiple={multiple} onFiles={addFiles} />
        </label>
        {files.length > 0 && (
          <ul className={image ? 'asset-list asset-images' : 'asset-list'}>
            {files.map(file => {
              const replace = selected => upload(selected, kind, false, kind === 'photo' ? file.id : undefined);
              return (
                <li key={file.id}>
                  {image ? (
                    <label className="asset-thumbnail" {...dropTarget(file.id, replace)}>
                      <img src={file.url} alt={file.name} draggable={false} />
                      <FileInput accept={accept} onFiles={replace} label={'替换 ' + file.name} />
                    </label>
                  ) : (
                    <a href={file.url} target="_blank" rel="noreferrer">{file.name}</a>
                  )}
                  <button className="local-button" type="button" aria-label={'移除 ' + file.name}
                    onClick={() => removeFile(file)}>移除</button>
                </li>
              );
            })}
          </ul>
        )}
      </div>
    );
  }


  return (
    <>
      <aside className="manage-sidebar" aria-label="项目操作与导航">
        <div className="manage-actions">
          <button className="local-button primary" type="submit" form="manage-project-form" disabled={busy}>
            {project ? '保存修改' : '创建项目'}
          </button>
          <label className="manage-visibility"
            title="保存后从下次离线 HTML 导出中隐藏，仍可在本地编辑">
            <input type="checkbox" checked={fields.hidden} disabled={busy} onChange={event => {
              const { checked } = event.target;
              setFields(current => ({ ...current, hidden: checked }));
            }} />
            隐藏项目
          </label>
          {project && <button className="local-button danger" type="button" disabled={busy} onClick={deleteProject}>删除项目</button>}
        </div>
        <nav className="manage-sections" aria-label="项目分区">
          <a href="#project-basics">基本资料</a>
          <a href="#project-description">简介</a>
          <a href="#run-heading">运行与关键文件</a>
          {project && <a href="#asset-heading">项目文件</a>}
        </nav>
        <div className="save-hint-slot">
          {saveHint && <p className="save-hint" data-failed={saveHint.failed}
            role={saveHint.failed ? 'alert' : 'status'} title={saveHint.detail}
            onAnimationEnd={event => { if (event.animationName === 'save-hint-out') setSaveHint(null); }}>
            {saveHint.failed ? '保存失败' : '保存成功'}
          </p>}
          {feedback && <p role={feedback.error ? 'alert' : 'status'} className={feedback.error ? 'local-error' : ''}>
            {feedback.message}
          </p>}
        </div>
      </aside>
      <section className="manage-editor" aria-label={project ? '编辑项目' : '新建项目'}>
        <div className="editor-heading">
          <h2 id="project-basics" tabIndex={-1}>{project ? '编辑项目' : '新建项目'}</h2>
          {project && <a className="view-control" href={'/?project=' + project.id}>查看详情 ↗</a>}
        </div>
        <form id="manage-project-form" onSubmit={save} onInvalidCapture={() => {
          if (project) setSaveHint({ failed: true });
        }}>
          <fieldset disabled={busy}>
            <label>项目名称<input required maxLength={120} {...field('title')} /></label>
            <div className="editor-columns">
              <label>目录顺序<input type="number" min="0" {...field('sortOrder')} /></label>
              <label>精选顺序（0 为不精选）<input type="number" min="0" {...field('featuredOrder')} /></label>
            </div>
            <DescriptionEditor value={fields.description} format={fields.descriptionFormat}
              files={project?.files || []} saved={Boolean(project)} busy={busy} onUploadPhotos={uploadDescriptionPhotos}
              onChange={(description, descriptionFormat) => setFields(current => ({ ...current, description, descriptionFormat }))}
            />
            <section className="asset-editor" aria-labelledby="run-heading">
              <h3 id="run-heading" tabIndex={-1}>运行与关键文件</h3>
              <label>直接运行链接<input type="url" placeholder="https://example.com/demo" {...field('runUrl')} /></label>
              <p className="asset-hint">填写后，详情页的「运行」会在新标签页打开此链接。</p>
              <label>项目文件夹<input placeholder="D:\\Projects\\my-project" {...field('folder')} /></label>
              <label>启动方式<select {...field('launchKind')}>
                <option value="none">{project?.demo ? '内置静态示例' : '仅展示'}</option>
                <option value="exe">Windows EXE</option>
                <option value="script">Python / PowerShell 脚本</option>
                <option value="compose">Docker Compose</option>
              </select></label>
              {['exe', 'script'].includes(fields.launchKind) && (
                <label>启动文件（相对项目目录）<input required placeholder="start.ps1" {...field('entry')} /></label>
              )}
              {fields.launchKind !== 'none' && (
                <label>Web 项目访问地址（桌面应用留空）<input type="url" placeholder="http://127.0.0.1:3000" {...field('openUrl')} /></label>
              )}
              {project && fileBox(fileTypes.find(type => type.kind === 'demo'))}
              {project && (standaloneDemo
                ? <p className="asset-hint">单文件 HTML 直接作为试用入口。</p>
                : <label>ZIP 内的试用入口<input placeholder="index.html" {...field('demoEntry')} /></label>)}
            </section>
            {project && <section className="asset-editor" aria-labelledby="asset-heading">
              <h3 id="asset-heading" tabIndex={-1}>项目文件</h3>
              <div className="editor-columns">
                {fileTypes.filter(type => type.kind !== 'demo').map(fileBox)}
              </div>
            </section>}
          </fieldset>
        </form>
      </section>
    </>
  );
}


function FileInput({ accept, multiple, onFiles, label }) {
  return (
    <input type="file" accept={accept} multiple={multiple} aria-label={label} onChange={event => {
      onFiles(Array.from(event.target.files));
      event.target.value = '';
    }} />
  );
}
