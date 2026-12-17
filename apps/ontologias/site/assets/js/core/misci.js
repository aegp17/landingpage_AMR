import { TripleStore } from './triples.js';
import { rng, gauss, randomForest, classificationScore, dbscan } from './ml.js';
import { Vae } from './vae.js';
import { runAogs } from './aogs.js';

export const PEOPLE = [
  { id: 'ana', name: 'Ana', x: 318, y: 412, role: 'patient' },
  { id: 'luis', name: 'Luis', x: 236, y: 430, training: 'First_aid' },
  { id: 'marta', name: 'Marta', x: 402, y: 428, training: 'First_aid' },
  { id: 'pedro', name: 'Pedro', x: 142, y: 420 },
  { id: 'sofia', name: 'Sofía', x: 556, y: 424, training: 'First_aid' },
  { id: 'diego', name: 'Diego', x: 474, y: 436 },
  { id: 'elena', name: 'Elena', x: 78, y: 436, training: 'Nursing' }
];

export const AMBULANCES = [
  { id: 'ambulancia_1', name: 'Ambulancia 1', x: 60, y: 474, state: 'libre' },
  { id: 'ambulancia_2', name: 'Ambulancia 2', x: 520, y: 474, state: 'libre' },
  { id: 'ambulancia_3', name: 'Ambulancia 3', x: 430, y: 474, state: 'ocupada' }
];

export const SENSORS = [
  { id: 'aire_centro', x: 178, y: 300, property: 'Air_pollution', label: 'Aire', value: 58, unit: 'µg/m³' },
  { id: 'trafico_avenida', x: 480, y: 330, property: 'Traffic_congestion', label: 'Tráfico', value: 71, unit: '%' },
  { id: 'temperatura_plaza', x: 300, y: 270, property: 'Temperature', label: 'Temperatura', value: 24, unit: '°C' }
];

export const STATES = ['Estable', 'Taquicardia', 'Hipoxia', 'Crisis hipertensiva'];
const VITALS = ['Frecuencia cardíaca', 'Presión sistólica', 'Saturación', 'Temperatura'];
export const PATIENT = [118, 187, 95, 36.9];
const CENTERS = [[74, 118, 97.6, 36.6], [142, 124, 96.4, 36.9], [104, 112, 86.5, 36.8], [108, 184, 95.4, 36.9]];
const SPREAD = [9, 8, 1.1, 0.25];

function vitals(n, seed) {
  const r = rng(seed);
  return Array.from({ length: n }, (_, i) => {
    const c = i % 4;
    return [...CENTERS[c].map((v, j) => v + gauss(r) * SPREAD[j]), c];
  });
}

const near = (a) => (p, q) => Math.hypot(p.x - a.x, p.y - a.y) - Math.hypot(q.x - a.x, q.y - a.y);
const lines = (list) => list.map((t) => `${t[0]} ${t[1]} ${t[2]} .`).join('\n');

export class City {
  constructor(ontologies) {
    this.ontologies = ontologies;
    this.store = new TripleStore('Datos enlazados de la ciudad');
  }

  add(list) {
    return list.filter((t) => this.store.add(...t));
  }

  people() {
    return PEOPLE.flatMap((p) => [
      [`local:${p.id}`, 'rdf:type', 'foaf:Person'],
      [`local:${p.id}`, 'foaf:name', `"${p.name}"`],
      ...(p.training ? [[`local:${p.id}`, 'local:training', `local:${p.training}`]] : [])
    ]);
  }

  sensors() {
    return SENSORS.flatMap((s) => [
      [`local:obs_${s.id}`, 'rdf:type', 'sosa:Observation'],
      [`local:obs_${s.id}`, 'sosa:madeBySensor', `local:${s.id}`],
      [`local:obs_${s.id}`, 'sosa:hasSimpleResult', `"${s.value} ${s.unit}"`]
    ]);
  }

