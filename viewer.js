"use strict";
const $ = (id) => document.getElementById(id),
  all = (s) => [...document.querySelectorAll(s)];
const canvas = $("view"),
  card = $("card"),
  stage = $("stage"),
  aside = document.querySelector("aside"),
  samples = all(".sample"),
  colors = all("#palette input"),
  ranges = all("input[type=range]");
const titles = [
  "Rainbow",
  "Etched",
  "Cosmos",
  "Starfoil",
  "Prism",
  "Glitter",
  "Vertical",
  "Oil slick",
];
function note(msg) {
  $("status").textContent = msg;
  $("status").hidden = false;
}
const gl = canvas.getContext("webgl2", {
  alpha: false,
  antialias: false,
  preserveDrawingBuffer: true,
});
if (!gl) {
  note("WebGL 2 is required. Enable hardware acceleration to view this card.");
  throw Error("WebGL 2 unavailable");
}
const prog = gl.createProgram();
function compile(type, src) {
  const sh = gl.createShader(type);
  gl.shaderSource(sh, src.trim());
  gl.compileShader(sh);
  if (!gl.getShaderParameter(sh, gl.COMPILE_STATUS))
    throw Error(gl.getShaderInfoLog(sh));
  gl.attachShader(prog, sh);
}
compile(
  gl.VERTEX_SHADER,
  `#version 300 es
out vec2 uv;
void main(){vec2 p=vec2((gl_VertexID<<1)&2,gl_VertexID&2);uv=vec2(p.x,1.-p.y); gl_Position=vec4(2.*p-1.,0.,1.);}`,
);
compile(gl.FRAGMENT_SHADER, $("frag").textContent);
gl.linkProgram(prog);
if (!gl.getProgramParameter(prog, gl.LINK_STATUS))
  throw Error(gl.getProgramInfoLog(prog));
