/* The picture: camera, light and shadow for the game card's page. One light for everything, a photographed room (see finish.js), and it's exactly the same whether the card moves or not:
   when all is still, only the edges get smoother (a few dozen frames, each shifted by part of a pixel, added up). Then it stops, to spare the battery. */
"use strict";
const Stage = (() => {
  const T = THREE, V3 = (...a) => new T.Vector3(...a), canvas = document.getElementById("view"), still = matchMedia("(prefers-reduced-motion: reduce)");
  // shadows with a fixed soft edge. three.js would sprinkle noise on it, which crawls when the card turns
  { const c = T.ShaderChunk, k = "shadowmap_pars_fragment", a = c[k].indexOf("float phi = interleavedGradientNoise"), b = c[k].indexOf("* 0.2;", a); if (a < 0 || b < 0) throw new Error("shadow code changed"); c[k] = c[k].slice(0, a) + "shadow = 0.0; for ( int i = 0; i < 16; i ++ ) shadow += texture( shadowMap, vec3( shadowCoord.xy + vogelDiskSample( i, 16, 0.0 ) * radius, shadowCoord.z ) ); shadow *= 0.0625;" + c[k].slice(b + 6); }
  let R; try { R = new T.WebGLRenderer({ canvas, alpha: true, antialias: false, powerPreference: "high-performance" }); } catch (e) { document.body.classList.add("no3d"); throw e; }
  R.shadowMap.enabled = true; R.shadowMap.type = T.PCFShadowMap; R.toneMapping = T.NoToneMapping; R.setClearColor(0, 0);
  const scene = new T.Scene(), cam = new T.PerspectiveCamera(26, 1.5, 10, 4000), ctl = new T.OrbitControls(cam, canvas);
  Object.assign(ctl, { enableDamping: true, dampingFactor: .09, rotateSpeed: .8, zoomSpeed: .8, minDistance: 34, maxDistance: 900, maxPolarAngle: Math.PI * .97 });
  const root = new T.Group(); root.rotation.x = -Math.PI / 2; scene.add(root);                      // the card's frame: x right, y to the contacts, z up. Three.js wants y up
  const pm = new T.PMREMGenerator(R), key = new T.DirectionalLight(0xffffff, 1); scene.add(key, key.target); key.castShadow = true; key.shadow.mapSize.set(2048, 2048); key.shadow.bias = -.0006; key.shadow.normalBias = .12; key.shadow.radius = 7;

  /* ---- the table shows nothing but the shadow, worked out from the card's outline (a rectangle without its corner): soft under it, longer on the side away from the main light */
  const uC = { value: [new T.Vector4(0, 0, 0, 0), new T.Vector4(0, 0, 0, 0)] }, uL = { value: new T.Vector4(0, 1, 0, .3) }, uH = { value: 0 };       // per card: x, y, turned over (1 or -1), there or not (1 or 0). the light: where from, and its share. how high the card hovers
  const ground = new T.Mesh(new T.PlaneGeometry(700, 700), new T.ShaderMaterial({ transparent: true, depthWrite: false, uniforms: { uC, uL, uH }, vertexShader: "varying vec2 p; void main() { p = position.xy; gl_Position = projectionMatrix * modelViewMatrix * vec4( position, 1.0 ); }", fragmentShader: `varying vec2 p; uniform vec4 uC[ 2 ], uL; uniform float uH;
float e( float x ) { return 1.0 / ( 1.0 + exp( - 1.7 * x ) ); }
float card( vec2 q, float s, float f ) { q.x *= f; return e( ( q.x + 25.0 ) / s ) * e( ( 25.0 - q.x ) / s ) * e( ( q.y + 42.8 ) / s ) * e( ( 42.8 - q.y ) / s ) * e( ( 59.4 - q.x - q.y ) * .7071 / s ); }
void main() { float open = 1.0; for ( int i = 0; i < 2; i ++ ) { if ( uC[ i ].w < .5 ) continue; vec2 q = p - uC[ i ].xy; float f = uC[ i ].z, a = .50 * card( q, 1.1 + uH * .5, f ) + .34 * card( q, 5.0 + uH * .8, f ) , b = 0.0; for ( int k = 0; k < 3; k ++ ) { float h = uH + 1.0 + 2.0 * float( k ); b += card( q + uL.xy / max( uL.z, .25 ) * h, .6 + h * .28, f ) / 3.0; } open *= ( 1.0 - ( 1.0 - uL.w ) * a - uL.w * .85 * b ); } gl_FragColor = vec4( .03, .035, .05, ( 1.0 - open ) * .80 * smoothstep( 330.0, 150.0, length( p ) ) ); }` })); ground.renderOrder = -1; root.add(ground);

  /* ---- adding frames up */
  const half = { type: T.HalfFloatType, depthBuffer: false }, one = new T.WebGLRenderTarget(4, 4, { type: T.HalfFloatType, samples: 4 }), sum = [new T.WebGLRenderTarget(4, 4, half), new T.WebGLRenderTarget(4, 4, half)];
  const tri = new T.BufferGeometry(); tri.setAttribute("position", new T.BufferAttribute(new Float32Array([-1, -1, 0, 3, -1, 0, -1, 3, 0]), 3)); tri.setAttribute("uv", new T.BufferAttribute(new Float32Array([0, 0, 2, 0, 0, 2]), 2));
  const quad = new T.Mesh(tri); quad.frustumCulled = false; const flat = new T.Scene(); flat.add(quad); const oc = new T.Camera(), vs = "varying vec2 u; void main() { u = uv; gl_Position = vec4( position.xy, 0.0, 1.0 ); }";
  const mixM = new T.ShaderMaterial({ depthTest: false, depthWrite: false, toneMapped: false, blending: T.NoBlending, uniforms: { a: { value: null }, b: { value: null }, k: { value: 1 } }, vertexShader: vs, fragmentShader: "uniform sampler2D a, b; uniform float k; varying vec2 u; void main() { gl_FragColor = mix( texture2D( a, u ), min( texture2D( b, u ), vec4( 12.0 ) ), k ); }" });
  // crisp: 0, or how much of the half pixel that adding up shifted frames costs is taken back (the label maker's prints). A little of what's too bright spills over, as in an eye or a lens; then the tone curve
  const outM = new T.ShaderMaterial({ depthTest: false, depthWrite: false, blending: T.NoBlending, uniforms: { a: { value: null }, px: { value: new T.Vector2() }, crisp: { value: 0 } }, vertexShader: vs, fragmentShader: `uniform sampler2D a; uniform vec2 px; uniform float crisp; varying vec2 u;
vec4 near( vec2 o ) { return min( texture2D( a, u + o / vec2( textureSize( a, 0 ) ) ), vec4( 1.2 ) ); }
void main() { vec4 c = min( texture2D( a, u ), vec4( 12.0 ) ); if ( crisp > 0.0 ) { vec4 m = ( near( vec2( 1.0, 0.0 ) ) + near( vec2( -1.0, 0.0 ) ) + near( vec2( 0.0, 1.0 ) ) + near( vec2( 0.0, -1.0 ) ) ) * .25; if ( m.a > .995 ) c.rgb = max( c.rgb + clamp( ( min( c.rgb, vec3( 1.2 ) ) - m.rgb ) * crisp, -.12, .12 ), vec3( 0.0 ) ); } vec3 g = vec3( 0.0 ); for ( int i = 0; i < 20; i ++ ) { float t = float( i ) * 2.39996, r = sqrt( ( float( i ) + .5 ) / 20.0 ); g += max( min( texture2D( a, u + vec2( cos( t ), sin( t ) ) * r * r * px ).rgb, vec3( 6.0 ) ) - 1.1, 0.0 ); } c.rgb += g * c.a * .008; float w = max( c.a, 1e-4 ); gl_FragColor = vec4( c.rgb / w, c.a );
#include <tonemapping_fragment>
#include <colorspace_fragment>
float n = fract( 52.9829189 * fract( dot( gl_FragCoord.xy, vec2( 0.06711056, 0.00583715 ) ) ) ) - 0.5; gl_FragColor = vec4( ( gl_FragColor.rgb + n / 255.0 ) * c.a, c.a ); }` });
  const pass = (m, to) => { quad.material = m; R.setRenderTarget(to); R.render(flat, oc); };

  const N = 32; let W = 4, H = 4, shot = 0, awake = true, last = 0, frame = null, fly = null, radius = 62; const center = V3(0, 3, 0), busy = new Set(), hooks = [], after = [], main = V3(-.5, .8, .3);
  const halton = (i, b) => { let f = 1, r = 0; while (i > 0) { f /= b; r += f * (i % b); i = i / b | 0; } return r; }, view = (x, y) => cam.setViewOffset(W, H, x, y, W, H);
  function size() { const b = canvas.parentElement.getBoundingClientRect(); W = Math.max(2, Math.round(b.width)); H = Math.max(2, Math.round(b.height)); const p = Math.min(devicePixelRatio || 1, outM.uniforms.crisp.value ? Math.min(2, Math.max(1.5, Math.sqrt(6e6 / W / H))) : W * H > 9e5 ? 1.5 : 2); R.setPixelRatio(p); R.setSize(W, H, false); const w = Math.round(W * p), h = Math.round(H * p); [one, ...sum].forEach(s => s.setSize(w, h)); outM.uniforms.px.value.set(14 * p / w, 14 * p / h); cam.aspect = W / H; view(0, 0); if (frame) place(frame, true); wake(); }
  /** the main light of the room: where it is, its colour and how much of all the light on the table comes from it. It only makes the shadows: the room itself already shines */
  function light(o) { main.set(...o.dir).normalize(); key.color.setRGB(...o.col.map(v => Math.max(0, v))); key.intensity = o.share * Math.PI; uL.value.set(-main.x, main.z, main.y, o.share); uL.value.x *= -1; uL.value.y *= -1; wake(); }
  function aim() { key.position.copy(main).multiplyScalar(radius * 3).add(center); key.target.position.copy(center); key.target.updateMatrixWorld(); const c = key.shadow.camera; if (c.right !== radius) { c.left = c.bottom = -radius; c.right = c.top = radius; c.near = radius; c.far = radius * 5; c.updateProjectionMatrix(); } }
  function draw(now) {
    const dt = Math.min(.1, (now - last) / 1000 || .016); last = now; let moving = busy.size > 0;
    if (fly) { fly.u = Math.min(1, fly.u + dt / fly.t); const k = fly.u < .5 ? 4 * fly.u ** 3 : 1 - (2 - 2 * fly.u) ** 3 / 2; along(fly, k); if (fly.u >= 1) fly = null; moving = true; }
    for (const h of hooks) if (h(dt, now)) moving = true; if (!fly && ctl.update()) moving = true; if (moving) shot = 0;
    aim(); if (shot) view(halton(shot, 2) - .5, halton(shot, 3) - .5); R.toneMapping = T.NoToneMapping; R.shadowMap.autoUpdate = !shot; R.setRenderTarget(one); R.clear(); R.render(scene, cam); if (shot) view(0, 0);
    mixM.uniforms.a.value = shot ? sum[0].texture : one.texture; mixM.uniforms.b.value = one.texture; mixM.uniforms.k.value = 1 / (shot + 1); pass(mixM, sum[1]); sum.reverse();
    R.toneMapping = T.NeutralToneMapping; R.toneMappingExposure = .86; outM.uniforms.a.value = sum[0].texture; pass(outM, null); if (!shot) for (const f of after) f();
    if (!moving && ++shot > N) { awake = false; document.documentElement.dataset.still = "1"; }
  }
  function loop(t) { if (!awake) return; requestAnimationFrame(loop); if (document.hidden) return; draw(t); }
  function wake() { shot = 0; delete document.documentElement.dataset.still; if (!awake) { awake = true; last = performance.now(); requestAnimationFrame(loop); } }
  ctl.addEventListener("start", () => { fly = null; frame = null; wake(); }); ctl.addEventListener("change", () => { if (!fly) wake(); }); document.addEventListener("visibilitychange", wake); canvas.addEventListener("webglcontextlost", e => { e.preventDefault(); document.body.classList.add("no3d"); });

  /* ---- camera. at: what to look at, in the card's frame; dir: from where; rx, ry: how much around it to show */
  const w3 = p => V3(p[0], p[2], -p[1]);
  function along(f, k) { const { a, b } = f, m = (x, y) => x + (y - x) * k, p = new T.Spherical(Math.exp(m(Math.log(a.s.radius), Math.log(b.s.radius))), m(a.s.phi, b.s.phi), m(a.s.theta, b.s.theta)); ctl.target.lerpVectors(a.t, b.t, k); cam.position.setFromSpherical(p).add(ctl.target); cam.lookAt(ctl.target); }
  function goal(v) { const f = Math.tan(cam.fov * Math.PI / 360), s = new T.Spherical().setFromVector3(w3(v.dir).normalize().multiplyScalar(Math.max(v.ry / f, v.rx / f / cam.aspect))); s.makeSafe(); return { t: w3(v.at), s }; }
  function place(v, now, t = 1.1) { frame = v; const b = goal(v), a = { t: ctl.target.clone(), s: new T.Spherical().setFromVector3(cam.position.clone().sub(ctl.target)) }; while (b.s.theta - a.s.theta > Math.PI) b.s.theta -= 2 * Math.PI; while (b.s.theta - a.s.theta < -Math.PI) b.s.theta += 2 * Math.PI; if (now || still.matches) { fly = null; along({ a: b, b }, 1); ctl.update(); } else fly = { a, b, u: 0, t }; wake(); }
  const ray = new T.Raycaster(), ndc = new T.Vector2(), pick = (ev, list) => { const b = canvas.getBoundingClientRect(); ndc.set((ev.clientX - b.left) / b.width * 2 - 1, 1 - (ev.clientY - b.top) / b.height * 2); ray.setFromCamera(ndc, cam); return ray.intersectObjects(list, false)[0]; };
  const toScreen = p => { const v = w3([p.x, p.y, p.z]).project(cam); return [(v.x * .5 + .5) * W, (.5 - v.y * .5) * H, v.z]; };
  new ResizeObserver(size).observe(canvas.parentElement);
  return { R, scene, cam, ctl, root, canvas, light, place, wake, pick, toScreen, busy, hooks, after, still, pm, uC, uH, draw, crisp(k) { outM.uniforms.crisp.value = k; size(); }, start() { size(); last = performance.now(); requestAnimationFrame(loop); }, bounds(c, r) { center.copy(w3(c)); radius = r; wake(); }, get flying() { return !!fly; } };
})();
/* What can be set: the finishes, their patterns, the settings, and the layers of every side. The page (page.js), the painter (bake.js) and the tests all read it from here.
   A look is { side: { layer: { f: "cosmos", size: 5, seed: 12, … } } }: only what differs from the finish's own settings is kept, and a layer that isn't there is plain satin (or, for the extra layers, off) */
