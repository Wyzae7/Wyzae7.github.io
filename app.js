"use strict";
const $ = id => document.getElementById(id);
const calme = matchMedia("(prefers-reduced-motion: reduce)").matches;
const nf = (x, d = 0) => x.toLocaleString("fr-FR", { minimumFractionDigits: d, maximumFractionDigits: d });

/* ---------- Recherche de mots-clés ---------- */
{
  const feuille = $("feuille"), origine = feuille.innerHTML;
  // Un caractère donne toujours un caractère : les positions restent valables dans le texte d'origine.
  const norme = s => Array.from(s, c => (c.normalize("NFD")[0] || c).toLowerCase()[0]).join("");
  const alnum = c => !!c && /[a-z0-9]/.test(c);
  const SYNONYMES = [
    ["ia", "intelligence artificielle", "ai"], ["nlp", "tal", "traitement du langage"],
    ["machine learning", "apprentissage statistique", "ml"], ["deep learning", "apprentissage profond"],
    ["reinforcement learning", "apprentissage par renforcement", "q-learning", "rl"],
    ["javascript", "js"], ["sklearn", "scikit-learn"], ["sql", "sqlite", "base de donnees", "bases de donnees"],
    ["cnn", "reseau convolutif"], ["gpu", "cuda"], ["anglais", "english"], ["git", "github", "gitlab"]
  ];
  const occurrences = (texte, q) => {
    const res = [];
    for (let i = texte.indexOf(q); i >= 0; i = texte.indexOf(q, i + 1)) {
      if (alnum(q[0]) && alnum(texte[i - 1])) continue;
      let fin = i + q.length;
      if (alnum(texte[fin])) {
        if (texte[fin] === "s" && !alnum(texte[fin + 1])) fin++;
        else if (q.length >= 5) while (alnum(texte[fin])) fin++;
        else continue;
      }
      res.push([i, fin]);
    }
    return res;
  };
  const distance = (a, b) => {
    let p = Array.from({ length: b.length + 1 }, (_, i) => i);
    for (let i = 1; i <= a.length; i++) {
      const l = [i];
      for (let j = 1; j <= b.length; j++) l[j] = Math.min(p[j] + 1, l[j - 1] + 1, p[j - 1] + (a[i - 1] !== b[j - 1]));
      p = l;
    }
    return p[b.length];
  };
  const chercher = brut => {
    const q = norme(brut.trim()).replace(/\s+/g, " ");
    feuille.innerHTML = origine;
    const v = $("verdict");
    v.textContent = "";
    if (!q) { v.textContent = "Tapez une compétence, un outil ou une langue."; return; }
    const groupe = SYNONYMES.find(g => g.includes(q)) || [q];
    const noeuds = [], w = document.createTreeWalker(feuille, NodeFilter.SHOW_TEXT);
    while (w.nextNode()) noeuds.push([w.currentNode, norme(w.currentNode.data)]);
    const collecte = f => noeuds.map(([n, t]) => [n, f(t).sort((a, b) => a[0] - b[0])]);
    let flou = false;
    let trouves = collecte(t => groupe.flatMap(g => occurrences(t, g)));
    if (!trouves.some(([, r]) => r.length) && q.length >= 4) {
      flou = true;
      const max = q.length >= 8 ? 2 : 1;
      trouves = collecte(t => [...t.matchAll(/[a-z0-9]+(?:-[a-z0-9]+)*/g)]
        .filter(m => m[0].length >= 4 && distance(q, m[0]) <= max).map(m => [m.index, m.index + m[0].length]));
    }
    let total = 0, lu = "";
    for (const [n, plages] of trouves) {
      let base = 0, reste = n;
      for (const [a, b] of plages) {
        if (a < base) continue;
        const milieu = reste.splitText(a - base);
        reste = milieu.splitText(b - a);
        base = b;
        const m = document.createElement("mark");
        if (flou) m.className = "flou";
        milieu.replaceWith(m); m.append(milieu);
        lu = lu || milieu.data; total++;
      }
    }
    const fort = document.createElement("b"), nom = "« " + brut.trim() + " »";
    if (!total) { fort.textContent = "Absent. "; v.append(fort, nom + " n’est pas dans mon parcours pour l’instant."); feuille.scrollTop = 0; return; }
    if (flou) { fort.textContent = "À vérifier. "; v.append(fort, "Je n’ai pas " + nom + ", mais je lis « " + lu + " »."); }
    else { fort.textContent = "Présent. "; v.append(fort, nom + " : " + total + (total > 1 ? " passages surlignés." : " passage surligné.")); }
    const m = feuille.querySelector("mark");
    const y = m.getBoundingClientRect().top - feuille.getBoundingClientRect().top + feuille.scrollTop;
    feuille.scrollTo({ top: y < feuille.clientHeight * .75 ? 0 : y - 90, behavior: calme ? "auto" : "smooth" });
  };
  $("recherche").addEventListener("submit", e => { e.preventDefault(); chercher($("mot").value); });
  for (const mot of ["PyTorch", "NLP", "Power BI", "SQL", "Pyton", "Java"]) {
    const b = document.createElement("button");
    b.type = "button"; b.textContent = mot;
    b.addEventListener("click", () => { $("mot").value = mot; chercher(mot); });
    $("puces").append(b);
  }
  chercher("Python");
}