  apps() {
    return AMBULANCES.flatMap((a) => [
      [`local:${a.id}`, 'rdf:type', 'local:Ambulance'],
      [`local:${a.id}`, 'local:status', `"${a.state}"`]
    ]);
  }

  * enrich() {
    yield { from: 'phys', to: 'cza', type: 'data', title: 'Los ciudadanos envían datos', text: `CzA recibe el perfil y los signos vitales de ${PEOPLE.length} personas que aceptaron compartirlos.`, code: PEOPLE.map((p) => p.name).join(', '), patch: { glow: ['people'] } };
    yield { from: 'phys', to: 'da', type: 'data', title: 'Los dispositivos envían datos', text: 'DA recibe tres lecturas de sensores.', code: SENSORS.map((s) => `${s.label}: ${s.value} ${s.unit}`).join('\n'), patch: { glow: ['sensors'] } };
    yield { from: 'hss', to: 'appa', type: 'data', title: 'Las aplicaciones envían datos', text: 'AppA representa a los sistemas inteligentes: salud, movilidad y emergencias.', code: AMBULANCES.map((a) => `${a.name}: ${a.state}`).join('\n'), patch: { glow: ['ambulances'] } };
    yield { from: 'cza', to: 'ilda', type: 'control', title: 'ILDA recibe los datos internos', text: 'CzA, DA y AppA piden enriquecer lo que tienen.', also: [['da', 'ilda'], ['appa', 'ilda']] };
    yield { from: 'ilda', to: 'cx', type: 'control', title: 'ILDA pide el contexto', text: 'Cx WS responde dónde y cuándo se tomó cada dato.', code: 'Lugar: centro de la ciudad\nMomento: noche\nSituación: normal' };
    yield { from: 'ilda', to: 'mo', type: 'control', title: 'ILDA pide las ontologías', text: 'MO WS entrega los vocabularios para describir los datos.', code: 'foaf: personas\nsosa: sensores y observaciones\ndbo, dbr: DBpedia' };
    const internal = this.add([...this.people(), ...this.sensors(), ...this.apps()]);
    yield { from: 'ilda', to: 'ldia', type: 'sparql', title: 'ILDA genera tripletas', text: `Los datos de la ciudad se convierten en ${internal.length} tripletas.`, code: lines(internal.slice(0, 9)), patch: { triples: this.store.size, glow: [] } };
    yield { from: 'web', to: 'elda', type: 'data', title: 'ELDA trae datos de fuera', text: 'Recoge una página web y una publicación en redes sobre el centro de la ciudad.', code: '«Marcha en la avenida principal hasta las 22:00»\n«Hospital Central: urgencias abiertas»' };
    const external = this.add([
      ['local:marcha', 'rdf:type', 'local:Event'],
      ['local:marcha', 'local:affects', 'local:trafico_avenida'],
      ['local:hospital_central', 'rdf:type', 'dbo:Hospital'],
      ['local:hospital_central', 'local:status', '"abierto"']
    ]);
    yield { from: 'elda', to: 'ldia', type: 'sparql', title: 'ELDA las convierte en tripletas', text: `${external.length} tripletas externas con el mismo vocabulario.`, code: lines(external), patch: { triples: this.store.size, glow: ['hospital'] } };
    const linked = this.add([
      ...SENSORS.map((s) => [`local:obs_${s.id}`, 'sosa:observedProperty', `dbr:${s.property}`]),
      ['local:First_aid', 'owl:sameAs', 'dbr:First_aid'],
      ['local:Nursing', 'owl:sameAs', 'dbr:Nursing'],
      ['local:Ambulance', 'owl:sameAs', 'dbr:Ambulance'],
      ['local:marcha', 'rdf:type', 'dbr:Demonstration_(political)'],
      ['dbr:Traffic_congestion', 'dbo:wikiPageWikiLink', 'dbr:Air_pollution']
    ]);
    yield { from: 'ldia', to: 'lod', type: 'sparql', title: 'LDIA enlaza y publica', text: `${linked.length} enlaces unen la ciudad con DBpedia. Total: ${this.store.size} tripletas.`, code: lines(linked), patch: { triples: this.store.size, published: true, glow: [], done: true } };
  }

