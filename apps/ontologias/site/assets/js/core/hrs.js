import { Reasoner, parseFof, B, T } from './rm3.js';
import { TripleStore } from './triples.js';

export const POQ = `fof(diseaseDoctor, axiom, (
  ! [U,Dr,S,D] : (
    ( disease(D) & symptomDoctor(U, S, Dr) & isSymptom(D, S) )
    => diseaseDoctor(U, D, Dr) ) )).
fof(sickDoctor, axiom, (
  ! [U,Dr,D] : (
    ( diseaseDoctor(U, D, Dr) )
    => sickDoctor(U, Dr) ) )).
fof(diseaseDoctors, axiom, (
  ! [U,Dr1,Dr2,D] : (
    ( diseaseDoctor(U, D, Dr1) & diseaseDoctor(U, D, Dr2) )
    => diseaseDoctors(U, D, Dr1, Dr2) ) )).
fof(sickDoctors, axiom, (
  ! [U,Dr1,Dr2,D] : (
    ( diseaseDoctors(U, D, Dr1, Dr2) )
    => sickDoctors(U, Dr1, Dr2) ) )).`;

export const THESIS_KB = {
  Zika_fever: ['Conjunctivitis', 'Fever', 'Maculopapular_rash', 'Arthralgia'],
  Volvulus: ['Bloating', 'Constipation', 'Bloody_stool', 'Abdominal_pain'],
  Chikungunya: ['Arthralgia', 'Fever'],
  Measles: ['Conjunctivitis', 'Fever'],
  Rheumatic_fever: ['Arthralgia', 'Fever'],
  Trichinosis: ['Conjunctivitis', 'Fever']
};

export const THESIS_OPINIONS = {
  doctor_A: { Conjunctivitis: T, Arthralgia: T },
  doctor_B: { Fever: T, Constipation: T }
};

export const THESIS_RANKING = { Zika_fever: 3, Chikungunya: 2, Measles: 2, Rheumatic_fever: 2, Trichinosis: 2 };

const ZIKA = [
  ['Duración', 'menos de una semana'],
  ['Muertes', 'ninguna en la infección inicial'],
  ['Prevención', 'menos picaduras de mosquito, condones'],
  ['Diagnóstico', 'ARN viral en sangre, orina o saliva; anticuerpos en sangre'],
  ['Complicaciones', 'en el embarazo, microcefalia; síndrome de Guillain-Barré'],
  ['Diagnóstico diferencial', 'leptospirosis, sarampión, malaria, chikunguña, dengue'],
  ['Tratamiento', 'cuidados de soporte']
];

export function linkedData(kb) {
  const store = new TripleStore('DBpedia');
  for (const [disease, symptoms] of Object.entries(kb)) {
    store.add(`dbr:${disease}`, 'rdf:type', 'dbo:Disease');
    for (const s of symptoms) store.add(`dbr:${disease}`, 'dbo:symptom', `dbr:${s}`);
  }
  store.add('dbo:symptom', 'rdf:type', 'rdf:Property');
  store.add('dbo:Disease', 'rdf:type', 'owl:Class');
  return store;
}

export function localData(opinions) {
  const store = new TripleStore('Perfil local');
  store.add('local:user_A', 'rdf:type', 'foaf:Person');
  for (const [doctor, symptoms] of Object.entries(opinions)) {
    const opinion = `local:opinion_${doctor.slice(-1)}`;
    store.add('local:user_A', 'foaf:publications', opinion);
    store.add(opinion, 'foaf:maker', `local:${doctor}`);
    for (const s of Object.keys(symptoms)) store.add(opinion, 'dbo:symptom', `dbr:${s}`);
  }
  return store;
}

const q = (concept) => `SELECT DISTINCT ?URI
WHERE {
  [] a ?URI .
  FILTER regex(?URI, 'ontology', "i") .
  FILTER regex(?URI, '${concept}', "i") .
}`;

const qp = (concept, property) => `SELECT DISTINCT ?URI
WHERE {
  ?s rdf:type ${concept} .
  ?s ?URI ?o .
  FILTER regex(?URI, '${property}', "i") .
}`;

const Q_USER = `SELECT ?symptom ?doctor
WHERE {
  local:user_A foaf:publications ?opinionDoctor .
  ?opinionDoctor foaf:maker ?doctor .
  ?opinionDoctor dbo:symptom ?symptom .
}`;