/* ---------- Réseau MNIST ---------- */
{
  const couches = RESEAU.layers.map(l => {
    const o = Uint8Array.from(atob(l.d), c => c.charCodeAt(0));
    return Float32Array.from(new Int8Array(o.buffer), v => v * l.s);
  });
  const dense = (x, W, b) => Array.from(b, (biais, i) => { let s = biais; for (let j = 0; j < x.length; j++) s += W[i * x.length + j] * x[j]; return s; });
  const sig = v => v.map(z => 1 / (1 + Math.exp(-z)));
  const propager = x => {
    const h1 = sig(dense(x, couches[0], couches[1])), h2 = sig(dense(h1, couches[2], couches[3]));
    const z = dense(h2, couches[4], couches[5]), m = Math.max(...z), e = z.map(v => Math.exp(v - m)), s = e.reduce((a, b) => a + b);
    return { x, h1, h2, p: e.map(v => v / s) };
  };

  const ard = $("ardoise"), ctx = ard.getContext("2d"), cote = ard.width;
  let traits = [], etat = null, jeton = 0;
  const tracer = (c, ts, f, larg) => {
    c.lineWidth = larg; c.lineCap = c.lineJoin = "round"; c.strokeStyle = "#fff";
    for (const t of ts) {
      c.beginPath();
      t.forEach((p, i) => { const [x, y] = f(p); i ? c.lineTo(x, y) : c.moveTo(x, y); });
      if (t.length === 1) { const [x, y] = f(t[0]); c.lineTo(x + .01, y); }
      c.stroke();
    }
  };
  const dessiner = () => { ctx.clearRect(0, 0, cote, cote); tracer(ctx, traits, p => [p[0] * cote, p[1] * cote], cote * .075); };

  // Même préparation que MNIST : chiffre ramené dans 20 x 20, puis centré sur son centre de masse dans 28 x 28.
  const petit = document.createElement("canvas"); petit.width = petit.height = 28;
  const pc = petit.getContext("2d", { willReadFrequently: true });
  const versMnist = () => {
    const pts = traits.flat(), xs = pts.map(p => p[0]), ys = pts.map(p => p[1]);
    const x0 = Math.min(...xs), x1 = Math.max(...xs), y0 = Math.min(...ys), y1 = Math.max(...ys);
    const k = 17.4 / Math.max(x1 - x0, y1 - y0, .12), mx = (x0 + x1) / 2, my = (y0 + y1) / 2;
    const rendu = (dx, dy) => {
      pc.clearRect(0, 0, 28, 28);
      tracer(pc, traits, p => [(p[0] - mx) * k + 14 + dx, (p[1] - my) * k + 14 + dy], 2.6);
      const d = pc.getImageData(0, 0, 28, 28).data;
      return Array.from({ length: 784 }, (_, i) => d[i * 4 + 3] / 255);
    };
    const a = rendu(0, 0); let m = 0, cx = 0, cy = 0;
    a.forEach((v, i) => { m += v; cx += v * (i % 28 + .5); cy += v * ((i / 28 | 0) + .5); });
    return rendu(Math.round(14 - cx / m), Math.round(14 - cy / m));
  };

  const nc = $("neurones"), n2 = nc.getContext("2d");
  const peindre = () => {
    const w = nc.clientWidth, h = nc.clientHeight, r = Math.min(devicePixelRatio || 1, 2);
    if (!w) return;
    nc.width = w * r; nc.height = h * r; n2.setTransform(r, 0, 0, r, 0, 0);
    const petitEcran = w < 520, im = petitEcran ? 84 : 140, barre = petitEcran ? 84 : 170;
    const xa = im + (petitEcran ? 22 : 60), xd = w - barre - 28, xb = xa + (xd - xa) * .52;
    const y1 = i => 10 + i * (h - 20) / 29, y2 = i => 16 + i * (h - 32) / 19, y3 = i => 18 + i * (h - 36) / 9;
    const px = im / 28, iy = (h - im) / 2;
    n2.fillStyle = "#0f2391"; n2.fillRect(0, iy, im, im);
    const vide = !etat, e = etat || { x: [], h1: Array(30).fill(0), h2: Array(20).fill(0), p: Array(10).fill(0) };
    e.x.forEach((v, i) => { if (v > .03) { n2.fillStyle = `rgba(255,255,255,${v})`; n2.fillRect(i % 28 * px, iy + (i / 28 | 0) * px, px + .3, px + .3); } });
    const liens = (src, W, n, m, xs, ys, xt, yt, ech) => {
      for (let i = 0; i < m; i++) for (let j = 0; j < n; j++) {
        const c = W[i * n + j] * src[j], a = Math.min(Math.abs(c) / ech, 1);
        if (a < .16) continue;
        n2.strokeStyle = c > 0 ? `rgba(255,223,61,${a * .75})` : `rgba(160,180,255,${a * .45})`;
        n2.lineWidth = .6 + a * 1.4; n2.beginPath(); n2.moveTo(xs, ys(j)); n2.lineTo(xt, yt(i)); n2.stroke();
      }
    };
    if (!vide) { liens(e.h1, couches[2], 30, 20, xa, y1, xb, y2, 5); liens(e.h2, couches[4], 20, 10, xb, y2, xd, y3, 6); }
    const rond = (x, y, ray, v) => { n2.beginPath(); n2.arc(x, y, ray, 0, 7); n2.fillStyle = "#1b3bdb"; n2.fill(); n2.fillStyle = `rgba(255,223,61,${v})`; n2.fill(); n2.lineWidth = 1.3; n2.strokeStyle = "rgba(255,255,255,.75)"; n2.stroke(); };
    e.h1.forEach((v, i) => rond(xa, y1(i), 4.6, v));
    e.h2.forEach((v, i) => rond(xb, y2(i), 6.4, v));
    const top = e.p.indexOf(Math.max(...e.p));
    n2.textBaseline = "middle";
    e.p.forEach((v, i) => {
      const g = !vide && i === top;
      n2.font = `${g ? 700 : 500} 18px Outfit, "Segoe UI", sans-serif`; n2.fillStyle = "#fff"; n2.fillText(i, xd + 8, y3(i));
      n2.fillStyle = "rgba(255,255,255,.22)"; n2.fillRect(xd + 28, y3(i) - 5, barre, 10);
      n2.fillStyle = g ? "#ffdf3d" : "#fff"; n2.fillRect(xd + 28, y3(i) - 5, barre * v, 10);
    });
  };
  const lire = () => {
    if (!traits.length) { etat = null; $("reponse").textContent = "À vous : tracez un chiffre de 0 à 9."; peindre(); return; }
    etat = propager(versMnist());
    const o = etat.p.map((v, i) => [v, i]).sort((a, b) => b[0] - a[0]);
    const pc1 = nf(Math.min(o[0][0] * 100, 99));
    $("reponse").textContent = o[0][0] >= .7 ? `Je lis un ${o[0][1]}, sûr à ${pc1} %.` : `J’hésite entre ${o[0][1]} (${pc1} %) et ${o[1][1]} (${nf(o[1][0] * 100)} %).`;
    peindre();
  };

  let actif = null;
  const pos = e => { const b = ard.getBoundingClientRect(); return [(e.clientX - b.left) / b.width, (e.clientY - b.top) / b.height]; };
  let modele = true; // l'exemple affiché disparaît au premier trait du visiteur
  ard.addEventListener("pointerdown", e => {
    e.preventDefault(); jeton++; ard.setPointerCapture(e.pointerId);
    if (modele) { traits = []; modele = false; }
    actif = [pos(e)]; traits.push(actif); dessiner(); lire();
  });
  ard.addEventListener("pointermove", e => { if (actif) { actif.push(pos(e)); dessiner(); lire(); } });
  for (const t of ["pointerup", "pointercancel"]) ard.addEventListener(t, () => { actif = null; });
  $("effacer").addEventListener("click", () => { jeton++; modele = false; traits = []; dessiner(); lire(); });

  const arc = (cx, cy, rx, ry, a, b, n = 26) => Array.from({ length: n + 1 }, (_, i) => { const t = (a + (b - a) * i / n) * Math.PI / 180; return [cx + rx * Math.cos(t), cy + ry * Math.sin(t)]; });
  const EXEMPLES = {
    2: [[...arc(.5, .34, .19, .16, -165, 35), [.33, .8], [.72, .79]]],
    3: [[...arc(.47, .34, .18, .15, -150, 80), ...arc(.47, .65, .21, .17, -80, 145)]],
    4: [[[.36, .2], [.31, .52], [.68, .52]], [[.64, .2], [.62, .82]]],
    7: [[[.3, .23], [.7, .23], [.55, .5], [.45, .82]]]
  };
  const montrer = (ts, anime) => {
    const moi = ++jeton; modele = true;
    if (!anime) { traits = ts.map(t => t.slice()); dessiner(); lire(); return; }
    const total = ts.reduce((s, t) => s + t.length, 0), t0 = performance.now();
    const pas = t => {
      if (moi !== jeton) return;
      let n = Math.max(1, Math.ceil(Math.min((t - t0) / 700, 1) * total)); const fini = n >= total;
      traits = []; for (const s of ts) { if (n <= 0) break; traits.push(s.slice(0, n)); n -= s.length; }
      dessiner(); lire(); if (!fini) requestAnimationFrame(pas);
    };
    requestAnimationFrame(pas);
  };
  // Traits longs découpés pour une animation régulière.
  const fin = t => t.flatMap((p, i) => i ? Array.from({ length: 5 }, (_, k) => [0, 1].map(d => t[i - 1][d] + (p[d] - t[i - 1][d]) * (k + 1) / 5)) : [p]);
  for (const c of Object.keys(EXEMPLES)) {
    const b = document.createElement("button");
    b.type = "button"; b.textContent = c; b.setAttribute("aria-label", "Montrer l’exemple " + c);
    b.addEventListener("click", () => montrer(EXEMPLES[c].map(fin), !calme));
    $("exemples").append(b);
  }
  montrer(EXEMPLES[3].map(fin), false);
  const obsReseau = new ResizeObserver(peindre); obsReseau.observe(nc);
  document.fonts?.ready.then(peindre);
}

