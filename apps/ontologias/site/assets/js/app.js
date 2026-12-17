import { h, reduced } from './viz/dom.js';
import { Net } from './viz/net.js';
import { CityView } from './viz/city.js';
import { FlowView } from './viz/flow.js';
import { OrbitView } from './viz/orbit.js';
import { plot, tooltips } from './viz/charts.js';
import { ARCHITECTURES, FLOW_ROUTE } from './data/architectures.js';
import { EXPERIMENTS, TECHNIQUES, customProblem } from './data/cases.js';
import { City } from './core/misci.js';
import { runHrs, THESIS_KB, THESIS_OPINIONS, THESIS_RANKING } from './core/hrs.js';
import { runAogs, serialize, CITED } from './core/aogs.js';
import { runMeta, initialMemory, learn, num, int } from './core/metalearning.js';
import { T, B } from './core/rm3.js';
import { mountDialectic } from './dialectic.js';

const $ = (id) => document.getElementById(id);
const read = (name) => fetch(new URL(`../${name}`, import.meta.url)).then((r) => {
  if (!r.ok) throw new Error(`${name}: ${r.status}`);
  return r.json();
});

const ES = {
  Conjunctivitis: 'Conjuntivitis', Fever: 'Fiebre', Maculopapular_rash: 'Erupción maculopapular', Arthralgia: 'Dolor articular',
  Bloating: 'Distensión abdominal', Constipation: 'Estreñimiento', Bloody_stool: 'Sangre en heces', Abdominal_pain: 'Dolor abdominal',
  Zika_fever: 'Fiebre del Zika', Volvulus: 'Vólvulo', Chikungunya: 'Chikunguña', Measles: 'Sarampión', Rheumatic_fever: 'Fiebre reumática', Trichinosis: 'Triquinosis'
};
const label = (x) => ES[x] ?? x.replace(/\\u0027/g, "'").replace(/__\d$/, '').replace(/_+/g, ' ').trim();
const SYMPTOMS = ['Conjunctivitis', 'Arthralgia', 'Fever', 'Constipation', 'Maculopapular_rash', 'Abdominal_pain', 'Bloating', 'Bloody_stool'];

const table = (head, rows, cls = '') => h('div', { class: 'scroll' }, h('table', { class: cls },
  h('thead', {}, h('tr', {}, head.map((t) => h('th', { scope: 'col', text: t })))),
  h('tbody', {}, rows.map((r) => h('tr', { class: r.mark ? 'mark' : null }, (r.cells ?? r).map((c, i) => (i ? h('td', {}, c) : h('th', { scope: 'row' }, c))))))));
const card = (title, ...kids) => h('section', { class: 'card' }, h('h3', { text: title }), ...kids);
const p = (text, cls) => h('p', { class: cls, text });
const chip = (text, tone) => h('span', { class: `chip ${tone}`, text });
const segmented = (legend, name, items, value, onchange) => h('fieldset', { class: 'segmented' }, h('legend', { text: legend }),
  items.map(([id, text]) => h('label', {}, h('input', { type: 'radio', name, id: `${name}-${id}`, value: id, checked: String(value) === String(id), onchange: () => onchange(id) }), h('span', { text }))));

const data = {};

class CityScenario {
  arch = ARCHITECTURES.city;
  mode = 'enrich';

  mount(scene) {
    this.city = new City(data.ontologies);
    this.view = new CityView(scene);
  }

  options(restart) {
    return [segmented('Qué ocurre', 'city-mode', [['enrich', 'Enriquecer los datos'], ['exploit', 'Atender una emergencia']], this.mode, (v) => {
      this.mode = v;
      restart();
    })];
  }

  start() {
    const keep = this.mode === 'exploit' && this.ready;
    if (!keep) this.city = new City(data.ontologies);
    this.view.reset();
    this.state = keep ? { triples: this.city.store.size, published: true } : {};
    this.view.render(this.state, this.city.store);
    return this.mode === 'enrich' ? this.city.enrich() : this.city.exploit();
  }

  render(state) {
    this.view.render(state, this.city.store);
    if (state.done && this.mode === 'enrich') this.ready = true;
  }

  next() {
    return this.mode === 'enrich' ? ['Ahora, una emergencia', () => {
      this.mode = 'exploit';
    }] : null;
  }

