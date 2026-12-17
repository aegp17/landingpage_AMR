const NS = 'http://www.w3.org/2000/svg';

export const reduced = matchMedia('(prefers-reduced-motion: reduce)');

function fill(el, attrs, kids) {
  for (const [k, v] of Object.entries(attrs ?? {})) {
    if (v === null || v === undefined || v === false) continue;
    if (k === 'text') el.textContent = v;
    else if (k.startsWith('on')) el.addEventListener(k.slice(2), v);
    else el.setAttribute(k, v === true ? '' : v);
  }
  for (const c of kids.flat(Infinity)) if (c !== null && c !== undefined && c !== false) el.append(c);
  return el;
}

export const h = (tag, attrs, ...kids) => fill(document.createElement(tag), attrs, kids);
export const s = (tag, attrs, ...kids) => fill(document.createElementNS(NS, tag), attrs, kids);

export function fitText(svg, width) {
  const apply = () => {
    const w = svg.clientWidth;
    if (w) svg.style.setProperty('--u', (width / w).toFixed(3));
    svg.classList.toggle('narrow', w > 0 && w < 480);
  };
  new ResizeObserver(apply).observe(svg);
  apply();
}

export function pulse(svg, path, tone, ms = 900) {
  if (reduced.matches) return;
  const total = path.getTotalLength();
  if (!total) return;
  const dots = [0, 0.12, 0.24].map((lag, i) => {
    const c = s('circle', { r: 5 - i, class: `pulse tone-${tone}`, opacity: 1 - i * 0.3 });
    svg.append(c);
    return { c, lag };
  });
  const start = performance.now();
  const frame = (now) => {
    const t = (now - start) / ms;
    for (const { c, lag } of dots) {
      const p = path.getPointAtLength(Math.max(0, Math.min(1, t - lag)) * total);
      c.setAttribute('cx', p.x);
      c.setAttribute('cy', p.y);
      c.style.visibility = t < lag ? 'hidden' : 'visible';
    }
    if (t < 1.24 && svg.isConnected) requestAnimationFrame(frame);
    else for (const { c } of dots) c.remove();
  };
  requestAnimationFrame(frame);
}

export const TONE = { data: 'blue', control: 'ink', query: 'violet', sparql: 'link', logic: 'green', model: 'violet', alert: 'coral' };
