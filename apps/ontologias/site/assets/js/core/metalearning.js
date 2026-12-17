import { standardize, kmeans, agglomerative, dbscan, silhouette, dbcv, randomForest, gradientBoosting, linearRegression, network, rbfSvm, regressionScore, classificationScore, shuffle, rng, pca2 } from './ml.js';
import { Vae } from './vae.js';
import { TECHNIQUES, BASE_DATASETS, BASE_MODELS, CATALOG } from '../data/cases.js';

export const LIMITS = { same: 0.85, similar: 0.6, records: 2000 };

export function nameSimilarity(a, b) {
  const s = a.toLowerCase();
  const t = b.toLowerCase();
  const row = Array.from({ length: t.length + 1 }, (_, j) => j);
  for (let i = 1; i <= s.length; i++) {
    let prev = row[0];
    row[0] = i;
    for (let j = 1; j <= t.length; j++) {
      const keep = row[j];
      row[j] = Math.min(row[j] + 1, row[j - 1] + 1, prev + (s[i - 1] === t[j - 1] ? 0 : 1));
      prev = keep;
    }
  }
  return 1 - row[t.length] / Math.max(s.length, t.length, 1);
}

function relevance(X, y, p, classes) {
  const n = X.length;
  const target = y ?? pca2(X.map(standardize(X))).map((q) => q[0]);
  const m = target.reduce((a, b) => a + b, 0) / n;
  return p.features.map((f, j) => {
    const v = X.map((x) => x[j]);
    const mu = v.reduce((a, b) => a + b, 0) / n;
    const total = v.reduce((s, a) => s + (a - mu) ** 2, 0) || 1;
    if (classes) {
      const between = classes.reduce((s, _, c) => {
        const own = v.filter((_, i) => y[i] === c);
        return s + own.length * (own.reduce((a, b) => a + b, 0) / (own.length || 1) - mu) ** 2;
      }, 0);
      return [f, Math.sqrt(between / total)];
    }
    const cov = v.reduce((s, a, i) => s + (a - mu) * (target[i] - m), 0);
    return [f, Math.abs(cov) / Math.sqrt(total * (target.reduce((s, b) => s + (b - m) ** 2, 0) || 1))];
  }).sort((a, b) => b[1] - a[1]);
}

const avg = (from, to) => from.reduce((s, a) => s + Math.max(...to.map((b) => nameSimilarity(a, b))), 0) / from.length;

export const sameFeatures = (a, b) => Math.min(avg(a, b), avg(b, a));
export const coverage = (a, b) => (a.length <= b.length ? avg(a, b) : avg(b, a));

export const initialMemory = () => ({ datasets: BASE_DATASETS.slice(), models: BASE_MODELS.slice() });

const best = (list, f) => list.reduce((b, x) => {
  const s = f(x);
  return !b || s > b.s ? { x, s } : b;
}, null);

const pct = (v) => `${Math.round(v * 100)} %`;
const grouped = new Intl.NumberFormat('es', { useGrouping: 'always' });
export const int = (v) => grouped.format(v);
export const num = (v, d = 2) => (v === null || v === undefined || !Number.isFinite(v) ? '—' : v.toFixed(d).replace('.', ','));

export function decide(problem, memory) {
  const models = memory.models.filter((m) => m.task === problem.task);
  const same = best(models, (m) => sameFeatures(problem.features, m.features) + m.value * 1e-4);
  const near = best(models, (m) => coverage(problem.features, m.features) + m.value * 1e-4);
  const data = best(memory.datasets, (d) => sameFeatures(problem.features, d.features));
  const rows = problem.catalog ? 0 : problem.rows;
  const found = problem.catalog ? CATALOG.results.filter((r) => r[2] >= CATALOG.threshold) : [];
  const d1 = Boolean(same && same.s >= LIMITS.same);
  const d2 = Boolean(near && near.s >= LIMITS.similar);
  return {
    d1: { yes: d1, pick: same, text: same ? `El más parecido es ${same.x.id}, con ${pct(same.s)} de coincidencia; hace falta ${pct(LIMITS.same)}.` : `No hay modelos de ${problem.task} en la memoria.` },
    d2: { yes: d2, pick: near, text: near ? `${near.x.id} comparte ${pct(near.s)} de las variables; hace falta ${pct(LIMITS.similar)}.` : `Tampoco hay uno parecido de ${problem.task}.` },
    d3: { yes: rows >= LIMITS.records, text: problem.catalog ? 'Todavía no hay registros propios.' : `Hay ${int(rows)} registros; el límite es 2.000.` },
    d4: { yes: found.length > 0 || Boolean(data && data.s >= LIMITS.similar), pick: data, found, text: found.length ? `La búsqueda «${CATALOG.query}» devuelve ${found.length} conjuntos con 70 % o más.` : data ? `El más parecido es ${data.x.id}, con ${pct(data.s)}; hace falta ${pct(LIMITS.similar)}.` : 'La memoria no tiene conjuntos de datos.' }
  };
}