/* ---------- Graphiques ---------- */
const NS = "http://www.w3.org/2000/svg";
const el = (p, nom, attrs, texte) => { const e = document.createElementNS(NS, nom); for (const k in attrs) e.setAttribute(k, attrs[k]); if (texte != null) e.textContent = texte; p.append(e); return e; };
const chemin = pts => pts.map((p, i) => (i ? "L" : "M") + p[0].toFixed(1) + " " + p[1].toFixed(1)).join("");
const tableau = (t, tete, lignes) => {
  const ligne = (vals, tag) => { const r = document.createElement("tr"); vals.forEach(v => { const c = document.createElement(tag); c.textContent = v; r.append(c); }); return r; };
  t.replaceChildren(ligne(tete, "th"), ...lignes.map(l => ligne(l, "td")));
};
// Lecture au survol : trait vertical et valeurs, à la souris comme au doigt.
const survol = (svg, g, x, inv, valeurs) => {
  const c = el(svg, "g", { visibility: "hidden", "pointer-events": "none" });
  const l = el(c, "line", { y1: g.h, y2: g.b, stroke: "#14162b", "stroke-width": 1 });
  const fond = el(c, "rect", { rx: 5, fill: "#14162b" });
  svg.onpointermove = e => {
    const px = e.clientX - svg.getBoundingClientRect().left, i = inv(Math.max(g.g, Math.min(g.d, px))), v = valeurs(i);
    c.querySelectorAll("text").forEach(t => t.remove());
    const X = x(i), larg = Math.max(...v.map(s => s.length)) * 7.4 + 20, bx = X + larg + 10 > g.d ? X - larg - 10 : X + 10;
    l.setAttribute("x1", X); l.setAttribute("x2", X);
    for (const [k, val] of Object.entries({ x: Math.max(0, bx), y: g.m, width: larg, height: v.length * 19 + 12 })) fond.setAttribute(k, val);
    v.forEach((s, n) => el(c, "text", { x: Math.max(0, bx) + 10, y: g.m + 20 + n * 19, style: "fill:#fff" }, s));
    c.setAttribute("visibility", "visible");
  };
  svg.onpointerleave = () => c.setAttribute("visibility", "hidden");
};

