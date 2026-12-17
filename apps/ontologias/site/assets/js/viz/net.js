import { h, s, pulse, TONE } from './dom.js';

export class Net {
  constructor(root, { groups, edges = [], columns = false, label }) {
    this.root = root;
    this.nodes = new Map();
    this.paths = new Map();
    this.active = [];
    this.columns = columns;
    this.lines = s('svg', { class: 'net-lines', 'aria-hidden': 'true' });
    this.body = h('div', { class: columns ? 'net-body net-columns' : 'net-body' });
    root.replaceChildren(h('div', { class: 'net', role: 'group', 'aria-label': label }, this.lines, this.body));
    this.edges = edges.map((e) => (typeof e === 'string' ? { from: e.split('>')[0], to: e.split('>')[1] } : e));
    this.setGroups(groups);
    this.observer = new ResizeObserver(() => this.draw());
    this.observer.observe(this.body);
  }

  setGroups(groups) {
    this.nodes.clear();
    this.body.replaceChildren(...groups.map((g) => h('div', { class: `net-group${g.strong ? ' strong' : ''}` },
      h('p', { class: 'net-title', text: g.title }),
      h('div', { class: 'net-nodes' }, g.nodes.map(([id, name, sub, tone]) => {
        const el = h('div', { class: `net-node${tone ? ` is-${tone}` : ''}`, 'data-id': id }, h('span', { class: 'net-name', text: name }), sub ? h('span', { class: 'net-sub', text: sub }) : null);
        this.nodes.set(id, el);
        return el;
      })))));
  }

  setEdges(edges) {
    this.edges = edges;
    this.draw();
  }

  static across(a, b) {
    const x1 = a.x + a.w / 2;
    const x2 = b.x - b.w / 2;
    const m = (x2 - x1) / 2;
    return `M${x1} ${a.y}C${x1 + m} ${a.y} ${x2 - m} ${b.y} ${x2} ${b.y}`;
  }

  static route(a, b) {
    const dy = b.y - a.y;
    const dx = b.x - a.x;
    if (Math.abs(dy) > (a.h + b.h) / 2) {
      const sign = Math.sign(dy);
      const y1 = a.y + (sign * a.h) / 2;
      const y2 = b.y - (sign * b.h) / 2;
      const m = (y2 - y1) / 2;
      return `M${a.x} ${y1}C${a.x} ${y1 + m} ${b.x} ${y2 - m} ${b.x} ${y2}`;
    }
    const sign = Math.sign(dx) || 1;
    const x1 = a.x + (sign * a.w) / 2;
    const x2 = b.x - (sign * b.w) / 2;
    if (Math.abs(x2 - x1) < 40) return `M${x1} ${a.y}L${x2} ${b.y}`;
    const up = a.y - a.h / 2;
    return `M${a.x} ${up}C${a.x} ${up - 22} ${b.x} ${up - 22} ${b.x} ${b.y - b.h / 2}`;
  }

  draw() {
    const base = this.lines.getBoundingClientRect();
    if (!base.width) return;
    const box = (id) => {
      const r = this.nodes.get(id)?.getBoundingClientRect();
      return r && { x: r.left - base.left + r.width / 2, y: r.top - base.top + r.height / 2, w: r.width, h: r.height };
    };
    this.paths.clear();
    this.lines.replaceChildren(...this.edges.flatMap((e) => {
      const a = box(e.from);
      const b = box(e.to);
      if (!a || !b) return [];
      const key = `${e.from}>${e.to}`;
      const p = s('path', { d: this.columns ? Net.across(a, b) : Net.route(a, b), class: `net-edge${e.tone ? ` tone-${e.tone}` : ''}${this.active.includes(key) ? ' on' : ''}` });
      this.paths.set(key, p);
      return [p];
    }));
  }

  fire(pairs, type, ms) {
    const tone = TONE[type] ?? 'ink';
    this.active = [];
    for (const p of this.paths.values()) p.classList.remove('on');
    for (const n of this.nodes.values()) n.classList.remove('on', 'to');
    for (const [from, to] of pairs) {
      const key = this.paths.has(`${from}>${to}`) ? `${from}>${to}` : `${to}>${from}`;
      const path = this.paths.get(key);
      this.active.push(key);
      this.nodes.get(from)?.classList.add('on');
      this.nodes.get(to)?.classList.add('on', 'to');
      if (!path) continue;
      path.classList.add('on');
      if (!ms) continue;
      if (key === `${from}>${to}`) pulse(this.lines, path, tone, ms);
      else {
        const back = s('path', { d: path.getAttribute('d'), class: 'net-ghost' });
        this.lines.append(back);
        const total = back.getTotalLength();
        pulse(this.lines, { getTotalLength: () => total, getPointAtLength: (l) => path.getPointAtLength(total - l) }, tone, ms);
        back.remove();
      }
    }
  }

  clear() {
    this.fire([], 'control', 0);
  }

  destroy() {
    this.observer.disconnect();
  }
}
