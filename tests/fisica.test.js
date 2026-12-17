// Pruebas de la física de «Luz en la elipse». Se corren con: npm test  (o node --test)
const test = require('node:test');
const assert = require('node:assert/strict');
const F = require('../js/fisica.js');

const ANG = Array.from({ length: 72 }, (_, i) => (i + 0.37) * (2 * Math.PI / 72));

// generador pseudoaleatorio con semilla: las simulaciones dan siempre lo mismo
function lcg(seed) {
  let s = seed >>> 0;
  return () => ((s = (Math.imul(s, 1664525) + 1013904223) >>> 0) / 4294967296);
}

// distancia de un punto (px, py) a la recta que pasa por (x, y) con dirección (dx, dy)
const distRecta = (x, y, dx, dy, px, py) => Math.abs((px - x) * dy - (py - y) * dx);

// rebota una vez desde (x, y) en la dirección (dx, dy): devuelve el punto y la nueva dirección
function rebote(f, x, y, dx, dy) {
  const t = F.wallT(f, x, y, dx, dy), px = x + dx * t, py = y + dy * t;
  const n = F.normalAt(f, px, py, { x: 0, y: 0 });
  const [rx, ry] = F.reflect(dx, dy, n.x, n.y);
  return { px, py, rx, ry, n };
}

test('exitRoot: caso cuadrático y caso lineal', () => {
  // t² − 1 = 0 desde adentro (C < 0): sale en t = 1
  assert.equal(F.exitRoot(1, 0, -1), 1);
  // lineal: 2t − 4 = 0 → t = 2; si no avanza hacia el borde, nunca sale
  assert.equal(F.exitRoot(0, 2, -4), 2);
  assert.equal(F.exitRoot(0, -1, -4), Infinity);
  // sin raíces reales
  assert.equal(F.exitRoot(1, 0, 1), Infinity);
});

test('forma: focos de cada figura', () => {
  const el = F.forma('elipse', 0.6);
  assert.deepEqual(el.FOC, [[-0.6, 0], [0.6, 0]]);
  assert.ok(Math.abs(el.b - 0.8) < 1e-12);
  assert.deepEqual(F.forma('circulo', 0.6).FOC, [[0, 0]]);
  assert.deepEqual(F.forma('parabola', 0.6).FOC, [[0, 0]]);
});

for (const e of [0.2, 0.5, 0.75, 0.95]) {
  test(`elipse e=${e}: todo rayo que sale de F₁ pasa por F₂ y PF₁ + PF₂ = 2a`, () => {
    const f = F.forma('elipse', e), [F1, F2] = f.FOC;
    for (const a of ANG) {
      const { px, py, rx, ry } = rebote(f, F1[0], F1[1], Math.cos(a), Math.sin(a));
      // el punto de rebote está sobre la elipse
      assert.ok(Math.abs(px * px * f.ia2 + py * py * f.ib2 - 1) < 1e-9);
      // propiedad de la elipse: la suma de distancias a los focos es 2a = 2
      assert.ok(Math.abs(Math.hypot(px - F1[0], py) + Math.hypot(px - F2[0], py) - 2) < 1e-9);
      // el rayo reflejado pasa por F₂, y hacia adelante
      assert.ok(distRecta(px, py, rx, ry, F2[0], F2[1]) < 1e-9, `ángulo ${a}`);
      assert.ok((F2[0] - px) * rx + (F2[1] - py) * ry > 0);
    }
  });
}

test('círculo: el rayo que sale del centro vuelve por el mismo camino', () => {
  const f = F.forma('circulo', 0);
  for (const a of ANG) {
    const dx = Math.cos(a), dy = Math.sin(a), { px, py, rx, ry } = rebote(f, 0, 0, dx, dy);
    assert.ok(Math.abs(Math.hypot(px, py) - 1) < 1e-9);
    assert.ok(Math.abs(rx + dx) < 1e-9 && Math.abs(ry + dy) < 1e-9);
  }
});

test('dos parábolas: sale paralelo al eje y la otra parábola lo devuelve al foco', () => {
  const f = F.forma('parabola');
  for (const a of ANG) {
    const r1 = rebote(f, 0, 0, Math.cos(a), Math.sin(a));
    // tras el primer rebote viaja paralelo al eje (vertical)
    assert.ok(Math.abs(r1.rx) < 1e-9, `ángulo ${a}`);
    // segundo rebote: el rayo vuelve a pasar por el foco
    const r2 = rebote(f, r1.px - r1.n.x * 1e-9, r1.py - r1.n.y * 1e-9, r1.rx, r1.ry);
    assert.ok(distRecta(r2.px, r2.py, r2.rx, r2.ry, 0, 0) < 1e-7, `ángulo ${a}`);
  }
});

