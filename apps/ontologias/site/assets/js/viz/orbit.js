import { h, s, fitText } from './dom.js';
import { rng } from '../core/ml.js';

const W = 640;
const H = 520;
const CX = 320;
const CY = 262;

const radius = (score) => 232 - Math.min(2, score) * 92;

export class OrbitView {
  constructor(root, onPick) {
    this.onPick = onPick;
    this.ring = s('circle', { cx: CX, cy: CY, class: 'ring' });
    this.ringLabel = s('text', { x: CX, class: 'ring-label', 'text-anchor': 'middle' });
    this.links = s('g');
    this.dots = s('g');
    this.core = s('g');
    this.svg = s('svg', { viewBox: `0 0 ${W} ${H}`, class: 'orbit', role: 'img', 'aria-label': 'Conceptos alrededor de los términos buscados. Cuanto mayor es su peso, más cerca están del centro; el círculo es el umbral.' },
      [2, 1.5, 1, 0.5].map((v) => s('circle', { cx: CX, cy: CY, r: radius(v), class: 'grid' })),
      this.ring, this.links, this.dots, this.core, this.ringLabel);
    this.legend = h('ul', { class: 'legend' });
    root.replaceChildren(h('div', { class: 'scene-wrap' }, this.svg), this.legend);
    fitText(this.svg, W);
    this.reset();
  }

  reset() {
    this.items = new Map();
    this.links.replaceChildren();
    this.dots.replaceChildren();
    this.core.replaceChildren();
    this.legend.replaceChildren();
  }

  place(matches, roots) {
    const r = rng(12);
    const side = { both: [], a: [], b: [] };
    for (const m of matches) {
      const [a, b] = m.detail.map((d) => d.weight > 0);
      side[a && b ? 'both' : b && !a ? 'b' : 'a'].push(m);
    }
    const named = new Set([...side.both, ...side.b.filter((m) => m.score >= 1).slice(0, 8)]);
    const spread = (list, from, to) => list.forEach((m, i) => {
      const angle = from + ((i * 0.618 + 0.07) % 1) * (to - from);
      const q = radius(m.score) + (r() - 0.5) * 9;
      this.items.set(m.label, { m, angle, x: CX + Math.cos(angle) * q, y: CY + Math.sin(angle) * q, far: 238 + r() * 30 });
    });
    side.both.forEach((m, i) => {
      const sign = i % 2 ? 1 : -1;
      const q = Math.max(radius(m.score), 44 + Math.floor(i / 2) * 42);
      this.items.set(m.label, { m, angle: (sign * Math.PI) / 2, x: CX, y: CY + sign * q, far: 250, sign });
    });
    spread(side.a, Math.PI * 0.6, Math.PI * 1.4);
    spread(side.b, -Math.PI * 0.4, Math.PI * 0.4);
    this.dots.replaceChildren(...[...this.items.values()].map((it) => {
      const x = CX + Math.cos(it.angle) * it.far * 1.15;
      const y = CY + Math.sin(it.angle) * it.far;
      it.el = s('g', { class: `concept src-${this.sources.indexOf(it.m.source)}`, style: `transform:translate(${x}px,${y}px)`, 'data-tip': it.m.label },
        s('circle', { r: 11, class: 'hit' }), s('circle', { r: 5.5, class: 'dot' }), named.has(it.m) ? s('text', { x: it.sign ? 0 : 11, y: it.sign ? it.sign * 17 : 0, dy: '.35em', class: 'concept-label', 'text-anchor': it.sign ? 'middle' : 'start', text: it.m.label.length > 25 ? `${it.m.label.slice(0, 23)}…` : it.m.label }) : null);
      it.el.addEventListener('click', () => this.onPick?.(it.m));
      return it.el;
    }));
    this.core.replaceChildren(...roots.map((t, i) => s('text', { x: CX + (roots.length > 1 ? (i ? 8 : -8) : 0), y: CY, dy: '.35em', class: 'core-label', 'text-anchor': roots.length > 1 ? (i ? 'start' : 'end') : 'middle', text: t.term })));
  }

  render(state, threshold, sources) {
    this.sources = sources.map((x) => x.id);
    this.ring.setAttribute('r', radius(threshold));
    this.ringLabel.setAttribute('y', CY + radius(threshold) + 18);
    this.ringLabel.textContent = `Umbral ${Math.round(threshold * 100)} %`;
    if (state.sources && !this.legend.childElementCount) this.legend.replaceChildren(...this.sources.map((id, i) => h('li', {}, h('i', { class: `key src-${i}` }), id)), h('li', {}, h('i', { class: 'key out' }), 'Descartado'));
    if (state.roots && !this.core.childElementCount) this.core.replaceChildren(...state.roots.map((t, i) => s('text', { x: CX + (i ? 8 : -8), y: CY, dy: '.35em', class: 'core-label', 'text-anchor': i ? 'start' : 'end', text: t.term })));
    if (state.matches && !this.items.size) {
      this.place(state.matches, state.roots);
      this.svg.getBoundingClientRect();
    }
    if (!this.items.size) return;
    const linked = new Set((state.linked ? state.concepts : []).filter((c) => c.link).map((c) => c.label));
    const ties = [];
    for (const it of this.items.values()) {
      if (state.weighed) it.el.style.transform = `translate(${it.x}px,${it.y}px)`;
      const inside = it.m.score >= threshold;
      it.el.classList.toggle('out', Boolean(state.filtered) && !inside);
      it.el.classList.toggle('linked', linked.has(it.m.label));
      if (state.concepts && inside) ties.push(s('path', { d: `M${CX + Math.cos(it.angle) * 26} ${CY + Math.sin(it.angle) * 18}L${it.x} ${it.y}`, class: 'spoke' }));
    }
    this.links.replaceChildren(...ties);
  }
}
