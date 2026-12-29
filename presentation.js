"use strict";
// The presentation sheet below the viewer. Every drawing is rendered from the same meshes the viewer
// loads, so a new export of the model updates the sheet too.
(function(){
const INK = "#141414", PAPER = "#ffffff", RED = "#b3261e";
const FT = 0.3048;

// Exterior drawings leave out routing reservations and buried work, which are not things a visitor would see.
const HIDE_CATS = ["Rooms","Spaces","Conduits","Conduit Fittings","Pipes","Pipe Fittings","Pipe Accessories","Cameras"];
const HIDE_NAMES = /corridor|reserve|pathway|route|\bUG\b|-UG\b|^DC01 - (SD|ST)-|landscape extent|condensate|line set|service (link|extension)|crossover|control position|rack power/i;

function colourOf(e){
  const n = e.n, c = e.c;
  if(c === "Walls") return "#d3cfc6";
  if(c === "Roofs" || /DC01 (Roof and entry|Staff roof)/.test(n)) return "#5d6064";
  if(c === "Doors") return "#8a6446";
  if(c === "Windows") return "#a8c4d4";
  if(/canopy|AW-\d/.test(n)) return "#9a7050";
  if(/GS-\d\d|screen|Heat pump yard/i.test(n)) return "#c9a27c";
  if(c === "Planting") return "#5f8f45";
  if(c === "Toposolid" || /grade|garden|LS-/.test(n)) return "#c9ccb8";
  if(/Mulch/i.test(n)) return "#b59c80";
  if(/apron|walk|approach|landing|slab/i.test(n)) return "#d9d6cf";
  if(c === "Floors") return "#e2ddd2";
  if(c === "Furniture" || /Kitchenette/.test(n)) return "#c1956a";
  if(e.d === "IT racks") return "#4a4f57";
  if(e.d === "Cooling") return "#b9bec3";
  if(e.d === "Electrical") return "#9aa0a6";
  if(e.d === "Structure") return "#85898f";
  return "#c4c4c4";
}

const exterior = e => !HIDE_CATS.includes(e.c) && !HIDE_NAMES.test(e.n)
  && !["Penetrations and seals","Rooms and spaces","Massing studies","Data and network","Piping and plumbing"].includes(e.d);

const boundsOf = ids => { const b = new THREE.Box3(); ids.forEach(i => b.expandByObject(meshes[i])); return b; };
const indices = test => E.map((_,i) => i).filter(i => test(E[i]));
const feet = m => ftin(m);

let gl = null;
const edgeCache = new Map();
function edgesOf(g){
  if(!edgeCache.has(g.uuid)) edgeCache.set(g.uuid, new THREE.EdgesGeometry(g, 28));
  return edgeCache.get(g.uuid);
}

// Builds a throwaway scene of filled faces with fine black edges.
function buildScene(ids, o){
  const s = new THREE.Scene(), mats = new Map(), clip = o.clip || [];
  const mat = (key, make) => { if(!mats.has(key)) mats.set(key, make()); return mats.get(key); };
  const line = mat("line", () => new THREE.LineBasicMaterial({color: INK, transparent: true, opacity: o.lineOpacity || .8, clippingPlanes: clip}));
  for(const i of ids){
    const e = E[i], g = meshes[i].geometry, leaves = !!g.attributes.color;
    const colour = leaves ? "#ffffff" : colourOf(e);
    const poche = o.poche && ["Walls","Structural Columns","Floors","Roofs"].includes(e.c);
    const add = obj => { obj.matrixAutoUpdate = false; obj.matrix.copy(meshes[i].matrix); s.add(obj); return obj; };
    const fill = mat(colour + leaves + poche + o.shaded, () => {
      const p = {color: colour, vertexColors: leaves, side: poche ? THREE.FrontSide : THREE.DoubleSide, clippingPlanes: clip,
        polygonOffset: true, polygonOffsetFactor: 1, polygonOffsetUnits: 1};
      return o.shaded ? new THREE.MeshPhongMaterial({...p, flatShading: true, shininess: 6}) : new THREE.MeshBasicMaterial(p);
    });
    const m = add(new THREE.Mesh(g, fill));
    if(o.shaded){ m.castShadow = true; m.receiveShadow = true; }
    // looking into a cut solid shows its back faces, which gives the dark poché of a section drawing
    if(poche) add(new THREE.Mesh(g, mat("cut", () => new THREE.MeshBasicMaterial({color: "#2b2b2b", side: THREE.BackSide, clippingPlanes: clip}))));
    if(!leaves) add(new THREE.LineSegments(edgesOf(g), line));
  }
  return s;
}

function draw(scene, camera, w, h){
  const ratio = Math.min(Math.max(devicePixelRatio, 1.5), 2);
  gl.setPixelRatio(ratio); gl.setSize(w, h, false);
  gl.render(scene, camera);
  return gl.domElement;
}

function prepare(canvas, w, h){
  const ratio = Math.min(Math.max(devicePixelRatio, 1.5), 2);
  canvas.width = Math.round(w * ratio); canvas.height = Math.round(h * ratio);
  canvas.style.aspectRatio = w + " / " + h;
  const ctx = canvas.getContext("2d");
  ctx.setTransform(ratio, 0, 0, ratio, 0, 0);
  ctx.fillStyle = PAPER; ctx.fillRect(0, 0, w, h);
  return ctx;
}

// ---------- orthographic drawings ----------
function ortho(canvas, w, o){
  const look = new THREE.Vector3(...o.look), up = new THREE.Vector3(...o.up), right = look.clone().cross(up);
  const b = o.frame, corners = [];
  for(const x of [b.min.x, b.max.x]) for(const y of [b.min.y, b.max.y]) for(const z of [b.min.z, b.max.z]) corners.push(new THREE.Vector3(x, y, z));
  const span = axis => { const v = corners.map(c => c.dot(axis)); return [Math.min(...v), Math.max(...v)]; };
  const [u0, u1] = span(right), [v0, v1] = span(up), [d0, d1] = span(look);
  const pad = {l: 46, r: 20, t: o.top || 34, b: o.bottom || 44};
  const k = (w - pad.l - pad.r) / (u1 - u0), h = Math.round((v1 - v0) * k + pad.t + pad.b);
  const cu = (u0 + u1) / 2 + (pad.r - pad.l) / 2 / k, cv = (v0 + v1) / 2 + (pad.t - pad.b) / 2 / k;
  const camera = new THREE.OrthographicCamera(-w/2/k, w/2/k, h/2/k, -h/2/k, .01, d1 - d0 + 200);
  camera.up.copy(up);
  const eye = right.clone().multiplyScalar(cu).addScaledVector(up, cv).addScaledVector(look, d0 - 100);
  camera.position.copy(eye); camera.lookAt(eye.clone().add(look));
  const ctx = prepare(canvas, w, h);
  gl.shadowMap.enabled = false; gl.setClearColor(0, 0);
  ctx.drawImage(draw(buildScene(o.ids, o), camera, w, h), 0, 0, w, h);
  const at = p => [(p.dot(right) - cu) * k + w/2, h/2 - (p.dot(up) - cv) * k];
  o.annotate?.(ctx, at, k, w, h);
  return ctx;
}

function text(ctx, s, x, y, o = {}){
  ctx.save();
  ctx.font = `${o.weight || 500} ${o.size || 11}px "IBM Plex Sans", system-ui, sans-serif`;
  ctx.textAlign = o.align || "center"; ctx.textBaseline = "middle";
  ctx.translate(x, y); if(o.turn) ctx.rotate(-Math.PI/2);
  if(o.halo){ ctx.lineWidth = 4; ctx.strokeStyle = PAPER; ctx.strokeText(s, 0, 0); }
  ctx.fillStyle = o.colour || INK; ctx.fillText(s, 0, 0);
  ctx.restore();
}
function seg(ctx, a, b, width = .7, dash){
  ctx.save(); ctx.strokeStyle = INK; ctx.lineWidth = width; if(dash) ctx.setLineDash(dash);
  ctx.beginPath(); ctx.moveTo(...a); ctx.lineTo(...b); ctx.stroke(); ctx.restore();
}
// A horizontal or vertical dimension chain: stops are pixel positions, lengths are in metres.
function chain(ctx, stops, fixed, vertical, k, small){
  const pt = (s, f) => vertical ? [f, s] : [s, f];
  seg(ctx, pt(stops[0] - 6, fixed), pt(stops[stops.length-1] + 6, fixed));
  for(const s of stops){ seg(ctx, pt(s, fixed - 6), pt(s, fixed + 6)); seg(ctx, pt(s - 3, fixed + 3), pt(s + 3, fixed - 3), 1.6); }
  for(let i = 1; i < stops.length; i++){
    const px = Math.abs(stops[i] - stops[i-1]), mid = (stops[i] + stops[i-1]) / 2;
    if(px < 30) continue;
    const [x, y] = pt(mid, fixed + (vertical ? -8 : -8));
    text(ctx, feet(px / k), x, y, {turn: vertical, size: small || px < 52 ? 9 : 10.5, halo: true});
  }
}
// ---------- facts taken from the model ----------
function measureModel(){
  const walls = indices(e => e.c === "Walls"), shell = boundsOf(walls);
  const floor = levels[0][1];
  const roof = boundsOf(indices(e => e.c === "Roofs" || /^DC01 (Roof|Staff roof)/.test(e.n)));
  // cross walls run north to south, so they are thin in x
  const cross = walls.map(i => boundsOf([i])).filter(b => b.max.x - b.min.x < b.max.y - b.min.y)
    .map(b => (b.min.x + b.max.x) / 2).sort((a,b) => a - b).filter((x,i,a) => !i || x - a[i-1] > .5);
  const rooms = indices(e => e.c === "Rooms").map(i => ({
    name: E[i].n.replace(/^DC01 - /, "").replace(/\s+DC01-\w$/, ""), box: boundsOf([i]),
    area: parseFloat(E[i].p.Dimensions?.Area) || 0}));
  const top = Math.max(roof.max.z, shell.max.z), hoods = indices(e => /roof outlet vent/i.test(e.n));
  return {shell, floor, top, peak: hoods.length ? Math.max(top, boundsOf(hoods).max.z) : top, cross, rooms,
    length: shell.max.x - shell.min.x, width: shell.max.y - shell.min.y,
    racks: indices(e => /^DC01 Rack-\d/.test(e.n)).length, planting: indices(e => e.c === "Planting").length};
}

function frameAround(M, margin){
  const b = M.shell.clone(); b.expandByVector(new THREE.Vector3(margin, margin, 0));
  b.min.z = M.floor - .1; b.max.z = M.peak + .25;
  return b;
}
const near = (b, margin, test) => indices(test).filter(i => b.clone().expandByScalar(margin).intersectsBox(boundsOf([i])));

// ---------- the drawings ----------
const FIGURES = {
  plan(canvas, w, M){
    const cutAt = M.floor + 4 * FT, small = w < 560;
    const b = M.shell.clone().expandByVector(new THREE.Vector3(.5, .5, 0)); b.min.z = M.floor - .4; b.max.z = cutAt;
    const inside = e => !["Rooms","Spaces","Conduits","Conduit Fittings","Cameras","Roofs","Ceilings","Lighting Fixtures"].includes(e.c)
      && !["Penetrations and seals","Massing studies","Data and network"].includes(e.d) && !HIDE_NAMES.test(e.n);
    ortho(canvas, w, {ids: near(b, 0, inside), frame: b, look: [0,0,-1], up: [0,1,0], poche: true, top: 58, bottom: 62,
      clip: [new THREE.Plane(new THREE.Vector3(0,0,-1), cutAt), new THREE.Plane(new THREE.Vector3(0,0,1), -(M.floor - .4))],
      annotate(ctx, at, k){
        const s = M.shell, X = x => at(new THREE.Vector3(x, s.min.y, 0))[0], Y = y => at(new THREE.Vector3(s.min.x, y, 0))[1];
        chain(ctx, [X(s.min.x), X(s.max.x)], Y(s.max.y) - 38, false, k);
        chain(ctx, [X(s.min.x), ...M.cross.slice(1, -1).map(X), X(s.max.x)], Y(s.max.y) - 16, false, k, small);
        chain(ctx, [Y(s.max.y), Y(s.min.y)], X(s.min.x) - 20, true, k);
        for(const r of M.rooms){
          const [x, y] = at(new THREE.Vector3((r.box.min.x + r.box.max.x)/2, (r.box.min.y + r.box.max.y)/2, 0));
          const name = r.name.split(" and ")[0].toUpperCase(), size = small ? 7.5 : 10.5;
          const lift = /compute/i.test(r.name) ? 0 : small ? 0 : 6;
          text(ctx, name, x, y - (small ? 0 : 6) + lift * 0, {size, weight: 600, halo: true});
          if(!small) text(ctx, Math.round(r.area) + " sq ft", x, y + 8, {size: 9.5, halo: true});
        }
      }});
  },

  south: (canvas, w, M) => elevation(canvas, w, M, {look: [0,1,0]}),
  north: (canvas, w, M) => elevation(canvas, w, M, {look: [0,-1,0]}),
  east:  (canvas, w, M) => elevation(canvas, w, M, {look: [-1,0,0]}),
  west:  (canvas, w, M) => elevation(canvas, w, M, {look: [1,0,0]}),

  aerial:   (canvas, w, M) => perspective(canvas, w, M, {from: [.85, -.8, .75], ratio: .66, zoom: .9, skyline: true}),
  cutaway:  (canvas, w, M) => perspective(canvas, w, M, {from: [-.35, -.8, 1], ratio: .66, zoom: .8, open: true})
};

function elevation(canvas, w, M, o){
  const b = frameAround(M, 3.4), small = w < 420;
  ortho(canvas, w, {ids: near(b, 3, exterior), frame: b, look: o.look, up: [0,0,1], bottom: 46,
    clip: [new THREE.Plane(new THREE.Vector3(0,0,1), -(M.floor - .06))],
    annotate(ctx, at, k, width){
      const s = M.shell, look = new THREE.Vector3(...o.look), right = look.clone().cross(new THREE.Vector3(0,0,1));
      const ends = [s.min, s.max].map(p => at(new THREE.Vector3(p.x, p.y, M.floor))[0]).sort((a,b) => a - b);
      const ground = at(new THREE.Vector3(s.min.x, s.min.y, M.floor))[1], top = at(new THREE.Vector3(s.min.x, s.min.y, M.top))[1];
      seg(ctx, [6, ground], [width - 6, ground], 2.2);
      chain(ctx, ends, ground + 24, false, k, small);
      chain(ctx, [top, ground], 26, true, k, small);
    }});
}

// A pale town skyline behind the perspectives: invented rooftops and trees, not a real place.
function skyline(ctx, w, h, horizon){
  let n = 7;
  const rnd = () => (n = (n * 16807) % 2147483647) / 2147483647;
  for(const [tone, scale, lift] of [["#eef0f1", 1.5, -14], ["#e3e6e8", 1, 0]]){
    ctx.fillStyle = tone;
    for(let x = -10; x < w; ){
      const bw = (26 + rnd()*40) * scale * w/900, bh = (18 + rnd()*34) * scale * w/900, y = horizon + lift;
      if(rnd() < .28){ ctx.beginPath(); ctx.arc(x + bw/2, y - bh*.7, bw*.38, 0, Math.PI*2); ctx.fill(); ctx.fillRect(x + bw/2 - 1.5, y - bh*.6, 3, bh*.6); }
      else{ ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x, y - bh); ctx.lineTo(x + bw/2, y - bh - bw*.28); ctx.lineTo(x + bw, y - bh); ctx.lineTo(x + bw, y); ctx.fill(); }
      x += bw + rnd()*8;
    }
    ctx.fillRect(0, horizon + lift, w, 14 - lift);
  }
}

function perspective(canvas, w, M, o){
  const h = Math.round(w * o.ratio);
  const lot = M.shell.clone().expandByVector(new THREE.Vector3(5, 7, 0));
  lot.max.z = M.top + 2;   // the roof sits above the top of the walls
  const show = o.open
    ? e => exterior(e) && !["Roofs","Ceilings"].includes(e.c) && !/^DC01 (Roof|Staff roof|AW-)/.test(e.n) && e.c !== "Lighting Fixtures" && e.c !== "Structural Framing" && !/roof outlet vent/i.test(e.n)
      && !["Pipes","Pipe Fittings","Pipe Insulations"].includes(e.c)
      || ["Furniture","Plumbing Fixtures"].includes(e.c)
    : exterior;
  const ids = near(lot, 0, show);
  const s = buildScene(ids, {shaded: true, lineOpacity: .55,
    clip: [new THREE.Plane(new THREE.Vector3(0,0,1), -(M.floor - .45))]});
  const centre = M.shell.getCenter(new THREE.Vector3()); centre.z = M.floor + 1.2;
  const camera = new THREE.PerspectiveCamera(30, w/h, .5, 2000);
  camera.up.set(0,0,1);
  const radius = M.shell.getSize(new THREE.Vector3()).length() / 2;
  const half = Math.tan(camera.fov * Math.PI / 360) * Math.min(1, camera.aspect);
  camera.position.copy(centre).addScaledVector(new THREE.Vector3(...o.from).normalize(), radius / half * o.zoom);
  camera.lookAt(centre);
  s.add(new THREE.HemisphereLight("#ffffff", "#8d8a84", .82));
  const sun = new THREE.DirectionalLight("#fff6e8", .48);
  sun.position.set(centre.x - 16, centre.y - 22, 30); sun.target.position.copy(centre); sun.castShadow = true;
  sun.shadow.mapSize.set(2048, 2048);
  Object.assign(sun.shadow.camera, {left: -22, right: 22, top: 22, bottom: -22, near: 1, far: 100});
  sun.shadow.bias = -.0004;
  s.add(sun, sun.target);
  const ground = new THREE.Mesh(new THREE.PlaneGeometry(90, 70), new THREE.ShadowMaterial({opacity: .16}));
  ground.position.set(centre.x, centre.y, M.floor - .46); ground.receiveShadow = true; s.add(ground);
  const ctx = prepare(canvas, w, h);
  camera.updateMatrixWorld();
  if(o.skyline) skyline(ctx, w, h, h * .5);
  gl.shadowMap.enabled = true; gl.shadowMap.type = THREE.PCFSoftShadowMap; gl.setClearColor(0, 0);
  ctx.drawImage(draw(s, camera, w, h), 0, 0, w, h);
}

function fillFacts(M){
  const set = (key, value) => document.querySelectorAll(`[data-fact="${key}"]`).forEach(el => el.textContent = value);
  const round = m => Math.round(m / FT);
  set("length", round(M.length)); set("width", round(M.width)); set("height", round(M.top - M.floor));
  set("racks", M.racks); set("planting", M.planting);
}

function renderSheet(){
  gl = gl || new THREE.WebGLRenderer({antialias: true, alpha: true, preserveDrawingBuffer: true});
  gl.localClippingEnabled = true;
  const M = measureModel();
  fillFacts(M);
  const queue = [...document.querySelectorAll("#proposal canvas[data-fig]")];
  // one drawing per frame keeps the viewer responsive while the sheet fills in
  (function next(){
    const canvas = queue.shift(); if(!canvas) return;
    const w = Math.round(canvas.parentElement.clientWidth);
    if(w > 40) try { FIGURES[canvas.dataset.fig](canvas, w, M); }
    catch(err){ console.error("Drawing " + canvas.dataset.fig + " failed:", err); }
    requestAnimationFrame(next);
  })();
}

window.buildPresentation = function(){
  const sheet = document.getElementById("proposal");
  // scroll by hand: an in-page anchor is not reliable inside the frame a published page runs in
  document.getElementById("toProposal").addEventListener("click", ev => { ev.preventDefault(); sheet.scrollIntoView(); });
  let last = 0, timer = 0;
  new ResizeObserver(() => {
    const w = sheet.clientWidth;
    if(Math.abs(w - last) < 24) return;
    last = w; clearTimeout(timer); timer = setTimeout(renderSheet, 150);
  }).observe(sheet);
};
})();