function fitCluster(tech, params, Z) {
  if (tech === 'MT_06') {
    const r = dbscan(Z, params.eps, params.minPts);
    return { labels: r.labels, metric: 'DBCV', value: dbcv(Z, r.labels), groups: r.k };
  }
  const r = tech === 'MT_05' ? kmeans(Z, params.k) : agglomerative(Z, params.k);
  return { labels: r.labels, metric: 'silueta', value: silhouette(Z, r.labels), groups: params.k };
}

function fitSupervised(tech, params, X, y, classes) {
  const n = classes?.length ?? 0;
  if (tech === 'MT_01') return randomForest(X, y, params);
  if (tech === 'MT_02') return network(X, y, { epochs: 30, ...params });
  if (tech === 'MT_03') return gradientBoosting(X, y, params);
  if (tech === 'MT_04') return linearRegression(X, y);
  if (tech === 'MT_08') return rbfSvm(X, y, { classes: n, ...params });
  if (tech === 'MT_09') return randomForest(X, y, { classes: n, ...params });
  if (tech === 'MT_10') return network(X, y, { classes: n, hidden: [], epochs: 40, rate: 0.05 });
  return network(X, y, { classes: n, epochs: 40, ...params });
}

const PARAMS = { k: 'K', eps: 'eps', minPts: 'minPts', depth: 'profundidad', trees: 'árboles', c: 'C', gamma: 'gamma', hidden: 'capas' };
export const showParams = (p) => Object.entries(p).map(([k, v]) => `${PARAMS[k]} ${Array.isArray(v) ? v.join('-') : String(v).replace('.', ',')}`).join(', ') || 'por defecto';

function split(n, seed = 9) {
  const idx = shuffle(Array.from({ length: n }, (_, i) => i), rng(seed));
  const cut = Math.floor(n * 0.8);
  return [idx.slice(0, cut), idx.slice(cut)];
}

