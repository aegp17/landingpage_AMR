import { h, s, fitText } from './dom.js';
import { rng } from '../core/ml.js';
import { PEOPLE, AMBULANCES, SENSORS } from '../core/misci.js';

const W = 640;
const H = 520;
const HOSPITAL = { x: 590, y: 400 };

function skyline(seed, base, min, max, cls) {
  const r = rng(seed);
  const g = s('g', { class: cls });
  let x = -10;
  while (x < W) {
    const w = 30 + r() * 38;
    const tall = min + r() * (max - min);
    g.append(s('rect', { x: x.toFixed(1), y: (base - tall).toFixed(1), width: (w - 3).toFixed(1), height: tall.toFixed(1), class: 'building' }));
    if (cls === 'near') {
      for (let wy = base - tall + 10; wy < base - 46; wy += 14) {
        for (let wx = x + 7; wx < x + w - 11; wx += 11) if (r() < 0.3) g.append(s('rect', { x: wx.toFixed(1), y: wy.toFixed(1), width: 4.5, height: 6.5, class: r() < 0.3 ? 'window cool' : 'window' }));
      }
    }
    x += w;
  }
  return g;
}

const person = (p) => s('g', { class: `person${p.role ? ' patient' : ''}`, 'data-id': p.id, style: `transform:translate(${p.x}px,${p.y}px)` },
  s('circle', { class: 'halo', r: 26, cy: -2 }),
  s('circle', { r: 6.5, cy: -15, class: 'body' }),
  s('path', { d: 'M-8.5 12v-10a8.5 8.5 0 0 1 17 0v10z', class: 'body' }),
  s('text', { y: 14, dy: '1em', class: 'scene-label', text: p.name }));

const ambulance = (a) => s('g', { class: `ambulance${a.state === 'ocupada' ? ' busy' : ''}`, 'data-id': a.id, style: `transform:translate(${a.x}px,${a.y}px)` },
  s('rect', { x: -19, y: -20, width: 26, height: 17, rx: 2.5, class: 'van' }),
  s('path', { d: 'M8 -15h7l5 6v6H8z', class: 'van' }),
  s('path', { d: 'M-9 -15v7M-12.5 -11.5h7', class: 'van-cross' }),
  s('rect', { x: -2, y: -24, width: 6, height: 4, rx: 1, class: 'siren' }),
  s('circle', { cx: -11, cy: -2, r: 4, class: 'wheel' }),
  s('circle', { cx: 12, cy: -2, r: 4, class: 'wheel' }));

const sensor = (d) => s('g', { class: 'sensor', 'data-id': d.id, transform: `translate(${d.x} ${d.y})` },
  s('path', { d: `M0 0V${400 - d.y}`, class: 'mast' }),
  s('circle', { r: 15, class: 'halo' }),
  s('circle', { r: 5, class: 'eye' }),
  s('text', { y: -14, class: 'scene-label', text: d.label }),
  s('text', { y: -14, dy: '-1.15em', class: 'scene-value', text: `${d.value} ${d.unit}` }));

export class CityView {
  constructor(root) {
    this.sky = s('g', { class: 'sky' });
    this.ties = s('g', { class: 'ties' });
    this.people = new Map(PEOPLE.map((p) => [p.id, person(p)]));
    this.vans = new Map(AMBULANCES.map((a) => [a.id, ambulance(a)]));
    this.svg = s('svg', { viewBox: `0 0 ${W} ${H}`, class: 'city', role: 'img', 'aria-label': 'Ciudad de noche. Cada dato publicado aparece como una estrella unida a las demás.' },
      skyline(5, 412, 70, 150, 'far'),
      skyline(19, 416, 50, 124, 'near'),
      s('g', { class: 'hospital', transform: `translate(${HOSPITAL.x} ${HOSPITAL.y})` },
        s('rect', { x: -40, y: -92, width: 84, height: 108, class: 'hospital-wall' }),
        s('path', { d: 'M2 -76v26M-11 -63h26', class: 'hospital-cross' }),
        s('path', { d: 'M-28 -30h12M-28 -12h12M-4 -30h12M-4 -12h12M20 -30h12M20 -12h12', class: 'hospital-lights' })),
      s('rect', { x: 0, y: 416, width: W, height: 44, class: 'walk' }),
      s('rect', { x: 0, y: 460, width: W, height: 60, class: 'road' }),
      s('path', { d: `M0 492H${W}`, class: 'lane' }),
      this.sky,
      SENSORS.map(sensor),
      this.ties,
      [...this.people.values()],
      [...this.vans.values()]);
    this.count = h('p', { class: 'scene-count', 'aria-hidden': 'true' });
    root.replaceChildren(h('div', { class: 'scene-wrap' }, this.svg, this.count));
    fitText(this.svg, W);
    this.reset();
  }

