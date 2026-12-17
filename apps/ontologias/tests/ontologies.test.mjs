import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { weigh, stem, score, runAogs, serialize, CITED, SYNONYMS } from '../site/assets/js/core/aogs.js';

const all = JSON.parse(readFileSync(new URL('../site/assets/data-ontologies.json', import.meta.url)));
const sources = [...all.filter((o) => o.domain === 'covid'), { id: 'Citados', concepts: CITED }];
const run = (threshold, format = 'RDF/XML') => Object.assign({}, ...[...runAogs({ terms: ['COVID', 'test'], threshold, format, sources })].map((e) => e.patch));
const terms = ['covid', 'test'].map((term) => ({ term, synonyms: SYNONYMS[term] }));

test('reproduce los pesos de la figura 3.12', () => {
  assert.equal(weigh(stem('covid'), 'covid'), 1);
  assert.equal(weigh(stem('untested'), 'test'), 0.5);
  assert.equal(weigh('intestin', 'test'), 0.25);
  assert.equal(score('screen', terms).total, 0.5);
  assert.equal(score('unscreened', terms).total, 0.25);
});

test('con 70 % acepta y descarta lo mismo que cita la tesis', () => {
  const labels = new Set(run(0.7).concepts.map((c) => c.label));
  for (const ok of ['Untested for COVID-19', 'COVID-19 Diagnosis', 'Tested for 2019-nCov (Wuhan) infection', 'Tested for COVID-19']) assert.ok(labels.has(ok), ok);
  for (const no of ['intestine cancer', 'assay screened entity', 'testis']) assert.ok(!labels.has(no), no);
});

test('subir el umbral nunca añade conceptos', () => {
  const sizes = [0.2, 0.5, 0.7, 1, 1.5].map((t) => run(t).concepts.length);
  assert.deepEqual(sizes, sizes.slice().sort((a, b) => b - a));
});

test('los padres siempre existen y la jerarquía no tiene ciclos', () => {
  const { onto } = run(0.2);
  const parent = new Map(onto.concepts.map((c) => [c.label, c.parent]));
  const roots = new Set(onto.roots.map((r) => r.term));
  for (const c of onto.concepts) {
    let at = c.label;
    for (let i = 0; i < 40 && !roots.has(at); i++) at = parent.get(at);
    assert.ok(roots.has(at), c.label);
  }
});

test('los tres formatos se generan bien', () => {
  const { onto } = run(0.7);
  const doc = JSON.parse(serialize(onto, 'JSON-LD'));
  assert.equal(doc['@graph'].length, onto.concepts.length + 2);
  assert.ok(serialize(onto, 'N-TRIPLES').split('\n').every((l) => /^<[^ ]+> <[^ ]+> (<[^ ]+>|".*"@en) \.$/.test(l)));
  const rdf = serialize(onto, 'RDF/XML');
  assert.equal(rdf.match(/<owl:Class /g).length, rdf.match(/<\/owl:Class>/g).length);
});
