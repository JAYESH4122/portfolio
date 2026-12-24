module.exports = (i) => {
  const L = i.letters.map(([, x, y, w, h]) => ({ x, y, w, h }));
  const q = Math.PI / 2, D = i.depth, P = L[9], O = L[17], F = {}, phone = i.width < 900, k = i.calibre / 11.476;
  const door = (z, a = 1) => ({ r: [0, q * a, 0], p: [(D / 2) * a, 0, z * a] });
  const lean = (n, a, e = [0, 0, 0]) => { const { w, h } = L[n], px = -w / 2, py = -h / 2, c = Math.cos(a), s = Math.sin(a);
    return { r: [0, 0, a], p: [px - (px * c - py * s) + e[0], py - (px * s + py * c) + e[1], e[2]] }; };
  const coin = (x, y, z, a, b) => ({ p: [x, y, z], r: [a, b, a * 0.6] });
  const gun = (x, y, z, o = {}) => ({ p: [x, y, z], ...o });
  const spill = (x, y, s = 1) => [coin(x + 30 * s, y + 58 * s, 40 * k, 1.2, 0.4), coin(x - 44 * s, y + 38 * s, 60 * k, 0.5, 1.2), coin(x + 6, y - 42 * s, 74 * k, 1.9, 0.2), coin(x - 64 * s, y - 32 * s, 40 * k, 0.9, 0.7), coin(x + 46 * s, y - 72 * s, 60 * k, 2.4, 0.9), coin(x - 20 * s, y - 96 * s, 50 * k, 0.3, 0.6)];
  const fly = (x, y, z, up = 0) => ({ p: [x, y, z], r: [0, Math.PI, -up], spin: 1.2 });
  const Z = 38 * k;
  F.hero = { html: true };
  if (phone) {
    // Flight line rises to the left.
    const y0 = O.y + 41 * k, line = () => y0;
    const gx = O.x + 76, s = { at: [0, O.y, 0], spread: 420 }, roll = -0.5;
    F.p2 = { figure: { z: 300, blur: 0.0022 }, eye: [2, 96, 1080], look: [0, 78, 0], shadow: s };
    F.p3 = { roll, eye: [O.x + 40, y0 + 16, 700], look: [O.x + 4, y0 + 20, 0], pistol: gun(gx, y0, Z), laser: { to: [O.x + 12, y0 - 12, 1] }, letters: { 17: door(Z, 0.15) }, shadow: s };
    const bx = (L[15].x + L[16].x) / 2 - 8;
    F.p4 = { roll: -0.38, eye: [bx + 104 * k, y0 + 62 * k, Z + 250 * k], look: [bx - 24 * k, y0 - 12 * k, 16 * k], bullet: fly(bx, y0, Z), letters: { 17: door(Z), 14: door(Z), 10: door(Z) }, shadow: { at: [bx - 50, O.y, 0], spread: 170 } };
    F.p5 = { roll: -0.2, eye: [P.x + 34, P.y + 20, 350], look: [P.x - 1, P.y + 6, 0], letters: { 14: door(Z), 10: door(Z) }, bullet: fly(P.x - 32, y0, 22), crack: { t: 0.27, hit: [10, y0 - P.y], dir: [-1.0, 0.1, 1] }, coins: spill(P.x, P.y + 14, k * 1.1), shadow: { at: [P.x + 40, P.y, 0], spread: 200 } };
    F.p6 = { eye: [-20, P.y - 50, 900], look: [-20, P.y - 50, 0], letters: { 14: door(Z, 0.5), 10: door(Z, 0.9) }, crack: { t: 0.8, hit: [10, line(P.x) - P.y], dir: [-1, 0.1, 1] }, about: { lift: 330, land: 0.6, zoom: 1.7 }, shadow: s };
    return F;
  }
  const Y = -28;
  const passing = { figure: { z: 270, blur: 0.0024 }, eye: [-10, 62, 1190], look: [-30, 58, 0], shadow: { at: [-100, 0, 0], spread: 760 } };
  const ending = { about: { lift: 300, land: 0.6 }, shadow: { at: [-350, -100, 0], spread: 600 } };
  // A: the brief. Letters at different depths, the camera travels alongside.
  const A = -14, near = 74, far = -46;
  const row = { 17: door(A), 16: { p: [0, 0, near] }, 15: { p: [0, 0, far] }, 14: door(A), 13: { p: [0, 0, far] }, 12: { p: [0, 0, near] }, 11: { p: [0, 0, far] }, 10: door(A) };
  F.a2 = passing;
  F.a3 = { eye: [170, 10, 740], look: [6, -26, 0], pistol: gun(178, Y, A), laser: { to: [O.x + 26, Y - 34, 1] }, shadow: { at: [60, 0, 0], spread: 560 } };
  F.a4 = { eye: [-300, 0, 400], look: [-318, -36, 0], letters: row, bullet: fly(-316, Y, A), shadow: { at: [-310, -40, 0], spread: 330 } };
  F.a5 = { eye: [P.x + 60, 0, 420], look: [P.x + 34, -52, 0], letters: row, bullet: fly(P.x - 74, Y, 24), crack: { t: 0.3, hit: [16, Y - P.y], dir: [-1.0, 0.1, 0.9] }, coins: spill(P.x, -40), shadow: { at: [P.x + 60, -40, 0], spread: 330 } };
  F.a6 = { ...ending, eye: [-310, -110, 800], look: [-330, -100, 0], letters: row, crack: { t: 0.75, hit: [16, Y - P.y], dir: [-1.0, 0.1, 0.9] } };
  // B: three rings
  F.b2 = passing;
  F.b3 = { eye: [310, 24, 600], look: [22, -26, 10], pistol: gun(178, Y, Z, { recoil: 0.75, r: [0, 0, -0.035] }), letters: { 17: door(Z) }, bullet: fly(96, Y, Z), flash: { p: [160, Y, Z + 5], s: 175 }, casing: { p: [292, 62, 70], r: [0.6, 0.4, 1.1] }, stamp: { r: [0.25, -0.85, 0.12], p: [8, 10, 8] }, shadow: { at: [60, 0, 0], spread: 470 } };
  F.b4 = { eye: [-62, 12, 128], look: [-262, -44, 26], bullet: fly(-158, Y, Z), letters: { 17: door(Z), 14: door(Z), 10: door(Z) }, shadow: { at: [-260, -40, 0], spread: 330 } };
  F.b5 = { eye: [P.x + 160, 14, 360], look: [P.x + 20, -52, 0], letters: { 14: door(Z), 10: door(Z) }, bullet: fly(P.x - 78, Y, 44), crack: { t: 0.3, hit: [20, Y - P.y], dir: [-1.1, 0.1, 1] }, coins: spill(P.x, -40), shadow: { at: [P.x + 60, -40, 0], spread: 330 } };
  F.b6 = { ...ending, eye: [-250, -90, 800], look: [-320, -100, 0], letters: { 17: door(Z, 0.2), 14: door(Z, 0.55), 10: door(Z, 0.9) }, crack: { t: 0.75, hit: [20, Y - P.y], dir: [-1.1, 0.1, 1] } };
  // C: domino
  F.c2 = passing;
  F.c3 = { eye: [70, -70, 720], look: [-6, -20, 0], pistol: gun(178, Y, Z), laser: { to: [O.x + 26, Y - 34, 1] }, shadow: { at: [60, 0, 0], spread: 560 } };
  const wave = (n) => Object.fromEntries([17, 16, 15, 14, 13, 12, 11, 10].map((m, j) => { const a = Math.max(0, Math.min(1, (n - j) / 5)); return [m, lean(m, a * 0.5, [-a * 34, 0, (j % 2) * 10 * a])]; }));
  F.c4 = { eye: [-230, -80, 620], look: [-262, -46, 0], letters: wave(5.5), bullet: fly(-430, Y, Z), stamp: { r: [0.2, -0.7, -0.2], p: [20, -30, 20] }, shadow: { at: [-240, -40, 0], spread: 480 } };
  F.c5 = { eye: [P.x + 190, -60, 560], look: [P.x + 130, -50, 0], letters: wave(9), bullet: fly(P.x - 84, Y, 44), crack: { t: 0.34, hit: [20, Y - P.y], dir: [-1.1, 0.1, 1] }, coins: spill(P.x, -40, 1.2), shadow: { at: [P.x + 100, -40, 0], spread: 440 } };
  F.c6 = { ...ending, eye: [-250, -110, 800], look: [-300, -100, 0], letters: Object.fromEntries([17, 16, 15, 14, 13, 12, 11, 10].map((m, j) => [m, lean(m, 0.42 + 0.03 * j, [-26 - 3 * j, 4 - 2 * j, (j % 2) * 10])])), crack: { t: 0.75, hit: [20, Y - P.y], dir: [-1.1, 0.1, 1] } };
  return F;
};
