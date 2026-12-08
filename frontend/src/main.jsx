import React, { lazy, Suspense, useEffect, useLayoutEffect, useRef, useState } from 'react';
import { createRoot } from 'react-dom/client';
import { api, coverUrl, projectOrder } from './api.js';
import './styles.css';
import './local.css';

const base = import.meta.env.BASE_URL;
const staticSite = import.meta.env.PORTFOLIO_STATIC;
const galleryInterval = 4000;
const galleryAnimationDuration = 450;
const sections = [
  { id: 'featured', label: '精选作品' },
  { id: 'works', label: '全部作品' },
];

function SiteHeader() {
  const header = useRef(null);
  const scrollingTo = useRef(null);
  const [activeSection, setActiveSection] = useState(null);

  useLayoutEffect(() => {
    const works = document.getElementById('works');
    const initialSection = sections.find(section => location.hash === `#${section.id}`);
    if (initialSection) {
      document.getElementById(initialSection.id).scrollIntoView({ behavior: 'instant' });
    }

    function updateSection() {
      if (scrollingTo.current) return;
      const headerBottom = header.current.getBoundingClientRect().bottom;
      const boundary = headerBottom + (window.innerHeight - headerBottom) * 0.25;
      setActiveSection(window.scrollY <= 1 ? null
        : works.getBoundingClientRect().top <= boundary ? 'works' : 'featured');
    }

    function finishScroll() {
      scrollingTo.current = null;
      updateSection();
    }

    updateSection();
    window.addEventListener('scroll', updateSection, { passive: true });
    document.addEventListener('scrollend', finishScroll);
    window.addEventListener('resize', updateSection);
    return () => {
      window.removeEventListener('scroll', updateSection);
      document.removeEventListener('scrollend', finishScroll);
      window.removeEventListener('resize', updateSection);
    };
  }, []);

  function selectSection(event, id) {
    if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey || activeSection === id) return;
    scrollingTo.current = id;
    setActiveSection(id);
  }

  return (
    <header className="site-header" ref={header}>
      <div className="site-header-inner wrap">
        <span className="wordmark">
          <span className="wordmark-prefix">By</span>
          <span className="wordmark-names">
            <span className="wordmark-zh">辶</span>
            <span className="wordmark-slash">/</span>
            <span className="wordmark-en">Kei</span>
          </span>
        </span>
        <nav className="site-nav" aria-label="首页栏目" data-section={activeSection}>
          {sections.map(({ id, label }) => (
            <a
              key={id}
              className={activeSection && activeSection !== id ? 'nav-link is-muted' : 'nav-link'}
              href={`#${id}`}
              onClick={event => selectSection(event, id)}
              aria-current={activeSection === id ? 'location' : undefined}
            >
              {label}
            </a>
          ))}
          <span className="nav-indicator" aria-hidden="true" />
        </nav>
        {!staticSite && <a className="manage-link" href="/manage">管理项目</a>}
      </div>
    </header>
  );
}

function ProjectCard({ project, featured = false }) {
  const cover = coverUrl(project, base);
  return (
    <article className="project">
      <a className="project-link" href={`${base}?project=${project.id}`}>
        <div className="cover">
          {cover
            ? <img src={cover} alt="" loading={featured ? 'eager' : 'lazy'} />
            : <span aria-hidden="true">{project.title}</span>}
        </div>
        <h3>{project.title}</h3>
      </a>
    </article>
  );
}