const Q_DISEASES = `SELECT ?disease ?symptom
WHERE {
  ?disease dbo:symptom ?symptom .
}
ORDER BY ?disease`;

const safe = (uri) => `dbpedia_${uri.replace(/^\w+:/, '').replace(/[^A-Za-z0-9_]/g, '_')}`;
const short = (uri) => uri.replace(/^\w+:/, '');

export function reason(opinions, rows) {
  const r = new Reasoner().load(POQ);
  const names = new Map();
  const fact = (uri) => {
    const s = safe(uri);
    names.set(s, short(uri));
    return s;
  };
  for (const { disease, symptom } of rows) {
    r.assert('disease', [fact(disease)]);
    r.assert('isSymptom', [fact(disease), fact(symptom)]);
  }
  for (const [doctor, symptoms] of Object.entries(opinions)) {
    for (const [s, v] of Object.entries(symptoms)) {
      r.assert('symptomDoctor', ['user_A', safe(`dbr:${s}`), doctor]);
      if (v === B) r.deny('symptomDoctor', ['user_A', safe(`dbr:${s}`), doctor]);
    }
  }
  r.saturate();
  const profile = new Set(Object.values(opinions).flatMap(Object.keys));
  const byDisease = new Map();
  for (const { disease, symptom } of rows) {
    const d = short(disease);
    if (!byDisease.has(d)) byDisease.set(d, []);
    byDisease.get(d).push(short(symptom));
  }
  const items = [];
  for (const [d, symptoms] of byDisease) {
    const id = safe(`dbr:${d}`);
    const perDoctor = {};
    for (const doctor of Object.keys(opinions)) perDoctor[doctor] = r.valueOf('diseaseDoctor', ['user_A', id, doctor]);
    if (Object.values(perDoctor).every((v) => v === 'F')) continue;
    const { value, theorem, entry } = r.prove(`diseaseDoctors(user_A, ${id}, doctor_A, doctor_B)`);
    const matched = symptoms.filter((s) => profile.has(s));
    items.push({ disease: d, symptoms, matched, value, recommended: theorem, perDoctor, rank: matched.length, oc: matched.length / profile.size, entry });
  }
  items.sort((a, b) => b.recommended - a.recommended || b.rank - a.rank || (a.value < b.value ? 1 : a.value > b.value ? -1 : 0) || a.disease.localeCompare(b.disease));
  const recommended = items.filter((x) => x.recommended);
  return {
    reasoner: r,
    items,
    recommended,
    sick: r.prove('sickDoctors(user_A, doctor_A, doctor_B)'),
    uc: profile.size,
    total: byDisease.size,
    contradictions: Object.values(opinions).reduce((n, s) => n + Object.values(s).filter((v) => v === B).length, 0)
  };
}

