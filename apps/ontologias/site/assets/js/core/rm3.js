export const T = 'T';
export const B = 'B';
export const F = 'F';

const RANK = { F: 0, B: 1, T: 2 };

export const not = (a) => (a === B ? B : a === T ? F : T);
export const and = (a, b) => (RANK[a] <= RANK[b] ? a : b);
export const or = (a, b) => (RANK[a] >= RANK[b] ? a : b);
export const implies = (a, b) => (RANK[a] <= RANK[b] ? or(not(a), b) : and(not(a), b));
export const designated = (a) => a !== F;

const TOKEN = /\s*(=>|[()[\],:&|~!?=.]|[A-Za-z0-9_%+\-]+)/y;

function tokenize(text) {
  const clean = text.replace(/^\s*%.*$/gm, '');
  const out = [];
  TOKEN.lastIndex = 0;
  while (TOKEN.lastIndex < clean.length) {
    const at = TOKEN.lastIndex;
    const m = TOKEN.exec(clean);
    if (!m) {
      if (!clean.slice(at).trim()) break;
      throw new SyntaxError(`FOF: símbolo no reconocido en «${clean.slice(at, at + 20).trim()}»`);
    }
    out.push(m[1]);
  }
  return out;
}

export function parseFof(text) {
  const tokens = tokenize(text);
  let i = 0;
  const peek = () => tokens[i];
  const next = (expected) => {
    const t = tokens[i++];
    if (expected && t !== expected) throw new SyntaxError(`FOF: se esperaba «${expected}» y llegó «${t ?? 'fin'}»`);
    return t;
  };
  const atom = () => {
    const name = next();
    if (peek() === '=') {
      next('=');
      return { op: 'equal', left: name, right: next() };
    }
    const args = [];
    if (peek() === '(') {
      next('(');
      args.push(next());
      while (peek() === ',') {
        next(',');
        args.push(next());
      }
      next(')');
    }
    return { op: 'atom', name, args };
  };
  const unary = () => {
    const t = peek();
    if (t === '~') {
      next();
      return { op: 'not', arg: unary() };
    }
    if (t === '!' || t === '?') {
      next();
      next('[');
      const vars = [next()];
      while (peek() === ',') {
        next(',');
        vars.push(next());
      }
      next(']');
      next(':');
      return { op: t === '!' ? 'all' : 'some', vars, arg: unary() };
    }
    if (t === '(') {
      next('(');
      const f = formula();
      next(')');
      return f;
    }
    return atom();
  };
  const chain = (symbol, op, inner) => () => {
    const parts = [inner()];
    while (peek() === symbol) {
      next();
      parts.push(inner());
    }
    return parts.length === 1 ? parts[0] : { op, parts };
  };
  const conj = chain('&', 'and', unary);
  const disj = chain('|', 'or', conj);
  const formula = () => {
    const left = disj();
    if (peek() !== '=>') return left;
    next();
    return { op: 'implies', left, right: formula() };
  };
  const out = [];
  while (i < tokens.length) {
    next('fof');
    next('(');
    const name = [];
    while (peek() !== ',') name.push(next());
    next(',');
    const role = next();
    next(',');
    const f = formula();
    next(')');
    next('.');
    out.push({ name: name.join(' '), role, formula: f });
  }
  return out;
}

const isVar = (s) => /^[A-Z]/.test(s);
export const atomKey = (name, args) => (args.length ? `${name}(${args.join(',')})` : name);

function strip(f) {
  let g = f;
  while (g.op === 'all') g = g.arg;
  return g;
}

function clauses(body) {
  if (body.op === 'or') return body.parts.flatMap(clauses);
  if (body.op === 'and') {
    return body.parts.map(clauses).reduce((acc, part) => acc.flatMap((a) => part.map((b) => [...a, ...b])), [[]]);
  }
  if (body.op === 'atom') return [[body]];
  throw new SyntaxError('FOF: el antecedente solo admite átomos unidos con & y |');
}

export class Reasoner {
  constructor() {
    this.facts = new Map();
    this.byName = new Map();
    this.byFirst = new Map();
    this.rules = [];
    this.conjectures = [];
    this.alias = new Map();
  }

  load(source) {
    const statements = typeof source === 'string' ? parseFof(source) : source;
    for (const s of statements) {
      if (s.role === 'conjecture') {
        this.conjectures.push(s);
        continue;
      }
      const f = strip(s.formula);
      if (f.op === 'implies') {
        if (f.left.op === 'atom' && f.right.op === 'some') continue;
        for (const body of clauses(f.left)) this.rules.push({ name: s.name, body, head: f.right });
      } else if (f.op === 'equal') this.alias.set(f.left, f.right);
      else if (f.op === 'atom') this.assert(f.name, f.args);
      else if (f.op === 'not' && f.arg.op === 'atom') this.deny(f.arg.name, f.arg.args);
      else throw new SyntaxError(`FOF: «${s.name}» no es un hecho ni una regla`);
    }
    return this;
  }

