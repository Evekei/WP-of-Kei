import React, { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { createRoot } from 'react-dom/client';
import '@fontsource-variable/inter';
import { projects } from './projects.js';
import './styles.css';

const base = import.meta.env.BASE_URL;
const featured = projects.filter(project => project.featuredOrder)
  .sort((a, b) => a.featuredOrder - b.featuredOrder);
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
        <span className="wordmark">作品集</span>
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
      </div>
    </header>
  );
}

function ProjectView({ project }) {
  return (
    <main className="project-view wrap">
      <header className="view-header">
        <a className="view-control" href={`${base}#works`}>← 返回作品集</a>
        <h1>{project.title}</h1>
        <details className="view-details">
          <summary className="view-control">详情</summary>
          <div className="view-description">
            <h2>{project.title}</h2>
            <p>{project.description ?? '静态展示样例。'}</p>
          </div>
        </details>
      </header>
      <iframe
        className="project-frame"
        title={`${project.title}项目体验`}
        src={`${base}experiences/${project.id}/index.html`}
        allowFullScreen
      />
    </main>
  );
}

function ProjectCard({ project, featured = false }) {
  return (
    <article className="project">
      <a className="project-link" href={`${base}?project=${project.id}`}>
        <div className="cover">
          {project.cover
            ? <img src={base + project.cover} alt="" loading={featured ? 'eager' : 'lazy'} />
            : <span aria-hidden="true">{project.title}</span>}
        </div>
        <h3>{project.title}</h3>
      </a>
    </article>
  );
}

function App() {
  const [offset, setOffset] = useState(0);
  const [paused, setPaused] = useState(false);
  const gallery = useRef(null);
  const previous = useRef(new Map());
  const direction = useRef(1);

  function move(step) {
    direction.current = step;
    previous.current = new Map(Array.from(gallery.current.children, card => [card, card.getBoundingClientRect()]));
    setOffset(value => (value + step + featured.length) % featured.length);
  }

  useEffect(() => {
    if (paused) return;
    const track = gallery.current;
    const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)');
    const timer = window.setInterval(() => {
      if (document.hidden || reducedMotion.matches || track.matches(':hover, :focus-within')) return;

      move(1);
    }, 3200);
    return () => window.clearInterval(timer);
  }, [paused]);

  useLayoutEffect(() => {
    if (!previous.current.size || window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    for (const card of gallery.current.children) {
      const before = previous.current.get(card);
      card.getAnimations().forEach(animation => animation.cancel());
      const after = card.getBoundingClientRect();
      if (!after.width) continue;

      card.animate([
        before?.width
          ? { transform: `translate(${before.left - after.left}px, ${before.top - after.top}px) scale(${before.width / after.width})` }
          : { transform: `translateX(${24 * direction.current}px)`, opacity: 0 },
        { transform: 'none', opacity: 1 },
      ], { duration: 450, easing: 'ease-out' });
    }
  }, [offset]);

  const visible = Array.from({ length: 5 }, (_, index) => featured[(offset + index) % featured.length]);

  return (
    <>
      <SiteHeader />
      <main>
        <section className="featured" aria-labelledby="featured-title">
          <h1 className="visually-hidden" id="featured-title">精选作品</h1>
          <div className="featured-grid" id="featured" ref={gallery}>
            {visible.map(project => <ProjectCard key={project.id} project={project} featured />)}
          </div>
          <div className="gallery-controls" role="group" aria-label="精选作品控制">
            <button type="button" aria-label="上一张" onClick={() => move(-1)}>←</button>
            <button type="button" className="playback" aria-label={paused ? '播放' : '暂停'} onClick={() => setPaused(value => !value)}>
              <span className={paused ? 'play-icon' : 'pause-icon'} aria-hidden="true" />
            </button>
            <button type="button" aria-label="下一张" onClick={() => move(1)}>→</button>
          </div>
        </section>
        <section className="wrap" id="works" aria-labelledby="works-title">
          <h2 id="works-title">全部作品</h2>
          <div className="project-grid">
            {projects.map(project => <ProjectCard key={project.id} project={project} />)}
          </div>
        </section>
      </main>
    </>
  );
}

const projectId = new URLSearchParams(window.location.search).get('project');
const selectedProject = projects.find(project => project.id === projectId);
if (selectedProject) document.title = `${selectedProject.title} · 作品集`;

createRoot(document.getElementById('root')).render(
  selectedProject ? <ProjectView project={selectedProject} /> : <App />,
);