gl.useProgram(prog);
const loc = Object.fromEntries(
  "region emboss relief pitch tilt crop tier grade strength gloss zoom kind mode cover a b c photo stencil"
    .split(" ")
    .map((k) => [k, gl.getUniformLocation(prog, k)]),
);
function texture(pic) {
  const tx = gl.createTexture();
  gl.bindTexture(gl.TEXTURE_2D, tx);
  gl.texImage2D(
    gl.TEXTURE_2D,
    0,
    gl.RGBA,
    gl.RGBA,
    gl.UNSIGNED_BYTE,
    pic.getContext("2d").getImageData(0, 0, pic.width, pic.height),
  );
  for (let axis of [gl.TEXTURE_WRAP_S, gl.TEXTURE_WRAP_T])
    gl.texParameteri(gl.TEXTURE_2D, axis, gl.CLAMP_TO_EDGE);
  gl.generateMipmap(gl.TEXTURE_2D);
  let ratio = pic.width / pic.height / (63 / 88);
  return {
    source: pic,
    tx,
    crop: [Math.min(1, 1 / ratio), Math.min(1, ratio)],
  };
}
function sheet(w, h) {
  let s = document.createElement("canvas");
  s.width = w;
  s.height = h;
  return s.getContext("2d");
}
const grain = sheet(150, 150);
for (let i = 0; i < 22500; i++) {
  grain.fillStyle = Math.random() > 0.5 ? "white" : "black";
  grain.fillRect(i % 150, (i / 150) | 0, 1, 1);
}
document.body.style.setProperty(
  "--grain",
  "url(" + grain.canvas.toDataURL() + ")",
);
const blank = texture(grain.canvas);
gl.uniform1i(loc.stencil, 1);
gl.uniform1i(loc.emboss, 2);
const noEtch = { region: 0, relief: 0, pitch: 100 };
$("region").onchange = (e) => {
  state().region = e.target.selectedIndex;
  if (!state().relief) state().relief = 80;
  sync();
};
$("clearEtch").onclick = () => {
  const s = state();
  if (s.emboss) gl.deleteTexture(s.emboss.tx);
  delete s.emboss;
  Object.assign(s, noEtch);
  sync();
};
const ranks = [
  ["Bronze", "#D98A52"],
  ["Silver", "#B7C4DC"],
  ["Gold", "#FFC93D"],
  ["Platinum", "#46D9C4"],
  ["Emerald", "#2FE08A"],
  ["Diamond", "#6FB8FF"],
  ["Master", "#C66BFF"],
  ["Grandmaster", "#FF5F7A"],
  ["Challenger", "#7FE9FF"],
];
gl.uniform3fv(
  gl.getUniformLocation(prog, "ranks[0]"),
  ranks.flatMap(([, v]) =>
    v
      .slice(1)
      .match(/../g)
      .map((n) => parseInt(n, 16) / 255),
  ),
);
const neutral = { tier: -1, hue: 0, saturation: 100, brightness: 100 };
const unit = (r) => (r.id === "hue" ? "°" : "%");
const tools = ["settings", "grade", "etch"];
const tabs = ["foilTab", "colorTab", "etchTab"];
tabs.forEach(
  (id, i) =>
    ($(id).onclick = () => {
      tools.forEach((section, j) => {
        $(section).hidden = i !== j;
        $(tabs[j]).setAttribute("aria-pressed", i === j);
      });
      aside.scrollTop = 0;
    }),
);
function chooseTier(i) {
  state().tier = state().tier === i ? -1 : i;
  sync();
}
ranks.forEach(([name, hex], i) => {
  const btn = document.createElement("button");
  btn.title = name + " " + hex;
  btn.setAttribute("aria-label", name);
  btn.style.setProperty("--tier", hex);
  btn.onclick = () => chooseTier(i);
  $("tiers").append(btn);
});
$("sweep").style.setProperty(
  "--ranks",
  "linear-gradient(90deg," + ranks.map((r) => r[1]).join(",") + ")",
);
$("sweep").onclick = () => chooseTier(9);
$("neutral").onclick = () => {
  Object.assign(state(), neutral);
  sync();
};
function defaults(k) {
  return {
    mode: k === 1 || k === 3 ? 1 : 0,
    power: k === 2 ? 84 : 110,
    size: 100,
    gloss: 42,
    colors: ["#ff1250", "#14ff58", "#3040ff"],
    cover: 0,
  };
}
function side(kind, pic = blank) {
  return { kind, pic, ...noEtch, ...neutral, ...defaults(kind) };
}
let deck = [],
  index = 0,
  reverse = false,
  x = 0,
  y = 0,
  tx = 0,
  ty = 0,
  angle = 0,
  af = 0,
  last = 0,
  ready = false;
const state = () => deck[index][Number(reverse)];
function paint(s, X, Y) {
  gl.viewport(0, 0, canvas.width, canvas.height);
  gl.activeTexture(gl.TEXTURE0);
  gl.bindTexture(gl.TEXTURE_2D, s.pic.tx);
  gl.activeTexture(gl.TEXTURE1);
  gl.bindTexture(gl.TEXTURE_2D, (s.mask || blank).tx);
  gl.activeTexture(gl.TEXTURE2);
  gl.bindTexture(gl.TEXTURE_2D, (s.emboss || blank).tx);
  gl.uniform1i(loc.region, s.region);
  gl.uniform1f(loc.relief, s.relief / 100);
  gl.uniform1f(loc.pitch, s.pitch / 100);
  gl.uniform1i(loc.tier, s.tier);
  gl.uniform3f(
    loc.grade,
    (s.hue * Math.PI) / 180,
    s.saturation / 100,
    s.brightness / 100,
  );
  gl.uniform2f(loc.tilt, X, Y);
  gl.uniform2f(loc.crop, ...s.pic.crop);
  gl.uniform1f(loc.strength, s.power / 100);
  gl.uniform1f(loc.gloss, s.gloss / 50);
  gl.uniform1f(loc.zoom, s.size / 100);
  for (let k of ["kind", "mode", "cover"]) gl.uniform1i(loc[k], s[k]);
  s.colors.forEach((hex, i) =>
    gl.uniform3fv(
      loc["abc"[i]],
      hex
        .slice(1)
        .match(/../g)
        .map((h) => parseInt(h, 16) / 255),
    ),
  );
  gl.drawArrays(gl.TRIANGLES, 0, 3);
}
function draw() {
  if (!ready) return;
  const scale = Math.min(3, Math.max(devicePixelRatio, 1.55));
  const w = Math.round(stage.clientWidth * scale),
    h = Math.round(stage.clientHeight * scale);
  if (canvas.width !== w || canvas.height !== h) {
    canvas.width = w;
    canvas.height = h;
  }
  const back = angle >= 90;
  card.style.transform =
    "rotateX(" +
    -y * 15 +
    "deg) rotateY(" +
    (angle + x * 19 - (back ? 180 : 0)) +
    "deg)";
  paint(deck[index][+back], x + 0.43 * Math.sin((angle * Math.PI) / 90), y);
}
const reduce = matchMedia("(prefers-reduced-motion: reduce)");
function frame(now) {
  af = 0;
  let dt = Math.min(45, now - last);
  last = now;
  let damp = 1 - Math.exp(-dt / 70);
  x += (tx - x) * damp;
  y += (ty - y) * damp;
  let goal = reverse ? 180 : 0;
  angle +=
    Math.sign(goal - angle) *
    Math.min(
      Math.abs(goal - angle),
      dt * (0.19 + 0.32 * Math.sin((angle * Math.PI) / 180)),
    );
  if (reduce.matches) {
    x = tx;
    y = ty;
    angle = goal;
  }
  draw();
  if (angle !== goal || Math.abs(x - tx) + Math.abs(y - ty) > 0.0009) wake();
}
function wake() {
  if (!af) af = requestAnimationFrame(frame);
}
new ResizeObserver(draw).observe(stage);
let touch = null,
  drag = false;