  cards(state) {
    const out = [];
    if (state.published && this.mode === 'enrich') {
      out.push(card('Qué cambió', p('Antes había siete perfiles, tres sensores y tres ambulancias, cada uno en su sistema. Ahora una sola consulta los cruza a todos.'), h('dl', { class: 'facts' }, h('div', {}, h('dt', { text: 'Tripletas' }), h('dd', { text: state.triples })), h('div', {}, h('dt', { text: 'Enlaces a DBpedia' }), h('dd', { text: this.city.store.list.filter((t) => t[2].startsWith('dbr:')).length })))));
    }
    if (state.helperRows) out.push(card('Personas que pueden ayudar', table(['Persona', 'Distancia'], state.helperRows.map((r, i) => ({ cells: r, mark: i < 2 }))), p('Salen de una consulta SPARQL sobre los datos publicados.', 'note')));
    if (state.concepts) out.push(card('Ontología aprendida', h('ul', { class: 'plain' }, state.concepts.map((c) => h('li', {}, c.label, h('span', { class: 'dim', text: ` ${c.source}` }))))));
    if (state.model) {
      const m = state.model;
      out.push(card('Modelo para KA', table(['Entrenamiento', 'Aciertos'], [[`${m.train} registros`, `${Math.round(m.first * 100)} %`], ...(m.second === undefined ? [] : [[`${m.train} + ${m.made} sintéticos`, `${Math.round(m.second * 100)} %`]])]), state.diagnosis ? p(`Estado más probable de Ana: ${state.diagnosis.toLowerCase()}.`) : null, p('Signos vitales simulados. Esta página no sirve para diagnosticar.', 'note')));
    }
    return out;
  }
}

class HrsScenario {
  arch = ARCHITECTURES.hrs;
  source = 'thesis';
  opinions = structuredClone(THESIS_OPINIONS);

  mount(scene) {
    this.box = h('div', { class: 'graph' });
    scene.replaceChildren(this.box);
    this.graph = new Net(this.box, { columns: true, groups: [], label: 'Doctores, síntomas y enfermedades' });
  }

  unmount() {
    this.graph.destroy();
  }

  options(restart, settle) {
    const cell = (doctor, symptom) => {
      const value = () => this.opinions[doctor][symptom];
      const text = () => (value() === T ? 'Sí' : value() === B ? 'Sí y no' : '—');
      const tone = () => (value() === T ? 'yes' : value() === B ? 'both' : 'none');
      const name = () => `${doctor === 'doctor_A' ? 'Doctor A' : 'Doctor B'}, ${label(symptom)}: ${value() === T ? 'afirma' : value() === B ? 'afirma y niega' : 'no opina'}`;
      const b = h('button', { type: 'button', class: `opinion ${tone()}`, 'aria-label': name(), id: `op-${doctor}-${symptom}`, text: text(), onclick: () => {
        const next = value() === T ? B : value() === B ? null : T;
        if (next) this.opinions[doctor][symptom] = next;
        else delete this.opinions[doctor][symptom];
        b.textContent = text();
        b.className = `opinion ${tone()}`;
        b.setAttribute('aria-label', name());
        settle();
      } });
      return b;
    };
    return [
      segmented('Datos', 'hrs-source', [['thesis', 'Ejemplo de la tesis'], ['dbpedia', 'DBpedia, 1.035 enfermedades']], this.source, (v) => {
        this.source = v;
        restart();
      }),
      h('details', { class: 'opinions', open: innerWidth > 720 }, h('summary', { text: 'Cambiar lo que opinan los doctores' }),
        h('div', { class: 'opinion-grid' }, h('span'), h('span', { class: 'col', text: 'Doctor A' }), h('span', { class: 'col', text: 'Doctor B' }),
          SYMPTOMS.map((x) => [h('span', { class: 'row', text: label(x) }), cell('doctor_A', x), cell('doctor_B', x)])),
        p('Cada botón pasa por «Sí», «Sí y no» y sin opinión.', 'note'))
    ];
  }

  start() {
    this.state = {};
    this.kb = this.source === 'thesis' ? THESIS_KB : data.dbpedia;
    this.render(this.state);
    return runHrs({ opinions: this.opinions, kb: this.kb, label });
  }

