import { h, s, fitText } from './dom.js';
import { int } from '../core/metalearning.js';

const W = 560;
const H = 340;

const sample = (n, cap) => {
  const step = Math.max(1, Math.ceil(n / cap));
  return Array.from({ length: Math.floor((n - 1) / step) + 1 }, (_, i) => i * step);
};

const extent = (v) => [Math.min(...v), Math.max(...v)];

const frame = (label, ...kids) => {
  const svg = s('svg', { viewBox: `0 0 ${W} ${H}`, class: 'chart', role: 'img', 'aria-label': label }, ...kids);
  fitText(svg, W);
  return svg;
};

function cluster({ points, labels, real }) {
  const idx = sample(points.length, 620);
  const [x0, x1] = extent(points.map((p) => p[0]));
  const [y0, y1] = extent(points.map((p) => p[1]));
  const X = (v) => 16 + ((v - x0) / (x1 - x0)) * (W - 32);
  const Y = (v) => H - 34 - ((v - y0) / (y1 - y0)) * (H - 54);
  const k = Math.max(...labels) + 1;
  const name = (l) => (l < 0 ? 'Sin grupo' : `Grupo ${l + 1}`);
  const shown = Math.min(k, 4);
  return h('figure', {},
    h('ul', { class: 'legend' }, Array.from({ length: shown }, (_, i) => h('li', {}, h('i', { class: `key c-${i}` }), name(i))), labels.some((l) => l < 0) ? h('li', {}, h('i', { class: 'key noise' }), 'Sin grupo') : null),
    frame('Muestras agrupadas, proyectadas en dos dimensiones',
      idx.map((i) => s('circle', { cx: X(points[i][0]).toFixed(1), cy: Y(points[i][1]).toFixed(1), r: 4, class: labels[i] < 0 ? 'noise' : `c-${Math.min(labels[i], 3)}`, 'data-tip': `${name(labels[i])}${real && i >= real ? ', muestra sintética' : ''}` })),
      s('text', { x: 16, y: H - 8, class: 'axis', text: 'Componente principal 1 (horizontal) y 2 (vertical)' })),
    h('figcaption', { text: `Se dibujan ${idx.length} de ${int(points.length)} muestras simuladas.` }));
}

function scatter({ truth, guess }) {
  const idx = sample(truth.length, 420);
  const [lo, hi] = extent([...truth, ...guess]);
  const X = (v) => 46 + ((v - lo) / (hi - lo)) * (W - 62);
  const Y = (v) => H - 44 - ((v - lo) / (hi - lo)) * (H - 60);
  const ticks = Array.from({ length: 4 }, (_, i) => lo + ((hi - lo) * (i + 0.5)) / 4).map(Math.round);
  const f = (v) => v.toFixed(1).replace('.', ',');
  return h('figure', {},
    frame('Valor real frente a valor predicho',
      ticks.map((t) => [s('path', { d: `M46 ${Y(t)}H${W - 16}`, class: 'gridline' }), s('text', { x: 40, y: Y(t), dy: '.35em', class: 'axis', 'text-anchor': 'end', text: t }), s('text', { x: X(t), y: H - 26, class: 'axis', 'text-anchor': 'middle', text: t })]),
      s('path', { d: `M${X(lo)} ${Y(lo)}L${X(hi)} ${Y(hi)}`, class: 'diagonal' }),
      idx.map((i) => s('circle', { cx: X(truth[i]).toFixed(1), cy: Y(guess[i]).toFixed(1), r: 4, class: 'c-0', 'data-tip': `Real ${f(truth[i])}, predicho ${f(guess[i])}` })),
      s('text', { x: (W + 46) / 2, y: H - 6, class: 'axis', 'text-anchor': 'middle', text: 'Valor real (eje vertical: predicho)' })),
    h('figcaption', { text: 'Muestras de prueba, que el modelo no vio. En la línea, la predicción es exacta.' }));
}

function matrix({ matrix: M, classes }) {
  const top = Math.max(...M.flat());
  return h('figure', {},
    h('div', { class: 'scroll' }, h('table', { class: 'matrix' },
      h('thead', {}, h('tr', {}, h('th', { scope: 'col', text: 'Clase real' }), classes.map((c, i) => h('th', { scope: 'col', title: c, 'aria-label': c, text: 'ABCDE'[i] })))),
      h('tbody', {}, M.map((row, i) => h('tr', {}, h('th', { scope: 'row', text: `${'ABCDE'[i]}. ${classes[i]}` }), row.map((v) => h('td', { style: `--v:${(v / top).toFixed(2)}`, text: v }))))))),
    h('figcaption', { text: 'Muestras de prueba. Cada fila es la clase real y cada columna, la que predijo el modelo.' }));
}

export const plot = (p) => ({ cluster, scatter, matrix })[p.kind](p);

export function tooltips(root) {
  const tip = h('div', { class: 'tip', role: 'status', hidden: true });
  document.body.append(tip);
  const hide = () => {
    tip.hidden = true;
  };
  root.addEventListener('pointermove', (e) => {
    const t = e.target.closest?.('[data-tip]');
    if (!t) return hide();
    tip.textContent = t.dataset.tip;
    tip.hidden = false;
    const w = tip.offsetWidth;
    tip.style.transform = `translate(${Math.max(8, Math.min(innerWidth - w - 8, e.clientX + 14))}px,${Math.max(8, e.clientY - 38)}px)`;
  });
  root.addEventListener('pointerleave', hide);
  addEventListener('scroll', hide, { passive: true });
}