function track(e) {
  let rect = stage.getBoundingClientRect(),
    clamp = (n) => Math.max(-1, Math.min(1, n));
  tx = clamp((2 * (e.clientX - rect.left)) / rect.width - 1);
  ty = clamp((2 * (e.clientY - rect.top)) / rect.height - 1);
  if (touch && Math.hypot(e.clientX - touch[0], e.clientY - touch[1]) > 8)
    drag = true;
  wake();
}
function rest() {
  tx = ty = 0;
  touch = null;
  wake();
}
stage.onpointermove = track;
stage.onpointerleave = stage.onpointercancel = rest;
stage.onpointerdown = (e) => {
  drag = false;
  if (e.pointerType !== "mouse") {
    touch = [e.clientX, e.clientY];
    card.setPointerCapture(e.pointerId);
    track(e);
  }
};
stage.onpointerup = (e) => {
  if (e.pointerType !== "mouse") rest();
};
function flip() {
  if (ready) {
    reverse = !reverse;
    sync();
    wake();
  }
}
card.onclick = (e) => {
  if (!drag || !e.detail) flip();
};
$("flip").onclick = flip;
function sync() {
  const s = state();
  $("region").options[3].hidden = !s.emboss;
  $("region").selectedIndex = s.region;
  $("tierName").value =
    s.tier === 9 ? "All ranks" : ranks[s.tier]?.[0] || "Original";
  all("#tiers button").forEach((el, i) =>
    el.setAttribute("aria-pressed", i === s.tier),
  );
  $("sweep").setAttribute("aria-pressed", s.tier === 9);
  samples.forEach((el, i) => el.setAttribute("aria-pressed", i === index));
  $("name").textContent = titles[s.mode];
  all("#patterns button").forEach((el, i) =>
    el.setAttribute("aria-pressed", i === s.mode),
  );
  $("swatch").style.backgroundImage =
    $("patterns").children[s.mode].firstElementChild.style.backgroundImage;
  ranges.forEach((r) => {
    r.value = s[r.id];
    r.previousElementSibling.value = r.value + unit(r);
  });
  colors.forEach((c, i) => (c.value = s.colors[i]));
  $("coverage").options[4].hidden = !s.mask;
  $("coverage").selectedIndex = s.cover;
  $("maskBtn").hidden = s.kind === 3;
  $("maskBtn").nextElementSibling.hidden = s.kind === 3;
  card.setAttribute("aria-pressed", reverse);
  draw();
}
function select(i) {
  index = i;
  reverse = false;
  angle = 0;
  sync();
}
samples.forEach((el, i) => (el.onclick = () => select(i)));
ranges.forEach(
  (r) =>
    (r.oninput = () => {
      state()[r.id] = +r.value;
      r.previousElementSibling.value = r.value + unit(r);
      draw();
    }),
);
colors.forEach(
  (c, i) =>
    (c.oninput = () => {
      state().colors[i] = c.value;
      state().tier = -1;
      draw();
    }),
);
$("coverage").onchange = (e) => {
  state().cover = e.target.selectedIndex;
  draw();
};
$("reset").onclick = () => {
  Object.assign(state(), defaults(state().kind));
  sync();
};
let openPanel = "";
function panel(id = "") {
  openPanel = id === openPanel ? "" : id;
  aside.hidden = !openPanel;
  document.body.classList.toggle("panel", !!openPanel);
  for (let [key, section, title] of [
    ["finish", "patterns", "Holo pattern"],
    ["tune", "adjust", "Adjust card"],
    ["add", "art", "Add image"],
    ["share", "send", "Share card"],
  ]) {
    $(key).setAttribute("aria-expanded", key === openPanel);
    $(section).hidden = key !== openPanel;
    if (key === openPanel) $("title").textContent = title;
  }
  aside.scrollTop = 0;
}
for (let id of ["finish", "tune", "add", "share"])
  $(id).onclick = () => panel(id);