"use strict";
/* ---- patterns. size: [normal, least, most] in mm. fill: how many, vary: how random, line: gaps, depth: how deep, all as the normal value; without one, that setting does nothing there */
const PATTERNS = {
  none: { n: "None", size: [14, 4, 40], vary: 0, turn: 1 },
  cosmos: { n: "Cosmos", w: "the largest circle", shape: ["Rings", "Plain circles"], size: [6.8, 1.5, 16], fill: 50, vary: 60, depth: 0, turn: 1 },
  stars: { n: "Stars", w: "the largest star", shape: ["5 points", "4 points", "6 points", "8 points"], size: [6, 1.5, 16], fill: 50, vary: 60, depth: 0, turn: 1 },
  ice: { n: "Cracked ice", w: "one piece", shape: ["Shards", "Crystals"], size: [4.2, 1, 14], vary: 80, line: [.06, 0, .5], depth: 0, turn: 1 },
  tiles: { n: "Tiles", w: "one tile", shape: ["Diamonds", "Squares", "Hexagons", "Triangles", "Dots"], size: [2, .6, 9], vary: 30, line: [.04, 0, .4], depth: 0, turn: 1 },
  beams: { n: "Beams", w: "one beam", shape: ["Straight", "From the middle", "Rings"], size: [1.2, .3, 7], fill: 60, vary: 80, turn: 1 },
  waves: { n: "Waves", w: "one wave", shape: ["Waves", "Marble"], size: [5, 1.2, 18], vary: 35, turn: 1 },
  logos: { n: "Logos", w: "one logo", shape: ["Bolt", "Platform"], size: [6, 2, 18], fill: 60, vary: 0, depth: 0, turn: 1 },
  flakes: { n: "Flakes", w: "one flake", size: [.19, .12, 2.5], fill: 78, vary: 100, depth: 55 },
  ridges: { n: "Fine lines", w: "one line", shape: ["Flowing", "Around the figures", "Rings", "Straight", "Crossed"], size: [.45, .3, 2.5], vary: 50, depth: 45, turn: 1 },
  weave: { n: "Weave", w: "one thread", shape: ["Linen", "Ribs"], size: [.56, .35, 2.5], vary: 50, depth: 45, turn: 1 },
  brush: { n: "Brushed", w: "one tile of scratches", shape: ["Straight", "Turned"], size: [30, 10, 90], depth: 50, turn: 1 },
  art: { n: "From the picture", shape: ["Light parts", "Dark parts"], cut: 38, depth: 50 } };
// [id, name, how it reflects (measured for the real metals), how it looks on a button]
const TINTS = [["silver", "Silver", "#f7f8f9", "#c9ced4"], ["gold", "Gold", "#ffe29d", "#e8b34a"], ["rose", "Rose gold", "#fcd9c8", "#e8a892"], ["copper", "Copper", "#fad1c0", "#cf7c55"], ["red", "Red", "#ff6a5e", "#e0342b"], ["blue", "Blue", "#7fb0ff", "#3f7be0"], ["green", "Green", "#7fe0a0", "#2fa35c"], ["purple", "Purple", "#c4a2ff", "#8a5be0"], ["black", "Black", "#5b5e66", "#2b2d32"]];
/* ---- settings. g: which group, d: normal value, only: paper, foil (metal and film) or all */
const SETTINGS = {
  pat: { n: "Pattern", g: 0 }, shape: { n: "Shape", g: 0, d: 0 }, size: { n: "Size", g: 0, u: "mm" }, fill: { n: "How many", g: 0, u: "%", r: [0, 100, 1] }, vary: { n: "Randomness", g: 0, u: "%", r: [0, 100, 1] }, line: { n: "Gaps", g: 0, u: "mm" }, cut: { n: "From how bright", g: 0, u: "%", r: [2, 98, 1], d: 40 }, turn: { n: "Angle", g: 0, u: "°", r: [-90, 90, 1], d: 0 }, seed: { n: "Seed", g: 0, r: [1, 999, 1], d: 1 }, depth: { n: "Relief", g: 0, u: "%", r: [0, 100, 1], d: 0 },
  tint: { n: "Foil colour", g: 1, d: "silver", foil: 1 }, foil: { n: "Metal", g: 1, u: "%", r: [0, 100, 1], d: 0, foil: 1 }, ink: { n: "Print on the foil", g: 1, u: "%", r: [0, 100, 1], d: 100, foil: 1 }, dark: { n: "Keep dark print", g: 1, u: "%", r: [0, 100, 1], d: 0, foil: 1 }, power: { n: "Rainbow", g: 1, u: "%", r: [0, 100, 1], d: 0, foil: 1 }, spread: { n: "Colour range", g: 1, u: "%", r: [0, 100, 1], d: 40, foil: 1 }, soft: { n: "Blur", g: 1, u: "%", r: [0, 100, 1], d: 33, foil: 1 },
  shine: { n: "Shine", g: 2, u: "%", r: [0, 100, 1], d: 35 }, raise: { n: "Raised edge", g: 2, u: "mm", r: [0, .3, .01], d: 0 }, grow: { n: "Bigger or smaller", g: 2, u: "mm", r: [-1, 1, .05], d: 0 },
  where: { n: "Only on", g: 3, d: 0, o: ["Everything", "Light parts", "Dark parts"] }, from: { n: "From how bright", g: 3, u: "%", r: [2, 98, 1], d: 40 },
  width: { n: "Width", g: 4, u: "mm", r: [.1, 2, .05], d: .4 }, around: { n: "Around", g: 4, d: 0, o: ["Foreground", "Title", "Both"] }, col: { n: "Colour", g: 4, d: "" }, close: { n: "How far off", g: 4, u: "%", r: [2, 60, 1], d: 16 }, inside: { n: "Look for it in", g: 4, d: 0, o: ["Everything", "Background", "Foreground"] } };
const GROUPS = ["Pattern", "Foil", "Surface", "Light and dark", "This layer"], PATSET = ["shape", "size", "fill", "vary", "line", "cut", "turn", "depth"];
/* ---- finishes: a starting point for the settings */
const film = (pat, o = {}) => ({ pat, foil: 40, power: 50, soft: 33, shine: 92, ...o }), metal = o => ({ pat: "none", foil: 66, soft: 10, shine: 96, ...o });
const LOOKS = {
  satin: { n: "Satin", o: { pat: "none", shine: 35 } }, matte: { n: "Matte", o: { pat: "none", shine: 0 } }, gloss: { n: "Glossy", o: { pat: "none", shine: 100 } }, linen: { n: "Linen", o: { pat: "weave", shine: 80 } }, spot: { n: "Spot gloss", o: { pat: "art", shine: 100 } },
  silver: { n: "Mirror silver", o: metal() }, brushed: { n: "Brushed metal", o: metal({ pat: "brush", foil: 70, soft: 26, shine: 45 }) }, gold: { n: "Gold", o: metal({ tint: "gold", foil: 70, soft: 14 }) }, stamp: { n: "Bare foil", o: metal({ tint: "gold", foil: 96, ink: 0, dark: 28, soft: 16 }) }, glitter: { n: "Glitter", o: metal({ pat: "flakes", foil: 50, soft: 48, shine: 92 }) },
  rainbow: { n: "Rainbow", o: film("none", { power: 38 }) }, cosmos: { n: "Cosmos", o: film("cosmos") }, stars: { n: "Starlight", o: film("stars") }, ice: { n: "Cracked ice", o: film("ice") }, prism: { n: "Prism tiles", o: film("tiles") }, beams: { n: "Light beams", o: film("beams") }, waves: { n: "Waves", o: film("waves") }, logos: { n: "Logos", o: film("logos") }, etched: { n: "Etched", o: film("ridges", { power: 34, soft: 24, shine: 84 }) } };
const FAMILY = [["Paper", ["satin", "matte", "gloss", "linen", "spot"]], ["Metal", ["silver", "gold", "stamp", "brushed", "glitter"]], ["Holographic film", ["rainbow", "cosmos", "stars", "ice", "prism", "beams", "waves", "logos", "etched"]]], isFoil = f => !FAMILY[0][1].includes(f);
/* ---- layers, from the bottom up. x: an extra one, which is off until you give it a finish */
const PART = { bg: "Background", fg: "Foreground", title: "Title", logo: "Logos", badge: "Marks", frame: "Border", pics: "Screenshots", text: "Text", strip: "Bottom strip", print: "Text and marks", roo: "Bolts", edge: "Outline", col1: "One colour", col2: "Another colour" };
const LAYERS = { front: ["bg", "fg", "title", "badge", "frame", "edge", "col1", "col2"], banner: ["bg", "logo", "frame", "col1"], back: ["bg", "strip", "pics", "text", "title", "badge", "col1"], band: ["bg", "print"], side: ["bg", "title", "logo", "col1"], strip: ["bg", "roo"], bottom: ["bg", "title", "logo", "col1"] }, EXTRA = ["edge", "col1", "col2"];
const SIDENAME = { front: "Front", banner: "Platform banner", back: "Back", band: "Plate on the back", side: "Left side", strip: "Logo strip", bottom: "Bottom" };
const partName = (s, l) => s === "band" && l === "bg" ? "Plate" : s === "front" && l === "badge" ? "Rating and publisher" : s === "back" && l === "badge" ? "Bar code and rating" : (s === "side" || s === "bottom") && l === "bg" ? "Artwork" : s === "banner" && l === "logo" ? "Logo and name" : PART[l];

