import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { City } from '../site/assets/js/core/misci.js';
import { runHrs, THESIS_KB, THESIS_OPINIONS } from '../site/assets/js/core/hrs.js';
import { runAogs } from '../site/assets/js/core/aogs.js';
import { ARCHITECTURES, FLOW_ROUTE } from '../site/assets/js/data/architectures.js';

const ontologies = JSON.parse(readFileSync(new URL('../site/assets/data-ontologies.json', import.meta.url)));
const city = new City(ontologies);
const enrich = [...city.enrich()];
const exploit = [...city.exploit()];
const merged = Object.assign({}, ...exploit.map((e) => e.patch));

test('los dos escenarios tienen los pasos de la tesis: 10 y 14', () => {
  assert.equal(enrich.length, 10);
  assert.equal(exploit.length, 14);
});

test('la consulta solo devuelve personas con primeros auxilios, de cerca a lejos', () => {
  assert.deepEqual(merged.helpers, ['luis', 'marta', 'sofia']);
});

test('no se envía una ambulancia ocupada', () => {
  assert.equal(merged.ambulance, 'ambulancia_2');
});

test('la emergencia también funciona sin haber enriquecido antes', () => {
  const s = Object.assign({}, ...[...new City(ontologies).exploit()].map((e) => e.patch));
  assert.deepEqual(s.helpers, merged.helpers);
  assert.equal(s.diagnosis, 'Crisis hipertensiva');
});

test('cada paso va entre componentes que existen y que están unidos en el dibujo', () => {
  const hrs = [...runHrs({ opinions: THESIS_OPINIONS, kb: THESIS_KB })];
  const onto = [...runAogs({ terms: ['COVID', 'test'], threshold: 0.7, format: 'JSON-LD', sources: ontologies })];
  const meta = Object.values(FLOW_ROUTE).map(([from, to]) => ({ from, to }));
  for (const [id, events] of [['city', [...enrich, ...exploit]], ['hrs', hrs], ['onto', onto], ['meta', meta]]) {
    const nodes = new Set(ARCHITECTURES[id].groups.flatMap((g) => g.nodes.map((n) => n[0])));
    const edges = new Set(ARCHITECTURES[id].edges);
    for (const e of ARCHITECTURES[id].edges) assert.ok(e.split('>').every((n) => nodes.has(n)), `${id}: ${e}`);
    for (const { from, to } of events) assert.ok(edges.has(`${from}>${to}`) || edges.has(`${to}>${from}`), `${id}: ${from}>${to}`);
  }
});
