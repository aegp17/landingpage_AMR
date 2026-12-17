export const PREFIX = {
  rdf: 'http://www.w3.org/1999/02/22-rdf-syntax-ns#',
  rdfs: 'http://www.w3.org/2000/01/rdf-schema#',
  owl: 'http://www.w3.org/2002/07/owl#',
  foaf: 'http://xmlns.com/foaf/0.1/',
  dbo: 'http://dbpedia.org/ontology/',
  dbr: 'http://dbpedia.org/resource/',
  sosa: 'http://www.w3.org/ns/sosa/',
  local: 'http://localhost/'
};

export function expand(term) {
  const i = term.indexOf(':');
  const base = i > 0 ? PREFIX[term.slice(0, i)] : null;
  return base ? base + term.slice(i + 1) : term;
}

const TERM = /\s*(\[\]|<[^>]*>|"[^"]*"(?:@\w+)?|'[^']*'|\?\w+|[{}().,;]|[\w\-]+:[^\s;,)}]*[^\s;,.)}]|[A-Za-z]\w*)/y;

function lex(text) {
  const out = [];
  TERM.lastIndex = 0;
  while (TERM.lastIndex < text.length) {
    const at = TERM.lastIndex;
    const m = TERM.exec(text);
    if (!m) {
      if (!text.slice(at).trim()) break;
      throw new SyntaxError(`SPARQL: no se reconoce «${text.slice(at, at + 20).trim()}»`);
    }
    out.push(m[1]);
  }
  return out;
}

const unquote = (s) => s.replace(/^["']|["']$/g, '');

export function parseSelect(query) {
  const t = lex(query.replace(/PREFIX\s+\w+:\s*<[^>]*>/gi, ''));
  let i = 0;
  const take = () => t[i++];
  const word = (w) => t[i]?.toUpperCase() === w;
  if (!word('SELECT')) throw new SyntaxError('SPARQL: solo se admite SELECT');
  take();
  const distinct = word('DISTINCT') && Boolean(take());
  const vars = [];
  while (t[i]?.startsWith('?')) vars.push(take());
  if (word('WHERE')) take();
  take();
  const patterns = [];
  const filters = [];
  let blank = 0;
  while (i < t.length && t[i] !== '}') {
    if (t[i] === '.') take();
    else if (word('FILTER')) {
      take();
      take();
      take();
      const v = take();
      take();
      const pattern = unquote(take());
      let flags = '';
      if (t[i] === ',') {
        take();
        flags = unquote(take());
      }
      take();
      filters.push({ v, re: new RegExp(pattern, flags) });
    } else {
      const s = take();
      const p = take();
      const o = take();
      patterns.push([s === '[]' ? `?_b${blank++}` : s, p === 'a' ? 'rdf:type' : p, o]);
    }
  }
  take();
  let order = null;
  if (word('ORDER')) {
    take();
    take();
    order = take();
  }
  let limit = Infinity;
  if (word('LIMIT')) {
    take();
    limit = Number(take());
  }
  return { vars, distinct, patterns, filters, order, limit };
}

export class TripleStore {
  constructor(name) {
    this.name = name;
    this.list = [];
    this.keys = new Set();
    this.sp = new Map();
    this.p = new Map();
    this.po = new Map();
  }

  get size() {
    return this.list.length;
  }

  add(s, p, o) {
    const key = `${s}|${p}|${o}`;
    if (this.keys.has(key)) return false;
    this.keys.add(key);
    const t = [s, p, o];
    this.list.push(t);
    for (const [map, k] of [[this.sp, `${s}|${p}`], [this.p, p], [this.po, `${p}|${o}`]]) {
      if (!map.has(k)) map.set(k, []);
      map.get(k).push(t);
    }
    return true;
  }

  candidates(s, p, o) {
    if (p !== undefined) {
      if (s !== undefined) return this.sp.get(`${s}|${p}`) ?? [];
      if (o !== undefined) return this.po.get(`${p}|${o}`) ?? [];
      return this.p.get(p) ?? [];
    }
    return s === undefined ? this.list : this.list.filter((t) => t[0] === s);
  }

  select(query) {
    const q = typeof query === 'string' ? parseSelect(query) : query;
    let rows = [{}];
    for (const pattern of q.patterns) {
      const out = [];
      for (const row of rows) {
        const bound = pattern.map((x) => (x.startsWith('?') ? row[x] : x));
        for (const t of this.candidates(...bound)) {
          const r = { ...row };
          let ok = true;
          for (let k = 0; ok && k < 3; k++) {
            if (!pattern[k].startsWith('?')) ok = t[k] === pattern[k];
            else if (r[pattern[k]] === undefined) r[pattern[k]] = t[k];
            else ok = r[pattern[k]] === t[k];
          }
          if (ok) out.push(r);
        }
      }
      rows = out;
    }
    rows = rows.filter((r) => q.filters.every((f) => f.re.test(expand(r[f.v] ?? ''))));
    if (q.order) rows.sort((a, b) => String(a[q.order]).localeCompare(String(b[q.order])));
    let out = rows.map((r) => Object.fromEntries(q.vars.map((v) => [v.slice(1), r[v]])));
    if (q.distinct) {
      const seen = new Set();
      out = out.filter((r) => {
        const k = JSON.stringify(r);
        return seen.has(k) ? false : seen.add(k);
      });
    }
    return out.slice(0, q.limit);
  }
}