/* everything a layer needs, with what isn't set filled in */
const patOf = v => PATTERNS[v.pat] ? v.pat : LOOKS[v.f]?.o.pat || "none";
function whole(v) {
  v = v || { f: "satin" }; const f = LOOKS[v.f] ? v.f : "satin", pat = patOf({ ...v, f }), P = PATTERNS[pat], o = { f, pat }; for (const k in SETTINGS) if (k !== "pat") o[k] = SETTINGS[k].d;
  o.shape = 0; o.size = P.size?.[0] ?? 10; o.fill = P.fill ?? 50; o.vary = P.vary ?? 0; o.line = P.line?.[0] ?? 0; o.depth = P.depth ?? 0; if (P.cut) o.cut = P.cut; Object.assign(o, LOOKS[f].o, { pat }); for (const k in v) if (k !== "pat" && k !== "f" && v[k] !== undefined && k in SETTINGS) o[k] = v[k]; return o;
}
/* [least, most, step] of a setting for this pattern */
const range = (k, pat) => { const P = PATTERNS[pat]; if (k === "size" || k === "line") { const r = P[k]; return r ? [r[1], r[2], r[2] > 30 ? 1 : r[2] > 5 ? .1 : .01] : null; } return SETTINGS[k].r; };
/* which settings do something here, in order */
function settingsOf(v, layer) {
  const o = whole(v), P = PATTERNS[o.pat], foil = isFoil(o.f), has = { pat: 1, shape: !!P.shape, size: !!P.size && (o.pat !== "none" || (foil && o.vary > 0)), fill: P.fill !== undefined, vary: P.vary !== undefined && (o.pat !== "none" || (foil && o.power > 0)), line: !!P.line, cut: !!P.cut, turn: !!P.turn && (o.pat !== "none" || (foil && o.power > 0)), seed: !["none", "brush", "art"].includes(o.pat) && !(o.pat === "logos" && !foil && !o.vary) || (o.pat === "none" && o.vary > 0), depth: P.depth !== undefined, dark: foil && o.ink < 100 && !["edge", "frame"].includes(layer), power: foil && o.pat !== "brush", spread: foil && o.power > 0 && o.pat !== "brush", where: o.where > 0 || o.f !== "satin" || o.pat !== "none" || o.shine !== 35 || o.raise > 0, from: o.where > 0, raise: layer !== "bg" && !/^col/.test(layer), grow: !["bg", "edge", "col1", "col2"].includes(layer), width: layer === "edge", around: layer === "edge", col: /^col/.test(layer), close: /^col/.test(layer), inside: /^col/.test(layer) };
  return Object.keys(SETTINGS).filter(k => k in has ? has[k] : !SETTINGS[k].foil || foil);
}
const same = (a, b) => typeof a === "number" && typeof b === "number" ? Math.abs(a - b) < 1e-6 : a === b;
/* only what differs from the finish as it comes */
function lean(v) { if (!v) return v; const o = { f: v.f }, base = whole({ f: v.f }), pb = whole({ f: v.f, pat: v.pat }); if (v.pat && v.pat !== base.pat) o.pat = v.pat; for (const k in SETTINGS) if (k !== "pat" && v[k] !== undefined && !same(v[k], pb[k])) o[k] = v[k]; return o; }
const showVal = (k, x, pat, v) => k === "shape" ? PATTERNS[pat].shape?.[x] : k === "tint" ? (TINTS.find(q => q[0] === x)?.[1] || x) : SETTINGS[k].o ? SETTINGS[k].o[x] : k === "col" ? (/^\d/.test(x) ? `main colour ${+x + 1}` : x || "main colour 1") : SETTINGS[k].u ? `${+(+x).toFixed(2)}${SETTINGS[k].u === "mm" ? " mm" : SETTINGS[k].u}` : String(x);
/* a layer in words: "Cosmos (size 5 mm, seed 12)" */
function inWords(v, layer) { if (!v) return EXTRA.includes(layer) ? "Off" : "Satin"; const q = lean(v), o = whole(v), L = settingsOf(v, layer), a = []; if (q.pat) a.push(`pattern ${PATTERNS[q.pat].n.toLowerCase()}`); for (const k of L) if (k !== "pat" && (k in q || (k === "col" && !q.col))) a.push(k === "shape" || (k === "col" && !/^#/.test(o.col)) ? showVal(k, o[k], o.pat).toLowerCase() : `${SETTINGS[k].n.toLowerCase()} ${String(showVal(k, o[k], o.pat)).replace(/^[A-Z](?=[a-z])/, c => c.toLowerCase())}`); return LOOKS[o.f].n + (a.length ? ` (${a.join(", ")})` : ""); }
const tidy = look => { const o = {}; for (const s in LAYERS) for (const l of LAYERS[s]) { const v = look?.[s]?.[l]; if (v && LOOKS[v.f] && !(v.f === "satin" && !EXTRA.includes(l) && Object.keys(lean(v)).length === 1)) (o[s] = o[s] || {})[l] = lean(v); } return o; };

/* ---- ready-made looks. every(): the same on some layers of every side */
const put_ = (o, sides, layers, v) => { for (const s of sides) for (const l of layers) if (LAYERS[s].includes(l)) (o[s] = o[s] || {})[l] = { ...v }; return o; }, ALL = Object.keys(LAYERS), look = (...a) => a.reduce((o, [s, l, v]) => put_(o, [].concat(s === "all" ? ALL : s), [].concat(l), v), {});
const READY = {
  classic: look(["all", ["bg", "fg", "badge", "text", "pics", "strip"], { f: "satin" }], ["front", "bg", { f: "cosmos" }], ["front", "title", { f: "gloss", raise: .06 }], ["front", "frame", { f: "silver", ink: 60 }], ["banner", ["logo", "frame"], { f: "silver" }]),
  reverse: look([["front", "banner"], "frame", { f: "rainbow", ink: 0, foil: 85, power: 70 }], [["banner"], "logo", { f: "gloss" }], [["banner", "strip", "bottom", "side"], "bg", { f: "logos", size: 3.4, fill: 72, foil: 55, power: 75 }], ["back", ["bg", "strip"], { f: "logos", size: 6, foil: 30, power: 28 }], ["front", ["fg", "title"], { f: "gloss" }]),
  varnish: look(["all", ["bg", "strip", "frame", "text", "badge"], { f: "matte" }], ["front", "fg", { f: "gloss", raise: .14 }], ["all", "title", { f: "gloss", raise: .1 }], ["all", ["logo", "roo"], { f: "gloss", raise: .06 }], ["back", "pics", { f: "gloss", raise: .06 }]),
  stamped: look(["all", ["bg", "strip", "text", "pics"], { f: "matte" }], ["front", "fg", { f: "satin" }], ["all", ["title", "roo"], { f: "stamp", raise: .05 }], ["banner", "logo", { f: "stamp", raise: .05 }], [["side", "bottom"], "logo", { f: "matte" }], [["front", "banner"], "frame", { f: "stamp" }], ["front", "edge", { f: "stamp", width: .35 }], ["back", "badge", { f: "matte" }], ["band", "bg", { f: "stamp", pat: "brush", ink: 35 }]),
  textured: look(["front", "bg", { f: "etched", shape: 1, size: .4, vary: 12, depth: 35 }], ["front", "fg", { f: "etched", size: .4, power: 20, depth: 25 }], ["front", "title", { f: "gold", raise: .08 }], ["front", "frame", { f: "gold", ink: 20 }], ["banner", "bg", { f: "etched", shape: 3 }], ["banner", ["logo", "frame"], { f: "gold" }], [["side", "bottom"], "bg", { f: "etched", shape: 3 }], [["side", "bottom"], "title", { f: "gold" }]),
  burst: look(["front", "bg", { f: "beams", shape: 1, size: 2.4 }], ["front", "fg", { f: "satin", raise: .12 }], ["front", "title", { f: "silver", raise: .08 }], ["front", "frame", { f: "silver", ink: 30 }], ["banner", "bg", { f: "beams", size: 1 }], [["side", "bottom"], "bg", { f: "beams", size: 1 }], ["banner", "logo", { f: "gloss", raise: .05 }]),
  frozen: look(["front", "bg", { f: "ice", size: 5.5, depth: 25 }], ["front", "fg", { f: "gloss" }], ["front", "edge", { f: "silver", ink: 0, width: .25 }], ["front", "frame", { f: "silver", ink: 0 }], [["banner", "side", "bottom"], "bg", { f: "ice", size: 2.6 }], ["back", "strip", { f: "ice", size: 3 }], ["strip", "roo", { f: "silver", ink: 0 }]),
  onecolour: look(["all", ["bg", "fg", "title", "logo", "badge", "text", "strip", "frame", "pics", "roo"], { f: "matte" }], ["front", "col1", { f: "rainbow", foil: 70, power: 60, col: "0", close: 20 }], [["side", "bottom"], "col1", { f: "rainbow", foil: 70, power: 60, col: "0", close: 20 }]),
  honeycomb: look(["front", "bg", { f: "prism", shape: 2, size: 4, depth: 20 }], ["front", "fg", { f: "gloss", raise: .08 }], ["front", "frame", { f: "stamp", tint: "black" }], [["banner", "side", "bottom"], "bg", { f: "prism", shape: 2, size: 1.8 }], ["back", "strip", { f: "prism", shape: 2, size: 2.4 }], ["all", ["title", "logo"], { f: "gloss", raise: .06 }]),
  quiet: look(["all", ["title", "logo"], { f: "silver" }], ["front", "frame", { f: "silver", ink: 0, soft: 26 }], ["banner", "frame", { f: "silver" }], ["strip", "roo", { f: "silver", ink: 0, soft: 26 }], ["band", "bg", { f: "brushed" }]) };
if (typeof module !== "undefined") module.exports = { PATTERNS, SETTINGS, LOOKS, FAMILY, LAYERS, EXTRA, TINTS, READY, SIDENAME, whole, range, settingsOf, lean, inWords, tidy, partName, patOf, isFoil };
/* Paints the surface of a label, layer by layer, into four small maps that finish.js lights:
     A  red, green: which way the grooves of the film run (as a double angle, times how strong they are); blue: how strong; alpha: how much metal
     B  red, green: how the surface leans; blue: that squared, so what's lost when it gets small comes back as roughness; alpha: roughness
     C  red, green, blue: the foil's colour (its root); alpha: the clear layer on top (0: none, then from glossy to dull)
     D  red: how far apart the grooves are; green: brushed, so light smears across the scratches; blue: how much of the print covers the foil; alpha: the clear layer follows the relief
   Every pattern is worked out from its settings, in mm, with the seed as the only chance in it. So the same settings always give the same card.
   Bake(THREE, renderer, brushed) -> { ppm, side(data, mm), target(), paint(target, job), distance } */
"use strict";
const Bake = (T, R, tile) => {
  const PPM = window.PPM || (matchMedia("(pointer:coarse)").matches || (navigator.deviceMemory || 8) < 4 ? 18 : 28), FAR = .25;
  const VERT = "out vec2 u; void main() { u = uv; gl_Position = vec4( position.xy, 0., 1. ); }";
  const HEAD = `precision highp float; precision highp int; precision highp sampler2D;
in vec2 u; layout( location = 0 ) out vec4 oA; layout( location = 1 ) out vec4 oB; layout( location = 2 ) out vec4 oC; layout( location = 3 ) out vec4 oD;
uniform sampler2D uArt, uM0, uM1, uDist, uFar, uTile, uMark; uniform vec2 uMM, uMid; uniform uint uSeed; uniform float uSize, uFill, uVary, uLine, uDepth, uCut, uTurn, uTm;
uniform int uShape, uPart, uKind, uWhere, uInside, uFg, uTitle, uHide; uniform float uFoil, uInk, uPower, uSpread, uSoft, uShine, uRaise, uGrow, uFrom, uWidth, uClose, uSpot, uDark; uniform vec3 uTint, uCol;
const float PI = 3.14159265; float ang = 0., e = 1., rg = 0., own = 1., smear = 0., keep = 1.; vec2 tl = vec2( 0. );
uvec4 mixed( uvec4 v ) { v = v * 1664525u + 1013904223u; v.x += v.y * v.w; v.y += v.z * v.x; v.z += v.x * v.y; v.w += v.y * v.z; v ^= v >> 16u; v.x += v.y * v.w; v.y += v.z * v.x; v.z += v.x * v.y; v.w += v.y * v.z; return v; }
vec4 rnd( vec2 c, float k ) { return vec4( mixed( uvec4( uint( int( c.x ) + 32768 ), uint( int( c.y ) + 32768 ), uint( int( k ) + 7 ), uSeed ) ) ) / 4294967295.; }
float vn( vec2 p, float k ) { vec2 i = floor( p ), f = fract( p ); f = f * f * f * ( f * ( f * 6. - 15. ) + 10. ); return mix( mix( rnd( i, k ).x, rnd( i + vec2( 1, 0 ), k ).x, f.x ), mix( rnd( i + vec2( 0, 1 ), k ).x, rnd( i + vec2( 1, 1 ), k ).x, f.x ), f.y ) * 2. - 1.; }
float fb( vec2 p, float k ) { return ( vn( p, k ) + .5 * vn( p * 2.03 + 7.3, k + 1. ) + .25 * vn( p * 4.1 + 3.1, k + 2. ) ) / 1.2; }
mat2 rot( float a ) { float c = cos( a ), s = sin( a ); return mat2( c, s, - s, c ); }
float cr( vec2 a, vec2 b ) { return a.x * b.y - a.y * b.x; }
float at( vec2 v ) { return atan( v.y, v.x + step( abs( v.x ) + abs( v.y ), 0. ) ); }
vec2 gauss( vec2 h ) { return sqrt( - 2. * log( max( h.x, 1e-4 ) ) ) * vec2( cos( 6.2831853 * h.y ), sin( 6.2831853 * h.y ) ); }
float part( int k, vec2 q ) { vec3 v = k < 3 ? texture( uM0, q ).rgb : texture( uM1, q ).rgb; int c = k % 3; return ( ( c == 0 ? v.r : c == 1 ? v.g : v.b ) * 255. - 128. ) / 127. * ${FAR}; }
vec3 lab( vec3 c ) { vec3 m = pow( max( mat3( .4122214708, .2119034982, .0883024619, .5363325363, .6806995451, .2817188376, .0514459929, .1073969566, .6299787005 ) * c, 0. ), vec3( 1. / 3. ) ); return mat3( .2104542553, 1.9779984951, .0259040371, .7936177850, - 2.4285922050, .7827717662, - .0040720468, .4505937099, - .8086757660 ) * m; }
float luma( vec2 q, float b ) { return pow( max( dot( texture( uArt, q, b ).rgb, vec3( .2126, .7152, .0722 ) ), 0. ), .4545 ); }`;
  /* q: the spot in mm, turned by the angle; p: the same, not turned, from the middle of the figures */
  const P = {
    none: `void pattern( vec2 q, vec2 p ) { ang = .345 + 1.9 * uVary * fb( q / uSize, 1. ); }`,
    cosmos: `void pattern( vec2 q, vec2 p ) { float S = uSize * .5; ang = 1.5 * fb( q / ( S * 5. ), 1. ); float cl = clamp( .5 + .6 * fb( q / ( S * 1.8 ), 5. ), 0., 1. ); e = .16 + .34 * cl * cl;
float Rs[ 5 ] = float[ 5 ]( 1., .62, .37, .18, .095 ), C[ 5 ] = float[ 5 ]( 2.95, 3.2, 3.4, 3.6, 4.4 ), O[ 5 ] = float[ 5 ]( .45, .45, .5, .5, .42 );
for ( int i = 4; i >= 0; i -- ) { float r = S * pow( Rs[ i ], .25 + 1.25 * uVary ), cell = r * C[ i ], t0 = float( i ) * 1.13; vec2 g = rot( t0 ) * q / cell + float( i ) * 11.37, id = floor( g ); vec4 h = rnd( id, 10. + float( i ) ), k = rnd( id, 20. + float( i ) ); if ( h.x > O[ i ] * uFill * 2. * ( i == 0 ? 1. : smoothstep( 0., .25, uVary ) ) ) continue;
float rr = min( r * mix( 1., mix( .8, 1.25, h.y ), min( 1., uVary * 1.6 ) ), cell * .47 ); vec2 d = ( fract( g ) - .5 ) * cell - ( k.xy - .5 ) * ( cell - 2.05 * rr ); float l = length( d ) / rr; if ( l > 1. ) continue; bool big = rr > S * .24; float t = at( d ) - t0, a = big ? h.z < .72 ? t : h.z < .86 ? t + PI * .5 : h.w * PI : k.z * PI + .25 * d.x / rr, f = 1.;
if ( rr > S * .3 && uShape == 0 ) { float w = cos( l * PI * ( 2. + floor( h.w * 3.99 ) ) ); f = .55 + .45 * w * w; } if ( big ) f = l > .90 ? 1. : l > .82 ? .15 : f; ang = a; e = f * mix( .75, 1., k.w ); tl = ( d * rot( t0 ) ) / rr * .16 * ( big ? 1. : 1.6 ); } }`,
    stars: `void pattern( vec2 q, vec2 p ) { float S = uSize * .5, n = uShape == 0 ? 5. : uShape == 1 ? 4. : uShape == 2 ? 6. : 8., inn = uShape == 0 ? .42 : uShape == 1 ? .27 : uShape == 2 ? .52 : .56, sn = sin( PI / n ), cs = cos( PI / n ); ang = .62 + .3 * fb( q / ( S * 4. ), 1. ); e = .20;
float Rs[ 4 ] = float[ 4 ]( 1., .57, .32, .167 ), C[ 4 ] = float[ 4 ]( 2.8, 2.9, 3.1, 3.4 ), O[ 4 ] = float[ 4 ]( .5, .5, .52, .5 );
for ( int i = 3; i >= 0; i -- ) { float r = S * pow( Rs[ i ], .25 + 1.25 * uVary ), cell = r * C[ i ], t0 = float( i ) * 1.13; vec2 g = rot( t0 ) * q / cell + float( i ) * 11.37, id = floor( g ); vec4 h = rnd( id, 10. + float( i ) ), k = rnd( id, 20. + float( i ) ); if ( h.x > O[ i ] * uFill * 2. * ( i == 0 ? 1. : smoothstep( 0., .25, uVary ) ) ) continue;
float rr = min( r * mix( 1., mix( .8, 1.25, h.y ), min( 1., uVary * 1.6 ) ), cell * .47 ); vec2 d = ( fract( g ) - .5 ) * cell - ( k.xy - .5 ) * ( cell - 2.05 * rr ); float l = length( d ); if ( l > rr ) continue; float t1 = h.w * 6.2831853, t = at( d ) - t1, m = mod( t, 2. * PI / n ); m = min( m, 2. * PI / n - m ); float edge = rr * inn * sn / ( sin( m ) * ( 1. - inn * cs ) + inn * sn * cos( m ) ); if ( l > edge ) continue;
float w = floor( mod( t, 2. * PI ) / ( PI / n ) ); ang = t1 - t0 + ( w + .5 ) * PI / n + PI * .5 * mod( w, 2. ); e = l > edge * .93 ? .1 : mix( .7, 1., k.z ); float a = t1 - t0 + ( w + .5 + ( mod( w, 2. ) - .5 ) * .9 ) * PI / n; tl = vec2( cos( a ), sin( a ) ) * .13; } }`,
    ice: `void pattern( vec2 q, vec2 p ) { vec2 g = q / uSize, id = floor( g ); float best = - 9.; vec4 h = vec4( 0. );
if ( uShape == 0 ) { vec2 V[ 16 ]; for ( int j = 0; j < 4; j ++ ) for ( int i = 0; i < 4; i ++ ) { vec2 c = id + vec2( i - 1, j - 1 ); V[ j * 4 + i ] = c + ( rnd( c, 3. ).xy - .5 ) * uVary * .92; }
for ( int j = 0; j < 3; j ++ ) for ( int i = 0; i < 3; i ++ ) { vec2 A = V[ j * 4 + i ], B = V[ j * 4 + i + 1 ], C = V[ j * 4 + i + 5 ], D = V[ j * 4 + i + 4 ], c = id + vec2( i, j ); vec4 k = rnd( c, 4. ); bool ac = k.x < .5, okA = cr( B - A, C - A ) > 0. && cr( C - A, D - A ) > 0.; if ( ac && ! okA ) ac = false; else if ( ! ac && ! ( cr( B - A, D - A ) > 0. && cr( C - B, D - B ) > 0. ) ) ac = true;
for ( int t = 0; t < 2; t ++ ) { vec2 X = ac || t == 0 ? A : B, Y = ac && t == 1 ? C : t == 0 ? B : C, Z = ac ? t == 0 ? C : D : D; float s = min( min( cr( Y - X, g - X ) / length( Y - X ), cr( Z - Y, g - Y ) / length( Z - Y ) ), cr( X - Z, g - Z ) / length( X - Z ) ); if ( s > best ) { best = s; h = rnd( c, 5. + float( t ) ); } } } }
else { vec2 near; float d0 = 9.; for ( int j = - 1; j < 2; j ++ ) for ( int i = - 1; i < 2; i ++ ) { vec2 c = id + vec2( i, j ), v = c + .5 + ( rnd( c, 3. ).xy - .5 ) * uVary - g; if ( dot( v, v ) < d0 ) { d0 = dot( v, v ); near = v; h = rnd( c, 5. ); } } best = 9.; for ( int j = - 2; j < 3; j ++ ) for ( int i = - 2; i < 3; i ++ ) { vec2 c = id + vec2( i, j ), v = c + .5 + ( rnd( c, 3. ).xy - .5 ) * uVary - g, w = v - near; if ( dot( w, w ) > 1e-5 ) best = min( best, dot( .5 * ( v + near ), normalize( w ) ) ); } }
ang = h.x * PI + .3 * fb( q / ( uSize * 3. ), 1. ); e = pow( mix( .35, 1., h.y ), .8 ); tl = ( h.zw - .5 ) * .34; if ( best * uSize < uLine * .5 ) { e = 0.; tl = vec2( 0. ); rg = .3; } }`,
    tiles: `void pattern( vec2 q, vec2 p ) { vec2 g = ( uShape == 1 ? rot( PI * .25 ) : mat2( 1. ) ) * q / uSize, id, v; float d, a, turn = uShape == 1 ? - PI * .25 : 0.; vec4 h;
if ( uShape < 2 ) { id = floor( g ); v = g - id - .5; h = rnd( id, 3. ); bool x = abs( v.x ) > abs( v.y ); a = x ? v.x > 0. ? 0. : PI : v.y > 0. ? PI * .5 : - PI * .5; d = min( abs( abs( v.x ) - abs( v.y ) ) * .707, .5 - max( abs( v.x ), abs( v.y ) ) ); }
else if ( uShape < 4 ) { vec2 s = vec2( 1., 1.7320508 ), A = mod( g, s ) - s * .5, B = mod( g + s * .5, s ) - s * .5; v = dot( A, A ) < dot( B, B ) ? A : B; id = floor( ( g - v ) * vec2( 2., 1.1547005 ) + .5 ); float t = at( v ), k = floor( t / ( PI / 3. ) + .5 ); a = k * PI / 3.; h = rnd( id, uShape == 3 ? 30. + mod( k + 6., 6. ) : 3. ); float x = dot( v, vec2( cos( a ), sin( a ) ) ), y = abs( dot( v, vec2( - sin( a ), cos( a ) ) ) ); d = min( .5 - x, x * .5 - y * .8660254 ); if ( uShape == 3 ) a = h.z * 6.2831853 * uVary + a; }
else { float row = floor( g.y / .8660254 ); id = vec2( floor( g.x + .5 * mod( row, 2. ) ), row ); v = vec2( fract( g.x + .5 * mod( row, 2. ) ), fract( g.y / .8660254 ) * .8660254 + .0669873 ) - .5; h = rnd( id, 3. ); d = .45 - length( v ); a = at( v ); if ( d < 0. ) { ang = .5; e = .12; return; } }
ang = a + turn + ( h.x - .5 ) * 1.6 * uVary; e = uSpot > .5 ? h.y < uVary ? .2 : 1. : .55 + .45 * h.y; tl = vec2( cos( a + turn ), sin( a + turn ) ) * .17 * ( uShape == 4 ? length( v ) * 2.2 : 1. ); if ( d * uSize < uLine * .5 ) { e = .06; tl = vec2( 0. ); rg = .3; } }`,
    beams: `void pattern( vec2 q, vec2 p ) { float w = uSize * .5, x = q.x / w, a0 = 0., n = 0., y = q.y; if ( uShape == 1 ) { n = max( 8., floor( 2. * PI * 11. / uSize + .5 ) ); x = ( at( p ) - uTurn ) / ( 2. * PI ) * n; a0 = at( p ) + PI * .5 - uTurn; y = length( p ); } else if ( uShape == 2 ) { x = length( p ) / w; a0 = at( p ) - uTurn; y = a0 * 4.; }
float i = floor( x ), id = i, lo; for ( int k = - 1; k < 2; k ++ ) { float j = i + float( k ), m = n > 0. ? mod( j, n ) : j, b = j + ( rnd( vec2( m, 0. ), 3. ).x - .5 ) * .9 * uVary; if ( x >= b ) id = j; } if ( n > 0. ) id = mod( id, n ); vec4 h = rnd( vec2( id, 1. ), 4. );
ang = a0 + ( h.x + h.y - 1. ) * .7 * uVary; e = mix( .85, mix( .12, 1., pow( h.z, 1.3 ) ), uVary ); if ( h.w > uFill * 1.66 ) e *= .12; if ( uShape == 0 ) e *= .70 + .30 * vn( vec2( y / 6., id * 3.7 ), 7. ); e *= 1. - .5 * step( mod( id, 2. ), .5 ) * ( 1. - uVary ); rg = .0; }`,
    waves: `void pattern( vec2 q, vec2 p ) { float f = uShape == 0 ? q.y / uSize + .22 * sin( 6.2831853 * q.x / ( uSize * 3.4 ) ) + uVary * .9 * fb( q / ( uSize * 2.4 ), 1. ) : 2.6 * fb( q / ( uSize * 2.6 ), 1. ) + uVary * .8 * fb( q / uSize, 5. ); float s = sin( 6.2831853 * f ); ang = uShape == 0 ? PI * .5 + 1.0 * s : PI * f; e = uShape == 0 ? .55 + .45 * cos( 12.5663706 * f ) : .35 + .65 * sqrt( abs( sin( 9.42477796 * f ) ) ); }`,
    logos: `void pattern( vec2 q, vec2 p ) { float s = uSize * mix( 2.6, 1.04, uFill ); vec2 g = q / s + vec2( 0., .43 ); float row = floor( g.y / .86 ); vec2 id = vec2( floor( g.x + .5 * mod( row, 2. ) ), row ), v = ( vec2( fract( g.x + .5 * mod( row, 2. ) ), fract( g.y / .86 ) * .86 + .07 ) - .5 ) * s / uSize; vec4 h = rnd( id, 3. ); v = rot( ( h.x - .5 ) * 6.2831853 * uVary ) * v; float m = max( abs( v.x ), abs( v.y ) ) < .5 ? texture( uMark, v + .5 ).a : 0.;
if ( m > .5 ) { ang = .35 + ( h.y - .5 ) * 1.4 * uVary; e = 1.; } else { ang = 1.75 + .35 * fb( q / 9., 5. ); e = .30; rg = .06; } vec2 k = vec2( .012, 0. ); if ( max( abs( v.x ), abs( v.y ) ) < .48 ) tl = vec2( texture( uMark, v + .5 - k.xy ).a - texture( uMark, v + .5 + k.xy ).a, texture( uMark, v + .5 - k.yx ).a - texture( uMark, v + .5 + k.yx ).a ) * .5; }`,
    flakes: `void pattern( vec2 q, vec2 p ) { vec2 g = q / uSize, id = floor( g ); float d0 = 9.; vec4 h, k; for ( int j = - 1; j < 2; j ++ ) for ( int i = - 1; i < 2; i ++ ) { vec2 c = id + vec2( i, j ); vec4 a = rnd( c, 3. ); vec2 v = c + .5 + ( a.xy - .5 ) * uVary - g; if ( dot( v, v ) < d0 ) { d0 = dot( v, v ); h = a; k = rnd( c, 4. ); } } tl = clamp( gauss( vec2( h.z, h.w ) ), - 2.2, 2.2 ) * .44; if ( k.x > uFill ) tl *= .1; ang = k.y * PI; e = .45 + .55 * k.z; own = 0.; }`,
    ridges: `float lines_( vec2 q, vec2 p ) { float w = 2. * PI / uSize; if ( uShape == 1 ) { vec2 m = ( p + uMid ) / uMM + .5; return cos( w * ( texture( uFar, m ).r + uVary * 1.6 * fb( q / 7., 1. ) ) ); } if ( uShape == 2 ) return cos( w * ( length( p ) + uVary * 1.6 * fb( q / 7., 1. ) ) ); if ( uShape == 3 ) return cos( w * ( q.y + uVary * .5 * fb( q / 8., 1. ) ) ); if ( uShape == 4 ) return max( cos( w * ( q.y * .707 + q.x * .707 ) ), cos( w * ( q.y * .707 - q.x * .707 ) ) ) * 1.; return cos( w * ( q.y + uVary * 9. * fb( q / 15., 1. ) ) ); }
void pattern( vec2 q, vec2 p ) { float t = uSize * .06, a = lines_( q, p ); tl = vec2( lines_( q - vec2( t, 0. ), p - rot( uTurn ) * vec2( t, 0. ) ) - lines_( q + vec2( t, 0. ), p + rot( uTurn ) * vec2( t, 0. ) ), lines_( q - vec2( 0., t ), p - rot( uTurn ) * vec2( 0., t ) ) - lines_( q + vec2( 0., t ), p + rot( uTurn ) * vec2( 0., t ) ) ) * .5 / .3769911 * .17; ang = .6435 + .25 * a; e = .82 + .18 * a; }`,
    weave: `float cloth( vec2 q ) { vec2 g = q / uSize + vec2( vn( q * vec2( .25, 1.1 ), 1. ), vn( q * vec2( 1.1, .25 ), 2. ) ) * .12 * uVary, i = floor( g ), f = g - i - .5; float o = uShape == 1 ? 0. : mod( i.x + i.y, 2. ), k = 1. + ( rnd( o < .5 ? vec2( i.x, 0. ) : vec2( 1., i.y ), 3. ).x - .5 ) * .5 * uVary; vec2 a = o < .5 ? f : f.yx; return sqrt( max( 0., 1. - a.x * a.x * 4.2 ) ) * ( uShape == 1 ? 1. : pow( max( 0., cos( a.y * PI ) ), .6 ) ) * k; }
void pattern( vec2 q, vec2 p ) { float t = uSize * .045; tl = clamp( vec2( cloth( q - vec2( t, 0. ) ) - cloth( q + vec2( t, 0. ) ), cloth( q - vec2( 0., t ) ) - cloth( q + vec2( 0., t ) ) ) * .55, - .8, .8 ); ang = mod( floor( q.x / uSize ) + floor( q.y / uSize ), 2. ) < .5 ? 0. : PI * .5; e = .85; }`,
    brush: `void pattern( vec2 q, vec2 p ) { vec2 g = q, x = vec2( 1., 0. ); if ( uShape == 1 ) { float l = length( p ); x = p / max( l, 1e-3 ); g = vec2( l, at( p ) * 9. ); ang = at( p ) - uTurn; } vec3 b = texture( uTile, g / uSize + vec2( .37, .61 ) * float( uSeed ) ).xyz; vec2 s = ( b.xy * 2. - 1. ) * vec2( 1., .4 ); tl = uShape == 1 ? rot( - uTurn ) * ( x * s.x + vec2( - x.y, x.x ) * s.y ) : s; rg = .30 * b.z - .04; own = 0.; smear = .30; e = .6; }`,
    art: `void pattern( vec2 q, vec2 p ) { vec2 t = vec2( .30, 0. ) / uMM, m = ( p + uMid ) / uMM + .5; vec3 h = smoothstep( vec3( uCut - .08 ), vec3( uCut + .08 ), vec3( luma( m, 1.6 ), luma( m + t.xy, 1.6 ), luma( m + vec2( 0., .30 / uMM.y ), 1.6 ) ) ); if ( uShape == 1 ) h = 1. - h; keep = h.x; tl = rot( - uTurn ) * ( h.xx - h.yz ) * .55; }` };
  const MAIN = `
float grain() { return fract( 52.9829189 * fract( dot( gl_FragCoord.xy, vec2( .06711056, .00583715 ) ) ) ); }
void main() {
  vec2 mm = ( u - .5 ) * uMM; float d = 1., g = grain(), edge = 9.; vec2 lean = vec2( 0. );
  if ( uKind == 1 ) { d = uGrow == 0. ? part( uPart, u ) : texture( uDist, u ).r + uGrow; edge = d; }
  else if ( uKind == 2 ) { float a = uPart < 0 ? - 99. : texture( uDist, u ).r; d = min( - a, a + uWidth ); if ( uHide >= 0 && part( uHide, u ) > 0. ) d = - 1.; edge = d; }
  if ( d <= 0. ) discard;
  if ( uKind == 3 ) { for ( int i = 0; i < 6; i ++ ) if ( ( uHide >> i & 1 ) == 1 && part( i, u ) > 0. ) discard; if ( uInside == 1 && ( ( uFg >= 0 && part( uFg, u ) > 0. ) || ( uTitle >= 0 && part( uTitle, u ) > 0. ) ) ) discard; if ( uInside == 2 && ( uFg < 0 || part( uFg, u ) <= 0. ) ) discard; vec3 k = lab( texture( uArt, u, 1. ).rgb ) - lab( uCol ); if ( 1. - smoothstep( uClose * .75, uClose * 1.15, length( k * vec3( .7, 1., 1. ) ) ) <= g ) discard; }
  if ( uWhere > 0 ) { float l = smoothstep( uFrom - .10, uFrom + .10, luma( u, 1. ) ); if ( ( uWhere == 1 ? l : 1. - l ) <= g ) discard; }
  vec2 far = ( uKind == 1 || uKind == 2 ) && uRaise > 0. ? vec2( texture( uDist, u + vec2( .06, 0. ) / uMM ).r - texture( uDist, u - vec2( .06, 0. ) / uMM ).r, texture( uDist, u + vec2( 0., .06 ) / uMM ).r - texture( uDist, u - vec2( 0., .06 ) / uMM ).r ) / .12 : vec2( 0. );
  pattern( rot( - uTurn ) * mm, mm - uMid ); ang += uTurn; tl = rot( uTurn ) * tl * uDepth;
  if ( uRaise > 0. ) { float w = .22, k = clamp( edge / w, 0., 1. ); if ( uKind == 2 ) far *= sign( .5 * uWidth + texture( uDist, u ).r ) * - 1.; lean = - far * uRaise / w * 6. * k * ( 1. - k ) * .75; }
  vec2 t = clamp( tl + lean, - uTm, uTm ); float both = own > .5 ? 1. : length( lean ) > .01 ? 1. : 0.;
  float sh = uShine * keep * mix( 1., mix( .06, 1., smoothstep( .30, .72, e ) ), uSpot ), pw = uPower * 1.28 * step( smear, 0. ), st = clamp( e * pw, 0., .92 ), rough, coat = sh < .5 ? 0. : mix( .30, .012, pow( ( sh - .5 ) * 2., .7 ) ) / .5 + .035;
  if ( uFoil > 0. ) rough = mix( .06, .64, uSoft ) + max( .5 - uShine, 0. ) * ( smear > 0. ? .2 : .7 ) + ( pw < .01 ? smear > 0. ? rg : rg + ( 1. - e ) * .30 : rg * .5 ); else rough = sh < .5 ? mix( .84, .24, sh * 2. ) : .55;
  oA = vec4( vec2( cos( 2. * ang ), sin( 2. * ang ) ) * ( smear > 0. ? 1. : st ) * ( 127. / 255. ) + 128. / 255., smear > 0. ? 1. : st, uFoil );
  oB = vec4( t / uTm * ( 127. / 255. ) + 128. / 255., min( dot( t, t ) / ( 2. * uTm * uTm ), 1. ), clamp( rough, .05, 1. ) );
  oC = vec4( sqrt( uTint ), clamp( coat, 0., 1. ) ); oD = vec4( uSpread, smear, uDark > 0. ? max( uInk, 1. - smoothstep( uDark - .08, uDark + .08, luma( u, 0. ) ) ) : uInk, both );
}`;
  /* ---- one full-screen triangle */
  const tri = new T.BufferGeometry(); tri.setAttribute("position", new T.BufferAttribute(new Float32Array([-1, -1, 0, 3, -1, 0, -1, 3, 0]), 3)); tri.setAttribute("uv", new T.BufferAttribute(new Float32Array([0, 0, 2, 0, 0, 2]), 2));
  const mesh = new T.Mesh(tri), scene = new T.Scene(), cam = new T.Camera(), mats = new Map(), one = new T.DataTexture(new Uint8Array([255, 255, 255, 255]), 1, 1), zero = new T.DataTexture(new Uint8Array([0, 0, 0, 255]), 1, 1); mesh.frustumCulled = false; scene.add(mesh); one.needsUpdate = zero.needsUpdate = true;
  const mat = pat => mats.get(pat) || mats.set(pat, new T.ShaderMaterial({ glslVersion: T.GLSL3, depthTest: false, depthWrite: false, blending: T.NoBlending, toneMapped: false, vertexShader: VERT, fragmentShader: HEAD + "\n" + P[pat] + MAIN, uniforms: Object.fromEntries(["uArt", "uM0", "uM1", "uDist", "uFar", "uTile", "uMark", "uMM", "uMid", "uSeed", "uSize", "uFill", "uVary", "uLine", "uDepth", "uCut", "uTurn", "uTm", "uShape", "uPart", "uKind", "uWhere", "uInside", "uFg", "uTitle", "uHide", "uFoil", "uInk", "uPower", "uSpread", "uSoft", "uShine", "uRaise", "uGrow", "uFrom", "uWidth", "uClose", "uSpot", "uDark", "uTint", "uCol"].map(k => [k, { value: null }])) })).get(pat);
  const COL = h => new T.Color(h), tint = v => COL(TINTS.find(q => q[0] === v)?.[2] || (/^#[0-9a-f]{6}$/i.test(v) ? v : "#edf0f2"));

  /* ---- how far every spot is from the edge of a part, in mm, inside above 0. From the mask, which knows the last quarter of a mm exactly */
  function distance(px, W, H, ch, mmW) {
    const k = 2, w = Math.floor(W / k), h = Math.floor(H / k), s = mmW / w, N = w * h, val = new Float32Array(N), sx = new Float32Array(N).fill(1e6), sy = new Float32Array(N).fill(1e6), o = new Float32Array(N); let any = 0;
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { let a = 0; for (let j = 0; j < k; j++) for (let i = 0; i < k; i++) a += px[((y * k + j) * W + x * k + i) * 4 + ch]; val[y * w + x] = (a / (k * k) - 128) / 127 * FAR; }
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { const i = y * w + x, v = val[i]; if (Math.abs(v) > FAR * .93) continue; const gx = val[y * w + Math.min(w - 1, x + 1)] - val[y * w + Math.max(0, x - 1)], gy = val[Math.min(h - 1, y + 1) * w + x] - val[Math.max(0, y - 1) * w + x], l = Math.hypot(gx, gy); if (l < 1e-4) continue; sx[i] = x - gx / l * v / s; sy[i] = y - gy / l * v / s; any = 1; }
    if (!any) { o.fill(val[0] > 0 ? 60 : -60); return { d: o, w, h }; }
    const D = (i, x, y) => (sx[i] - x) ** 2 + (sy[i] - y) ** 2, near = (i, x, y, j) => { if (D(j, x, y) < D(i, x, y)) { sx[i] = sx[j]; sy[i] = sy[j]; } };
    for (let r = 0; r < 2; r++) { for (let y = 0; y < h; y++) { for (let x = 0; x < w; x++) { const i = y * w + x; if (x) near(i, x, y, i - 1); if (y) { near(i, x, y, i - w); if (x) near(i, x, y, i - w - 1); if (x < w - 1) near(i, x, y, i - w + 1); } } for (let x = w - 2; x >= 0; x--) near(y * w + x, x, y, y * w + x + 1); }
      for (let y = h - 1; y >= 0; y--) { for (let x = w - 1; x >= 0; x--) { const i = y * w + x; if (x < w - 1) near(i, x, y, i + 1); if (y < h - 1) { near(i, x, y, i + w); if (x < w - 1) near(i, x, y, i + w + 1); if (x) near(i, x, y, i + w - 1); } } for (let x = 1; x < w; x++) near(y * w + x, x, y, y * w + x - 1); } }
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { const i = y * w + x; o[i] = Math.sqrt(D(i, x, y)) * s * (val[i] > 0 ? 1 : -1); } return { d: o, w, h };
  }
  /* the layers of one side of one game: { ch, m, pal, at } from pack_layers.py -> its masks as textures, and the distances when they're needed */
  const pic = src => new Promise((ok, no) => { const i = new Image(); i.onload = () => ok(i); i.onerror = no; i.src = src; });
  async function side(L, mmW) {
    const im = await Promise.all(L.m.map(pic)), px = [], far = new Map(), tex = im.map((i, n) => { const c = document.createElement("canvas"); c.width = i.width; c.height = i.height; const x = c.getContext("2d", { willReadFrequently: true }); x.drawImage(i, 0, 0); px[n] = x.getImageData(0, 0, i.width, i.height).data; const t = new T.Texture(i); t.colorSpace = T.NoColorSpace; t.generateMipmaps = false; t.minFilter = t.magFilter = T.LinearFilter; t.needsUpdate = true; return t; });
    const dist = names => { const key = names.join("+"); if (far.has(key)) return far.get(key); const A = names.map(n => L.ch.indexOf(n)).filter(i => i >= 0).map(i => distance(px[i / 3 | 0], im[0].width, im[0].height, i % 3, mmW)); if (!A.length) return zero; const { w, h } = A[0], H = new Uint16Array(w * h); for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) H[(h - 1 - y) * w + x] = T.DataUtils.toHalfFloat(Math.max(...A.map(a => a.d[y * w + x]))); const t = new T.DataTexture(H, w, h, T.RedFormat, T.HalfFloatType); t.minFilter = t.magFilter = T.LinearFilter; t.needsUpdate = true; far.set(key, t); return t; };
    /** which layer is at this spot? x, y from 0 to 1, from the top left */
    const under = (x, y) => { let hit = "bg"; const X = Math.min(im[0].width - 1, Math.max(0, Math.floor(x * im[0].width))), Y = Math.min(im[0].height - 1, Math.max(0, Math.floor(y * im[0].height))); L.ch.forEach((n, i) => { if (px[i / 3 | 0][(Y * im[0].width + X) * 4 + i % 3] > 128) hit = n; }); return hit; };
    return { ...L, tex, dist, under, share: n => { const i = L.ch.indexOf(n); if (i < 0) return 0; let c = 0, a = px[i / 3 | 0]; for (let j = i % 3; j < a.length; j += 4) c += a[j] > 128; return c / (a.length / 4); }, free() { tex.forEach(t => t.dispose()); far.forEach(t => t !== zero && t.dispose()); } };
  }

  /* ---- paint. job: { w, h (mm), art, side, list: [{ layer, v }], mark, foil: layer to light up } */
  const target = () => { const t = new T.WebGLRenderTarget(4, 4, { count: 4, depthBuffer: false, type: T.UnsignedByteType, format: T.RGBAFormat }); t.textures.forEach(q => { q.minFilter = T.LinearMipmapLinearFilter; q.magFilter = T.LinearFilter; q.anisotropy = 8; q.colorSpace = T.NoColorSpace; }); return t; };
  function paint(t, { w, h, art, side: S, list, mark, show }) {
    const L = list.map(q => ({ ...q, o: whole(q.v) })), plain = L.length < 2 && !["raise"].some(k => L[0]?.o[k]) && L.every(q => q.o.pat === "none" && !q.o.vary && !q.o.where), W = plain ? 4 : Math.max(4, Math.round(w * PPM)), H = plain ? 4 : Math.max(4, Math.round(h * PPM)); if (t.width !== W || t.height !== H) t.setSize(W, H);
    const DEEP = { flakes: 1, weave: .55, brush: 1.05, cosmos: .27, stars: .14, ice: .25, tiles: .19, logos: .5, ridges: .19, art: .55 }, tm = Math.max(.06, ...L.map(q => q.o.depth / 100 * (DEEP[q.o.pat] || 0) + q.o.raise * 5.2)), was = R.getRenderTarget(), auto = R.autoClear, tone = R.toneMapping; R.autoClear = false; R.toneMapping = T.NoToneMapping; const ch = n => S ? S.ch.indexOf(n) : -1, bits = ns => ns.reduce((a, n) => ch(n) < 0 ? a : a | 1 << ch(n), 0);
    L.forEach(({ layer, o }, i) => {
      const m = mat(o.pat), U = m.uniforms, u = (k, v) => { U[k].value = v; }, col = /^col/.test(layer), edge = layer === "edge", names = edge ? [["fg"], ["title"], ["fg", "title"]][o.around] : [layer], need = edge || ((o.raise > 0 || o.grow !== 0) && layer !== "bg" && !col), mid = layer !== "frame" && S?.at || [0, 0];
      u("uArt", art || one); u("uM0", S?.tex[0] || zero); u("uM1", S?.tex[1] || zero); u("uDist", need && S ? S.dist(names) : zero); u("uFar", o.pat === "ridges" && o.shape === 1 && S ? S.dist(ch("fg") >= 0 ? ["fg"] : S.ch.includes("title") ? ["title"] : ["logo"]) : zero); u("uTile", tile.value); u("uMark", mark?.[o.shape] || zero); u("uMM", new T.Vector2(w, h)); u("uMid", new T.Vector2(...mid)); u("uSeed", Math.round(o.seed) >>> 0);
      u("uSize", Math.max(.05, o.size)); u("uFill", o.fill / 100); u("uVary", o.vary / 100); u("uLine", o.line); u("uDepth", o.depth / 100); u("uCut", o.cut / 100); u("uTurn", o.turn * Math.PI / 180); u("uTm", tm); u("uShape", o.shape); u("uPart", layer === "bg" || col ? -1 : edge ? ch(names[0]) : ch(layer)); u("uKind", layer === "bg" ? 0 : col ? 3 : edge ? 2 : 1); u("uWhere", o.where); u("uInside", o.inside); u("uFg", ch("fg")); u("uTitle", ch("title")); u("uHide", col ? bits(["badge", "frame"]) : edge ? ch("frame") : -1);
      const foil = isFoil(o.f), lit = show === layer; u("uFoil", lit ? .5 : foil ? Math.max(.004, o.foil / 100) : 0); u("uInk", lit ? .25 : foil ? o.ink / 100 : 1); u("uDark", foil && !lit && !edge && layer !== "frame" ? o.dark / 100 : 0); u("uPower", foil ? o.power / 100 : 0); u("uSpread", o.spread / 100); u("uSoft", o.soft / 100); u("uShine", o.shine / 100); /* a pattern of the film on paper: gloss in that shape */ u("uSpot", !foil && ["cosmos", "stars", "ice", "tiles", "beams", "waves", "logos"].includes(o.pat) ? 1 : 0); u("uRaise", layer === "bg" || col ? 0 : o.raise); u("uGrow", edge || col ? 0 : o.grow); u("uFrom", o.from / 100); u("uWidth", o.width); u("uClose", o.close / 100); u("uTint", lit ? COL("#ff2a30") : foil ? tint(o.tint) : COL("#fff")); u("uCol", COL(col ? hexOf(o.col, S?.pal) : "#fff"));
      if (!edge && !col && layer !== "bg" && ch(layer) < 0) return; if (edge && ch(names[0]) < 0) return; mesh.material = m; t.textures.forEach(q => { q.generateMipmaps = false; }); R.setRenderTarget(t); R.render(scene, cam);
    });
    // the last pass only makes the smaller copies
    t.textures.forEach(q => { q.generateMipmaps = true; }); R.setRenderTarget(t); R.render(new T.Scene(), cam); R.setRenderTarget(was); R.autoClear = auto; R.toneMapping = tone; return tm;
  }
  return { ppm: PPM, side, target, paint, distance };
};
/* a colour of a colour layer: "0" is the first of that side's main colours, or a colour of its own */
const hexOf = (c, pal) => /^#/.test(c) ? c : pal?.[+c || 0] || pal?.[0] || "#c1272d";
if (typeof module !== "undefined") module.exports = { hexOf };
/* What the surfaces look like: physically based, lit only by a photographed room (rooms.py), with scanned or baked detail (maps.py).
   Colour that changes with the angle isn't painted on. Holographic film is worked out as what it is, metal with grooves about 1.3 thousandths of a mm apart: for every wavelength the grating equation says from where in the room its light must come, and that spot of the room is looked up.
   What a label is made of, spot by spot, comes from the four maps that bake.js paints. This file only lights them, so a card with ten finishes costs the same as a card with one.
   Finish(THREE, renderer, PMREMGenerator, load) -> { room(name), label(): a material for one label, size(material, w, h, r, depth, geometry), bake, gold, plastic(colour) } */
var MAPS = {}, ROOMS = {};          // the pictures put themselves in here

const Finish = (T, R, pm, load) => {
  /* ---- pictures: loaded when first needed; until then a flat stand-in */
  const dot = (...c) => { const t = new T.DataTexture(new Uint8Array(c), 1, 1); t.needsUpdate = true; return t; }, FLAT = { n: dot(128, 128, 255, 255), w: dot(128, 128, 0, 255), d: dot(128, 128, 128, 255) }, img = src => new Promise((ok, no) => { const i = new Image(); i.onload = () => ok(i); i.onerror = no; i.src = src; });
  const maps = new Map(), map = n => maps.get(n) || maps.set(n, load(`data/map-${n}.js`).then(() => img(MAPS[n])).then(i => { const t = new T.Texture(i); delete MAPS[n]; t.wrapS = t.wrapT = T.RepeatWrapping; t.anisotropy = 8; t.colorSpace = T.NoColorSpace; if (n === "dots") t.magFilter = T.NearestFilter; t.needsUpdate = true; return t; })).get(n);
  /* ---- the room. Its picture holds colour and exponent (RGBE) one above the other */
  const env = { value: null }, rooms = new Map(), all = [], room = n => rooms.get(n) || rooms.set(n, load(`data/room-${n}.js`).then(() => img(ROOMS[n].png)).then(i => {
    const w = i.width, h = i.height / 2, c = document.createElement("canvas"); c.width = w; c.height = 2 * h; const x = c.getContext("2d", { willReadFrequently: true }); x.drawImage(i, 0, 0); const d = x.getImageData(0, 0, w, 2 * h).data, D = new Uint16Array(w * h * 4), one = T.DataUtils.toHalfFloat(1), at = w * h * 4;
    for (let y = 0; y < h; y++) for (let q = 0; q < w; q++) { const a = (y * w + q) * 4, o = ((h - 1 - y) * w + q) * 4, e = 2 ** (d[at + a] - 128) / 255; for (let k = 0; k < 3; k++) D[o + k] = T.DataUtils.toHalfFloat(Math.min(6e4, d[a + k] * e)); D[o + 3] = one; }
    const t = new T.DataTexture(D, w, h, T.RGBAFormat, T.HalfFloatType); t.mapping = T.EquirectangularReflectionMapping; t.minFilter = t.magFilter = T.LinearFilter; t.needsUpdate = true; const r = pm.fromEquirectangular(t); t.dispose(); return { tex: r.texture, ...ROOMS[n], png: 0 }; })).get(n);
  const use = async n => { const r = await room(n); for (const m of all) { m.envMap = r.tex; m.needsUpdate = m.needsUpdate || !env.value; } env.value = r.tex; return r; };

  /* ---- seven wavelengths and what colour each is, so that all of them together are white */
  const g = (x, m, a, b) => Math.exp(-.5 * ((x - m) / (x < m ? a : b)) ** 2), WL = [.42, .46, .50, .54, .58, .62, .66], COL = WL.map(l => { l *= 1000; const X = 1.056 * g(l, 599.8, 37.9, 31) + .362 * g(l, 442, 16, 26.7) - .065 * g(l, 501.1, 20.4, 26.2), Y = .821 * g(l, 568.8, 46.9, 40.5) + .286 * g(l, 530.9, 16.3, 31.1), Z = 1.217 * g(l, 437, 11.8, 36) + .681 * g(l, 459, 26, 13.8); return [3.2406 * X - 1.5372 * Y - .4986 * Z, -.9689 * X + 1.8758 * Y + .0415 * Z, .0557 * X - .204 * Y + 1.057 * Z]; });
  for (let k = 0; k < 3; k++) { const s = COL.reduce((a, c) => a + c[k], 0); COL.forEach(c => { c[k] /= s; }); } const uC = { value: COL.map((c, i) => new T.Vector4(...c, WL[i])) };

  const TOOLS = `
vec3 sky( vec3 d, float r ) { return textureCubeUV( envMap, envMapRotation * inverseTransformDirection( d, viewMatrix ), r ).rgb * envMapIntensity; }
// a baked slope. What got lost by shrinking it comes back as roughness, so nothing sparkles when it's small
vec2 slope( sampler2D t, vec2 q, float k, float a, inout float r ) { vec3 v = texture2D( t, q ).xyz * 2. - 1.; v.z = v.z * .5 + .5; v.xy *= k; float l = min( length( v ), 1. ), s = max( 1. - l - .006, 0. ) / l; r = pow( min( r * r * r * r + 2. * s * a * a, 1. ), .25 ); return a * v.xy / max( v.z, .3 ); }
// how much of the sky a wall hides: d mm away, h mm high
float wall( float d, float h ) { d = max( d, 0. ); return 1. - .5 * ( 1. - d / sqrt( d * d + h * h + 1e-6 ) ); }`;

  /* ---- a label */
  const PARS = `varying vec2 vE; varying vec3 vX, vY; uniform sampler2D uN, uW, uD, tA, tB, tC, tD; uniform float uT, uTm; uniform vec4 uB, uC[ 7 ];
vec3 fT, fB, fN, coatN; vec2 grat; float eff, haze, gap, open, coat, coatR, lines, clear_;`;
  // for film: one slice of the rainbow after the other, to both sides of the mirror image
  const LIGHT = `${TOOLS}
vec3 rainbow( vec3 V, vec3 N, float r ) { vec3 t = normalize( fT - N * dot( fT, N ) ), b = cross( N, t ); if ( dot( b, fB ) < 0. ) b = - b; vec2 v = - vec2( dot( V, t ), dot( V, b ) ); vec3 s = vec3( 0. ); for ( int i = 0; i < 7; i ++ ) { float l = uC[ i ].w / gap; for ( int k = -1; k < 2; k += 2 ) { vec2 p = v + float( k ) * l * grat; float z = 1. - dot( p, p ); if ( z > 0. ) s += uC[ i ].rgb * sky( t * p.x + b * p.y + N * sqrt( z ), r ) * smoothstep( 0., .1, z ); } } return max( s * .5, 0. ); }`;
  const SURFACE = `{ fN = normal; fT = normalize( vX - fN * dot( vX, fN ) ); fB = normalize( vY - fN * dot( vY, fN ) ); vec3 c = diffuseColor.rgb; vec4 A = texture2D( tA, vMapUv ), B = texture2D( tB, vMapUv ), C = texture2D( tC, vMapUv ), D = texture2D( tD, vMapUv );
vec3 w = texture2D( uW, vE / 45. ).xyz, dn = texture2D( uD, vE / 22. ).xyz - .5; vec2 flat_ = ( w.xy * 2. - 1. ) * .018, tilt = ( B.xy * 255. - 128. ) / 127. * uTm;
// what got lost by making the relief smaller comes back as roughness
float lost = max( B.z * 2. * uTm * uTm - dot( tilt, tilt ), 0. ), metal = A.a, rough = pow( min( pow( B.a, 4. ) + lost, 1. ), .25 );
coat = min( C.a / .03, 1. ); coatR = pow( min( pow( max( C.a - .035, 0. ) * .5 + .03 * w.z, 4. ) + lost * D.a, 1. ), .25 );
vec2 a = ( A.rg * 255. - 128. ) / 127.; float l = length( a ), t = .5 * atan( a.y, a.x + step( l, 0. ) ), film = 1. - smoothstep( .02, .12, D.g ); lines = D.g; grat = vec2( cos( t ), sin( t ) ); eff = l * film; haze = max( A.b - l, 0. ) * film; if ( haze < .012 ) haze = 0.;
float j = dn.x * .42 * film; grat = mat2( cos( j ), sin( j ), - sin( j ), cos( j ) ) * grat; gap = 1.32 * exp2( ( .4 - D.r ) * 1.4 ) * ( 1. + dn.y * .22 ); eff = clamp( eff * ( 1. + dn.z * .8 ), 0., .92 ); clear_ = ( .012 * smoothstep( 0., .1, A.b ) + .062 * A.b ) * film;
// bare paper has fibres. A clear layer or foil hides them
float fib = ( 1. - coat ) * ( 1. - min( metal * 2.5, 1. ) ); if ( fib > .02 ) tilt += slope( uN, vE / 12., .5, fib * mix( .30, 1., smoothstep( .36, .84, rough ) ), rough );
vec3 ink = metal > .002 ? mix( C.rgb * C.rgb, c * mix( vec3( 1. ), C.rgb * C.rgb, min( metal * 3., 1. ) ), D.b ) : c; vec2 tc = flat_ + ( B.xy * 255. - 128. ) / 127. * uTm * D.a;
open = wall( uB.x - vE.x, uT ) * wall( uB.x + vE.x, uT ) * wall( uB.y - vE.y, uT ) * wall( uB.y + vE.y, uT );
diffuseColor.rgb = ink; roughnessFactor = rough; metalnessFactor = metal; normal = normalize( fN + fT * ( tilt.x + flat_.x ) + fB * ( tilt.y + flat_.y ) ); coatN = normalize( fN + fT * tc.x + fB * tc.y ); }`;
  /** the room's light instead of three.js' own. The lamp that makes the shadows is part of the room already, so its share is taken off first and only what isn't in shadow comes back */
  const lit = (rad, occ, cc) => ["#include <lights_fragment_maps>", `iblIrradiance += getIBLIrradiance( geometryNormal ) * ${occ};\nradiance += ( ${rad} ) * ${occ};${cc ? "\nclearcoatRadiance += sky( reflect( - geometryViewDir, coatN ), min( material.clearcoatRoughness, 1. ) ) * " + occ + ";" : ""}`];
  const back = `#include <lights_fragment_end>
reflectedLight.directSpecular = vec3( 0. );
#if NUM_DIR_LIGHTS > 0
{ vec3 e = directionalLights[ 0 ].color * max( dot( geometryNormal, directionalLights[ 0 ].direction ), 0. ); reflectedLight.indirectDiffuse = max( reflectedLight.indirectDiffuse - e * RECIPROCAL_PI * material.diffuseContribution, reflectedLight.indirectDiffuse * .15 ); }
#endif`;
  const swap = (s, a, b) => { if (!s.includes(a)) throw new Error("three.js changed: " + a); return s.replace(a, () => b); };
  const detail = { n: { value: FLAT.n }, w: { value: FLAT.w }, d: { value: FLAT.d } }; for (const [k, n] of [["n", "paper"], ["w", "wave"], ["d", "dots"]]) map(n).then(t => { detail[k].value = t; }, () => { });
  const bake = Bake(T, R, { get value() { return goldU.uN.value; } });
  function label() {
    const u = { uT: { value: .2 }, uTm: { value: .06 }, uB: { value: new T.Vector4(22, 22, 2, 0) }, uX: { value: new T.Vector3(1, 0, 0) }, uY: { value: new T.Vector3(0, 1, 0) }, uC, uN: detail.n, uW: detail.w, uD: detail.d, tA: { value: null }, tB: { value: null }, tC: { value: null }, tD: { value: null } };
    const m = new T.MeshPhysicalMaterial({ transparent: true, clearcoat: 1, iridescence: 0, envMap: env.value, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 }), to = bake.target(); m.userData = { u, to }; ["tA", "tB", "tC", "tD"].forEach((k, i) => { u[k].value = to.textures[i]; }); all.push(m);
    m.onBeforeCompile = s => { Object.assign(s.uniforms, u); s.vertexShader = swap(swap(s.vertexShader, "#include <common>", "#include <common>\nuniform vec3 uX, uY; uniform vec4 uB; varying vec2 vE; varying vec3 vX, vY;"), "#include <begin_vertex>", "#include <begin_vertex>\nvE = ( uv * 2. - 1. ) * uB.xy; vX = ( modelViewMatrix * vec4( uX, 0. ) ).xyz; vY = ( modelViewMatrix * vec4( uY, 0. ) ).xyz;");
      let f = s.fragmentShader; f = swap(f, "#include <common>", "#include <common>\n" + PARS); f = swap(f, "#include <lights_physical_pars_fragment>", LIGHT + "\n#include <lights_physical_pars_fragment>"); f = swap(f, "#include <normal_fragment_maps>", SURFACE);
      f = swap(f, "#include <lights_physical_fragment>", `#include <lights_physical_fragment>\nmaterial.clearcoat = coat; material.clearcoatRoughness = max( coatR, .0525 );
vec3 over = vec3( 0. ), glow = sky( reflect( - normalize( vViewPosition ), normal ), material.roughness ); { vec3 V = normalize( vViewPosition );
if ( lines > 0. ) { glow = vec3( 0. ); float n = 0.; for ( int i = -4; i < 5; i ++ ) { float x = float( i ) / 4., a = exp( - x * x * 2.2 ); glow += a * sky( reflect( - V, normalize( normal + fT * x * lines ) ), material.roughness ); n += a; } glow /= n; }
if ( eff + haze > .002 ) glow = glow * ( 1. - eff - haze * .7 ) + rainbow( V, normal, material.roughness ) * eff + sky( reflect( - V, normal ), .62 ) * haze * .7; over = glow * clear_ * open; }`);
      f = swap(f, ...lit("glow", "open", 1)); f = swap(f, "#include <lights_fragment_end>", back + "\nclearcoatSpecularDirect = vec3( 0. ); reflectedLight.indirectDiffuse *= 1. - clear_; reflectedLight.indirectSpecular += over;"); s.fragmentShader = f; };
    m.customProgramCacheKey = () => "label4"; return m;
  }
  /** w, h: how big in mm. r: round corners, depth: how deep it lies. From the shape it takes which way its picture runs */
  const size = (m, w, h, r, depth, g) => { const u = m.userData.u, p = g.attributes.position, q = g.attributes.uv, n = p.count, mid = a => { let s = 0; for (let i = 0; i < n; i++) s += a(i); return s / n; }, U = mid(i => q.getX(i)), V = mid(i => q.getY(i)), way = (f, o) => { const v = new T.Vector3(); for (let i = 0; i < n; i++) { const k = f(i) - o; v.x += p.getX(i) * k; v.y += p.getY(i) * k; v.z += p.getZ(i) * k; } return v.normalize(); }; u.uB.value.set(w / 2, h / 2, r, 0); u.uT.value = depth; u.uX.value.copy(way(i => q.getX(i), U)); u.uY.value.copy(way(i => q.getY(i), V)); };
  /** paints the surface of a label. job: see bake.js */
  const paint = (m, job) => { m.userData.u.uTm.value = bake.paint(m.userData.to, job); };

  // a wall seen exactly edge-on is less than a pixel wide, but its depth is so uncertain that it can shine through what lies in front of it
  const THIN = "if ( abs( dot( normal, normalize( vViewPosition ) ) ) < .02 ) discard;\n";

  /* ---- gold. aL: where on its strip (mm from its middle) and how big that is (half), aN: a number of its own. Real gold contacts are flat, rolled round at the edge and full of hair-fine scratches. The colour is measured. uR: roughness, how much it varies, how far it smears across the scratches, how deep they are */
  const goldU = { uW: { value: FLAT.w }, uN: { value: FLAT.n }, uR: { value: new T.Vector4(.20, .12, .07, .28) } }, gold = new T.MeshStandardMaterial({ color: new T.Color(1, .765, .336), roughness: .2, metalness: 1, envMap: env.value, polygonOffset: true, polygonOffsetFactor: 0, polygonOffsetUnits: -8 }); all.push(gold);
  gold.onBeforeCompile = s => { Object.assign(s.uniforms, goldU); s.vertexShader = swap(swap(s.vertexShader, "#include <common>", "#include <common>\nattribute vec4 aL; attribute float aN; varying vec4 vL; varying vec3 vP, vX, vY; varying float vN;"), "#include <begin_vertex>", "#include <begin_vertex>\nvL = aL; vN = aN; vP = position; vX = ( modelViewMatrix * vec4( 1., 0., 0., 0. ) ).xyz; vY = ( modelViewMatrix * vec4( 0., 1., 0., 0. ) ).xyz;");
    let f = s.fragmentShader; f = swap(f, "#include <common>", "#include <common>\nvarying vec4 vL; varying vec3 vP, vX, vY; varying float vN; uniform sampler2D uW, uN; uniform vec4 uR; vec3 fT; float open;"); f = swap(f, "#include <lights_physical_pars_fragment>", TOOLS + "\n#include <lights_physical_pars_fragment>");
    f = swap(f, "#include <normal_fragment_maps>", THIN + `{ vec3 N = normal, t = normalize( vX - N * dot( vX, N ) ), b = normalize( vY - N * dot( vY, N ) ); fT = t; vec2 e = vL.zw - abs( vL.xy ), r = exp( - e / .055 ) * .55 * sign( vL.xy ); vec2 own = ( fract( vN * vec2( 91.7, 57.3 ) ) - .5 ) * vec2( .030, .040 ), bow = vL.xy / vL.zw * vec2( .012, .022 ); vec3 br = texture2D( uN, vP.xy / 11. + vN * 3.1 ).xyz, w = texture2D( uW, vP.xy / 30. + vN * 5.3 ).xyz;
vec2 tl = r + own + bow + ( w.xy * 2. - 1. ) * .05 + ( br.xy * 2. - 1. ) * vec2( .5, .15 ) * uR.w; roughnessFactor = uR.x + uR.y * ( br.z - .3 ) + .14 * w.z; normal = normalize( N + t * tl.x + b * tl.y ); open = wall( e.x + .1, .42 ) * wall( vL.z * 2. - e.x + .1, .42 ) * wall( e.y + .1, .42 ) * wall( vL.w * 2. - e.y + .1, .42 ); }`);
    f = swap(f, "#include <lights_physical_fragment>", "#include <lights_physical_fragment>\nvec3 glow = vec3( 0. ); { vec3 V = normalize( vViewPosition ); float n = 0.; for ( int i = -3; i < 4; i ++ ) { float x = float( i ) / 3., a = exp( - x * x * 2. ); glow += a * sky( reflect( - V, normalize( normal + fT * x * uR.z ) ), material.roughness ); n += a; } glow /= n; }"); f = swap(f, ...lit("glow", "open")); s.fragmentShader = swap(f, "#include <lights_fragment_end>", back); }; gold.customProgramCacheKey = () => "gold2";
  const ready = Promise.all([map("wave"), map("brushed"), map("paper"), map("dots"), map("grain")]).then(([w, b]) => { goldU.uW.value = w; goldU.uN.value = b; });

  /* ---- printed or moulded plastic */
  const grain = { value: FLAT.n };
  const plastic = (c, o = {}) => { const m = new T.MeshStandardMaterial({ color: c, roughness: .50, envMap: env.value, side: T.DoubleSide, ...o }); all.push(m); m.onBeforeCompile = s => { s.uniforms.uN = grain; s.vertexShader = swap(swap(s.vertexShader, "#include <common>", "#include <common>\nvarying vec3 vP, vO;"), "#include <begin_vertex>", "#include <begin_vertex>\nvP = position; vO = normal;");
    let f = s.fragmentShader; f = swap(f, "#include <common>", "#include <common>\nvarying vec3 vP, vO; uniform sampler2D uN;"); f = swap(f, "#include <lights_physical_pars_fragment>", TOOLS + "\n#include <lights_physical_pars_fragment>");
    f = swap(f, "#include <normal_fragment_maps>", THIN + `{ vec3 w = pow( abs( normalize( vO ) ), vec3( 6. ) ); w /= w.x + w.y + w.z; float r = roughnessFactor, r0 = r; vec3 q = vP / 14.; vec2 a = slope( uN, q.yz, .5, 1., r ), b = slope( uN, q.xz + .37, .5, 1., r ), c = slope( uN, q.xy + .71, .5, 1., r ); vec3 d = w.x * vec3( 0., a ) + w.y * vec3( b.x, 0., b.y ) + w.z * vec3( c, 0. ); normal = normalize( normal + ( viewMatrix * vec4( mat3( modelMatrixF ) * d, 0. ) ).xyz * .8 ); roughnessFactor = mix( r0, r, .33 ); }`.replace("( viewMatrix * vec4( mat3( modelMatrixF ) * d, 0. ) ).xyz", "normalMatrix * d")); if (!/uniform mat3 normalMatrix/.test(f)) f = "uniform mat3 normalMatrix;\n" + f;
    f = swap(f, ...lit("sky( reflect( - geometryViewDir, geometryNormal ), material.roughness )", "1.")); s.fragmentShader = swap(f, "#include <lights_fragment_end>", back); }; m.customProgramCacheKey = () => "plastic2"; return m; };
  map("grain").then(t => { grain.value = t; }, () => { });
  return { room: use, label, size, paint, bake, ready, gold, plastic };
};
