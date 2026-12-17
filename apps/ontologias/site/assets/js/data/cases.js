import { rng, gauss } from '../core/ml.js';

export const TECHNIQUES = {
  MT_01: ['Random Forest', 'regresión'],
  MT_02: ['Backpropagation', 'regresión'],
  MT_03: ['Gradient Boosting', 'regresión'],
  MT_04: ['Regresión lineal', 'regresión'],
  MT_05: ['K-means', 'agrupamiento'],
  MT_06: ['DBSCAN', 'agrupamiento'],
  MT_07: ['Aglomerativo', 'agrupamiento'],
  MT_08: ['SVM', 'clasificación'],
  MT_09: ['Random Forest', 'clasificación'],
  MT_10: ['Regresión logística', 'clasificación'],
  MT_11: ['Backpropagation', 'clasificación']
};

export const BASE_FEATURES = ['Sabor', 'Aroma', 'Consistencia', 'Acidez'];

export const BASE_DATASETS = [{ id: 'File2', origin: 'Café Premium de Colombia SAS', features: BASE_FEATURES, rows: null, initial: true }];

export const BASE_MODELS = [
  { id: 'MM_01', tech: 'MT_09', params: { depth: 4 }, shown: 'profundidad 4, gini', metric: 'exactitud', value: 0.91 },
  { id: 'MM_02', tech: 'MT_10', params: {}, shown: '—', metric: 'exactitud', value: 0.83 },
  { id: 'MM_03', tech: 'MT_08', params: { c: 4, gamma: 0.2 }, shown: 'C 4, gamma 0,2', metric: 'exactitud', value: 0.9 },
  { id: 'MM_04', tech: 'MT_11', params: { hidden: [4, 4, 4] }, shown: '3 capas de 4 nodos', metric: 'exactitud', value: 0.64 }
].map((m) => ({ ...m, task: 'clasificación', dataset: 'File2', features: BASE_FEATURES, initial: true }));

const SENSORY = ['Aroma', 'Sabor', 'Retrogusto', 'Acidez', 'Cuerpo', 'Equilibrio', 'Uniformidad'];
const ALTERED = ['Aroma', 'S4bor', 'R3gusto', 'Acidez', 'Cu3rpo', 'Equilibrio', 'Uniformidad'];
export const METHODS = ['Lavado natural', 'Secado natural', 'Secado mecánico', 'Selección automática', 'Selección manual'];

function cups(n, seed) {
  const r = rng(seed);
  const quality = [6.1, 7.4, 8.7];
  const shift = [[0.5, 8.6, 11.2], [-0.4, 9.3, 12.1], [0, 7.6, 10.4], [0.3, 8, 12.6], [-0.2, 9.8, 11]];
  return Array.from({ length: n }, () => {
    const g = r() < 0.3 ? 0 : r() < 0.62 ? 1 : 2;
    const m = Math.floor(r() * 5);
    const base = quality[g] + gauss(r) * 0.07;
    const x = SENSORY.map((_, j) => base + (j % 2 ? 0.12 : -0.08) + gauss(r) * 0.1);
    x[3] += shift[m][0] * 0.35;
    return { x: [...x, shift[m][1] + gauss(r) * 0.3, shift[m][2] + gauss(r) * 0.34].map((v) => Math.round(v * 100) / 100), m };
  });
}

const ROAST = ['Peso crudo', 'Humedad ambiental', 'Humedad del grano', 'Densidad', 'Color', 'Temperatura inicial', 'Temperatura final', 'Tiempo de tueste', 'Tiempo a primer crujido', 'Desarrollo', 'Velocidad del tambor', 'Flujo de aire'];

function roasts(n, seed) {
  const r = rng(seed);
  const X = [];
  const y = [];
  while (X.length < n) {
    const u = ROAST.map(() => r());
    const bump = Math.sin(Math.PI * 2.2 * u[6]) * 1.15;
    const cross = u[7] > 0.55 && u[2] > 0.45 ? 1.5 : -0.45;
    const v = 14.7 + 1.9 * (u[2] - 0.5) + 1.3 * (u[7] - 0.5) + bump + cross + 1.4 * (u[9] - 0.5) ** 2 - 0.5 * u[3] + gauss(r) * 0.24;
    if (v < 7.6 || v > 19.87) continue;
    X.push(u.map((t, j) => Math.round((t * [20, 40, 5, 200, 40, 40, 30, 6, 4, 18, 25, 60][j] + [40, 40, 8, 620, 40, 170, 200, 9, 6, 10, 40, 30][j]) * 100) / 100));
    y.push(v);
  }
  return { X, y };
}

function air(n, seed) {
  const r = rng(seed);
  const kinds = [[52, 21, 38], [66, 45, 24], [34, 12, 66]];
  return Array.from({ length: n }, () => {
    const area = Math.floor(r() * 3);
    const [a, b, c] = kinds[area];
    return [area + 1, a + gauss(r) * 3.2, b + gauss(r) * 2.6, c + gauss(r) * 3.4].map((v) => Math.round(v * 10) / 10);
  });
}