{
  const svg = $("g-resnet"), { cnn, res } = COURBES;
  const tracer = () => {
    const w = svg.clientWidth, h = svg.clientHeight; if (!w) return;
    svg.replaceChildren();
    const g = { g: 34, d: w - 8, h: 12, b: h - 28, m: h * .5 };
    const x = i => g.g + i * (g.d - g.g) / 49, y = v => g.b - v / 100 * (g.b - g.h);
    for (const v of [0, 25, 50, 75, 100]) { el(svg, "line", { x1: g.g, x2: g.d, y1: y(v), y2: y(v), stroke: v ? "#d9dbe6" : "#14162b" }); el(svg, "text", { x: g.g - 8, y: y(v) + 5, "text-anchor": "end", class: "axe" }, v); }
    for (const e of [1, 10, 20, 30, 40, 50]) el(svg, "text", { x: x(e - 1), y: h - 6, "text-anchor": e === 50 ? "end" : "middle", class: "axe" }, e);
    for (const [s, c] of [[cnn, "#c8420c"], [res, "#1b3bdb"]]) {
      el(svg, "path", { d: chemin(s.map((v, i) => [x(i), y(v)])), fill: "none", stroke: c, "stroke-width": 3, "stroke-linejoin": "round", "stroke-linecap": "round" });
      el(svg, "circle", { cx: x(49), cy: y(s[49]), r: 5, fill: c });
    }
    el(svg, "text", { x: g.d, y: y(99.5) + 26, "text-anchor": "end", class: "bulle" }, "ResNet-50 préentraîné : 99,5 %");
    el(svg, "text", { x: g.d, y: y(64.4) + 28, "text-anchor": "end", class: "bulle" }, "Mon CNN : 64,9 % au mieux");
    survol(svg, { ...g, m: y(48) }, x, px => Math.round((px - g.g) / (g.d - g.g) * 49), i => ["Époque " + (i + 1), "ResNet-50 : " + nf(res[i], 1) + " %", "CNN : " + nf(cnn[i], 1) + " %"]);
  };
  tableau($("tab-resnet"), ["Époque", "ResNet-50", "CNN"], res.map((v, i) => [i + 1, nf(v, 1) + " %", nf(cnn[i], 1) + " %"]));
  const obsResnet = new ResizeObserver(tracer); obsResnet.observe(svg);
}

