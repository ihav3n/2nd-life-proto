import { useState, useRef, useEffect, useLayoutEffect } from 'react';
import { createRoot } from 'react-dom/client';
import { makeProfileChart, profileAxes, profilePoint, renderProfileMetrics } from '/src/features/profile/profile-chart.js';
import { ProfileMetrics } from '/src/features/profile/ProfileMetrics.jsx';
import '/src/styles/index.css';
import './screen.css';

const view = new URLSearchParams(location.search).get('view');
const original = view === 'base';
const map = view === 'map';
const samples = Object.fromEntries(profileAxes.map(([key,,score]) => [key, score]));
const examples = [
  'Мне нужно время. Я отвечу завтра.',
  'Кажется, тебя это задело. Я правильно понимаю?',
  'Сегодня не получается? Давай выберем другой день.',
  'Давай поменяемся ролями. Что бы ты мне ответил?',
  'О чём мы можем договориться уже сейчас?',
  'Мне обидно. Мне трудно в этом признаться.',
];
const wrap = n => (n + profileAxes.length) % profileAxes.length;
const offset = (i, active) => wrap(i - active + 3) - 3;

function Diagram({active, select}) {
  const host = useRef(null);
  useLayoutEffect(() => {
    const chart = makeProfileChart(samples);
    if (!original) chart.querySelectorAll('.portrait-axis-label').forEach(t => t.remove());
    host.current.append(chart);
    return () => chart.remove();
  }, []);
  const marker = original ? null : profilePoint(active, profileAxes[active][2]);
  return <div className="geometry">
    {marker && <span className="marker" aria-hidden="true" style={{left:(marker.x + 30) / 3.64 + '%', top:(marker.y + 30) / 3.64 + '%'}}/>}
    <div ref={host} aria-hidden="true" />
    {!original && profileAxes.map(([key, label, score], i) => {
      const {x, y} = profilePoint(i, score);
      return <button key={key} className="point" tabIndex={-1} aria-hidden="true"
        style={{left:(x + 30) / 3.64 + '%', top:(y + 30) / 3.64 + '%'}}
        onClick={() => select(i)} />;
    })}
  </div>;
}

function Example({active, select}) {
  const step = side => <button aria-label={side === 1 ? 'Следующее качество' : 'Предыдущее качество'}
    onClick={() => select(wrap(active + side))}>
    <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round">
      <path d={side === 1 ? 'M9 5l7 7-7 7' : 'M15 5l-7 7 7 7'}/>
    </svg>
  </button>;
  return <div className="example">
    {step(-1)}
    <div aria-live="polite" aria-atomic="true">
      <div key={active}>
        <p>{map ? (active === 1 ? 'Эмоциональный интеллект' : profileAxes[active][1]) + ' в разговоре' : 'Пример фразы'}</p>
        <blockquote>«{examples[active].replace(/\.$/, '')}»</blockquote>
      </div>
    </div>
    {step(1)}
  </div>;
}

function Portrait() {
  const [active, setActive] = useState(0);
  const gesture = useRef(null);
  const swiped = useRef(false);
  useEffect(() => {
    if (original) return;
    function receive(e) {
      if (e.source === parent && e.origin === location.origin && Number.isInteger(e.data) && profileAxes[e.data]) setActive(e.data);
    }
    window.addEventListener('message', receive);
    return () => window.removeEventListener('message', receive);
  }, []);
  function select(i) {
    setActive(i);
    if (window !== parent) parent.postMessage(i, location.origin);
  }
  function swipe(e) {
    if (!gesture.current) return;
    const dx = e.clientX - gesture.current.x;
    const dy = e.clientY - gesture.current.y;
    gesture.current = null;
    const horizontal = Math.abs(dx) > Math.abs(dy);
    const delta = horizontal ? dx : dy;
    if (Math.abs(delta) <= 32 || (!horizontal && map)) return;
    swiped.current = true;
    select(wrap(active - Math.sign(delta)));
  }
  const labels = <div className="qualities" role="group" aria-label="Качества">
    {profileAxes.map(([key, name, score], i) => {
      const distance = offset(i, active);
      return <button key={key} data-axis={i} aria-pressed={active === i} aria-hidden={!map && Math.abs(distance) > 1}
        style={{'--offset':distance}} data-far={!map && Math.abs(distance) > 1}
        tabIndex={map || active === i ? 0 : -1} onClick={() => select(i)}>
        <span>{name}</span><strong>{score}<small>%</small></strong>
      </button>;
    })}
  </div>;
  return <div className="explore" onClickCapture={e => {
    if (swiped.current && e.detail) e.stopPropagation();
  }} onPointerDown={e => {
    swiped.current = false;
    gesture.current = {x:e.clientX,y:e.clientY};
    (e.target.closest('button') ?? e.currentTarget).setPointerCapture(e.pointerId);
  }} onPointerUp={swipe} onPointerCancel={() => gesture.current = null}
    onKeyDown={e => {
      const dir = {ArrowRight:1,ArrowDown:1,ArrowLeft:-1,ArrowUp:-1}[e.key];
      if (!dir) return;
      e.preventDefault();
      const i = wrap(active + dir);
      select(i);
      e.currentTarget.querySelector('[data-axis="' + i + '"]').focus({preventScroll:true});
    }}>
    <div className="figure">
      <Diagram active={active} select={select}/>
      {map && labels}
    </div>
    {!map && labels}
    <Example active={active} select={select}/>
  </div>;
}

function Result() {
  useLayoutEffect(() => {
    if (original) renderProfileMetrics(document.getElementById('quiz-result-metrics'), samples);
  }, []);
  return <section className={'profile-quiz space-view ' + view}>
    <section className="quiz-result" id="quiz-result">
      <div className="quiz-result-body">
        <header>
          <h1>Ваш портрет общения</h1>
          <p>Вы чаще говорили прямо о своих чувствах.</p>
        </header>
        {original ? <div className="quiz-result-portrait">
          <div className="quiz-chart"><Diagram/></div>
          <ProfileMetrics id="quiz-result-metrics"/>
        </div> : <Portrait/>}
      </div>
      <footer className="intro-footer">
        {original && <><span className="quiz-result-fade"/><span className="quiz-result-fade"/></>}
        <button className="primary-button" onClick={() => window.top.location.href = '/?plain=1&preview=home'}>К практике</button>
      </footer>
    </section>
  </section>;
}
createRoot(document.querySelector('main')).render(<Result/>);