function App({ projects }) {
  const featured = projects.filter(project => project.featuredOrder)
    .sort((a, b) => a.featuredOrder - b.featuredOrder);
  const [offset, setOffset] = useState(0);
  const [paused, setPaused] = useState(false);
  const gallery = useRef(null);
  const previous = useRef(new Map());
  const direction = useRef(1);
  const manualResumeAt = useRef(0);
  const restartAutoplay = useRef(null);

  function move(step) {
    direction.current = step;
    previous.current = new Map(Array.from(gallery.current.children, card => [card, card.getBoundingClientRect()]));
    setOffset(value => (value + step + featured.length) % featured.length);
  }

  function moveManually(step) {
    const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    manualResumeAt.current = performance.now() + galleryInterval + (reducedMotion ? 0 : galleryAnimationDuration);
    restartAutoplay.current?.();
    move(step);
  }

  useEffect(() => {
    if (paused || featured.length < 2) return;
    const track = gallery.current;
    const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)');
    let timer;
    function schedule() {
      window.clearTimeout(timer);
      const delay = Math.max(galleryInterval, manualResumeAt.current - performance.now());
      timer = window.setTimeout(() => {
        if (!document.hidden && !reducedMotion.matches && !track.matches(':hover, :focus-within')) {
          move(1);
        }
        schedule();
      }, delay);
    }
    restartAutoplay.current = schedule;
    schedule();
    return () => {
      window.clearTimeout(timer);
      restartAutoplay.current = null;
    };
  }, [paused, featured.length]);

  useLayoutEffect(() => {
    if (!previous.current.size || window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    const track = gallery.current;
    const wrapTarget = direction.current > 0 ? track.lastElementChild : track.firstElementChild;
    for (const card of track.children) {
      const before = previous.current.get(card);
      card.getAnimations().forEach(animation => animation.cancel());
      const after = card.getBoundingClientRect();
      if (!after.width) continue;

      const keyframes = [
        before?.width
          ? { transform: `translate(${before.left - after.left}px, ${before.top - after.top}px) scale(${before.width / after.width})` }
          : { transform: `translateX(${24 * direction.current}px)`, opacity: 0 },
        { transform: 'none', opacity: 1 },
      ];
      if (card === wrapTarget && before?.width) {
        for (const frame of keyframes) frame.zIndex = -1;
      }
      card.animate(keyframes, { duration: galleryAnimationDuration, easing: 'ease-out' });
    }
  }, [offset]);

  const visibleCount = featured.length >= 5 ? 5 : featured.length >= 3 ? 3 : Math.min(1, featured.length);
  const visible = Array.from({ length: visibleCount }, (_, index) => featured[(offset + index) % featured.length]);

  return (
    <>
      <SiteHeader />
      <main>
        <section className="featured" aria-labelledby="featured-title">
          <h1 className="visually-hidden" id="featured-title">精选作品</h1>
          <div className="featured-grid" id="featured" ref={gallery} data-count={visible.length}>
            {visible.map(project => <ProjectCard key={project.id} project={project} featured />)}
          </div>
          {featured.length > 1 && <div className="gallery-controls" role="group" aria-label="精选作品控制">
            <button type="button" aria-label="上一张" onClick={() => moveManually(-1)}>←</button>
            <button type="button" className="playback" aria-label={paused ? '播放' : '暂停'} onClick={() => setPaused(value => !value)}>
              <span className={paused ? 'play-icon' : 'pause-icon'} aria-hidden="true" />
            </button>
            <button type="button" aria-label="下一张" onClick={() => moveManually(1)}>→</button>
          </div>}
        </section>
        <section className="wrap" id="works" aria-labelledby="works-title">
          <h2 id="works-title">全部作品</h2>
          {!projects.length && <p>暂无项目。{!staticSite && <a className="inline-link" href="/manage">创建项目</a>}</p>}
          <div className="project-grid">
            {projects.map(project => <ProjectCard key={project.id} project={project} />)}
          </div>
        </section>
      </main>
    </>
  );
}

function LocalPortfolio() {
  const [projects, setProjects] = useState(null);
  const [error, setError] = useState('');
  const isManage = location.pathname.replace(/\/$/, '') === '/manage';
  const projectId = new URLSearchParams(location.search).get('project');

  useEffect(() => {
    const data = staticSite ? fetch(base + 'projects.json').then(response => response.json()) : api('/projects');
    data.then(items => setProjects(items.sort(projectOrder))).catch(() => setError(staticSite
      ? '无法读取作品，请刷新页面。' : '无法读取项目，请确认本地 FastAPI 已启动，然后刷新页面。'));
  }, []);

  if (error) return <main className="wrap local-page"><p role="alert">{error}</p></main>;
  if (!projects) return <main className="wrap local-page"><p role="status">正在读取项目…</p></main>;
  if (!staticSite && isManage) return <ManageProjects projects={projects} />;
  if (!projectId) return <App projects={projects} />;
  const project = projects.find(item => item.id === projectId);
  return project ? <ProjectView project={project} base={base} /> : (
    <main className="wrap local-page">
      <a className="view-control" href={base + '#works'}>← 返回作品集</a>
      <h1>项目不存在</h1>
    </main>
  );
}

const ManageProjects = staticSite ? null : lazy(() => import('./ManageProjects.jsx'));
const ProjectView = lazy(() => import('./ProjectView.jsx'));

createRoot(document.getElementById('root')).render(
  <Suspense fallback={<main className="wrap local-page"><p role="status">正在加载页面…</p></main>}>
    <LocalPortfolio />
  </Suspense>,
);