  render(state) {
    const profile = [...new Set(Object.values(this.opinions).flatMap(Object.keys))];
    const items = state.result?.items ?? [];
    const thesisOrder = Object.keys(THESIS_KB);
    const list = state.result ? items.slice(0, this.source === 'thesis' ? 6 : 8).map((x) => x.disease) : state.diseases ? (this.source === 'thesis' ? thesisOrder : Object.keys(this.kb).filter((d) => profile.filter((x) => this.kb[d].includes(x)).length > 1).slice(0, 8)) : [];
    const byName = new Map(items.map((x) => [x.disease, x]));
    const groups = [
      { title: 'Doctores', nodes: Object.keys(this.opinions).map((d) => [d, d === 'doctor_A' ? 'Doctor A' : 'Doctor B', '']) },
      { title: 'Síntomas de la persona', nodes: state.user ? profile.map((x) => [x, label(x), '', Object.values(this.opinions).some((o) => o[x] === B) ? 'both' : null]) : [] },
      { title: 'Enfermedades', nodes: list.map((d) => {
        const it = byName.get(d);
        return [d, label(d), it && state.ranked ? (it.recommended ? `${it.rank} de ${state.result.uc} síntomas` : 'Solo un doctor') : '', it ? (it.recommended ? (it.value === B ? 'both' : 'yes') : 'no') : null];
      }) }
    ];
    const edges = [];
    if (state.user) for (const [d, o] of Object.entries(this.opinions)) for (const [x, v] of Object.entries(o)) edges.push({ from: d, to: x, tone: v === B ? 'coral' : 'blue' });
    for (const d of list) for (const x of profile) if (this.kb[d]?.includes(x)) edges.push({ from: x, to: d, tone: byName.get(d)?.recommended ? 'green' : 'dim' });
    this.graph.setGroups(groups);
    this.graph.setEdges(edges);
  }

  cards(state) {
    if (!state.ranked) return [];
    const r = state.result;
    const out = [];
    const isThesis = this.source === 'thesis' && JSON.stringify(this.opinions) === JSON.stringify(THESIS_OPINIONS);
    const same = isThesis && r.recommended.length === 5 && r.recommended.every((x) => THESIS_RANKING[x.disease] === x.rank);
    out.push(card('Recomendaciones', r.recommended.length ? table(['Enfermedad', 'Síntomas', 'OC', 'Valor'], r.recommended.slice(0, 10).map((x) => [label(x.disease), x.matched.map(label).join(', '), x.oc.toFixed(2).replace('.', ','), chip(x.value, x.value === B ? 'b' : 't')])) : p('Los doctores no coinciden en ninguna enfermedad.'),
      p(`${r.recommended.length} de ${int(r.total)} enfermedades. OC es la parte de los síntomas de la persona que tiene la enfermedad.${same ? ' Coincide con la tabla 4.9 de la tesis.' : ''}`, 'note')));
    const n = r.contradictions;
    out.push(card('Frente a la lógica clásica', n ? h('div', { class: 'versus' },
      h('div', {}, h('strong', { text: int(r.total) }), h('span', { text: 'enfermedades probadas en lógica clásica: de una contradicción se deduce cualquier cosa' })),
      h('div', {}, h('strong', { text: int(r.recommended.length) }), h('span', { text: 'en RM3: la contradicción queda marcada con B y no contamina el resto' }))) : p('Marca «Sí y no» en una opinión. La lógica clásica deja de servir y la dialéctica sigue respondiendo.')));
    if (state.content) out.push(card(`Qué se sabe de ${label(state.content.disease)}`, h('dl', { class: 'content' }, state.content.rows.map(([k, v]) => h('div', {}, h('dt', { text: k }), h('dd', { text: v })))), p('Ejemplo académico con datos de DBpedia. No es una herramienta de diagnóstico.', 'note')));
    return out;
  }
}

class MetaScenario {
  arch = ARCHITECTURES.meta;
  current = '1';
  custom = { task: 'agrupamiento', rows: 800, features: 'Sabor, Aroma, Acidez, Cuerpo, Dulzor' };

  mount(scene) {
    this.view = new FlowView(scene);
    this.memories = new Map([['1', initialMemory()]]);
  }

  problem(id) {
    if (id !== 'propio') return EXPERIMENTS[Number(id) - 1];
    const features = this.custom.features.split(',').map((x) => x.trim()).filter(Boolean).slice(0, 12);
    return customProblem({ ...this.custom, features: features.length > 1 ? features : ['Sabor', 'Aroma'] });
  }