{
  const svg = $("g-air"), { mes, N } = AIR, V = 3235, DEBIT = 18e-3, EXT = 567, A = 1.748;
  const heure = t => { const m = Math.round(t * 60) + 540; return (m / 60 | 0) + " h " + String(m % 60).padStart(2, "0"); };
  const PAS = 1 / 60; // une minute, résolution exacte sur chaque pas à occupation constante
  const simuler = (a, f) => {
    const s = [EXT]; let c = 0;
    for (let i = 0; i < 420; i++) { const eq = f * N[Math.min(i / 5 | 0, N.length - 1)] * DEBIT / V / a; c = eq + (c - eq) * Math.exp(-a * PAS); s.push(EXT + c * 1e6); }
    return s;
  };
  const reel = simuler(A, 1);
  const segments = mes.filter(p => p[0] <= 7).reduce((s, p) => { const d = s[s.length - 1]; d && p[0] - d[d.length - 1][0] < .15 ? d.push(p) : s.push([p]); return s; }, []);
  let sim = reel;
  const tracer = () => {
    const w = svg.clientWidth, h = svg.clientHeight; if (!w) return;
    svg.replaceChildren();
    const g = { g: 48, d: w - 8, h: 12, b: h - 28, m: 14 }, max = Math.max(1200, Math.ceil(Math.max(...sim) / 400) * 400), pas = max > 2400 ? 800 : max > 1200 ? 400 : 200;
    const x = t => g.g + t / 7 * (g.d - g.g), y = v => g.b - (v - 400) / (max - 400) * (g.b - g.h);
    for (let v = 400; v <= max; v += pas) { el(svg, "line", { x1: g.g, x2: g.d, y1: y(v), y2: y(v), stroke: v > 400 ? "#14162b2e" : "#14162b" }); el(svg, "text", { x: g.g - 8, y: y(v) + 5, "text-anchor": "end", class: "axe" }, nf(v)); }
    for (let t = 0; t <= 7; t += w < 480 ? 2 : 1) el(svg, "text", { x: x(t), y: h - 6, "text-anchor": t === 7 ? "end" : "middle", class: "axe" }, 9 + t + " h");
    el(svg, "path", { d: chemin(sim.map((v, i) => [x(i * PAS), y(v)])), fill: "none", stroke: "#1b3bdb", "stroke-width": 3.5, "stroke-linejoin": "round" });
    for (const s of segments) for (const p of s) el(svg, "circle", { cx: x(p[0]), cy: y(p[1]), r: 4, fill: "#14162b", stroke: "#ffdf3d", "stroke-width": 1.5 });
    el(svg, "circle", { cx: g.g + 16, cy: 22, r: 5, fill: "#14162b" }); el(svg, "text", { x: g.g + 28, y: 27 }, "Mesuré");
    el(svg, "line", { x1: g.g + 92, x2: g.g + 114, y1: 22, y2: 22, stroke: "#1b3bdb", "stroke-width": 3.5 }); el(svg, "text", { x: g.g + 122, y: 27 }, "Simulé");
    survol(svg, { ...g, m: h - 110 }, i => x(i * PAS), px => Math.round((px - g.g) / (g.d - g.g) * 420), i => {
      const m = mes.find(p => Math.abs(p[0] - i * PAS) < .043);
      return [heure(i * PAS), "Simulé : " + nf(sim[i]) + " ppm", ...(m ? ["Mesuré : " + nf(m[1]) + " ppm"] : [])];
    });
  };
  const maj = () => {
    const a = +$("vent").value, f = +$("foule").value, base = Math.abs(a - 1.75) < .001 && f === 1;
    sim = simuler(base ? A : a, f);
    $("o-vent").textContent = nf(a, 2) + " fois par heure"; $("o-foule").textContent = f === 1 ? "comme ce jour-là" : "× " + nf(f, 2);
    const p = Math.max(...sim), i = sim.indexOf(p), dessus = sim.filter(v => v > 800).length;
    const duree = dessus >= 60 ? (dessus / 60 | 0) + " h " + String(dessus % 60).padStart(2, "0") : dessus + " min";
    $("pic").textContent = f === 0 ? "Salle vide : l’air reste au niveau extérieur, 567 ppm." : `Pic simulé de ${nf(p)} ppm à ${heure(i * PAS)}. ${dessus ? "L’air dépasse 800 ppm pendant " + duree + "." : "L’air reste sous 800 ppm toute la journée."}`;
    tableau($("tab-air"), ["Heure", "Mesuré", "Simulé"], mes.filter(m => m[0] <= 7).map(m => [heure(m[0]), nf(m[1]) + " ppm", nf(sim[Math.round(m[0] * 60)]) + " ppm"]));
    tracer();
  };
  $("vent").addEventListener("input", maj); $("foule").addEventListener("input", maj);
  $("raz").addEventListener("click", () => { $("vent").value = 1.75; $("foule").value = 1; maj(); });
  maj();
  const obsAir = new ResizeObserver(tracer); obsAir.observe(svg);
}

$("copier").addEventListener("click", async e => {
  const b = e.currentTarget;
  try { await navigator.clipboard.writeText("yanisghalimi@gmail.com"); b.textContent = "Adresse copiée"; }
  catch { b.textContent = "Copie impossible"; }
  setTimeout(() => { b.textContent = "Copier l’adresse"; }, 2000);
});
