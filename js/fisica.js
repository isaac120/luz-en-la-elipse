/* Física de «Luz en la elipse»: figura, rebotes, cruces de foco y población de bolitas.
   No depende del navegador: la usan la página (física en la CPU y rayo guía) y las pruebas
   (`node --test`). La física en la GPU repite estas mismas fórmulas en GLSL (index.html). */
(function (root, factory) {
  const F = factory();
  if (typeof module === 'object' && module.exports) module.exports = F;
  else root.Fisica = F;
})(typeof self !== 'undefined' ? self : this, function () {
  'use strict';
  const P = 0.5;      // distancia focal de las parábolas
  const TOL = 0.004;  // qué tan cerca del foco cuenta como «pasar por el foco»
  const COOL = 0.03;  // distancia en la que un foco recién cruzado no vuelve a contar

  /** Figura: elipse (a = 1, excentricidad e), círculo (e = 0) o dos parábolas con foco común. */
  function forma(fig, ecc) {
    if (fig === 'parabola') return { SK: 1, b: P, c: 0, ia2: 1, ib2: 1, P, FOC: [[0, 0]] };
    const e = fig === 'circulo' ? 0 : ecc, b = Math.sqrt(1 - e * e);
    return { SK: 0, b, c: e, ia2: 1, ib2: 1 / (b * b), P, FOC: e ? [[-e, 0], [e, 0]] : [[0, 0]] };
  }

  /** Menor t ≥ 0 en que A·t² + B·t + C pasa de negativo a positivo (salida de la región). */
  function exitRoot(A, B, C) {
    if (A < 1e-12) return B > 1e-12 ? Math.max(0, -C / B) : Infinity;
    const D = B * B - 4 * A * C;
    if (D < 0) return Infinity;
    return Math.max(0, (-B + Math.sqrt(D)) / (2 * A));
  }

  /** Distancia desde (x, y) hasta el borde a lo largo de la dirección (dx, dy). */
  function wallT(f, x, y, dx, dy) {
    if (f.SK === 0) return exitRoot(dx * dx * f.ia2 + dy * dy * f.ib2, 2 * (x * dx * f.ia2 + y * dy * f.ib2), x * x * f.ia2 + y * y * f.ib2 - 1);
    // parábola de arriba: x² + 4P(y−P) ≤ 0 · de abajo: x² − 4P(y+P) ≤ 0
    const q = 4 * f.P;
    return Math.min(
      exitRoot(dx * dx, 2 * x * dx + q * dy, x * x + q * (y - f.P)),
      exitRoot(dx * dx, 2 * x * dx - q * dy, x * x - q * (y + f.P)));
  }

  const NRM = { x: 0, y: 0 };
  /** Normal unitaria hacia afuera en un punto del borde (se escribe en `out`). */
  function normalAt(f, x, y, out = NRM) {
    let mx, my;
    if (f.SK === 0) { mx = x * f.ia2; my = y * f.ib2; } else { mx = 2 * x; my = y >= 0 ? 4 * f.P : -4 * f.P; }
    const ml = Math.hypot(mx, my);
    out.x = mx / ml; out.y = my / ml;
    return out;
  }

  /** Reflexión de la dirección (dx, dy) respecto a la normal (nx, ny). */
  function reflect(dx, dy, nx, ny) {
    const d = dx * nx + dy * ny;
    return [dx - 2 * d * nx, dy - 2 * d * ny];
  }

  /**
   * Población de bolitas en arreglos tipados (sin un objeto por bolita).
   * step() aplica la regla: cada paso por un foco duplica; al llegar al límite, según el modo:
   *   dm 1 → se dividen entre dos (una de cada dos desaparece) hasta quedar 1
   *   dm 2 → se dividen hasta la mitad del límite y vuelven a crecer
   *   dm 3 → se mantienen: en vez de duplicarse, se desvían
   */
  class Poblacion {
    constructor(hard) { this.hard = hard; this.cap = 0; this.reset(); }
    reset() { this.N = 0; this.shrinking = false; this.par = 0; }
    grow(need) {
      if (need <= this.cap) return;
      let nc = Math.max(1024, this.cap);
      while (nc < need) nc *= 2;
      nc = Math.min(nc, this.hard);
      const N = this.N, re = (A, T) => { const b = new T(nc); if (A) b.set(A.subarray(0, N)); return b; };
      this.PX = re(this.PX, Float32Array); this.PY = re(this.PY, Float32Array);
      this.X = re(this.X, Float32Array); this.Y = re(this.Y, Float32Array);
      this.DX = re(this.DX, Float32Array); this.DY = re(this.DY, Float32Array);
      this.CO = re(this.CO, Float32Array); this.G = re(this.G, Uint16Array);
      this.cap = nc;
    }
    add(x, y, ang, g) {
      if (this.N >= this.hard) return false;
      this.grow(this.N + 1);
      const n = this.N;
      this.X[n] = this.PX[n] = x; this.Y[n] = this.PY[n] = y;
      this.DX[n] = Math.cos(ang); this.DY[n] = Math.sin(ang); this.CO[n] = COOL; this.G[n] = g;
      this.N++;
      return true;
    }
    /**
     * Avanza todas las bolitas una distancia ds.
     * cfg: { lim, unl, dm, spr (radianes), rand }  ·  h (opcional): onFocus(fx, fy), onDup(g), onDiv(g), onBounce(x, y, g)
     */
    step(f, ds, cfg, h = {}) {
      const { lim, unl, dm, spr } = cfg, rand = cfg.rand || Math.random;
      const nf = f.FOC.length, n0 = this.N, nrm = { x: 0, y: 0 };
      const piso = dm === 2 ? Math.max(1, lim >> 1) : 1;   // al dividirse, nunca bajar de aquí
      const X = this.X, Y = this.Y, DX = this.DX, DY = this.DY, PX = this.PX, PY = this.PY, CO = this.CO, G = this.G;
      for (let i = n0 - 1; i >= 0; i--) {
        let x = X[i], y = Y[i], dx = DX[i], dy = DY[i], co = CO[i], g = G[i], rem = ds, dead = false, guard = 0;
        PX[i] = x; PY[i] = y;
        while (rem > 1e-12 && guard++ < 12) {
          const tw = wallT(f, x, y, dx, dy), seg = Math.min(rem, tw), t0 = co > 0 ? co : 0;
          // ¿cruza un foco en este tramo?
          let tf = -1, fxh = 0, fyh = 0;
          if (seg >= t0) for (let k = 0; k < nf; k++) {
            const fx = f.FOC[k][0], fy = f.FOC[k][1], t = (fx - x) * dx + (fy - y) * dy;
            if (t >= t0 && t <= seg && Math.abs((fx - x) * dy - (fy - y) * dx) < TOL && (tf < 0 || t < tf)) { tf = t; fxh = fx; fyh = fy; }
          }
          if (tf >= 0) {
            x = fxh; y = fyh; rem -= tf; co = COOL; g++;
            if (h.onFocus) h.onFocus(fxh, fyh);
            if (!this.shrinking && this.N >= lim && !unl && dm !== 3) { this.shrinking = true; this.par = 0; }
            if (this.shrinking) {
              this.par ^= 1;
              if (this.par && this.N > piso) { dead = true; if (h.onDiv) h.onDiv(g); break; }
            } else if (this.N < lim) {
              const s = spr * (0.4 + 0.6 * rand()) * (rand() < 0.5 ? -1 : 1);
              if (this.add(fxh, fyh, Math.atan2(dy, dx) + s, g) && h.onDup) h.onDup(g);
            } else if (dm === 3 && !unl) {
              const an = Math.atan2(dy, dx) + spr * (0.4 + 0.6 * rand()) * (rand() < 0.5 ? -1 : 1);
              dx = Math.cos(an); dy = Math.sin(an);
              if (h.onDup) h.onDup(g);
            }
            continue;
          }
          x += dx * seg; y += dy * seg; rem -= seg; co -= seg;
          if (seg >= tw) {   // rebote
            normalAt(f, x, y, nrm);
            const d = dx * nrm.x + dy * nrm.y; dx -= 2 * d * nrm.x; dy -= 2 * d * nrm.y;
            if (h.onBounce) h.onBounce(x, y, g);
            x -= nrm.x * 1e-7; y -= nrm.y * 1e-7;
          }
        }
        if (dead) {   // quitar en O(1): la última ocupa su lugar
          const l = --this.N;
          if (i !== l) { PX[i] = PX[l]; PY[i] = PY[l]; X[i] = X[l]; Y[i] = Y[l]; DX[i] = DX[l]; DY[i] = DY[l]; CO[i] = CO[l]; G[i] = G[l]; }
        } else { X[i] = x; Y[i] = y; DX[i] = dx; DY[i] = dy; CO[i] = co; G[i] = g; }
      }
      if (this.shrinking && this.N <= piso) this.shrinking = false;
    }
  }

  return { P, TOL, COOL, forma, exitRoot, wallT, normalAt, reflect, Poblacion };
});