// simula una población y devuelve el historial del número de bolitas
function simular({ fig = 'elipse', ecc = 0.75, lim, dm = 1, unl = false, pasos, semilla = 7 }) {
  const f = F.forma(fig, ecc), p = new F.Poblacion(1 << 16), rand = lcg(semilla);
  p.add(f.FOC[0][0], f.FOC[0][1], 1.1, 0);
  let cruces = 0, duplicaciones = 0;
  const hist = [], h = { onFocus: () => cruces++, onDup: () => duplicaciones++ };
  for (let i = 0; i < pasos; i++) {
    p.step(f, 0.02, { lim, unl, dm, spr: 25 * Math.PI / 180, rand }, h);
    hist.push(p.N);
  }
  return { p, f, hist, cruces, duplicaciones };
}

test('cada paso por un foco duplica: bolitas = pasos por foco + 1 (antes del límite)', () => {
  const lim = 1 << 14, f = F.forma('elipse', 0.75), p = new F.Poblacion(1 << 16), rand = lcg(7);
  p.add(-0.75, 0, 1.1, 0);
  let cruces = 0, divisiones = 0, revisados = 0;
  const h = { onFocus: () => cruces++, onDiv: () => divisiones++ };
  // se revisa mientras no haya tocado el límite (al tocarlo empieza a dividirse)
  for (let i = 0; i < 3000 && divisiones === 0; i++) {
    p.step(f, 0.02, { lim, unl: false, dm: 1, spr: 0.4, rand }, h);
    if (divisiones === 0 && p.N < lim) { assert.equal(p.N, cruces + 1, `paso ${i}`); revisados++; }
  }
  assert.ok(revisados > 100 && p.N >= 1000, `creció a ${p.N}`);
});

test('las bolitas nunca salen de la figura', () => {
  for (const fig of ['elipse', 'circulo', 'parabola']) {
    const { p, f } = simular({ fig, lim: 512, dm: 3, pasos: 600 });
    for (let i = 0; i < p.N; i++) {
      const x = p.X[i], y = p.Y[i];
      if (f.SK === 0) assert.ok(x * x * f.ia2 + y * y * f.ib2 <= 1 + 1e-5, `${fig} ${x},${y}`);
      else assert.ok(x * x + 4 * f.P * (y - f.P) <= 1e-5 && x * x - 4 * f.P * (y + f.P) <= 1e-5, `${fig} ${x},${y}`);
    }
  }
});

test('modo 1: llega al límite, se divide entre dos hasta 1 y vuelve a crecer', () => {
  const { hist } = simular({ lim: 16, dm: 1, pasos: 6000 });
  assert.ok(Math.max(...hist) <= 16);
  const lleno = hist.indexOf(16);
  assert.ok(lleno >= 0, 'nunca llegó a 16');
  const uno = hist.indexOf(1, lleno);
  assert.ok(uno > lleno, 'no bajó a 1');
  assert.ok(hist.slice(uno).some(n => n > 1), 'no volvió a crecer');
});

test('modo 2: después de llenarse oscila entre la mitad y el límite', () => {
  const { hist } = simular({ lim: 16, dm: 2, pasos: 6000 });
  const lleno = hist.indexOf(16);
  assert.ok(lleno >= 0);
  const despues = hist.slice(lleno);
  assert.ok(Math.min(...despues) >= 8 && Math.max(...despues) <= 16);
  assert.ok(despues.includes(8), 'nunca bajó a la mitad');
});

test('modo 3: al llegar al límite se mantiene (se desvían en vez de duplicarse)', () => {
  const { hist } = simular({ lim: 16, dm: 3, pasos: 3000 });
  const lleno = hist.indexOf(16);
  assert.ok(lleno >= 0);
  assert.ok(hist.slice(lleno).every(n => n === 16));
});

test('sin límite: crece hasta el tope de memoria y no lo pasa', () => {
  const f = F.forma('elipse', 0.75), p = new F.Poblacion(300), rand = lcg(3);
  p.add(-0.75, 0, 1.1, 0);
  for (let i = 0; i < 2000; i++) p.step(f, 0.02, { lim: 300, unl: true, dm: 1, spr: 0.4, rand });
  assert.equal(p.N, 300);
});