export function* runMeta({ problem, memory }) {
  const data = problem.load();
  const p = { ...problem, rows: data.X.length };
  const d = decide(p, memory);
  const path = [];
  const step = (id, yes, text) => {
    path.push(yes ? 'Sí' : 'No');
    return { node: id, type: 'logic', title: { d1: '¿Hay un modelo con las mismas características?', d2: '¿Hay uno similar?', d3: '¿Hay 2.000 registros o más?', d4: '¿Hay un conjunto de datos similar?' }[id], text: `${yes ? 'Sí' : 'No'}. ${text}`, answer: yes, patch: { path: path.slice() } };
  };
  yield { node: 'acq', type: 'data', title: 'Adquisición de datos', text: problem.catalog ? 'El problema llega sin datos propios.' : `${problem.file}: ${int(p.rows)} registros y ${p.features.length} variables.`, code: p.features.join(', '), patch: { problem: p } };
  const stats = p.features.map((f, j) => {
    const v = data.X.map((x) => x[j]);
    return `${f}: ${num(Math.min(...v))} a ${num(Math.max(...v))}`;
  });
  yield { node: 'prep', type: 'data', title: 'Preparación', text: problem.catalog ? 'Se describe el problema: agrupar zonas por calidad del aire.' : 'Se revisan rangos y filas repetidas.', code: problem.catalog ? p.features.join(', ') : stats.join('\n') };
  yield step('d1', d.d1.yes, d.d1.text);
  let plan = problem.plan;
  let reused = null;
  if (d.d1.yes) {
    const source = memory.models.filter((m) => m.task === p.task && sameFeatures(p.features, m.features) >= LIMITS.same).sort((a, b) => b.value - a.value)[0];
    yield { node: 'mtransfer', type: 'model', title: 'Transferencia de modelo', text: `${source.id} (${TECHNIQUES[source.tech][0]}) se reutiliza sin volver a ajustar.`, code: p.features.map((f) => {
      const m = best(source.features, (s) => nameSimilarity(f, s));
      return `${f} → ${m.x}  (${num(m.s)})`;
    }).join('\n') };
    const Z = data.X.map(standardize(data.X));
    const r = source.task === 'agrupamiento' ? fitCluster(source.tech, source.params, Z) : null;
    const value = r?.value ?? source.value;
    const result = { id: source.id, tech: source.tech, params: source.params, metric: r?.metric ?? source.metric, value, groups: r?.groups, transferred: true };
    yield { node: 'selmodel', type: 'model', title: 'Modelo seleccionado', text: r ? `Sobre los datos nuevos: ${result.metric} ${num(value)} y ${r.groups} grupos.` : `${source.id} queda listo para usarse.`, patch: { results: [result], best: result, plot: r ? { kind: 'cluster', points: pca2(Z), labels: r.labels } : null } };
    yield { node: 'end', type: 'model', title: 'Fin', text: 'No hubo que construir ningún modelo.', patch: { done: true, path } };
    return;
  }
  yield step('d2', d.d2.yes, d.d2.text);
  if (d.d2.yes) {
    reused = d.d2.pick.x;
    const candidates = memory.models.filter((m) => m.task === p.task && coverage(p.features, m.features) >= LIMITS.similar).sort((a, b) => b.value - a.value);
    reused = candidates[0];
    plan = [[reused.tech, reused.params]];
    yield { node: 'ptransfer', type: 'model', title: 'Transferencia de parámetros', text: `De ${reused.id} se toman la técnica (${TECHNIQUES[reused.tech][0]}) y sus parámetros: ${reused.shown}.` };
  }
  yield step('d3', d.d3.yes, d.d3.text);
  let X = data.X;
  let y = data.y;
  let [train, test] = y ? split(X.length) : [[], []];
  let synthetic = null;
  let origin = 'propios';
  if (!d.d3.yes) {
    yield step('d4', d.d4.yes, d.d4.text);
    yield { node: 'seldata', type: 'data', title: 'Selección en el Meta-Dataset', text: d.d4.found.length ? 'Se eligen los dos primeros resultados, de España y de la Unión Europea.' : d.d4.yes ? `${d.d4.pick.x.id} sirve como fuente.` : 'Ninguno sirve: los datos se tienen que generar.', code: d.d4.found.length ? d.d4.found.map(([c, t, v]) => `${num(v)} %  ${c}  ${t}`).join('\n') : undefined, patch: d.d4.found.length ? { catalog: d.d4.found } : {} };
    if (d.d4.found.length) {
      origin = 'catálogo';
      yield { node: 'dtransfer', type: 'data', title: 'Transferencia de datos', text: `Se reúnen ${X.length} registros con ${p.features.join(', ')}.`, code: stats.join('\n') };
    } else if (d.d4.yes && y) {
      const source = d.d4.pick.x;
      origin = source.id;
      const key = (x) => x.slice(0, 7).join('|');
      const held = new Set(test.map((i) => key(X[i])));
      const kept = train.filter((i) => !held.has(key(X[i])));
      const repeated = train.length - kept.length;
      train = kept;
      yield { node: 'dtransfer', type: 'data', title: 'Transferencia de datos', text: `La memoria ya tiene ${source.id}: sus muestras entrenan el modelo, sin repetir las de la prueba.`, code: `Entrenamiento: ${train.length} registros\nPrueba: ${test.length} registros, apartados antes de transferir\nRepetidos retirados: ${repeated}` };
    } else if (d.d4.yes) {
      origin = d.d4.pick.x.id;
      yield { node: 'dtransfer', type: 'data', title: 'Transferencia de datos', text: `Se aprovecha la preparación de ${origin}.` };
    } else {
      const need = LIMITS.records + 200 - X.length;
      const pool = y ? train.map((i) => [...X[i], y[i]]) : X;
      const vae = new Vae(pool, { epochs: 50 }).train();
      const made = vae.sample(need);
      synthetic = { count: need, history: vae.history };
      origin = 'propios y sintéticos';
      if (y) {
        const top = data.classes ? data.classes.length - 1 : Infinity;
        const start = X.length;
        X = [...X, ...made.map((m) => m.slice(0, -1))];
        y = [...y, ...made.map((m) => (data.classes ? Math.max(0, Math.min(top, Math.round(m.at(-1)))) : m.at(-1)))];
        train = [...train, ...made.map((_, i) => start + i)];
      } else X = [...X, ...made];
      yield { node: 'synth', type: 'data', title: 'Generación de datos sintéticos', text: `Un autocodificador variacional aprende las ${int(data.X.length)} muestras y genera ${int(need)} más.`, code: `Épocas: 50\nError de reconstrucción: ${num(vae.history[0], 4)} → ${num(vae.history.at(-1), 4)}`, patch: { synthetic } };
    }
  }
  const dsId = problem.file;
  yield { node: 'metads', type: 'model', title: 'Se registra el Meta-Dataset', text: `${dsId} queda en la memoria con ${int(X.length)} registros (${origin}).`, patch: { dataset: { id: dsId, origin, features: p.features, rows: X.length } } };
  yield { node: 'selfeat', type: 'model', title: 'Selección de Meta-Features', text: 'Se mide cuánto aporta cada variable al problema.', code: relevance(X, y, p, data.classes).map(([f, v]) => `${num(v)}  ${f}`).join('\n') };
  const Z = X.map(standardize(X));
  yield { node: 'feat', type: 'data', title: 'Ingeniería de características', text: `Se escalan ${p.features.length} variables${p.task === 'regresión' && p.id === 3 ? '. El peso tostado se deja fuera: con él, la merma sale de una división' : ''}.` };
  const results = [];
  let next = memory.models.length + 1;
  let plot = null;
  for (const [tech, params] of plan) {
    let r;
    if (p.task === 'agrupamiento') {
      const c = fitCluster(tech, params, Z);
      r = { metric: c.metric, value: c.value, groups: c.groups };
      if (!plot || c.metric === 'DBCV') plot = { kind: 'cluster', points: pca2(Z), labels: c.labels, real: data.X.length };
    } else {
      const predict = fitSupervised(tech, params, train.map((i) => X[i]), train.map((i) => y[i]), data.classes);
      const guess = test.map((i) => predict(X[i]));
      const truth = test.map((i) => y[i]);
      if (p.task === 'regresión') {
        const s = regressionScore(truth, guess);
        r = { metric: 'R²', value: s.r2, extra: `MAE ${num(s.mae)}, RMSE ${num(s.rmse)}` };
        if (!results.length || s.r2 > Math.max(...results.map((q) => q.value))) plot = { kind: 'scatter', truth, guess };
      } else {
        const s = classificationScore(truth, guess, data.classes.length);
        r = { metric: 'exactitud', value: s.accuracy, extra: `F1 ${num(s.f1)}` };
        if (!results.length || s.accuracy > Math.max(...results.map((q) => q.value))) plot = { kind: 'matrix', matrix: s.matrix, classes: data.classes };
      }
    }
    const item = { id: `MM_${String(next++).padStart(2, '0')}`, tech, params, shown: showParams(params), task: p.task, dataset: dsId, features: p.features, ...r, value: r.value ?? -1 };
    results.push(item);
    yield { node: 'create', type: 'model', title: `Crear modelo: ${TECHNIQUES[tech][0]}`, text: `${item.metric} ${num(r.value)}${item.extra ? `, ${item.extra}` : ''}${item.groups ? `, ${item.groups} grupos` : ''}.`, code: `${item.id}\n${showParams(params)}`, patch: { results: results.slice(), plot } };
  }
  const order = { DBCV: 1 };
  const winner = results.slice().sort((a, b) => (order[b.metric] ?? 0) - (order[a.metric] ?? 0) || b.value - a.value)[0];
  yield { node: 'metamodel', type: 'model', title: 'Se registran los Meta-Models', text: `${results.map((r) => r.id).join(', ')} quedan disponibles para el próximo problema.`, patch: { models: results, best: winner } };
  yield { node: 'end', type: 'model', title: 'Fin', text: `Mejor modelo: ${TECHNIQUES[winner.tech][0]}, ${winner.metric} ${num(winner.value)}.`, patch: { done: true, path } };
}

export function learn(memory, state) {
  if (state.dataset) memory.datasets = [...memory.datasets.filter((d) => d.id !== state.dataset.id), state.dataset];
  if (state.models) memory.models = [...memory.models, ...state.models];
}
