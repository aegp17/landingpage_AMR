import { h, s, pulse, TONE } from './dom.js';

const L = 72;
const C = 210;
const R = 348;

const NODES = {
  acq: [L, 26, 'Adquirir', 'datos', 'kml'], prep: [C, 26, 'Preparar', 'datos', 'kml'],
  d1: [C, 100, '¿Mismas', 'variables?', 'ask'], mtransfer: [R, 100, 'Transferir', 'modelo', 'mkl'],
  d2: [C, 178, '¿Variables', 'similares?', 'ask'], ptransfer: [L, 178, 'Transferir', 'parámetros', 'mkl'], selmodel: [R, 178, 'Elegir', 'Meta-Model', 'mkl'],
  d3: [C, 256, '¿2.000', 'registros?', 'ask'],
  d4: [C, 334, '¿Datos', 'similares?', 'ask'],
  seldata: [C, 410, 'Elegir en', 'Meta-Dataset', 'mkl'], dtransfer: [L, 410, 'Transferir', 'datos', 'kml'], synth: [R, 410, 'Generar datos', 'sintéticos', 'kml'],
  metads: [C, 486, 'Registrar', 'Meta-Dataset', 'mkl'],
  selfeat: [L, 560, 'Elegir', 'Meta-Feature', 'mkl'], feat: [C, 560, 'Preparar', 'variables', 'kml'], create: [R, 560, 'Crear', 'modelo', 'kml'],
  metamodel: [C, 634, 'Registrar', 'Meta-Model', 'mkl'], end: [R, 634, 'Fin', '', 'end']
};

const EDGES = {
  'acq>prep': 'M130 26H152', 'prep>d1': 'M210 47V70', 'd1>mtransfer': 'M280 100H290', 'mtransfer>selmodel': 'M348 121V157',
  'selmodel>end': 'M406 178H414V634H406', 'd1>d2': 'M210 130V148', 'd2>ptransfer': 'M140 178H130', 'ptransfer>d3': 'M72 199V217H210V226',
  'd2>d3': 'M210 208V226', 'd3>metads': 'M140 256H6V486H152', 'd3>d4': 'M210 286V304', 'd4>seldata': 'M210 364V389',
  'seldata>dtransfer': 'M152 410H130', 'seldata>synth': 'M268 410H290', 'dtransfer>metads': 'M72 431V448H200V465', 'synth>metads': 'M348 431V448H220V465',
  'metads>selfeat': 'M210 507V523H72V539', 'selfeat>feat': 'M130 560H152', 'feat>create': 'M268 560H290', 'create>metamodel': 'M348 581V597H210V613', 'metamodel>end': 'M268 634H290'
};

const ANSWERS = [[284, 92, 'Sí'], [216, 143, 'No'], [146, 170, 'Sí', 'end'], [216, 221, 'No'], [134, 248, 'Sí', 'end'], [216, 299, 'No']];

export class FlowView {
  constructor(root) {
    this.nodes = new Map();
    this.paths = new Map();
    const edges = Object.entries(EDGES).map(([key, d]) => {
      const p = s('path', { d, class: 'flow-edge', 'marker-end': 'url(#flow-arrow)' });
      this.paths.set(key, p);
      return p;
    });
    const nodes = Object.entries(NODES).map(([id, [x, y, a, b, kind]]) => {
      const g = s('g', { class: `flow-node ${kind}`, transform: `translate(${x} ${y})` },
        kind === 'ask' ? s('path', { d: 'M-70 0 0 -30 70 0 0 30z' }) : s('rect', { x: -58, y: -21, width: 116, height: 42, rx: kind === 'end' ? 21 : 6 }),
        s('text', { y: b ? -3 : 5, text: a }), b ? s('text', { y: 13, text: b }) : null);
      this.nodes.set(id, g);
      return g;
    });
    this.svg = s('svg', { viewBox: '0 0 420 660', class: 'flow', role: 'img', 'aria-label': 'Flujo del meta-aprendizaje: cuatro decisiones llevan a transferir un modelo, transferir datos o generarlos.' },
      s('defs', {}, s('marker', { id: 'flow-arrow', viewBox: '0 0 8 8', refX: 7, refY: 4, markerWidth: 7, markerHeight: 7, orient: 'auto-start-reverse' }, s('path', { d: 'M0 0 8 4 0 8z', class: 'flow-head' }))),
      edges, nodes, ANSWERS.map(([x, y, t, anchor]) => s('text', { x, y, class: 'flow-answer', 'text-anchor': anchor ?? 'start', text: t })));
    root.replaceChildren(this.svg, h('ul', { class: 'legend center' }, [['ask', 'Decisión'], ['mkl', 'Meta-conocimiento'], ['kml', 'Modelado']].map(([c, t]) => h('li', {}, h('i', { class: `key line-${c}` }), t))));
  }

  reset() {
    this.last = null;
    for (const e of [...this.nodes.values(), ...this.paths.values()]) e.classList.remove('done', 'on');
  }

  go(id, type, ms) {
    for (const n of this.nodes.values()) n.classList.remove('on');
    for (const p of this.paths.values()) p.classList.remove('on');
    this.nodes.get(id)?.classList.add('done', 'on');
    const path = this.paths.get(`${this.last}>${id}`);
    if (path) {
      path.classList.add('done', 'on');
      if (ms) pulse(this.svg, path, TONE[type] ?? 'ink', ms);
    }
    this.last = id;
  }
}
