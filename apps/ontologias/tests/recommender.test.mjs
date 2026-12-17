import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { runHrs, reason, linkedData, THESIS_KB, THESIS_OPINIONS, THESIS_RANKING } from '../site/assets/js/core/hrs.js';
import { TripleStore } from '../site/assets/js/core/triples.js';
import { B } from '../site/assets/js/core/rm3.js';

const run = (opinions, kb) => Object.assign({}, ...[...runHrs({ opinions, kb })].map((e) => e.patch)).result;

test('reproduce la tabla 4.9: enfermedades, ranking y OC', () => {
  const r = run(THESIS_OPINIONS, THESIS_KB);
  assert.deepEqual(Object.fromEntries(r.recommended.map((x) => [x.disease, x.rank])), THESIS_RANKING);
  assert.equal(r.recommended[0].disease, 'Zika_fever');
  assert.equal(r.recommended[0].oc, 0.75);
  assert.ok(r.recommended.slice(1).every((x) => x.oc === 0.5));
});

test('Volvulus queda fuera porque solo lo apoya el doctor B', () => {
  const v = run(THESIS_OPINIONS, THESIS_KB).items.find((x) => x.disease === 'Volvulus');
  assert.equal(v.recommended, false);
  assert.deepEqual(v.perDoctor, { doctor_A: 'F', doctor_B: 'T' });
});

test('con una opinión contradictoria se sigue recomendando, marcado con B, sin explosión', () => {
  const opinions = { ...THESIS_OPINIONS, doctor_B: { ...THESIS_OPINIONS.doctor_B, Fever: B } };
  const r = run(opinions, THESIS_KB);
  assert.equal(r.recommended.length, 5);
  assert.ok(r.recommended.every((x) => x.value === B));
  assert.equal(r.items.find((x) => x.disease === 'Volvulus').recommended, false);
});

test('sin opiniones de un doctor no hay recomendaciones', () => {
  assert.equal(run({ doctor_A: THESIS_OPINIONS.doctor_A, doctor_B: {} }, THESIS_KB).recommended.length, 0);
});

test('la foto de DBpedia carga completa y también pone a Zika primero', () => {
  const db = JSON.parse(readFileSync(new URL('../site/assets/data-dbpedia.json', import.meta.url)));
  const kb = Object.fromEntries(Object.entries(db.diseases).map(([d, s]) => [d, s.map((i) => db.symptoms[i])]));
  const rows = linkedData(kb).select('SELECT ?disease ?symptom WHERE { ?disease dbo:symptom ?symptom . } ORDER BY ?disease');
  assert.equal(Object.keys(kb).length, 1035);
  assert.equal(rows.length, 3002);
  assert.equal(reason(THESIS_OPINIONS, rows).recommended[0].disease, 'Zika_fever');
});

test('SPARQL: une patrones, filtra, ordena y quita repetidos', () => {
  const s = new TripleStore('prueba');
  s.add('local:b', 'rdf:type', 'foaf:Person');
  s.add('local:a', 'rdf:type', 'foaf:Person');
  s.add('local:a', 'foaf:name', '"Ana"');
  assert.equal(s.add('local:a', 'foaf:name', '"Ana"'), false);
  assert.deepEqual(s.select('SELECT ?p WHERE { ?p rdf:type foaf:Person . } ORDER BY ?p'), [{ p: 'local:a' }, { p: 'local:b' }]);
  assert.deepEqual(s.select('SELECT ?n WHERE { ?p rdf:type foaf:Person . ?p foaf:name ?n . }'), [{ n: '"Ana"' }]);
  assert.deepEqual(s.select("SELECT DISTINCT ?t WHERE { ?p a ?t . FILTER regex(?t, 'PERSON', \"i\") . }"), [{ t: 'foaf:Person' }]);
});
