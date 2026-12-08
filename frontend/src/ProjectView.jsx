import React, { useEffect, useRef, useState } from 'react';
import { api, coverUrl } from './api.js';
import { Description, descriptionPhotoIds } from './Description.jsx';

const staticSite = import.meta.env.PORTFOLIO_STATIC;
const messages = {
  starting: '正在启动项目…',
  ready: '项目已启动',
  launched: 'Docker Compose 已启动服务',
  exited: '启动进程已退出',
};

export default function ProjectView({ project, base }) {
  const [demoOpen, setDemoOpen] = useState(false);
  const [requesting, setRequesting] = useState(false);
  const [run, setRun] = useState({ state: 'idle' });
  const launchTab = useRef(null);
  const hasLauncher = !staticSite && !project.runUrl && project.launchKind && project.launchKind !== 'none';
  const path = '/projects/' + project.id + '/run';
  useEffect(() => { document.title = project.title + ' · 作品集'; }, [project.title]);
  const cover = coverUrl(project, base);
  const trialFile = !staticSite && project.files.find(file => file.kind === 'demo');
  const htmlSuffix = trialFile && trialFile.name.match(/\.html?$/i);
  const trialEntry = trialFile && (htmlSuffix
    ? 'index' + htmlSuffix[0].toLowerCase()
    : project.demoEntry || 'index.html');
  const localTrial = trialEntry && '/api/trials/' + trialFile.id + '/' + trialEntry.split('/').map(encodeURIComponent).join('/');
  const demoUrl = project.demo ? base + project.demo : localTrial;
  const inlinePhotos = descriptionPhotoIds(project.description, project.descriptionFormat);
  const photos = project.files.filter(file => file.kind === 'photo' && !inlinePhotos.has(file.id));
  const attachments = project.files.filter(file => file.kind === 'attachment');

  useEffect(() => {
    if (!hasLauncher) return;
    let mounted = true;
    let timer;
    async function poll() {
      try {
        const result = !staticSite && await api(path);
        if (!mounted) return;
        setRun(result);
        if (result.state === 'starting' || result.state === 'ready') {
          timer = window.setTimeout(poll, 1200);
        }
      } catch (error) {
        if (mounted) setRun({ state: 'failed', message: error.message });
      }
    }
    if (run.state !== 'failed' && !requesting) poll();
    return () => { mounted = false; window.clearTimeout(timer); };
  }, [hasLauncher, path, requesting]);

  useEffect(() => {
    const tab = launchTab.current;
    if (!tab || requesting || ['idle', 'starting'].includes(run.state)) return;
    launchTab.current = null;
    if (tab.closed) return;
    if (run.url) {
      tab.location.replace(run.url);
    } else {
      tab.close();
    }
  }, [requesting, run]);

  useEffect(() => () => launchTab.current?.close(), []);

  async function start() {
    if (staticSite || !hasLauncher) {
      setDemoOpen(true);
      return;
    }
    if (project.openUrl) {
      // Reserve a tab during the click so the browser permits navigation after startup.
      const tab = window.open('about:blank', '_blank');
      if (tab) {
        launchTab.current = tab;
        tab.opener = null;
        tab.document.title = '正在启动项目';
        tab.document.body.textContent = '正在启动 ' + project.title + '…';
      }
    }
    setRequesting(true);
    try {
      setRun(await api(path, { method: 'POST' }));
    } catch (error) {
      setRun({ state: 'failed', message: error.message });
    } finally {
      setRequesting(false);
    }
  }

  return (
    <main className="project-view wrap local-page">
      <div className="local-topline">
        <a className="view-control" href={base + '#works'}>← 返回作品集</a>
        {!staticSite && <a className="view-control" href="/manage">管理项目</a>}
      </div>
      <header className={cover ? 'project-intro has-cover' : 'project-intro'}>
        <div className="project-intro-copy">
          <h1>{project.title}</h1>
          {(project.runUrl || hasLauncher || demoUrl || project.trial) && <div className="project-launch">
            <div className="run-actions">
              {project.runUrl
                ? <a className="local-button primary" href={project.runUrl} target="_blank" rel="noreferrer">运行</a>
                : (hasLauncher || demoUrl) && <button className="local-button primary" type="button" onClick={start}
                  disabled={requesting || ['starting', 'ready'].includes(run.state) || demoOpen}>运行</button>}
              {staticSite && project.trial && <a className="local-button" href={base + project.trial}
                target="_blank" rel="noreferrer">试用 ↗</a>}
              {run.url && <a className="view-control" href={run.url} target="_blank" rel="noreferrer">打开项目 ↗</a>}
              {demoOpen && <button className="local-button" type="button" onClick={() => setDemoOpen(false)}>关闭体验</button>}
            </div>
            {(run.message || messages[run.state]) && (
              <p className={run.state === 'failed' ? 'local-error' : ''} role={run.state === 'failed' ? 'alert' : 'status'}>
                {run.message || messages[run.state]}
              </p>
            )}
          </div>}
        </div>
        {cover && <img className="project-hero" src={cover} alt={project.title + '封面'} />}
      </header>
      {demoOpen && <iframe className="project-frame" title={project.title + '项目体验'}
        src={demoUrl} sandbox={demoUrl === localTrial ? 'allow-scripts allow-downloads' : undefined} allowFullScreen />}
      {project.description?.trim() && <section className="project-section project-description">
        <h2>项目简介</h2>
        <Description value={project.description} format={project.descriptionFormat} files={project.files} />
      </section>}
      {photos.length > 0 && <section className="project-section">
        <h2>项目照片</h2>
        <div className="project-photos">
          {photos.map(file => <img key={file.id} src={file.url} alt={file.name} loading="lazy" />)}
        </div>
      </section>}
      {attachments.length > 0 && <section className="project-section">
        <h2>项目附件</h2>
        <ul className="asset-list">
          {attachments.map(file => <li key={file.id}><a href={file.url} download>{file.name} ↓</a></li>)}
        </ul>
      </section>}
    </main>
  );
}
