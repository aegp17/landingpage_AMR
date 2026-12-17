export function rng(seed) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export const gauss = (r) => Math.sqrt(-2 * Math.log(1 - r())) * Math.cos(2 * Math.PI * r());

export function shuffle(list, r) {
  const a = list.slice();
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(r() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}

const mean = (a) => a.reduce((s, x) => s + x, 0) / (a.length || 1);

export function scaler(X) {
  const d = X[0].length;
  const lo = Array(d).fill(Infinity);
  const hi = Array(d).fill(-Infinity);
  for (const x of X) {
    for (let j = 0; j < d; j++) {
      if (x[j] < lo[j]) lo[j] = x[j];
      if (x[j] > hi[j]) hi[j] = x[j];
    }
  }
  const span = lo.map((l, j) => hi[j] - l || 1);
  return {
    fit: (x) => x.map((v, j) => (v - lo[j]) / span[j]),
    undo: (x) => x.map((v, j) => v * span[j] + lo[j])
  };
}

export function standardize(X) {
  const d = X[0].length;
  const m = Array.from({ length: d }, (_, j) => mean(X.map((x) => x[j])));
  const s = m.map((mu, j) => Math.sqrt(mean(X.map((x) => (x[j] - mu) ** 2))) || 1);
  return (x) => x.map((v, j) => (v - m[j]) / s[j]);
}

const dist2 = (a, b) => {
  let s = 0;
  for (let j = 0; j < a.length; j++) s += (a[j] - b[j]) ** 2;
  return s;
};

export function pca2(X) {
  const d = X[0].length;
  const mu = Array.from({ length: d }, (_, j) => mean(X.map((x) => x[j])));
  const C = Array.from({ length: d }, () => new Float64Array(d));
  for (const x of X) for (let i = 0; i < d; i++) for (let j = 0; j < d; j++) C[i][j] += (x[i] - mu[i]) * (x[j] - mu[j]);
  const axes = [];
  for (let k = 0; k < Math.min(2, d); k++) {
    let v = Array.from({ length: d }, (_, i) => 1 + i * 0.01);
    for (let it = 0; it < 200; it++) {
      const w = C.map((row) => row.reduce((s, c, j) => s + c * v[j], 0));
      for (const a of axes) {
        const p = w.reduce((s, x, i) => s + x * a[i], 0);
        for (let i = 0; i < d; i++) w[i] -= p * a[i];
      }
      const n = Math.hypot(...w) || 1;
      v = w.map((x) => x / n);
    }
    axes.push(v);
  }
  return X.map((x) => [0, 1].map((k) => (axes[k] ? axes[k].reduce((s, a, j) => s + a * (x[j] - mu[j]), 0) : 0)));
}

export function kmeans(X, k, seed = 7) {
  const r = rng(seed);
  let best = null;
  for (let run = 0; run < 4; run++) {
    const C = [X[Math.floor(r() * X.length)].slice()];
    while (C.length < k) {
      const w = X.map((x) => Math.min(...C.map((c) => dist2(x, c))));
      let t = r() * w.reduce((a, b) => a + b, 0);
      let i = 0;
      while (i < w.length - 1 && (t -= w[i]) > 0) i++;
      C.push(X[i].slice());
    }
    let labels = [];
    for (let it = 0; it < 60; it++) {
      const next = X.map((x) => {
        let b = 0;
        for (let c = 1; c < k; c++) if (dist2(x, C[c]) < dist2(x, C[b])) b = c;
        return b;
      });
      const same = labels.length && next.every((l, i) => l === labels[i]);
      labels = next;
      if (same) break;
      for (let c = 0; c < k; c++) {
        const own = X.filter((_, i) => labels[i] === c);
        if (own.length) C[c] = C[c].map((_, j) => mean(own.map((x) => x[j])));
      }
    }
    const inertia = X.reduce((s, x, i) => s + dist2(x, C[labels[i]]), 0);
    if (!best || inertia < best.inertia) best = { labels, centers: C, inertia };
  }
  return best;
}

export function agglomerative(X, k) {
  const n = X.length;
  const size = new Float64Array(n).fill(1);
  const center = X.map((x) => Float64Array.from(x));
  const active = new Uint8Array(n).fill(1);
  const merges = [];
  const ward = (a, b) => ((size[a] * size[b]) / (size[a] + size[b])) * dist2(center[a], center[b]);
  const chain = [];
  let left = n;
  while (left > 1) {
    if (!chain.length) chain.push(active.indexOf(1));
    const a = chain[chain.length - 1];
    const prev = chain[chain.length - 2];
    let b = prev ?? -1;
    let best = prev === undefined ? Infinity : ward(a, prev);
    for (let i = 0; i < n; i++) {
      if (!active[i] || i === a) continue;
      const d = ward(a, i);
      if (d < best) {
        best = d;
        b = i;
      }
    }
    if (b === prev && prev !== undefined) {
      chain.length -= 2;
      merges.push([best, a, b]);
      const total = size[a] + size[b];
      center[a] = center[a].map((v, j) => (v * size[a] + center[b][j] * size[b]) / total);
      size[a] = total;
      active[b] = 0;
      left--;
    } else chain.push(b);
  }
  const parent = Int32Array.from({ length: n }, (_, i) => i);
  const find = (i) => {
    while (parent[i] !== i) i = parent[i] = parent[parent[i]];
    return i;
  };
  merges.map((m, i) => [...m, i]).sort((x, y) => x[0] - y[0] || x[3] - y[3]).slice(0, n - k).forEach(([, a, b]) => {
    parent[find(b)] = find(a);
  });
  const ids = new Map();
  return { labels: X.map((_, i) => {
    const root = find(i);
    if (!ids.has(root)) ids.set(root, ids.size);
    return ids.get(root);
  }) };
}

export function dbscan(X, eps, minPts) {
  const n = X.length;
  const labels = new Int32Array(n).fill(-2);
  const e2 = eps * eps;
  const near = (i) => {
    const out = [];
    for (let j = 0; j < n; j++) if (dist2(X[i], X[j]) <= e2) out.push(j);
    return out;
  };
  let c = -1;
  for (let i = 0; i < n; i++) {
    if (labels[i] !== -2) continue;
    const seeds = near(i);
    if (seeds.length < minPts) {
      labels[i] = -1;
      continue;
    }
    c++;
    labels[i] = c;
    for (let s = 0; s < seeds.length; s++) {
      const j = seeds[s];
      if (labels[j] === -1) labels[j] = c;
      if (labels[j] !== -2) continue;
      labels[j] = c;
      const more = near(j);
      if (more.length >= minPts) for (const m of more) if (labels[m] < 0) seeds.push(m);
    }
  }
  return { labels: Array.from(labels), k: c + 1 };
}

export function silhouette(X, labels, cap = 700) {
  const step = Math.max(1, Math.ceil(X.length / cap));
  const idx = X.map((_, i) => i).filter((i) => i % step === 0 && labels[i] >= 0);
  const k = Math.max(...labels) + 1;
  const s = idx.map((i) => {
    const sum = Array(k).fill(0);
    const cnt = Array(k).fill(0);
    for (const j of idx) {
      if (i === j) continue;
      sum[labels[j]] += Math.sqrt(dist2(X[i], X[j]));
      cnt[labels[j]]++;
    }
    if (!cnt[labels[i]]) return 0;
    const a = sum[labels[i]] / cnt[labels[i]];
    const b = Math.min(...sum.map((v, c) => (c === labels[i] || !cnt[c] ? Infinity : v / cnt[c])));
    return Number.isFinite(b) ? (b - a) / Math.max(a, b) : 0;
  });
  return mean(s);
}

export function dbcv(X, labels, cap = 900) {
  const step = Math.max(1, Math.ceil(X.length / cap));
  const keep = X.map((_, i) => i).filter((i) => i % step === 0);
  const d = X[0].length;
  const groups = new Map();
  for (const i of keep) {
    if (labels[i] < 0) continue;
    if (!groups.has(labels[i])) groups.set(labels[i], []);
    groups.get(labels[i]).push(i);
  }
  const cl = [...groups.values()].filter((g) => g.length > 3);
  if (cl.length < 2) return null;
  const info = cl.map((g) => {
    const core = g.map((i) => {
      const s = g.reduce((acc, j) => (i === j ? acc : acc + Math.max(Math.sqrt(dist2(X[i], X[j])), 1e-9) ** -d), 0);
      return (s / (g.length - 1)) ** (-1 / d);
    });
    const m = g.length;
    const inTree = new Uint8Array(m);
    const best = new Float64Array(m).fill(Infinity);
    const from = new Int32Array(m).fill(-1);
    const degree = new Int32Array(m);
    const edges = [];
    best[0] = 0;
    for (let t = 0; t < m; t++) {
      let u = -1;
      for (let i = 0; i < m; i++) if (!inTree[i] && (u < 0 || best[i] < best[u])) u = i;
      inTree[u] = 1;
      if (from[u] >= 0) {
        edges.push([from[u], u, best[u]]);
        degree[u]++;
        degree[from[u]]++;
      }
      for (let i = 0; i < m; i++) {
        if (inTree[i]) continue;
        const w = Math.max(core[u], core[i], Math.sqrt(dist2(X[g[u]], X[g[i]])));
        if (w < best[i]) {
          best[i] = w;
          from[i] = u;
        }
      }
    }
    const inner = edges.filter(([a, b]) => degree[a] > 1 && degree[b] > 1);
    return { g, core, sparse: Math.max(...(inner.length ? inner : edges).map((e) => e[2])), internal: g.map((_, i) => i).filter((i) => degree[i] > 1) };
  });
  const total = keep.length;
  return info.reduce((acc, a, i) => {
    let sep = Infinity;
    info.forEach((b, j) => {
      if (i === j) return;
      for (const p of a.internal) for (const q of b.internal) sep = Math.min(sep, Math.max(a.core[p], b.core[q], Math.sqrt(dist2(X[a.g[p]], X[b.g[q]]))));
    });
    return acc + (a.g.length / total) * ((sep - a.sparse) / Math.max(sep, a.sparse));
  }, 0);
}

const BINS = 32;

function binner(X) {
  const d = X[0].length;
  const cuts = Array.from({ length: d }, (_, j) => {
    const v = X.map((x) => x[j]).sort((a, b) => a - b);
    const q = [];
    for (let b = 1; b < BINS; b++) {
      const c = v[Math.floor((b * v.length) / BINS)];
      if (q[q.length - 1] !== c) q.push(c);
    }
    return q;
  });
  return { cuts, codes: X.map((x) => x.map((v, j) => {
    let lo = 0;
    let hi = cuts[j].length;
    while (lo < hi) {
      const m = (lo + hi) >> 1;
      if (v >= cuts[j][m]) lo = m + 1;
      else hi = m;
    }
    return lo;
  })) };
}

function growTree(B, y, rows, { depth, features, r, classes, minLeaf = 4 }) {
  const width = classes || 1;
  const leaf = (idx) => {
    const v = new Float64Array(width);
    for (const i of idx) {
      if (classes) v[y[i]]++;
      else v[0] += y[i];
    }
    return { value: v.map((x) => x / (idx.length || 1)) };
  };
  const gain = (sum, n) => {
    let s = 0;
    for (let c = 0; c < width; c++) s += sum[c] * sum[c];
    return s / n;
  };
  const build = (idx, level) => {
    if (level === 0 || idx.length < minLeaf * 2) return leaf(idx);
    const d = B.cuts.length;
    const pool = features < d ? shuffle([...Array(d).keys()], r).slice(0, features) : [...Array(d).keys()];
    const all = new Float64Array(width);
    for (const i of idx) all[classes ? y[i] : 0] += classes ? 1 : y[i];
    const base = gain(all, idx.length);
    let best = { g: 1e-7 };
    for (const j of pool) {
      const n = new Float64Array(BINS);
      const s = new Float64Array(BINS * width);
      for (const i of idx) {
        const b = B.codes[i][j];
        n[b]++;
        s[b * width + (classes ? y[i] : 0)] += classes ? 1 : y[i];
      }
      const left = new Float64Array(width);
      let nl = 0;
      for (let b = 0; b < B.cuts[j].length; b++) {
        nl += n[b];
        for (let c = 0; c < width; c++) left[c] += s[b * width + c];
        const nr = idx.length - nl;
        if (nl < minLeaf || nr < minLeaf) continue;
        const g = gain(left, nl) + gain(all.map((v, c) => v - left[c]), nr) - base;
        if (g > best.g) best = { g, j, b };
      }
    }
    if (best.j === undefined) return leaf(idx);
    return {
      j: best.j,
      cut: B.cuts[best.j][best.b],
      l: build(idx.filter((i) => B.codes[i][best.j] <= best.b), level - 1),
      h: build(idx.filter((i) => B.codes[i][best.j] > best.b), level - 1)
    };
  };
  return build(rows, depth);
}

function walk(tree, x) {
  let t = tree;
  while (!t.value) t = x[t.j] < t.cut ? t.l : t.h;
  return t.value;
}

export const argmax = (a) => a.reduce((b, v, i) => (v > a[b] ? i : b), 0);

export function randomForest(X, y, { trees = 60, depth = 4, classes = 0, seed = 3 } = {}) {
  const r = rng(seed);
  const B = binner(X);
  const d = X[0].length;
  const features = classes ? Math.max(1, Math.ceil(Math.sqrt(d))) : Math.max(1, Math.ceil(d / 3));
  const forest = Array.from({ length: trees }, () => growTree(B, y, X.map(() => Math.floor(r() * X.length)), { depth, features, r, classes }));
  return (x) => {
    const sum = new Float64Array(classes || 1);
    for (const t of forest) walk(t, x).forEach((v, c) => (sum[c] += v));
    return classes ? argmax(Array.from(sum)) : sum[0] / trees;
  };
}

export function gradientBoosting(X, y, { trees = 140, depth = 3, rate = 0.12, seed = 5 } = {}) {
  const r = rng(seed);
  const B = binner(X);
  const base = mean(y);
  const residual = y.map((v) => v - base);
  const rows = X.map((_, i) => i);
  const forest = [];
  for (let t = 0; t < trees; t++) {
    const tree = growTree(B, residual, rows, { depth, features: X[0].length, r, classes: 0 });
    forest.push(tree);
    for (const i of rows) residual[i] -= rate * walk(tree, X[i])[0];
  }
  return (x) => base + rate * forest.reduce((s, t) => s + walk(t, x)[0], 0);
}

export function linearRegression(X, y, ridge = 1e-3) {
  const f = standardize(X);
  const Z = X.map((x) => [1, ...f(x)]);
  const d = Z[0].length;
  const A = Array.from({ length: d }, (_, i) => Array.from({ length: d + 1 }, (_, j) => Z.reduce((s, z, n) => s + z[i] * (j === d ? y[n] : z[j]), 0) + (i === j ? ridge : 0)));
  for (let c = 0; c < d; c++) {
    let p = c;
    for (let i = c + 1; i < d; i++) if (Math.abs(A[i][c]) > Math.abs(A[p][c])) p = i;
    [A[c], A[p]] = [A[p], A[c]];
    for (let i = 0; i < d; i++) {
      if (i === c) continue;
      const k = A[i][c] / A[c][c];
      for (let j = c; j <= d; j++) A[i][j] -= k * A[c][j];
    }
  }
  const w = A.map((row, i) => row[d] / row[i]);
  return (x) => [1, ...f(x)].reduce((s, v, i) => s + v * w[i], 0);
}

export function network(X, y, { hidden = [12], classes = 0, epochs = 40, rate = 0.02, batch = 32, seed = 11 } = {}) {
  const r = rng(seed);
  const f = standardize(X);
  const Z = X.map(f);
  const ym = classes ? 0 : mean(y);
  const ys = classes ? 1 : Math.sqrt(mean(y.map((v) => (v - ym) ** 2))) || 1;
  const sizes = [Z[0].length, ...hidden, classes || 1];
  const W = sizes.slice(1).map((n, l) => Array.from({ length: n }, () => Float64Array.from({ length: sizes[l] + 1 }, () => gauss(r) / Math.sqrt(sizes[l]))));
  const V = W.map((L) => L.map((w) => new Float64Array(w.length)));
  const forward = (x) => {
    const acts = [x];
    W.forEach((L, l) => {
      const a = acts[l];
      const out = L.map((w) => {
        let s = w[w.length - 1];
        for (let j = 0; j < a.length; j++) s += w[j] * a[j];
        return l < W.length - 1 ? Math.tanh(s) : s;
      });
      acts.push(out);
    });
    if (classes) {
      const o = acts[acts.length - 1];
      const m = Math.max(...o);
      const e = o.map((v) => Math.exp(v - m));
      const t = e.reduce((a, b) => a + b, 0);
      acts[acts.length - 1] = e.map((v) => v / t);
    }
    return acts;
  };
  for (let ep = 0; ep < epochs; ep++) {
    const order = shuffle(Z.map((_, i) => i), r);
    for (let b = 0; b < order.length; b += batch) {
      const G = W.map((L) => L.map((w) => new Float64Array(w.length)));
      const part = order.slice(b, b + batch);
      for (const i of part) {
        const acts = forward(Z[i]);
        let delta = acts[acts.length - 1].map((o, c) => o - (classes ? Number(y[i] === c) : (y[i] - ym) / ys));
        for (let l = W.length - 1; l >= 0; l--) {
          const a = acts[l];
          delta.forEach((dv, n) => {
            const g = G[l][n];
            for (let j = 0; j < a.length; j++) g[j] += dv * a[j];
            g[a.length] += dv;
          });
          if (l) delta = a.map((v, j) => (1 - v * v) * delta.reduce((s, dv, n) => s + dv * W[l][n][j], 0));
        }
      }
      W.forEach((L, l) => L.forEach((w, n) => {
        for (let j = 0; j < w.length; j++) {
          V[l][n][j] = 0.9 * V[l][n][j] - (rate * G[l][n][j]) / part.length;
          w[j] += V[l][n][j];
        }
      }));
    }
  }
  return (x) => {
    const o = forward(f(x)).at(-1);
    return classes ? argmax(o) : o[0] * ys + ym;
  };
}

export function rbfSvm(X, y, { classes, c = 4, gamma = 0.2, epochs = 6, cap = 700, seed = 13 } = {}) {
  const r = rng(seed);
  const f = standardize(X);
  const idx = shuffle(X.map((_, i) => i), r).slice(0, cap);
  const Z = idx.map((i) => f(X[i]));
  const t = idx.map((i) => y[i]);
  const K = Z.map((a) => Float64Array.from(Z, (b) => Math.exp(-gamma * dist2(a, b)) + 1));
  const alpha = Array.from({ length: classes }, () => new Float64Array(Z.length));
  for (let k = 0; k < classes; k++) {
    const out = new Float64Array(Z.length);
    for (let ep = 0; ep < epochs; ep++) {
      for (const i of shuffle(Z.map((_, n) => n), r)) {
        const sign = t[i] === k ? 1 : -1;
        const old = alpha[k][i];
        const next = Math.min(c, Math.max(0, sign * old + (1 - sign * out[i]) / K[i][i])) * sign;
        if (next === old) continue;
        alpha[k][i] = next;
        for (let j = 0; j < Z.length; j++) out[j] += (next - old) * K[i][j];
      }
    }
  }
  return (x) => {
    const z = f(x);
    const kx = Z.map((s) => Math.exp(-gamma * dist2(s, z)) + 1);
    return argmax(alpha.map((a) => a.reduce((s, v, i) => s + v * kx[i], 0)));
  };
}

export function regressionScore(y, p) {
  const m = mean(y);
  const sse = y.reduce((s, v, i) => s + (v - p[i]) ** 2, 0);
  return { r2: 1 - sse / y.reduce((s, v) => s + (v - m) ** 2, 0), mae: mean(y.map((v, i) => Math.abs(v - p[i]))), rmse: Math.sqrt(sse / y.length) };
}

export function classificationScore(y, p, classes) {
  const M = Array.from({ length: classes }, () => Array(classes).fill(0));
  y.forEach((v, i) => M[v][p[i]]++);
  let f1 = 0;
  let precision = 0;
  for (let c = 0; c < classes; c++) {
    const support = M[c].reduce((a, b) => a + b, 0);
    const predicted = M.reduce((s, row) => s + row[c], 0);
    const pr = predicted ? M[c][c] / predicted : 0;
    const re = support ? M[c][c] / support : 0;
    precision += (support / y.length) * pr;
    f1 += (support / y.length) * (pr + re ? (2 * pr * re) / (pr + re) : 0);
  }
  return { accuracy: y.filter((v, i) => v === p[i]).length / y.length, precision, f1, matrix: M };
}