  options(restart) {
    const field = (text, el) => h('label', { class: 'field' }, h('span', { text }), el);
    const form = h('div', { class: 'custom', hidden: this.current !== 'propio' },
      field('Tipo de problema', h('select', { id: 'own-task', onchange: (e) => {
        this.custom.task = e.target.value;
        restart();
      } }, ['agrupamiento', 'regresión', 'clasificación'].map((t) => h('option', { value: t, selected: t === this.custom.task, text: t })))),
      field('Registros', h('input', { id: 'own-rows', type: 'number', min: 100, max: 4000, step: 100, value: this.custom.rows, onchange: (e) => {
        this.custom.rows = Math.max(100, Math.min(4000, Number(e.target.value) || 800));
        e.target.value = this.custom.rows;
        restart();
      } })),
      field('Variables, separadas por comas', h('input', { id: 'own-features', type: 'text', value: this.custom.features, onchange: (e) => {
        this.custom.features = e.target.value;
        restart();
      } })));
    return [segmented('Experimento', 'experiment', [...EXPERIMENTS.map((e) => [String(e.id), `${e.id}. ${e.name}`]), ['propio', 'Tu problema']], this.current, (v) => {
      this.current = v;
      form.hidden = v !== 'propio';
      restart();
    }), form];
  }

  async prepare(busy) {
    const want = this.current === 'propio' ? 6 : Number(this.current);
    for (let i = 1; i < want; i++) {
      if (this.memories.has(String(i + 1))) continue;
      busy(`Preparando la memoria: experimento ${i} de ${want - 1}`);
      const memory = { ...this.memories.get(String(i)) };
      const state = {};
      for (const e of runMeta({ problem: this.problem(String(i)), memory })) {
        Object.assign(state, e.patch);
        await new Promise((r) => setTimeout(r));
      }
      learn(memory, state);
      this.memories.set(String(i + 1), memory);
    }
    this.memory = { ...this.memories.get(this.current === 'propio' ? '6' : this.current) };
  }

  start() {
    this.state = {};
    this.view.reset();
    this.active = this.problem(this.current);
    return runMeta({ problem: this.active, memory: this.memory });
  }

  route(e) {
    if (e.node === 'acq' && this.active.catalog) return [['algo', 'de']];
    if (e.node === 'dtransfer' && this.active.catalog) return [['ld', 'de']];
    return [FLOW_ROUTE[e.node]];
  }

  render(state, event, ms) {
    if (event) this.view.go(event.node, event.type, ms);
    if (state.done && !this.learned) {
      this.learned = true;
      if (this.current !== 'propio') {
        const memory = { ...this.memory };
        learn(memory, state);
        this.memories.set(String(Number(this.current) + 1), memory);
      }
    }
    if (!state.done) this.learned = false;
  }

  next() {
    const n = this.current === 'propio' ? 0 : Number(this.current) + 1;
    return n && n <= 5 ? [`Siguiente: ${this.problem(String(n)).name.toLowerCase()}`, () => {
      this.current = String(n);
    }] : n ? ['Probar con tu problema', () => {
      this.current = 'propio';
    }] : null;
  }

  cards(state) {
    const e = this.active;
    const out = [];
    if (!state.results) return [card(e.name, p(e.goal))];
    const thesis = e.thesis.values;
    const compare = Object.keys(thesis).length > 0;
    const bar = (v, t) => h('span', { class: 'bar', role: 'img', 'aria-label': t === undefined ? num(v) : `${num(v)}; tesis ${num(t)}` }, h('i', { style: `width:${Math.max(0, Math.min(1, v)) * 100}%` }), t === undefined ? null : h('b', { style: `left:${t * 100}%` }));
    out.push(card('Modelos', table(['Técnica', 'Métrica', 'Aquí', ...(compare ? ['Tesis'] : []), ''], state.results.map((r) => ({ mark: state.best?.id === r.id, cells: [TECHNIQUES[r.tech][0], r.metric, num(r.value), ...(compare ? [num(thesis[r.tech]?.[1])] : []), bar(r.value, thesis[r.tech]?.[1])] }))),
      p(compare ? 'La barra es lo medido aquí, con datos simulados. La marca es el valor que publica la tesis con los datos originales: no tienen por qué coincidir.' : 'Resultados con datos simulados a partir de tus variables.', 'note')));
    if (state.plot) out.push(card({ cluster: 'Grupos encontrados', scatter: 'Predicción', matrix: 'Aciertos y errores' }[state.plot.kind], plot(state.plot)));
    if (state.catalog) out.push(card('Búsqueda en catálogos', table(['Conjunto', 'Origen', 'Similitud'], state.catalog.map(([c, t, v]) => [t, c, `${num(v)} %`])), p('Resultados publicados en la tesis para «Air Quality in Urban Areas».', 'note')));
    const all = [...this.memory.models, ...(state.models ?? [])];
    out.push(card('Memoria de modelos', table(['Modelo', 'Técnica', 'Tarea', 'Datos'], all.map((m) => ({ mark: Boolean(state.models?.includes(m)), cells: [m.id, TECHNIQUES[m.tech][0], m.task, m.dataset] })), 'compact'), p(state.models ? 'Resaltados, los que se acaban de aprender.' : 'No se añadió ninguno: se reutilizó uno que ya estaba.', 'note')));
    return out;
  }
}