export const CATALOG = {
  query: 'Air Quality in Urban Areas',
  threshold: 70,
  results: [
    ['ES', 'FGC - Air quality by stops', 77.95],
    ['EU', 'Ambient air quality in urban areas', 76.37],
    ['EU', 'ARPA Air Quality 2020', 73.28],
    ['CA', 'International comparison of urban air quality', 71.91],
    ['EU', 'Highland Council, air quality', 71.62],
    ['CA', 'Air Quality and Climate Monitoring', 70.89]
  ]
};

export const EXPERIMENTS = [
  {
    id: 1, name: 'Calidad del grano', file: 'File1.csv', task: 'agrupamiento', features: SENSORY,
    goal: 'Agrupar 1.286 muestras de café en calidad baja, media y alta.',
    load: () => ({ X: cups(1286, 41).map((c) => c.x.slice(0, 7)) }),
    plan: [['MT_05', { k: 2 }], ['MT_07', { k: 4 }], ['MT_06', { eps: 0.5, minPts: 5 }]],
    thesis: { path: ['No', 'No', 'No', 'No'], values: { MT_05: ['silueta', 0.62], MT_07: ['silueta', 0.57], MT_06: ['DBCV', 0.9315] } }
  },
  {
    id: 2, name: 'Columnas alteradas', file: 'File1v.csv', task: 'agrupamiento', features: ALTERED,
    goal: 'El mismo problema, con nombres como «S4bor» o «Cu3rpo» y menos filas.',
    load: () => ({ X: cups(1286, 41).filter((_, i) => i % 11).map((c) => c.x.slice(0, 7)) }),
    thesis: { path: ['Sí'], values: { MT_06: ['DBCV', 0.9153] } }
  },
  {
    id: 3, name: 'Merma en el tueste', file: 'File2.csv (tueste)', task: 'regresión', features: ROAST,
    goal: 'Predecir cuánto peso pierde el grano al tostarse, con 2.032 registros.',
    load: () => roasts(2032, 23),
    plan: [['MT_04', {}], ['MT_02', { hidden: [12] }], ['MT_03', { trees: 140, depth: 3 }], ['MT_01', { trees: 60, depth: 6 }]],
    thesis: { path: ['No', 'No', 'Sí'], values: { MT_04: ['R²', 0.4], MT_02: ['R²', 0.5], MT_03: ['R²', 0.9547], MT_01: ['R²', 0.8] } }
  },
  {
    id: 4, name: 'Método de procesamiento', file: 'File1.csv (método)', task: 'clasificación', features: [...SENSORY, 'Dulzor', 'Humedad'],
    goal: 'Clasificar cada muestra en uno de cinco métodos de procesamiento.',
    load: () => {
      const c = cups(1286, 41);
      return { X: c.map((k) => k.x), y: c.map((k) => k.m), classes: METHODS };
    },
    thesis: { path: ['No', 'Sí', 'No', 'Sí'], values: { MT_09: ['exactitud', 0.9228] } }
  },
  {
    id: 5, name: 'Aire en zonas urbanas', file: 'File3', task: 'agrupamiento', features: ['Urban_Area', 'IQAM', 'NO2', 'O3'], catalog: true,
    goal: 'No hay datos propios: se buscan en catálogos de datos enlazados.',
    load: () => ({ X: air(420, 77) }),
    plan: [['MT_05', { k: 3 }], ['MT_07', { k: 4 }], ['MT_06', { eps: 0.5, minPts: 5 }]],
    thesis: { path: ['No', 'No', 'No', 'Sí'], values: { MT_05: ['silueta', 0.58], MT_07: ['silueta', 0.49], MT_06: ['DBCV', 0.9167] } }
  }
];

export const DEFAULT_PLANS = {
  agrupamiento: [['MT_05', { k: 3 }], ['MT_07', { k: 3 }], ['MT_06', { eps: 0.5, minPts: 5 }]],
  regresión: [['MT_04', {}], ['MT_03', { trees: 100, depth: 3 }], ['MT_01', { trees: 50, depth: 6 }]],
  clasificación: [['MT_10', {}], ['MT_09', { trees: 60, depth: 4 }], ['MT_11', { hidden: [8] }]]
};

export function customProblem({ task, rows, features }) {
  const seed = features.join('').length * 131 + rows;
  const load = () => {
    const r = rng(seed);
    const d = features.length;
    const centers = Array.from({ length: 3 }, () => features.map(() => 2 + r() * 6));
    const group = Array.from({ length: rows }, () => Math.floor(r() * 3));
    const X = group.map((g) => centers[g].map((c) => c + gauss(r) * (task === 'agrupamiento' ? 0.35 : 1.1)));
    if (task === 'clasificación') return { X, y: group, classes: ['Clase A', 'Clase B', 'Clase C'] };
    if (task === 'regresión') return { X, y: X.map((x) => x[0] * 1.4 + Math.sin(x[1 % d]) * 3 + gauss(r) * 0.4) };
    return { X };
  };
  return { id: 'propio', name: 'Tu problema', file: 'tu_archivo.csv', task, features, goal: `${rows} filas simuladas con tus variables.`, load, plan: DEFAULT_PLANS[task], thesis: { path: [], values: {} } };
}