  * exploit() {
    if (!this.store.size) {
      this.add([...this.people(), ...this.sensors(), ...this.apps()]);
      this.add([['local:First_aid', 'owl:sameAs', 'dbr:First_aid'], ['local:Ambulance', 'owl:sameAs', 'dbr:Ambulance']]);
    }
    const ana = PEOPLE[0];
    this.add([
      ['local:obs_ana', 'rdf:type', 'sosa:Observation'],
      ['local:obs_ana', 'sosa:hasFeatureOfInterest', 'local:ana'],
      ['local:obs_ana', 'sosa:hasSimpleResult', `"${PATIENT.join(' / ')}"`]
    ]);
    const all = vitals(64, 3);
    const normal = all.filter((v) => v[4] === 0).map((v) => v.slice(0, 4));
    const unit = (v) => v.map((x, j) => (x - CENTERS[0][j]) / SPREAD[j]);
    const odd = dbscan([...normal, PATIENT].map(unit), 3.5, 4).labels.at(-1) === -1;
    yield { from: 'cza', to: 'appa', type: 'alert', title: 'CzA detecta un problema', text: `Los signos vitales de Ana ${odd ? 'se salen del grupo normal' : 'siguen en el grupo normal'}. Se avisa al sistema de salud (HSS).`, code: VITALS.map((v, j) => `${v}: ${String(PATIENT[j]).replace('.', ',')}`).join('\n'), patch: { alarm: true, published: true, triples: this.store.size } };
    const q1 = `SELECT ?person ?name
WHERE {
  ?person rdf:type foaf:Person .
  ?person foaf:name ?name .
  ?person local:training ?t .
  ?t owl:sameAs dbr:First_aid .
}`;
    yield { from: 'appa', to: 'ldka', type: 'query', title: 'Servicio 1: ¿quién puede ayudar?', text: 'El sistema de salud pide a LDKA personas cercanas con primeros auxilios.', code: q1 };
    const ids = this.store.select(q1).map((r) => r.person.slice(6));
    const helpers = PEOPLE.filter((p) => ids.includes(p.id)).sort(near(ana));
    const meters = (p) => Math.round(Math.hypot(p.x - ana.x, p.y - ana.y) * 1.5);
    yield { from: 'ldka', to: 'appa', type: 'sparql', title: 'LDKA recomienda personas', text: `${helpers.length} personas cumplen; la más cercana es ${helpers[0].name}.`, code: helpers.map((p) => `${p.name}  ${meters(p)} m`).join('\n'), patch: { helpers: helpers.map((p) => p.id), helperRows: helpers.map((p) => [p.name, `${meters(p)} m`]) } };
    const chosen = helpers.slice(0, 2);
    yield { from: 'appa', to: 'cza', type: 'control', title: 'Se avisa a los ciudadanos', text: `${chosen.map((p) => p.name).join(' y ')} reciben el aviso y van hacia Ana.`, patch: { walking: chosen.map((p) => p.id) } };
    yield { from: 'mo', to: 'ldka', type: 'query', title: 'Servicio 4: aprender una ontología', text: 'MO WS pide ampliar lo que sabe de pacientes y hospitales.', code: 'Términos: Patient, Hospital\nUmbral: 70 %' };
    const learned = {};
    for (const e of runAogs({ terms: ['Patient', 'Hospital'], threshold: 0.7, format: 'RDF/XML', sources: this.ontologies.filter((o) => o.domain === 'covid') })) Object.assign(learned, e.patch);
    const concepts = learned.concepts.slice(0, 8);
    this.add(concepts.map((c) => [`local:${c.label.replace(/[^A-Za-z0-9]+/g, '_')}`, 'rdfs:subClassOf', `local:${c.root}`]));
    yield { from: 'ldka', to: 'mo', type: 'sparql', title: 'LDKA devuelve la ontología', text: `${learned.concepts.length} conceptos encontrados en ontologías reales (CODO e IDO-COVID-19).`, code: concepts.map((c) => `${c.score.toFixed(2).replace('.', ',')}  ${c.label}`).join('\n'), patch: { concepts, triples: this.store.size } };
    const q2 = `SELECT ?a
WHERE {
  ?a rdf:type local:Ambulance .
  ?a local:status "libre" .
}`;
    yield { from: 'appa', to: 'ldka', type: 'query', title: 'Servicio 1: ¿qué ambulancia está libre?', text: 'La misma recomendación, ahora sobre vehículos.', code: q2 };
    const free = this.store.select(q2).map((r) => AMBULANCES.find((a) => `local:${a.id}` === r.a)).sort(near(ana));
    yield { from: 'ldka', to: 'appa', type: 'sparql', title: 'LDKA recomienda una ambulancia', text: `${free[0].name} es la libre más cercana. Destino: Hospital Central.`, code: free.map((a) => `${a.name}  ${meters(a)} m`).join('\n'), patch: { ambulance: free[0].id, glow: ['hospital'] } };
    yield { from: 'appa', to: 'ka', type: 'query', title: '¿Qué le pasa a Ana?', text: 'El sistema de salud pide posibles estados al agente de conocimiento (KA).' };
    yield { from: 'ka', to: 'ldka', type: 'query', title: 'Servicio 2: generar un modelo', text: 'KA no tiene modelo para este problema y lo solicita.', code: `Entradas: ${VITALS.join(', ')}\nSalida: ${STATES.join(', ')}` };
    const train = all.slice(0, 40);
    const test = all.slice(40);
    const fit = (rows) => randomForest(rows.map((v) => v.slice(0, 4)), rows.map((v) => v[4]), { depth: 4, trees: 40, classes: 4 });
    const score = (m) => classificationScore(test.map((v) => v[4]), test.map((v) => m(v.slice(0, 4))), 4).accuracy;
    const first = score(fit(train));
    yield { from: 'ldka', to: 'ka', type: 'model', title: 'LDKA entrega un primer modelo', text: `Random Forest con ${train.length} registros: ${Math.round(first * 100)} % de aciertos en ${test.length} de prueba.`, patch: { model: { first, train: train.length, test: test.length } } };
    yield { from: 'ka', to: 'ldka', type: 'query', title: 'Servicio 3: generar datos', text: `${train.length} registros son pocos. KA pide datos para afinar el modelo.` };
    const made = STATES.flatMap((_, c) => new Vae(train.filter((v) => v[4] === c).map((v) => v.slice(0, 4)), { hidden: 10, latent: 2, batch: 5, epochs: 120, seed: 20 + c }).train().sample(90).map((x) => [...x, c]));
    const model = fit([...train, ...made]);
    const second = score(model);
    yield { from: 'ldka', to: 'ka', type: 'model', title: 'LDKA entrega datos sintéticos', text: `${made.length} registros generados con un autocodificador variacional. Aciertos: ${Math.round(second * 100)} %.`, code: made.filter((_, i) => i % 90 === 0).map((v) => `${v.slice(0, 4).map((x) => x.toFixed(1).replace('.', ',')).join('  ')}  ${STATES[v[4]]}`).join('\n'), patch: { model: { first, second, train: train.length, test: test.length, made: made.length } } };
    const state = STATES[model(PATIENT)];
    yield { from: 'ka', to: 'appa', type: 'model', title: 'KA responde', text: `Estado más probable: ${state.toLowerCase()}. El equipo de la ambulancia lo sabe antes de llegar.`, code: VITALS.map((v, j) => `${v}: ${String(PATIENT[j]).replace('.', ',')}`).join('\n') + `\n→ ${state}`, patch: { diagnosis: state, arrive: true, done: true } };
  }
}