class OntologyScenario {
  arch = ARCHITECTURES.onto;
  domain = 'covid';
  threshold = 0.7;
  format = 'RDF/XML';

  mount(scene) {
    this.view = new OrbitView(scene);
  }

  sources() {
    const list = data.ontologies.filter((o) => o.domain === this.domain);
    return this.domain === 'covid' ? [...list, { id: 'Citados en la tesis', concepts: CITED }] : list;
  }

  options(restart, settle) {
    const out = h('output', { for: 'threshold', text: `${Math.round(this.threshold * 100)} %` });
    return [
      segmented('Tema', 'onto-domain', [['covid', 'COVID y pruebas'], ['energy', 'Energía y gestión']], this.domain, (v) => {
        this.domain = v;
        restart();
      }),
      h('div', { class: 'field range' }, h('label', { for: 'threshold', text: 'Umbral' }), h('input', { id: 'threshold', type: 'range', min: 20, max: 150, step: 5, value: this.threshold * 100, oninput: (e) => {
        this.threshold = Number(e.target.value) / 100;
        out.textContent = `${e.target.value} %`;
        settle();
      } }), out),
      segmented('Formato', 'onto-format', [['RDF/XML', 'RDF/XML'], ['N-TRIPLES', 'N-Triples'], ['JSON-LD', 'JSON-LD']], this.format, (v) => {
        this.format = v;
        settle();
      })
    ];
  }

  start(settling) {
    this.state = {};
    if (!settling || !this.view.items.size) this.view.reset();
    this.view.render(this.state, this.threshold, this.sources());
    return runAogs({ terms: this.domain === 'covid' ? ['COVID', 'test'] : ['Energy', 'Management'], threshold: this.threshold, format: this.format, sources: this.sources() });
  }

  render(state) {
    this.view.render(state, this.threshold, this.sources());
  }

  cards(state) {
    if (!state.filtered) return [];
    const out = [];
    const kept = state.matches.filter((m) => m.score >= this.threshold);
    const why = (m) => m.detail.filter((d) => d.weight).map((d) => `${d.token === d.via.toLowerCase() ? d.token : `${d.token} ≈ ${d.via.toLowerCase()}`}: ${num(d.weight)}`).join('; ');
    const dropped = state.matches.filter((m) => m.score < this.threshold);
    out.push(card(`Aceptados: ${kept.length}`, table(['Concepto', 'Peso', 'Por qué'], kept.slice(0, 12).map((m) => [m.label, num(m.score), why(m)])), kept.length > 12 ? p(`Y ${kept.length - 12} más, en el gráfico y en la exportación.`, 'note') : null));
    if (dropped.length) out.push(card(`Descartados: ${dropped.length}`, table(['Concepto', 'Peso', 'Por qué'], dropped.slice(0, 8).map((m) => [m.label, num(m.score), why(m)])), p('«Testis» y «screen» se parecen a los términos buscados, pero no alcanzan el umbral.', this.domain === 'covid' && this.threshold > 0.5 ? 'note' : 'note gone')));
    if (state.onto) {
      const text = serialize(state.onto, this.format);
      const b = h('button', { type: 'button', class: 'btn', id: 'copy-onto', text: 'Copiar', onclick: async () => {
        try {
          await navigator.clipboard.writeText(text);
          b.textContent = 'Copiado';
        } catch {
          const range = document.createRange();
          range.selectNodeContents(code);
          getSelection().removeAllRanges();
          getSelection().addRange(range);
          b.textContent = 'Texto seleccionado';
        }
        setTimeout(() => {
          b.textContent = 'Copiar';
        }, 1800);
      } });
      const code = h('pre', { class: 'code tall', tabindex: 0, 'aria-label': `Ontología en ${this.format}`, text });
      out.push(card(`Ontología en ${this.format}`, code, b));
    }
    return out;
  }
}

