import { rng, gauss, shuffle, scaler } from './ml.js';

class Dense {
  constructor(nIn, nOut, r) {
    this.nIn = nIn;
    this.nOut = nOut;
    this.w = Float64Array.from({ length: (nIn + 1) * nOut }, (_, i) => ((i + 1) % (nIn + 1) ? gauss(r) * Math.sqrt(2 / (nIn + nOut)) : 0));
    this.g = new Float64Array(this.w.length);
    this.m = new Float64Array(this.w.length);
    this.v = new Float64Array(this.w.length);
  }

  forward(x) {
    const out = new Float64Array(this.nOut);
    for (let n = 0, k = 0; n < this.nOut; n++) {
      let s = 0;
      for (let j = 0; j < this.nIn; j++) s += this.w[k++] * x[j];
      out[n] = s + this.w[k++];
    }
    return out;
  }

  backward(x, delta) {
    const back = new Float64Array(this.nIn);
    for (let n = 0, k = 0; n < this.nOut; n++) {
      for (let j = 0; j < this.nIn; j++, k++) {
        this.g[k] += delta[n] * x[j];
        back[j] += delta[n] * this.w[k];
      }
      this.g[k++] += delta[n];
    }
    return back;
  }

  step(t, rate, size) {
    for (let k = 0; k < this.w.length; k++) {
      const g = this.g[k] / size;
      this.m[k] = 0.9 * this.m[k] + 0.1 * g;
      this.v[k] = 0.999 * this.v[k] + 0.001 * g * g;
      this.w[k] -= (rate * (this.m[k] / (1 - 0.9 ** t))) / (Math.sqrt(this.v[k] / (1 - 0.999 ** t)) + 1e-8);
      this.g[k] = 0;
    }
  }
}

export const VAE_DEFAULTS = { hidden: 24, latent: 3, batch: 32, epochs: 50, epsilon: 1, beta: 0.002, rate: 0.004, seed: 17 };

export class Vae {
  constructor(X, options = {}) {
    this.o = { ...VAE_DEFAULTS, ...options };
    this.r = rng(this.o.seed);
    this.scale = scaler(X);
    this.X = X.map(this.scale.fit);
    const d = X[0].length;
    const { hidden, latent } = this.o;
    this.enc = new Dense(d, hidden, this.r);
    this.mu = new Dense(hidden, latent, this.r);
    this.lv = new Dense(hidden, latent, this.r);
    this.dec = new Dense(latent, hidden, this.r);
    this.out = new Dense(hidden, d, this.r);
    this.layers = [this.enc, this.mu, this.lv, this.dec, this.out];
    this.t = 0;
    this.history = [];
  }

  encode(x) {
    const h = this.enc.forward(x).map(Math.tanh);
    return { h, mu: this.mu.forward(h), lv: this.lv.forward(h).map((v) => Math.max(-8, Math.min(4, v))) };
  }

  decode(z) {
    const h = this.dec.forward(z).map(Math.tanh);
    return { h, x: this.out.forward(h).map((v) => 1 / (1 + Math.exp(-v))) };
  }

  epoch() {
    const { batch, beta, rate, epsilon } = this.o;
    const order = shuffle(this.X.map((_, i) => i), this.r);
    let loss = 0;
    for (let b = 0; b < order.length; b += batch) {
      const part = order.slice(b, b + batch);
      for (const i of part) {
        const x = this.X[i];
        const { h, mu, lv } = this.encode(x);
        const noise = mu.map(() => gauss(this.r) * epsilon);
        const z = mu.map((m, k) => m + Math.exp(lv[k] / 2) * noise[k]);
        const d = this.decode(z);
        const go = d.x.map((v, j) => 2 * (v - x[j]) * v * (1 - v));
        loss += d.x.reduce((s, v, j) => s + (v - x[j]) ** 2, 0);
        const gh = this.out.backward(d.h, go).map((g, j) => g * (1 - d.h[j] ** 2));
        const gz = this.dec.backward(z, gh);
        const gm = gz.map((g, k) => g + beta * mu[k]);
        const gl = gz.map((g, k) => g * 0.5 * Math.exp(lv[k] / 2) * noise[k] + beta * 0.5 * (Math.exp(lv[k]) - 1));
        const a = this.mu.backward(h, gm);
        const c = this.lv.backward(h, gl);
        this.enc.backward(x, a.map((g, j) => (g + c[j]) * (1 - h[j] ** 2)));
      }
      this.t++;
      for (const l of this.layers) l.step(this.t, rate, part.length);
    }
    this.history.push(loss / (order.length * this.X[0].length));
    return this.history.at(-1);
  }

  train() {
    for (let e = 0; e < this.o.epochs; e++) this.epoch();
    this.noise = Math.sqrt(this.history.at(-1));
    return this;
  }

  sample(n) {
    return Array.from({ length: n }, () => {
      const { mu, lv } = this.encode(this.X[Math.floor(this.r() * this.X.length)]);
      const z = mu.map((m, k) => m + Math.exp(lv[k] / 2) * gauss(this.r) * this.o.epsilon);
      const x = Array.from(this.decode(z).x, (v) => Math.max(0, Math.min(1, v + gauss(this.r) * this.noise * 0.6)));
      return this.scale.undo(x);
    });
  }
}