  reset() {
    this.placed = new Map();
    this.drawn = 0;
    this.hubs = 0;
    this.sky.replaceChildren();
    this.ties.replaceChildren();
    this.svg.classList.remove('published', 'alarm');
    for (const p of PEOPLE) this.move(this.people.get(p.id), p.x, p.y, '');
    for (const a of AMBULANCES) this.move(this.vans.get(a.id), a.x, a.y, '');
    this.count.textContent = '';
    this.svg.querySelectorAll('.glow').forEach((e) => e.classList.remove('glow'));
  }

  move(el, x, y, cls) {
    el.style.transform = `translate(${x}px,${y}px)`;
    el.classList.toggle('active', Boolean(cls));
  }

  star(id, near) {
    if (this.placed.has(id)) return this.placed.get(id);
    const r = rng([...id].reduce((a, c) => (a * 31 + c.charCodeAt(0)) >>> 0, 7));
    const world = id.startsWith('dbr:');
    let x;
    let y;
    if (near && !world) {
      const angle = r() * Math.PI * 2;
      const d = 14 + r() * 20;
      x = near.x + Math.cos(angle) * d;
      y = near.y + Math.sin(angle) * d * 0.8;
    } else {
      const n = this.hubs++;
      x = 38 + ((n * 0.7549 + 0.11) % 1) * 564;
      y = (world ? 26 : 62) + ((n * 0.5698 + 0.3) % 1) * (world ? 52 : 120);
    }
    const p = { x: Math.max(14, Math.min(626, x)), y: Math.max(14, Math.min(214, y)), id };
    this.placed.set(id, p);
    const kind = world ? 'world' : id.startsWith('"') ? 'literal' : near ? 'leaf' : 'hub';
    this.sky.append(s('circle', { cx: p.x.toFixed(1), cy: p.y.toFixed(1), r: { world: 4.2, hub: 3.1, leaf: 2.1, literal: 1.5 }[kind], class: `star ${kind}`, 'data-tip': id, style: `animation-delay:${(this.delay++ * 22) % 900}ms` }));
    return p;
  }

  render(state, store) {
    this.svg.classList.toggle('alarm', Boolean(state.alarm));
    this.svg.classList.toggle('published', Boolean(state.published));
    const glow = state.glow ?? [];
    this.people.forEach((el) => el.classList.toggle('glow', glow.includes('people')));
    this.vans.forEach((el) => el.classList.toggle('glow', glow.includes('ambulances')));
    this.svg.querySelectorAll('.sensor').forEach((el) => el.classList.toggle('glow', glow.includes('sensors')));
    this.svg.querySelector('.hospital').classList.toggle('glow', glow.includes('hospital'));
    const total = state.triples ?? 0;
    if (total > this.drawn) {
      this.delay = 0;
      const lines = [];
      for (const [subject, , object] of store.list.slice(this.drawn, total)) {
        const a = this.star(subject);
        const b = this.star(object, a);
        lines.push(s('path', { d: `M${a.x.toFixed(1)} ${a.y.toFixed(1)}L${b.x.toFixed(1)} ${b.y.toFixed(1)}`, pathLength: 1, class: object.startsWith('dbr:') ? 'tie world' : 'tie', style: `animation-delay:${(this.delay * 22) % 900}ms` }));
      }
      this.sky.prepend(...lines);
      this.drawn = total;
      this.count.textContent = `${total} tripletas`;
    }
    const ana = PEOPLE[0];
    this.people.forEach((el, id) => el.classList.toggle('helper', Boolean(state.helpers?.includes(id))));
    this.ties.replaceChildren(...(state.helpers ?? []).map((id) => {
      const p = PEOPLE.find((q) => q.id === id);
      const walking = state.walking?.includes(id);
      const m = (p.x + ana.x) / 2;
      return s('path', { d: `M${p.x} ${p.y - 18}Q${m} ${p.y - 18 - Math.abs(p.x - ana.x) * 0.34} ${ana.x} ${ana.y - 22}`, class: walking ? 'help walking' : 'help' });
    }));
    (state.walking ?? []).forEach((id) => {
      const p = PEOPLE.find((q) => q.id === id);
      this.move(this.people.get(id), ana.x + Math.sign(p.x - ana.x) * 42, ana.y + 4, 'active');
    });
    if (state.ambulance) {
      const a = AMBULANCES.find((q) => q.id === state.ambulance);
      const x = state.arrive ? ana.x + 56 : (a.x + ana.x) / 2 + 40;
      this.move(this.vans.get(a.id), x, a.y, 'active');
    }
  }
}