const SCENARIOS = {
  ciudad: ['Ciudad inteligente', 'Los datos de una ciudad se enlazan y después ayudan en una emergencia.', new CityScenario()],
  recomendador: ['Recomendador', 'Dos doctores opinan distinto. El sistema razona también con sus contradicciones.', new HrsScenario()],
  aprendizaje: ['Meta-aprendizaje', 'El sistema aprende de cada problema para resolver mejor el siguiente.', new MetaScenario()],
  ontologias: ['Ontologías', 'A partir de dos palabras se construye un vocabulario enlazado.', new OntologyScenario()]
};

class Player {
  constructor() {
    this.speed = 1;
    this.token = 0;
    $('play').addEventListener('click', () => this.toggle());
    $('step').addEventListener('click', () => {
      this.pause();
      this.advance();
    });
    $('replay').addEventListener('click', () => this.restart(true));
    $('speed').addEventListener('change', (e) => {
      this.speed = Number(e.target.value);
    });
    document.addEventListener('visibilitychange', () => {
      if (document.hidden && this.playing) {
        this.pause();
        this.resume = true;
      } else if (!document.hidden && this.resume) {
        this.resume = false;
        this.play();
      }
    });
  }

  open(id) {
    this.pause();
    this.scenario?.unmount?.();
    this.net?.destroy();
    const [, blurb, scenario] = SCENARIOS[id];
    this.id = id;
    this.scenario = scenario;
    $('blurb').textContent = blurb;
    document.querySelectorAll('#tabs [role=tab]').forEach((t) => {
      const on = t.dataset.id === id;
      t.setAttribute('aria-selected', on);
      t.tabIndex = on ? 0 : -1;
      if (on) $('tabs').scrollTo({ left: t.offsetLeft - $('tabs').offsetLeft - 40, behavior: reduced.matches ? 'auto' : 'smooth' });
    });
    $('stage').setAttribute('aria-labelledby', `tab-${id}`);
    scenario.mount($('scene'));
    $('arch-title').textContent = scenario.arch.title;
    this.net = new Net($('arch'), { ...scenario.arch, label: scenario.arch.title });
    this.restart(!reduced.matches);
  }

  async restart(play) {
    const token = ++this.token;
    this.pause();
    const sc = this.scenario;
    $('options').replaceChildren(...sc.options(() => this.restart(true), () => this.settle()));
    if (sc.prepare) {
      $('stage').setAttribute('aria-busy', 'true');
      await sc.prepare((text) => this.say({ title: 'Un momento', text }));
      $('stage').removeAttribute('aria-busy');
      if (token !== this.token) return;
    }
    this.begin();
    if (play) this.play(350);
    else this.advance();
  }

  begin(settling) {
    this.steps = this.scenario.start(settling);
    this.state = { ...this.scenario.state };
    this.log = [];
    this.ended = false;
    this.net.clear();
    $('log').replaceChildren();
    $('next').replaceChildren();
    this.cards();
  }

  settle() {
    this.pause();
    this.begin(true);
    while (!this.ended) this.advance(true);
    this.scenario.render(this.state);
    this.cards();
    this.say(this.log.at(-1));
  }

  advance(quiet) {
    if (this.ended || !this.steps) return;
    const { value: e, done } = this.steps.next();
    if (done) {
      this.finish();
      return;
    }
    Object.assign(this.state, e.patch);
    this.log.push(e);
    const n = this.log.length;
    $('log').append(h('li', {}, h('button', { type: 'button', id: `step-${n}`, 'aria-label': `Paso ${n}: ${e.title}`, title: e.title, text: n, onclick: () => {
      this.pause();
      this.say(e, n);
    } })));
    if (quiet) return;
    const ms = reduced.matches ? 0 : 900 / this.speed;
    this.net.fire(this.scenario.route?.(e) ?? [[e.from, e.to], ...(e.also ?? [])], e.type, ms);
    this.scenario.render(this.state, e, ms);
    this.say(e, n);
    if (e.patch) this.cards();
    if (this.state.done) this.finish();
  }