$("closeBtn").onclick = () => panel();
$("focusBtn").onclick = () => {
  panel();
  document.body.classList.toggle("focus");
};
document.onkeydown = (e) => {
  if (e.key === "Escape") {
    panel();
    document.body.classList.remove("focus");
  }
  if (e.metaKey || e.ctrlKey || e.altKey || e.target.matches("input,select"))
    return;
  if (e.key.toLowerCase() === "f") $("focusBtn").click();
  if (e.key === "ArrowRight" || e.key === "ArrowLeft") {
    let s = state();
    s.mode = (s.mode + (e.key === "ArrowRight" ? 1 : 7)) % 8;
    sync();
  }
};
if (matchMedia("(pointer:coarse)").matches)
  $("hint").textContent = "Drag to tilt  ·  Tap to flip";
let target = 0;
for (let [id, n] of [
  ["front", 0],
  ["back", 1],
  ["maskBtn", 2],
  ["embossBtn", 3],
])
  $(id).onclick = () => {
    target = n;
    $("file").click();
  };
function release(s) {
  for (let ref of [s.pic, s.mask, s.emboss])
    if (ref && ref !== blank) gl.deleteTexture(ref.tx);
}
async function load(file, n) {
  if (!file) return;
  const url = URL.createObjectURL(file);
  try {
    const im = new Image();
    im.src = url;
    await im.decode();
    const scale = Math.min(1, 3072 / Math.max(im.width, im.height));
    const g = sheet(
      Math.max(1, im.width * scale),
      Math.max(1, im.height * scale),
    );
    g.drawImage(im, 0, 0, g.canvas.width, g.canvas.height);
    const tex = texture(g.canvas);
    if (n === 3) {
      const s = state();
      if (s.emboss) gl.deleteTexture(s.emboss.tx);
      s.emboss = tex;
      s.region = 3;
      if (!s.relief) s.relief = 80;
    } else if (n === 2) {
      const s = state();
      if (s.mask) gl.deleteTexture(s.mask.tx);
      s.mask = tex;
      s.cover = 4;
    } else {
      if (n === 0) {
        if (!deck[2]) {
          deck[2] = [side(2), deck[index][1]];
          deck[index][1] = side(3);
          const btn = samples[0].cloneNode(true);
          btn.id = "custom";
          btn.title = "Your image";
          btn.setAttribute("aria-label", "Your image");
          btn.onclick = () => select(2);
          samples[1].after(btn);
          samples.push(btn);
        }
        index = 2;
        const thumb = sheet(72, 101);
        thumb.drawImage(g.canvas, 0, 0, 72, 101);
        samples[2].firstElementChild.src = thumb.canvas.toDataURL();
      }
      let old = deck[index][n];
      const replacement = side(2, tex);
      for (let key of [
        "mode",
        "power",
        "colors",
        "size",
        "gloss",
        ...Object.keys(neutral),
      ])
        replacement[key] = old[key];
      release(old);
      deck[index][n] = replacement;
      reverse = !!n;
      angle = n * 180;
      panel();
    }
    sync();
  } catch (e) {
    note("Could not read that image. Try PNG, JPEG or WebP.");
    setTimeout(() => ($("status").hidden = true), 3500);
  } finally {
    URL.revokeObjectURL(url);
  }
}
$("file").onchange = (e) => {
  load(e.target.files[0], target);
  e.target.value = "";
};
document.ondragover = (e) => e.preventDefault();
document.ondrop = (e) => {
  e.preventDefault();
  load(e.dataTransfer.files[0], +reverse);
};
async function init() {
  for (let [i, el] of samples.entries()) {
    const pic = makePrint(i);
    deck.push([side(i, texture(pic)), side(3)]);
    const thumb = sheet(72, 101);
    thumb.drawImage(pic, 0, 0, 72, 101);
    el.firstElementChild.src = thumb.canvas.toDataURL();
  }
  canvas.width = 240;
  canvas.height = 126;
  titles.forEach((title, i) => {
    const s = side(4);
    s.mode = i;
    s.size = 60;
    paint(s, -0.05, 0.12);
    const btn = document.createElement("button"),
      pic = document.createElement("span");
    pic.style.backgroundImage = "url(" + canvas.toDataURL() + ")";
    btn.append(pic, title);
    btn.onclick = () => {
      state().mode = i;
      sync();
    };
    $("patterns").append(btn);
  });
  ready = true;
  sync();
}
init().catch((e) => {
  note("Could not start viewer.");
  console.error(e);
});