  entry(name, args) {
    const real = args.map((a) => this.alias.get(a) ?? a);
    const key = atomKey(name, real);
    let e = this.facts.get(key);
    if (!e) {
      e = { key, name, args: real, pos: null, neg: false, from: null };
      this.facts.set(key, e);
      if (!this.byName.has(name)) this.byName.set(name, []);
      this.byName.get(name).push(e);
      const first = `${name}/${real[0]}`;
      if (!this.byFirst.has(first)) this.byFirst.set(first, []);
      this.byFirst.get(first).push(e);
    }
    return e;
  }

  assert(name, args, value = T) {
    const e = this.entry(name, args);
    e.pos = e.pos ? or(e.pos, value) : value;
    return e;
  }

  deny(name, args) {
    this.entry(name, args).neg = true;
  }

  static value(e) {
    if (!e || !e.pos) return F;
    return e.neg ? B : e.pos;
  }

  valueOf(name, args) {
    return Reasoner.value(this.facts.get(atomKey(name, args.map((a) => this.alias.get(a) ?? a))));
  }

  *match(body, at, env) {
    if (at === body.length) {
      yield { env, used: [] };
      return;
    }
    const a = body[at];
    const args = a.args.map((x) => (isVar(x) ? env[x] : this.alias.get(x) ?? x));
    let pool;
    if (args.every((x) => x !== undefined)) {
      const e = this.facts.get(atomKey(a.name, args));
      pool = e ? [e] : [];
    } else pool = (args[0] !== undefined ? this.byFirst.get(`${a.name}/${args[0]}`) : this.byName.get(a.name)) ?? [];
    const size = pool.length;
    for (let n = 0; n < size; n++) {
      const e = pool[n];
      if (!designated(Reasoner.value(e)) || e.args.length !== args.length) continue;
      const bound = { ...env };
      let ok = true;
      for (let k = 0; ok && k < args.length; k++) {
        const v = a.args[k];
        if (!isVar(v)) ok = e.args[k] === args[k];
        else if (bound[v] === undefined) bound[v] = e.args[k];
        else ok = bound[v] === e.args[k];
      }
      if (!ok) continue;
      for (const rest of this.match(body, at + 1, bound)) yield { env: rest.env, used: [e, ...rest.used] };
    }
  }

  saturate() {
    let changed = true;
    while (changed) {
      changed = false;
      for (const rule of this.rules) {
        const pending = [];
        for (const { env, used } of this.match(rule.body, 0, {})) {
          const value = used.reduce((acc, e) => and(acc, Reasoner.value(e)), T);
          pending.push([rule.head.args.map((x) => (isVar(x) ? env[x] : x)), value, used]);
        }
        for (const [args, value, used] of pending) {
          const e = this.entry(rule.head.name, args);
          const before = e.pos;
          e.pos = e.pos ? or(e.pos, value) : value;
          if (before !== e.pos) {
            e.from = { rule: rule.name, used };
            changed = true;
          }
        }
      }
    }
    return this;
  }

  prove(conjecture) {
    const f = typeof conjecture === 'string' ? parseFof(`fof(q, conjecture, (${conjecture})).`)[0].formula : conjecture;
    return this.evaluate(strip(f));
  }

  evaluate(f) {
    if (f.op === 'atom') {
      const value = this.valueOf(f.name, f.args);
      return { value, theorem: designated(value), entry: this.facts.get(atomKey(f.name, f.args)) };
    }
    if (f.op === 'not') {
      const value = not(this.evaluate(f.arg).value);
      return { value, theorem: designated(value) };
    }
    if (f.op === 'implies') {
      const value = implies(this.evaluate(f.left).value, this.evaluate(f.right).value);
      return { value, theorem: designated(value) };
    }
    const join = f.op === 'and' ? and : or;
    const value = f.parts.map((p) => this.evaluate(p).value).reduce(join);
    return { value, theorem: designated(value) };
  }

  explain(entry, depth = 0, seen = new Set()) {
    if (!entry || seen.has(entry.key)) return [];
    seen.add(entry.key);
    const line = { depth, key: entry.key, value: Reasoner.value(entry), rule: entry.from?.rule ?? null };
    return [line, ...(entry.from?.used ?? []).flatMap((e) => this.explain(e, depth + 1, seen))];
  }
}