  finish() {
    this.ended = true;
    this.pause();
    const next = this.scenario.next?.();
    $('next').replaceChildren(...(next ? [h('button', { type: 'button', class: 'btn primary', id: 'go-next', text: next[0], onclick: () => {
      next[1]();
      this.restart(true);
    } })] : []));
  }

  say(e, n) {
    $('now-title').textContent = e.title;
    $('now-text').textContent = e.text;
    $('now-code').textContent = e.code ?? '';
    $('now-code').classList.toggle('empty', !e.code);
    $('now-code').scrollTop = 0;
    document.querySelectorAll('#log button').forEach((b, i) => {
      if (i + 1 === (n ?? this.log?.length)) b.setAttribute('aria-current', 'step');
      else b.removeAttribute('aria-current');
    });
  }

  cards() {
    const list = this.scenario.cards(this.state);
    $('cards').replaceChildren(...list);
    $('cards').hidden = !list.length;
  }

  play(wait = 0) {
    this.playing = true;
    this.label();
    const loop = () => {
      if (!this.playing) return;
      this.advance();
      if (this.playing) this.timer = setTimeout(loop, 3000 / this.speed);
    };
    clearTimeout(this.timer);
    this.timer = setTimeout(loop, wait);
  }

  pause() {
    this.playing = false;
    clearTimeout(this.timer);
    this.label();
  }

  toggle() {
    if (this.playing) this.pause();
    else if (this.ended) this.restart(true);
    else this.play();
  }

  label() {
    $('play').textContent = this.playing ? 'Pausar' : 'Reproducir';
  }
}

const go = (player, id) => {
  if (location.hash === `#${id}`) player.open(id);
  else location.hash = id;
};

const fromHash = () => {
  const id = location.hash.slice(1);
  return SCENARIOS[id] ? id : null;
};

const memo = {
  save: () => Object.fromEntries(Object.entries(SCENARIOS).map(([id, [, , sc]]) => [id, Object.fromEntries(['mode', 'source', 'opinions', 'current', 'custom', 'domain', 'threshold', 'format'].filter((k) => sc[k] !== undefined).map((k) => [k, sc[k]]))])),
  load: (saved) => {
    for (const [id, values] of Object.entries(saved ?? {})) if (SCENARIOS[id]) Object.assign(SCENARIOS[id][2], values);
  }
};

function tabs(player) {
  const list = Object.entries(SCENARIOS).map(([id, [name]]) => h('button', { type: 'button', role: 'tab', id: `tab-${id}`, 'data-id': id, 'aria-controls': 'stage', text: name, onclick: () => go(player, id) }));
  $('tabs').replaceChildren(...list);
  $('tabs').addEventListener('keydown', (e) => {
    const i = list.indexOf(document.activeElement);
    const to = { ArrowRight: i + 1, ArrowLeft: i - 1, Home: 0, End: list.length - 1 }[e.key];
    if (i < 0 || to === undefined) return;
    e.preventDefault();
    const t = list[(to + list.length) % list.length];
    t.focus();
    t.click();
  });
}

async function main() {
  tooltips(document.body);
  mountDialectic($('dialectic'));
  const [db, ontologies] = await Promise.all([read('data-dbpedia.json'), read('data-ontologies.json')]);
  data.ontologies = ontologies;
  data.dbpedia = Object.fromEntries(Object.entries(db.diseases).map(([d, list]) => [d, list.map((i) => db.symptoms[i])]));
  const player = new Player();
  tabs(player);
  addEventListener('hashchange', () => {
    const id = fromHash();
    if (!id) return;
    if (id !== player.id) player.open(id);
    if ($('simulacion').getBoundingClientRect().top < -80) $('simulacion').scrollIntoView();
  });
  const hot = window.claude?.hot;
  hot?.snapshot?.(() => memo.save());
  const start = (saved) => {
    memo.load(saved);
    player.open(fromHash() ?? 'ciudad');
  };
  if (hot?.ready) hot.ready(start);
  else start(hot?.data);
}

main().catch((e) => {
  $('now-title').textContent = 'No se pudo cargar la simulación';
  $('now-text').textContent = `Vuelve a cargar la página. Detalle: ${e.message}`;
});
