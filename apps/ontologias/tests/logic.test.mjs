import test from 'node:test';
import assert from 'node:assert/strict';
import { T, B, F, not, and, or, implies, Reasoner, parseFof } from '../site/assets/js/core/rm3.js';
import { PHENOMENA, counterfactual } from '../site/assets/js/data/dialectic.js';

const V = [T, B, F];
const proves = (source) => {
  const r = new Reasoner().load(source).saturate();
  return r.conjectures.map((c) => r.prove(c.formula));
};

test('RM3: las cuatro tablas de verdad', () => {
  assert.deepEqual(V.map(not), [F, B, T]);
  assert.deepEqual(V.map((a) => V.map((b) => and(a, b)).join('')), ['TBF', 'BBF', 'FFF']);
  assert.deepEqual(V.map((a) => V.map((b) => or(a, b)).join('')), ['TTT', 'TBB', 'TBF']);
  assert.deepEqual(V.map((a) => V.map((b) => implies(a, b)).join('')), ['TFF', 'TBF', 'TTT']);
});

test('una contradicción vale B, se propaga y no prueba lo que no se sigue', () => {
  const r = new Reasoner().load('fof(a, axiom, p(x)). fof(b, axiom, ~ p(x)). fof(c, axiom, ( ! [X] : ( p(X) => q(X) ) )).').saturate();
  assert.equal(r.valueOf('p', ['x']), B);
  assert.equal(r.valueOf('q', ['x']), B);
  assert.equal(r.valueOf('z', ['x']), F);
});

test('los fenómenos con axiomas fijos se prueban', () => {
  for (const f of PHENOMENA.filter((p) => p.source)) assert.ok(proves(f.source).every((x) => x.theorem), f.name);
});

test('las versiones impresas que se ajustaron no prueban su conjetura', () => {
  for (const f of PHENOMENA.filter((p) => p.printed)) assert.ok(proves(f.printed).some((x) => !x.theorem), f.name);
});

test('contrafáctico: con 0,45 pertenece a dos temas y con 0,51 a uno', () => {
  assert.equal(proves(counterfactual(0.45))[0].theorem, true);
  assert.equal(proves(counterfactual(0.51))[0].theorem, false);
});

test('una fórmula mal escrita se rechaza', () => {
  assert.throws(() => parseFof('fof(a, axiom, p(x)'), SyntaxError);
  assert.throws(() => parseFof('fof(a axiom, p(x)).'), SyntaxError);
});
