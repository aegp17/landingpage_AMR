import { h } from './viz/dom.js';
import { T, B, F, not, and, or, implies, Reasoner } from './core/rm3.js';
import { PHENOMENA, MEASURES, counterfactual } from './data/dialectic.js';

const V = [T, B, F];
const cls = (v) => ({ T: 't', B: 'b', F: 'f' })[v];
const cell = (v) => h('td', { class: cls(v), text: v });

const unary = () => h('table', { class: 'truth' }, h('caption', { text: 'No A' }), h('thead', {}, h('tr', {}, h('th', { scope: 'col', text: 'A' }), h('th', { scope: 'col', text: '¬A' }))), h('tbody', {}, V.map((a) => h('tr', {}, h('th', { scope: 'row', text: a }), cell(not(a))))));
const binary = (name, symbol, f) => h('table', { class: 'truth' }, h('caption', { text: name }), h('thead', {}, h('tr', {}, h('th', { scope: 'col', text: symbol }), V.map((b) => h('th', { scope: 'col', text: b })))), h('tbody', {}, V.map((a) => h('tr', {}, h('th', { scope: 'row', text: a }), V.map((b) => cell(f(a, b)))))));

const run = (source) => {
  const r = new Reasoner().load(source).saturate();
  return r.conjectures.map((c) => r.prove(c.formula));
};

function verdict(source) {
  const results = run(source);
  const yes = results.every((x) => x.theorem);
  return h('p', { class: `verdict ${yes ? 't' : 'f'}` }, h('strong', { text: yes ? 'Se prueba' : 'No se prueba' }), ` Valor ${results.map((x) => x.value).join(' y ')}`);
}

function detail(item) {
  const out = [h('h4', { text: item.question })];
  if (item.threshold) {
    const box = h('div');
    const show = (u) => {
      const source = counterfactual(u);
      box.replaceChildren(
        h('ul', { class: 'measures' }, MEASURES.map((m) => h('li', { class: m.value > u ? 'in' : '' }, h('span', { text: m.topic.replace(/_/g, ' ') }), h('span', { class: 'track' }, h('i', { style: `width:${m.value * 100}%` }), h('b', { style: `left:${u * 100}%` })), h('span', { text: m.value.toFixed(2).replace('.', ',') })))),
        verdict(source),
        h('details', {}, h('summary', { text: 'Ver los axiomas' }), h('pre', { class: 'code', tabindex: 0, text: source })));
    };
    const value = h('output', { for: 'similarity', text: '0,45' });
    out.push(h('div', { class: 'field range' }, h('label', { for: 'similarity', text: 'Umbral' }), h('input', { id: 'similarity', type: 'range', min: 25, max: 60, step: 1, value: 45, oninput: (e) => {
      const u = Number(e.target.value) / 100;
      value.textContent = u.toFixed(2).replace('.', ',');
      show(u);
    } }), value), box, h('p', { text: item.answer }));
    show(item.threshold);
    return out;
  }
  out.push(verdict(item.source), h('p', { text: item.answer }));
  if (item.adjustment) {
    const printed = item.printed ? run(item.printed).every((x) => x.theorem) : null;
    out.push(h('p', { class: 'note', text: `Ajuste: ${item.adjustment}${printed === false ? ' Con el texto impreso, la conjetura no llega a probarse.' : ''}` }));
  }
  out.push(h('details', {}, h('summary', { text: 'Ver los axiomas' }), h('pre', { class: 'code', tabindex: 0, text: item.source })));
  return out;
}

export function mountDialectic(root) {
  const panel = h('div', { class: 'phenomenon', id: 'phenomenon', role: 'tabpanel' });
  const buttons = PHENOMENA.map((item) => h('button', { type: 'button', role: 'tab', id: `ph-${item.id}`, 'aria-controls': 'phenomenon', onclick: () => open(item) }, h('span', { text: item.name }), h('small', { text: item.page })));
  const open = (item) => {
    buttons.forEach((b) => {
      const on = b.id === `ph-${item.id}`;
      b.setAttribute('aria-selected', on);
      b.tabIndex = on ? 0 : -1;
    });
    panel.setAttribute('aria-labelledby', `ph-${item.id}`);
    panel.replaceChildren(...detail(item));
  };
  const list = h('div', { class: 'phenomena', role: 'tablist', 'aria-label': 'Fenómenos dialécticos' }, buttons);
  list.addEventListener('keydown', (e) => {
    const i = buttons.indexOf(document.activeElement);
    const d = { ArrowDown: 1, ArrowRight: 1, ArrowUp: -1, ArrowLeft: -1 }[e.key];
    if (i < 0 || !d) return;
    e.preventDefault();
    const b = buttons[(i + d + buttons.length) % buttons.length];
    b.focus();
    b.click();
  });
  root.replaceChildren(h('div', { class: 'truths' }, unary(), binary('A y B', '∧', and), binary('A o B', '∨', or), binary('Si A, entonces B', '→', implies)), h('div', { class: 'phenomena-box' }, list, panel));
  open(PHENOMENA[0]);
}