export function* runHrs({ opinions, kb, label = (s) => s.replace(/_/g, ' ') }) {
  const ld = linkedData(kb);
  const local = localData(opinions);
  yield { from: 'poq', to: 'cm', type: 'query', title: 'Llega el problema o consulta', text: 'Cuatro axiomas y dos conjeturas describen cuándo una persona está enferma según dos doctores.', code: POQ };
  parseFof(POQ);
  yield { from: 'cm', to: 'dile', type: 'logic', title: 'CM verifica el problema con DiLE', text: 'Los axiomas están bien formados en FOF: el proceso continúa (paso 1 de la tabla 4.1).' };
  yield { from: 'cm', to: 'vm', type: 'control', title: 'VM extrae los términos', text: 'De los predicados salen disease, symptomDoctor e isSymptom. La base solo conoce a user y doctor, con el vocabulario FOAF.' };
  yield { from: 'vm', to: 'qm', type: 'control', title: 'Faltan URI: VM pide consultas a QM', text: 'disease y symptom no están identificados en la base de conocimiento.', code: q('disease') };
  const uri = ld.select(q('disease'))[0]?.URI;
  yield { from: 'qm', to: 'dele', type: 'sparql', title: 'DeLE busca el URI del concepto', text: `Plantilla «Concept as URI»: ${uri} representa disease.`, code: `${q('disease')}\n\n→ ${uri}` };
  const prop = ld.select(qp('dbo:Disease', 'symptom'))[0]?.URI;
  yield { from: 'dele', to: 'ld', type: 'sparql', title: 'DeLE busca la propiedad', text: `Plantilla «Property related to a Concept»: ${prop} relaciona enfermedad y síntoma.`, code: `${qp('dbo:Disease', 'symptom')}\n\n→ ${prop}`, patch: { uris: true } };
  const userRows = local.select(Q_USER);
  yield { from: 'dele', to: 'local', type: 'sparql', title: 'Síntomas detectados en user_A', text: `${userRows.length} síntomas en el repositorio local, con su autor.`, code: `${Q_USER}\n\n${userRows.map((r) => `${r.symptom}  ${r.doctor}`).join('\n')}`, patch: { user: true } };
  const rows = ld.select(Q_DISEASES);
  const diseases = new Set(rows.map((r) => r.disease)).size;
  yield { from: 'ld', to: 'dele', type: 'data', title: 'Enfermedades y síntomas desde los datos enlazados', text: `${diseases} enfermedades y ${rows.length} relaciones enfermedad–síntoma.`, code: `${Q_DISEASES}\n\n${rows.slice(0, 8).map((r) => `${r.disease}  ${r.symptom}`).join('\n')}${rows.length > 8 ? `\n… ${rows.length - 8} más` : ''}`, patch: { diseases: true } };
  yield { from: 'rm', to: 'conm', type: 'control', title: 'ConM convierte filas en hechos', text: 'Las variables que devuelve DeLE pasan a hechos de lógica de primer orden para DiLE.', code: `${userRows.map((r, i) => `fof(symptomDoctor${i + 1}, axiom, symptomDoctor(user_A, ${safe(r.symptom)}, ${short(r.doctor)})).`).join('\n')}\n${rows.slice(0, 6).map((r, i) => `fof(isSymptom${i + 1}, axiom, isSymptom(${safe(r.disease)}, ${safe(r.symptom)})).`).join('\n')}` };
  yield { from: 'qm', to: 'rm', type: 'control', title: 'QM prepara las conjeturas', text: 'Se toman de los predicados que siguen al símbolo de implicación. La segunda se prueba con cada enfermedad D.', code: 'fof(i, conjecture, ( sickDoctors(user_A, doctor_A, doctor_B) )).\nfof(ii, conjecture, ( diseaseDoctors(user_A, D, doctor_A, doctor_B) )).' };
  const result = reason(opinions, rows);
  const top = result.recommended[0];
  yield { from: 'rm', to: 'dile', type: 'logic', title: 'DiLE razona en RM3', text: result.sick.theorem ? `La conjetura i es un teorema con valor ${result.sick.value}. La conjetura ii se cumple para ${result.recommended.length} de ${result.total} enfermedades.` : 'La conjetura i no se puede probar: los doctores no coinciden en ninguna enfermedad.', code: top ? result.reasoner.explain(top.entry).map((l) => `${'  '.repeat(l.depth)}${l.key} = ${l.value}${l.rule ? `   ⇐ ${l.rule}` : ''}`).join('\n') : 'SZS status CounterSatisfiable for FOF', patch: { result, verdict: true } };
  yield { from: 'dile', to: 'rm', type: 'logic', title: 'RM filtra y ordena', text: 'El ranking cuenta cuántos síntomas del perfil tiene cada enfermedad.', code: result.recommended.slice(0, 10).map((x) => `${String(x.rank)}  ${label(x.disease)}   OC ${x.matched.length}/${result.uc} = ${x.oc.toFixed(2)}   valor ${x.value}`).join('\n') || 'Sin recomendaciones', patch: { ranked: true } };
  if (top) {
    const content = [['Síntomas', top.symptoms.map(label).join(', ')], ...(top.disease === 'Zika_fever' ? ZIKA : [])];
    yield { from: 'rm', to: 'ld', type: 'sparql', title: `Contenido relacionado con ${label(top.disease)}`, text: 'La última consulta enriquece la recomendación con lo que la fuente sabe de ella.', code: `SELECT ?property ?object\nWHERE {\n  dbr:${top.disease} ?property ?object .\n}`, patch: { content: { disease: top.disease, rows: content } } };
  }
  yield { from: 'rm', to: 'out', type: 'data', title: 'Recomendaciones entregadas', text: top ? `${result.recommended.length} recomendaciones; la primera es ${label(top.disease)}, con ${top.rank} de ${result.uc} síntomas.` : 'No hay recomendación que entregar.', patch: { done: true } };
}