// Capture only the active card. The transient GPU handles, other cards, and
// original filenames are deliberately excluded. Skip unused masks.
function snapshotCard() {
  const encode = (texture) =>
    texture && texture !== blank ? texture.source.toDataURL("image/png") : null;
  return {
    version: 1,
    reverse,
    faces: deck[index].map(({ pic, mask, emboss, ...settings }) => ({
      ...settings,
      pic: encode(pic),
      mask: settings.cover === 4 ? encode(mask) : null,
      emboss:
        settings.region === 3 && settings.relief > 0 ? encode(emboss) : null,
    })),
  };
}
async function playCard(data) {
  const $ = (id) => document.getElementById(id);
  const canvas = $("view"),
    card = $("card"),
    stage = $("stage");
  function note(msg) {
    $("status").textContent = msg;
    $("status").hidden = false;
  }
  const gl = canvas.getContext("webgl2", {
    alpha: false,
    antialias: false,
    preserveDrawingBuffer: true,
  });
  if (!gl) {
    note(
      "WebGL 2 is required. Enable hardware acceleration to view this card.",
    );
    throw Error("WebGL 2 unavailable");
  }
  const prog = gl.createProgram();
  function compile(type, src) {
    const sh = gl.createShader(type);
    gl.shaderSource(sh, src.trim());
    gl.compileShader(sh);
    if (!gl.getShaderParameter(sh, gl.COMPILE_STATUS))
      throw Error(gl.getShaderInfoLog(sh));
    gl.attachShader(prog, sh);
  }
  compile(
    gl.VERTEX_SHADER,
    `#version 300 es
out vec2 uv;
void main(){vec2 p=vec2((gl_VertexID<<1)&2,gl_VertexID&2);uv=vec2(p.x,1.-p.y); gl_Position=vec4(2.*p-1.,0.,1.);}`,
  );
  compile(gl.FRAGMENT_SHADER, $("frag").textContent);
  gl.linkProgram(prog);
  if (!gl.getProgramParameter(prog, gl.LINK_STATUS))
    throw Error(gl.getProgramInfoLog(prog));
  gl.useProgram(prog);
  const loc = Object.fromEntries(
    "region emboss relief pitch tilt crop tier grade strength gloss zoom kind mode cover a b c photo stencil"
      .split(" ")
      .map((k) => [k, gl.getUniformLocation(prog, k)]),
  );
  function texture(pic) {
    const tx = gl.createTexture();
    gl.bindTexture(gl.TEXTURE_2D, tx);
    gl.texImage2D(
      gl.TEXTURE_2D,
      0,
      gl.RGBA,
      gl.RGBA,
      gl.UNSIGNED_BYTE,
      pic.getContext("2d").getImageData(0, 0, pic.width, pic.height),
    );
    for (let axis of [gl.TEXTURE_WRAP_S, gl.TEXTURE_WRAP_T])
      gl.texParameteri(gl.TEXTURE_2D, axis, gl.CLAMP_TO_EDGE);
    gl.generateMipmap(gl.TEXTURE_2D);
    let ratio = pic.width / pic.height / (63 / 88);
    return { tx, crop: [Math.min(1, 1 / ratio), Math.min(1, ratio)] };
  }
  function sheet(w, h) {
    let s = document.createElement("canvas");
    s.width = w;
    s.height = h;
    return s.getContext("2d");
  }
  const grain = sheet(150, 150);
  for (let i = 0; i < 22500; i++) {
    grain.fillStyle = Math.random() > 0.5 ? "white" : "black";
    grain.fillRect(i % 150, (i / 150) | 0, 1, 1);
  }
  document.body.style.setProperty(
    "--grain",
    "url(" + grain.canvas.toDataURL() + ")",
  );
  const blank = texture(grain.canvas);
  gl.uniform1i(loc.stencil, 1);
  gl.uniform1i(loc.emboss, 2);
  const ranks = [
    ["Bronze", "#D98A52"],
    ["Silver", "#B7C4DC"],
    ["Gold", "#FFC93D"],
    ["Platinum", "#46D9C4"],
    ["Emerald", "#2FE08A"],
    ["Diamond", "#6FB8FF"],
    ["Master", "#C66BFF"],
    ["Grandmaster", "#FF5F7A"],
    ["Challenger", "#7FE9FF"],
  ];
  gl.uniform3fv(
    gl.getUniformLocation(prog, "ranks[0]"),
    ranks.flatMap(([, v]) =>
      v
        .slice(1)
        .match(/../g)
        .map((n) => parseInt(n, 16) / 255),
    ),
  );
  let deck = [],
    index = 0,
    reverse = false,
    x = 0,
    y = 0,
    tx = 0,
    ty = 0,
    angle = 0,
    af = 0,
    last = 0,
    ready = false;
  const state = () => deck[index][Number(reverse)];
  function paint(s, X, Y) {
    gl.viewport(0, 0, canvas.width, canvas.height);
    gl.activeTexture(gl.TEXTURE0);
    gl.bindTexture(gl.TEXTURE_2D, s.pic.tx);
    gl.activeTexture(gl.TEXTURE1);
    gl.bindTexture(gl.TEXTURE_2D, (s.mask || blank).tx);
    gl.activeTexture(gl.TEXTURE2);
    gl.bindTexture(gl.TEXTURE_2D, (s.emboss || blank).tx);
    gl.uniform1i(loc.region, s.region);
    gl.uniform1f(loc.relief, s.relief / 100);
    gl.uniform1f(loc.pitch, s.pitch / 100);
    gl.uniform1i(loc.tier, s.tier);
    gl.uniform3f(
      loc.grade,
      (s.hue * Math.PI) / 180,
      s.saturation / 100,
      s.brightness / 100,
    );
    gl.uniform2f(loc.tilt, X, Y);
    gl.uniform2f(loc.crop, ...s.pic.crop);
    gl.uniform1f(loc.strength, s.power / 100);
    gl.uniform1f(loc.gloss, s.gloss / 50);
    gl.uniform1f(loc.zoom, s.size / 100);
    for (let k of ["kind", "mode", "cover"]) gl.uniform1i(loc[k], s[k]);
    s.colors.forEach((hex, i) =>
      gl.uniform3fv(
        loc["abc"[i]],
        hex
          .slice(1)
          .match(/../g)
          .map((h) => parseInt(h, 16) / 255),
      ),
    );
    gl.drawArrays(gl.TRIANGLES, 0, 3);
  }
  function draw() {
    if (!ready) return;
    const scale = Math.min(3, Math.max(devicePixelRatio, 1.55));
    const w = Math.round(stage.clientWidth * scale),
      h = Math.round(stage.clientHeight * scale);
    if (canvas.width !== w || canvas.height !== h) {
      canvas.width = w;
      canvas.height = h;
    }
    const back = angle >= 90;
    card.style.transform =
      "rotateX(" +
      -y * 15 +
      "deg) rotateY(" +
      (angle + x * 19 - (back ? 180 : 0)) +
      "deg)";
    paint(deck[index][+back], x + 0.43 * Math.sin((angle * Math.PI) / 90), y);
  }
  const reduce = matchMedia("(prefers-reduced-motion: reduce)");
  function frame(now) {
    af = 0;
    let dt = Math.min(45, now - last);
    last = now;
    let damp = 1 - Math.exp(-dt / 70);
    x += (tx - x) * damp;
    y += (ty - y) * damp;
    let goal = reverse ? 180 : 0;
    angle +=
      Math.sign(goal - angle) *
      Math.min(
        Math.abs(goal - angle),
        dt * (0.19 + 0.32 * Math.sin((angle * Math.PI) / 180)),
      );
    if (reduce.matches) {
      x = tx;
      y = ty;
      angle = goal;
    }
    draw();
    if (angle !== goal || Math.abs(x - tx) + Math.abs(y - ty) > 0.0009) wake();
  }
  function wake() {
    if (!af) af = requestAnimationFrame(frame);
  }
  new ResizeObserver(draw).observe(stage);
  let touch = null,
    drag = false;
  function track(e) {
    let rect = stage.getBoundingClientRect(),
      clamp = (n) => Math.max(-1, Math.min(1, n));
    tx = clamp((2 * (e.clientX - rect.left)) / rect.width - 1);
    ty = clamp((2 * (e.clientY - rect.top)) / rect.height - 1);
    if (touch && Math.hypot(e.clientX - touch[0], e.clientY - touch[1]) > 8)
      drag = true;
    wake();
  }
  function rest() {
    tx = ty = 0;
    touch = null;
    wake();
  }
  stage.onpointermove = track;
  stage.onpointerleave = stage.onpointercancel = rest;
  stage.onpointerdown = (e) => {
    drag = false;
    if (e.pointerType !== "mouse") {
      touch = [e.clientX, e.clientY];
      card.setPointerCapture(e.pointerId);
      track(e);
    }
  };
  stage.onpointerup = (e) => {
    if (e.pointerType !== "mouse") rest();
  };
  function flip() {
    if (ready) {
      reverse = !reverse;
      sync();
      wake();
    }
  }
  card.onclick = (e) => {
    if (!drag || !e.detail) flip();
  };

  function sync() {
    card.setAttribute("aria-pressed", reverse);
    draw();
  }
  if (matchMedia("(pointer:coarse)").matches)
    $("hint").textContent = "Drag to tilt  ·  Tap to flip";
  async function hydrate(data) {
    async function restore(source) {
      if (!source) return null;
      const image = new Image();
      image.src = source;
      await image.decode();
      const context = sheet(image.naturalWidth, image.naturalHeight);
      context.drawImage(image, 0, 0);
      const tx = texture(context.canvas);
      delete tx.source;
      return tx;
    }
    const faces = [];
    for (const { pic, mask, emboss, ...settings } of data.faces) {
      faces.push({
        ...settings,
        pic: (await restore(pic)) || blank,
        mask: await restore(mask),
        emboss: await restore(emboss),
      });
    }
    deck = [faces];
    index = 0;
    reverse = data.reverse;
    angle = reverse ? 180 : 0;
    ready = true;
    sync();
  }

  await hydrate(data);
}
// The exported page has no editor or outgoing requests. Only a fixed shader,
// a fixed playback routine and safely serialized JSON are included.
function cardDocument(data) {
  const json = JSON.stringify(data).replace(/</g, "\\u003c");
  const end = "<" + "/script>";
  return `<!doctype html><html lang="en"><head><meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1,viewport-fit=cover">
<meta http-equiv="Content-Security-Policy" content="default-src 'none'; script-src 'unsafe-inline'; style-src 'unsafe-inline'; img-src data:; base-uri 'none'; form-action 'none'">
<title>Foil · Interactive card</title>
<!-- MIT License

Copyright (c) 2026 Hypic01

Permission is hereby granted, free of charge, to any person obtaining a copy
of this software and associated documentation files (the "Software"), to deal
in the Software without restriction, including without limitation the rights
to use, copy, modify, merge, publish, distribute, sublicense, and/or sell
copies of the Software, and to permit persons to whom the Software is
furnished to do so, subject to the following conditions:

The above copyright notice and this permission notice shall be included in all
copies or substantial portions of the Software.

THE SOFTWARE IS PROVIDED "AS IS", WITHOUT WARRANTY OF ANY KIND, EXPRESS OR
IMPLIED, INCLUDING BUT NOT LIMITED TO THE WARRANTIES OF MERCHANTABILITY,
FITNESS FOR A PARTICULAR PURPOSE AND NONINFRINGEMENT. IN NO EVENT SHALL THE
AUTHORS OR COPYRIGHT HOLDERS BE LIABLE FOR ANY CLAIM, DAMAGES OR OTHER
LIABILITY, WHETHER IN AN ACTION OF CONTRACT, TORT OR OTHERWISE, ARISING FROM,
OUT OF OR IN CONNECTION WITH THE SOFTWARE OR THE USE OR OTHER DEALINGS IN THE
SOFTWARE.
 -->
<style>
:root{color-scheme:dark;font:14px -apple-system,BlinkMacSystemFont,"Helvetica Neue",sans-serif}
*{box-sizing:border-box}
body{margin:0;display:grid;place-items:center;height:100vh;height:100dvh;overflow:hidden;background:radial-gradient(ellipse at 50% 43%,#25252a,#151518 45%,#0a0a0c 95%)}
#stage{width:min(84vw,56vh,660px);width:min(84vw,56dvh,660px);aspect-ratio:63/88;perspective:min(307vw,204dvh,2409px);touch-action:none;position:relative}
button,canvas{display:block;width:100%;height:100%;border-radius:4.5% / 3.22%}
button{padding:0;border:0;cursor:pointer;position:relative;background:#17171d;box-shadow:0 1px #777781,0 2px #38383e,0 27px 40px -15px #000b,0 50px 100px -24px #0009}
button:after{content:"";position:absolute;inset:0;border-radius:inherit;box-shadow:inset 0 0 0 1px #ffffff4a,inset 0 1px 2px #ffffff52;pointer-events:none}
#hint{position:absolute;top:103%;width:100%;text-align:center;color:#aaaab1}
#status{position:absolute;max-width:80%;padding:16px;background:#17171d}
</style></head><body>
<main id="stage"><button id="card" aria-label="Flip card"><canvas id="view"></canvas></button><small id="hint">Hover to tilt · Click to flip</small></main>
<div id="status" role="status">Opening card…</div>
<script id="frag" type="x-shader/x-fragment">${$("frag").textContent}${end}
<script id="data" type="application/json">${json}${end}
<script>
(${playCard.toString()})(JSON.parse(document.getElementById("data").textContent)).then(()=>{
 document.getElementById("status").hidden=true
}).catch(()=>{document.getElementById("status").textContent="Open this file in a browser with WebGL 2 enabled."})
${end}</body></html>`;
}
$("saveCard").onclick = async () => {
  const button = $("saveCard");
  if (!ready || button.disabled) return;
  button.disabled = true;
  button.textContent = "Packaging…";
  await new Promise((resolve) => setTimeout(resolve, 35));
  try {
    const file = new Blob([cardDocument(snapshotCard())], {
      type: "text/html;charset=utf-8",
    });
    const url = URL.createObjectURL(file);
    const a = document.createElement("a");
    a.href = url;
    a.download = "Foil-card.html";
    document.body.append(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 60000);
    $("saveResult").textContent =
      "Card prepared · " +
      (file.size / 1000000).toFixed(1) +
      " MB. Send the HTML file as an attachment. Open it in a WebGL 2 browser to play.";
  } catch {
    $("saveResult").textContent =
      "Could not package this card. Try smaller images.";
  } finally {
    button.disabled = false;
    button.textContent = "Download interactive card";
  }
};
