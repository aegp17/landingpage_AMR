import test from 'node:test';
import assert from 'node:assert/strict';
import { runMeta, initialMemory, learn, nameSimilarity } from '../site/assets/js/core/metalearning.js';
import { EXPERIMENTS, customProblem } from '../site/assets/js/data/cases.js';
import { kmeans, dbscan, agglomerative, silhouette, dbcv, linearRegression, randomForest, gradientBoosting, regressionScore, classificationScore, rng, gauss } from '../site/assets/js/core/ml.js';
import { Vae } from '../site/assets/js/core/vae.js';

const memory = initialMemory();
const states = EXPERIMENTS.map((problem) => {
  const state = {};
  for (const e of runMeta({ problem, memory })) Object.assign(state, e.patch);
  learn(memory, state);
  return state;
});

test('los cinco experimentos siguen el mismo camino que en la tesis', () => {
  EXPERIMENTS.forEach((e, i) => assert.deepEqual(states[i].path, e.thesis.path, e.name));
});

test('los modelos se numeran igual que en la tesis, de MM_01 a MM_15', () => {
  assert.deepEqual(memory.models.map((m) => m.id), Array.from({ length: 15 }, (_, i) => `MM_${String(i + 1).padStart(2, '0')}`));
});

test('gana la misma técnica que en la tesis en cada experimento', () => {
  assert.deepEqual(states.map((s) => s.best.tech), ['MT_06', 'MT_06', 'MT_03', 'MT_09', 'MT_06']);
  assert.equal(states[0].best.groups, 3);
});

test('el experimento 2 reutiliza MM_07 sin crear modelos', () => {
  assert.equal(states[1].best.id, 'MM_07');
  assert.equal(states[1].models, undefined);
});

test('un problema propio recorre el flujo hasta el final en los tres tipos', () => {
  for (const task of ['agrupamiento', 'regresión', 'clasificación']) {
    const s = {};
    for (const e of runMeta({ problem: customProblem({ task, rows: 300, features: ['Alfa', 'Beta', 'Gamma'] }), memory })) Object.assign(s, e.patch);
    assert.ok(s.done && s.best, task);
  }
});

test('parecido entre nombres', () => {
  assert.equal(nameSimilarity('Sabor', 'sabor'), 1);
  assert.equal(nameSimilarity('S4bor', 'Sabor'), 0.8);
});

const r = rng(1);
const blobs = Array.from({ length: 150 }, (_, i) => [(i % 3) * 8 + gauss(r) * 0.5, (i % 3) * 5 + gauss(r) * 0.5]);
const truth = blobs.map((_, i) => i % 3);
const agrees = (labels) => [0, 1, 2].every((g) => new Set(labels.filter((_, i) => truth[i] === g)).size === 1) && new Set(labels).size === 3;

test('los tres algoritmos de agrupamiento recuperan grupos separados', () => {
  for (const labels of [kmeans(blobs, 3).labels, agglomerative(blobs, 3).labels, dbscan(blobs, 1.6, 4).labels]) {
    assert.ok(agrees(labels));
    assert.ok(silhouette(blobs, labels) > 0.8);
    assert.ok(dbcv(blobs, labels) > 0.5);
  }
  assert.ok(silhouette(blobs, blobs.map((_, i) => (i >> 2) % 3)) < 0.2);
});

test('la regresión lineal recupera una recta y los árboles una curva', () => {
  const X = Array.from({ length: 400 }, () => [r() * 6, r()]);
  const line = linearRegression(X, X.map((x) => 3 * x[0] - 2 * x[1] + 1));
  assert.ok(Math.abs(line([2, 0.5]) - 6) < 0.01);
  const y = X.map((x) => Math.sin(x[0] * 2));
  const at = (f) => regressionScore(y, X.map(f)).r2;
  assert.ok(at(gradientBoosting(X, y)) > 0.95);
  assert.ok(at(randomForest(X, y, { depth: 6 })) > 0.6);
  assert.ok(at(linearRegression(X, y)) < 0.3);
});

test('las métricas de clasificación cuadran con un caso hecho a mano', () => {
  const s = classificationScore([0, 0, 1, 1], [0, 1, 1, 1], 2);
  assert.equal(s.accuracy, 0.75);
  assert.deepEqual(s.matrix, [[1, 1], [0, 2]]);
  assert.ok(Math.abs(s.f1 - (0.5 * (2 / 3) + 0.5 * 0.8)) < 1e-9);
});

test('el autocodificador aprende y genera dentro del rango de los datos', () => {
  const v = new Vae(blobs, { epochs: 40 }).train();
  assert.ok(v.history.at(-1) < v.history[0] * 0.5);
  const made = v.sample(200);
  for (const j of [0, 1]) {
    const lo = Math.min(...blobs.map((b) => b[j]));
    const hi = Math.max(...blobs.map((b) => b[j]));
    assert.ok(made.every((m) => m[j] >= lo - 1e-9 && m[j] <= hi + 1e-9));
  }
});

test('DBCV ignora un punto suelto en el borde de un grupo', () => {
  const base = dbcv(blobs, truth);
  const edge = dbcv([...blobs, [0, -5]], [...truth, 0]);
  assert.ok(base - edge < 0.1, `${base} ${edge}`);
});

test('la regularización del autocodificador lleva el espacio latente a la normal', () => {
  const v = new Vae(blobs, { epochs: 60, beta: 1 }).train();
  const codes = v.X.map((x) => v.encode(x));
  const mean = (f) => codes.reduce((t, c) => t + f(c), 0) / codes.length;
  assert.ok(mean((c) => Math.abs(c.mu[0])) < 0.35);
  assert.ok(mean((c) => Math.abs(c.lv[0])) < 0.35);
});
