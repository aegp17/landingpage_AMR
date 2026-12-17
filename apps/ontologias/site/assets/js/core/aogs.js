export const SYNONYMS = {
  covid: ['coronavirus'],
  test: ['trial', 'exam', 'quiz', 'screen'],
  energy: ['electricity', 'voltage', 'power'],
  management: ['administration', 'operation', 'control', 'governance']
};

export const CITED = [
  ['Tested for COVID-19'],
  ['Tested for 2019-nCov (Wuhan) infection'],
  ['Study for COVID propagation'],
  ['intestine cancer'],
  ['assay screened entity'],
  ['testis']
];

const DBPEDIA = [
  [/covid[- ]?19 (testing|test)|test.*covid|covid.*test/i, 'COVID-19_testing'],
  [/covid-19 pandemic/i, 'COVID-19_pandemic'],
  [/covid-?19/i, 'COVID-19'],
  [/covid/i, 'COVID-19'],
  [/coronaviridae/i, 'Coronaviridae'],
  [/coronavirus/i, 'Coronavirus'],
  [/energy management/i, 'Energy_management'],
  [/electric/i, 'Electricity'],
  [/\benergy\b/i, 'Energy'],
  [/\bpower\b/i, 'Power_(physics)'],
  [/control/i, 'Control_system'],
  [/test/i, 'Medical_test']
];

export const normalize = (s) => s.toLowerCase();

export function stem(word) {
  let w = normalize(word);
  if (w.length > 5) w = w.replace(/(ing|ed)$/, '');
  if (w.length > 3) w = w.replace(/([^s])s$/, '$1');
  if (w.length > 4) w = w.replace(/e$/, '');
  return w;
}

export const tokens = (label) => label
  .replace(/([a-z])([A-Z])/g, '$1 $2')
  .split(/[^A-Za-z0-9]+/)
  .filter((t) => t.length > 1)
  .map((raw) => ({ raw: raw.toLowerCase(), root: stem(raw) }));

export function weigh(token, term) {
  if (token === term) return 1;
  if (term.length < 3) return 0;
  if (token.startsWith(term) || token.endsWith(term)) return 0.5;
  return token.includes(term) ? 0.25 : 0;
}

export function score(label, terms) {
  const ts = tokens(label);
  const detail = terms.map(({ term, synonyms }) => {
    let best = { weight: 0, token: '', via: '' };
    for (const t of ts) {
      const direct = weigh(t.root, stem(term));
      if (direct > best.weight) best = { weight: direct, token: t.raw, via: term };
      for (const s of synonyms) {
        const w = weigh(t.root, stem(s)) / 2;
        if (w > best.weight) best = { weight: w, token: t.raw, via: s };
      }
    }
    return { term, ...best };
  });
  return { total: detail.reduce((n, d) => n + d.weight, 0), detail };
}

const link = (label) => DBPEDIA.find(([re]) => re.test(label))?.[1] ?? null;
const slug = (s) => s.replace(/[^A-Za-z0-9]+/g, '_').replace(/^_|_$/g, '');
const xml = (s) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/"/g, '&quot;');
const BASE = 'http://localhost/ontology#';

export function serialize(onto, format) {
  const nodes = [...onto.roots.map((r) => ({ label: r.term, link: r.link })), ...onto.concepts];
  if (format === 'N-TRIPLES') {
    return nodes.flatMap((c) => {
      const s = `<${BASE}${slug(c.label)}>`;
      return [
        `${s} <http://www.w3.org/1999/02/22-rdf-syntax-ns#type> <http://www.w3.org/2002/07/owl#Class> .`,
        `${s} <http://www.w3.org/2000/01/rdf-schema#label> "${c.label.replace(/"/g, '\\"')}"@en .`,
        ...(c.parent ? [`${s} <http://www.w3.org/2000/01/rdf-schema#subClassOf> <${BASE}${slug(c.parent)}> .`] : []),
        ...(c.link ? [`${s} <http://www.w3.org/2000/01/rdf-schema#seeAlso> <http://dbpedia.org/resource/${c.link}> .`] : [])
      ];
    }).join('\n');
  }
  if (format === 'JSON-LD') {
    return JSON.stringify({
      '@context': { owl: 'http://www.w3.org/2002/07/owl#', rdfs: 'http://www.w3.org/2000/01/rdf-schema#', dbr: 'http://dbpedia.org/resource/', '@base': BASE },
      '@graph': nodes.map((c) => ({
        '@id': slug(c.label),
        '@type': 'owl:Class',
        'rdfs:label': { '@value': c.label, '@language': 'en' },
        ...(c.parent ? { 'rdfs:subClassOf': { '@id': slug(c.parent) } } : {}),
        ...(c.link ? { 'rdfs:seeAlso': { '@id': `dbr:${c.link}` } } : {})
      }))
    }, null, 1);
  }
  return `<?xml version="1.0"?>\n<rdf:RDF xmlns:rdf="http://www.w3.org/1999/02/22-rdf-syntax-ns#"\n  xmlns:rdfs="http://www.w3.org/2000/01/rdf-schema#"\n  xmlns:owl="http://www.w3.org/2002/07/owl#"\n  xml:base="http://localhost/ontology">\n${nodes.map((c) => `  <owl:Class rdf:about="#${slug(c.label)}">\n    <rdfs:label xml:lang="en">${xml(c.label)}</rdfs:label>${c.parent ? `\n    <rdfs:subClassOf rdf:resource="#${slug(c.parent)}"/>` : ''}${c.link ? `\n    <rdfs:seeAlso rdf:resource="http://dbpedia.org/resource/${c.link}"/>` : ''}\n  </owl:Class>`).join('\n')}\n</rdf:RDF>`;
}

export function* runAogs({ terms, threshold, format, sources }) {
  const list = terms.map((t) => ({ term: t, synonyms: SYNONYMS[normalize(t)] ?? [] }));
  const total = sources.reduce((n, s) => n + s.concepts.length, 0);
  yield { from: 'client', to: 'ksm', type: 'control', title: 'KSM carga las fuentes', text: `${sources.length} ontologías quedan como conocimiento del sistema.`, code: sources.map((s) => `${s.id}: ${s.concepts.length} conceptos`).join('\n') };
  yield { from: 'adds', to: 'od', type: 'data', title: 'AddS añade cada ontología a OD', text: `La base ontológica queda con ${total} conceptos.`, patch: { sources } };
  yield { from: 'client', to: 'og', type: 'query', title: 'OG recibe la solicitud', text: `Términos: ${terms.join(' y ')}. Umbral ${Math.round(threshold * 100)} %. Formato ${format}.` };
  const roots = list.map((l) => ({ ...l, link: link(l.term) }));
  yield { from: 'og', to: 'boc', type: 'control', title: 'BOC crea la ontología base', text: 'Cada término de búsqueda es un nodo raíz.', patch: { roots } };
  yield { from: 'boc', to: 'ss', type: 'control', title: 'SS busca sinónimos', text: list.map((l) => `${l.term}: ${l.synonyms.join(', ') || 'sin sinónimos'}`).join('. ') };
  const seen = new Set();
  const matches = [];
  for (const s of sources) {
    for (const [label, parent] of s.concepts) {
      const k = normalize(label);
      if (seen.has(k)) continue;
      seen.add(k);
      const r = score(label, list);
      if (r.total > 0) matches.push({ label, source: s.id, sourceParent: parent ?? null, score: r.total, detail: r.detail });
    }
  }
  matches.sort((a, b) => b.score - a.score || a.label.length - b.label.length);
  yield { from: 'od', to: 'ss', type: 'data', title: 'SS compara con OD', text: `${matches.length} de ${seen.size} conceptos coinciden con algún término o sinónimo.`, code: matches.slice(0, 10).map((m) => m.label).join('\n'), patch: { matches } };
  yield { from: 'ss', to: 'oa', type: 'logic', title: 'OA pondera las coincidencias', text: 'Coincidencia exacta 1; prefijo o sufijo 0,5; subcadena 0,25. Con un sinónimo, la mitad.', code: matches.slice(0, 8).map((m) => `${m.score.toFixed(2)}  ${m.label}\n      ${m.detail.filter((d) => d.weight).map((d) => `${d.token} ~ ${d.via} = ${d.weight}`).join(' + ')}`).join('\n'), patch: { weighed: true } };
  const kept = matches.filter((m) => m.score >= threshold);
  const names = new Set(kept.map((k) => k.label));
  const concepts = kept.map((m) => {
    const best = m.detail.reduce((a, b) => (b.weight > a.weight ? b : a));
    return { ...m, root: best.term, parent: names.has(m.sourceParent) ? m.sourceParent : best.term };
  });
  yield { from: 'oa', to: 'sm', type: 'logic', title: 'OA aplica el umbral', text: `Pasan ${kept.length}; se descartan ${matches.length - kept.length}.`, code: `Descartados:\n${matches.slice(kept.length, kept.length + 8).map((m) => `${m.score.toFixed(2)}  ${m.label}`).join('\n')}`, patch: { filtered: true } };
  yield { from: 'sm', to: 'od', type: 'data', title: 'SM integra los conceptos', text: 'Se copian con su jerarquía: si el padre también pasó, cuelgan de él.', patch: { concepts } };
  for (const c of concepts) c.link = link(c.label);
  const linked = concepts.filter((c) => c.link).length;
  yield { from: 'sm', to: 'dli', type: 'sparql', title: 'DLi enlaza con DBpedia', text: `${linked} de ${concepts.length} conceptos quedan vinculados a un recurso externo.`, code: [...new Set(concepts.filter((c) => c.link).map((c) => `${c.label} → dbr:${c.link}`))].slice(0, 10).join('\n'), patch: { linked: true } };
  const onto = { roots, concepts };
  yield { from: 'dli', to: 'ef', type: 'data', title: `EF exporta en ${format}`, text: 'La ontología enriquecida queda lista para publicarse.', code: serialize(onto, format).slice(0, 900), patch: { onto } };
  yield { from: 'ef', to: 'og', type: 'data', title: 'OG entrega la ontología', text: `${concepts.length + roots.length} conceptos, ${linked} enlaces.`, patch: { done: true } };
}
