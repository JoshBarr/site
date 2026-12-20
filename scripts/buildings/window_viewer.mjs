import * as T from "three";
import { OrbitControls } from "three/addons/controls/OrbitControls.js";
import { windowMesh, RECESS, TRIM, BAR } from "./window_mesh.mjs";

// One wall per texture row. A pair of texels holds the opening bounds
// and frame style. This simple linear scan is for comparing layouts only.
function finish(sample, close) {
  const columns = 1 + 2 * Math.max(...sample.planes.map((p) => p.boxes.length));
  const pixels = new Float32Array(columns * sample.planes.length * 4);

  for (const [i, { boxes, details }] of sample.planes.entries()) {
    const start = i * columns * 4;
    pixels[start] = boxes.length;

    for (const [k, [kind, l, r, s, h]] of boxes.entries()) {
      const { panes, rail } = details[k];
      pixels.set(
        [
          l,
          r,
          s - sample.ground,
          h - sample.ground,
          panes,
          rail,
          kind === "door" ? 4 : 1,
          0,
        ],
        start + 4 + k * 8
      );
    }
  }

  const tex = new T.DataTexture(
    pixels,
    columns,
    sample.planes.length,
    T.RGBAFormat,
    T.FloatType
  );

  tex.needsUpdate = true;
  const m = new T.MeshStandardMaterial({ roughness: 0.8, side: T.DoubleSide });
  m.customProgramCacheKey = () => String(close);
  m.onBeforeCompile = (shader) => {
    shader.uniforms.bounds = { value: tex };
    shader.vertexShader =
      "attribute vec3 face; varying vec3 panel; varying vec3 pos;\n" +
      shader.vertexShader.replace(
        "#include <begin_vertex>",
        "#include <begin_vertex>\npanel=face;pos=position;"
      );
    shader.fragmentShader =
      "uniform sampler2D bounds; varying vec3 panel; varying vec3 pos;\n" +
      shader.fragmentShader.replace(
        "#include <color_fragment>",
        `
    int part=int(round(panel.z));
    int wall=int(round(panel.x));
    vec2 uv=vec2(panel.y,pos.y);
    vec2 st=uv;
    if(wall>=0){
      int count=int(texelFetch(bounds,ivec2(0,wall),0).x);
      ${close ? "count=0;" : ""}
      for(int j=0;j<count;j++){
        vec4 b=texelFetch(bounds,ivec2(1+2*j,wall),0);
        vec2 d=min(uv-b.xz,b.yw-uv);
        if(min(d.x,d.y)<0.)continue;
        vec4 f=texelFetch(bounds,ivec2(2+2*j,wall),0);
        vec2 size=b.yw-b.xz;
        vec2 p=(uv-b.xz)/size;
        float bar=abs(fract(f.x*p.x+.5)-.5)*size.x/f.x;
        bool crossbar=f.y>0. && abs(p.y-f.y)*size.y<${BAR * 0.5};
        part=(min(d.x,d.y)<${TRIM}||bar<${BAR * 0.5}||crossbar)?2:int(f.z);
        break;
      }
    }
    vec3 c=vec3(.57,.535,.46);
    if(part==0){
      float line=fract(st.y/.158);
      float boards=1.-.25*smoothstep(.90,.99,line);
      c*=mix(boards,1.,smoothstep(.016,.06,fwidth(st.y)));
    }
    if(part==1) {
      vec3 view=normalize(cameraPosition-pos);
      float sky=smoothstep(-.12,.65,-view.y);
      float stripe=smoothstep(.04,.05,abs(fract(pos.y*.36)-.5));
      c=mix(vec3(.015,.027,.044),vec3(.16,.254,.325),sky)*(.82+.18*stripe);
    }
    if(part==2)c=vec3(.865,.85,.795);
    if(part==3)c=vec3(.45,.41,.35);
    if(part==4)c=vec3(.019,.114,.095);
    if(part==8)c=vec3(.69,.47,.2);
    if(part==5)c=vec3(.13,.154,.165);
    if(part==6)c=vec3(.37,.36,.33);
    if(part==7)c=vec3(.72,.7,.64);
    diffuseColor.rgb=c;`
      );
  };

  m.addEventListener("dispose", () => tex.dispose());

  return m;
}

const el = (id) => document.getElementById(id);
const canvas = document.querySelector("canvas");
const renderer = new T.WebGLRenderer({ canvas, alpha: true, antialias: true });

renderer.shadowMap.enabled = true;

renderer.shadowMap.type = T.PCFShadowMap;

const scene = new T.Scene();
const camera = new T.PerspectiveCamera(42, 1, 0.04, 280);
const controls = new OrbitControls(camera, canvas);

controls.maxPolarAngle = Math.PI * 0.54;

controls.minDistance = 1.2;

controls.maxDistance = 80;

const sun = new T.DirectionalLight(0xffefd8, 2.35);

sun.castShadow = true;

sun.shadow.mapSize.set(2048, 2048);

Object.assign(sun.shadow.camera, {
  left: -19,
  right: 19,
  bottom: -19,
  top: 19,
  near: 1,
  far: 100,
});

sun.shadow.normalBias = 0.009;

sun.shadow.bias = -0.00012;

scene.add(sun, sun.target, new T.HemisphereLight(0xe2efff, 0xf4e8df, 1.72));

const ground = new T.Mesh(
  new T.PlaneGeometry(300, 300),
  new T.MeshStandardMaterial({ color: 0xb3b3ab })
);

ground.rotation.x = -Math.PI / 2;

ground.receiveShadow = true;

scene.add(ground);

let sample,
  object,
  plane,
  opening,
  close = true;

const render = () => renderer.render(scene, camera);

controls.addEventListener("change", render);

function world(e, n, h) {
  return new T.Vector3(
    e - sample.centre[0],
    h - sample.ground,
    sample.centre[1] - n
  );
}

function local({ origin: [e, n], right: [x, y] }, u, h, depth = 0) {
  return world(e + x * u + y * depth, n + y * u - x * depth, h);
}

function mesh() {
  if (object) {
    scene.remove(object);
    object.material.dispose();
    object.geometry.dispose();
  }

  const points = [],
    info = [],
    skip = new Set(sample.hidden.flatMap((i) => sample.walls[i].faces));

  for (const [i, p] of sample.planes.entries()) {
    const w = sample.walls[p.wall];
    w.faces.forEach((index) => skip.add(index));

    for (const [u, h, d, type] of windowMesh(w, p, close)) {
      points.push(...local(p, u, h, d).toArray());
      info.push(i, u, type);
    }
  }

  const { triangles: t, positions: v } = sample;

  for (let j = 0; j < t.length; j += 3) {
    if (skip.has(j)) continue;

    const tri = t
      .slice(j, j + 3)
      .map((k) => world(...v.slice(k * 3, k * 3 + 3)));

    const normal = T.Triangle.getNormal(...tri, new T.Vector3());
    const type = normal.y > 0.35 ? 5 : normal.y < -0.35 ? 6 : 7;

    for (const pt of tri) {
      points.push(...pt.toArray());
      info.push(-1, 0, type);
    }
  }

  const geometry = new T.BufferGeometry();
  geometry.setAttribute("position", new T.Float32BufferAttribute(points, 3));
  geometry.setAttribute("face", new T.Float32BufferAttribute(info, 3));
  geometry.computeVertexNormals();
  object = new T.Mesh(geometry, finish(sample, close));
  object.castShadow = true;
  object.receiveShadow = true;
  scene.add(object);
  el("flat").setAttribute("aria-pressed", String(!close));
  el("near").setAttribute("aria-pressed", String(close));
  el("depth").textContent = close ? Math.round(RECESS * 100) + " cm" : "Flat";
  el("cost").textContent = (points.length / 9).toLocaleString("en");
  render();
}

const outline = new T.LineLoop(
  new T.BufferGeometry(),
  new T.LineBasicMaterial({ color: 0x13efbe })
);

scene.add(outline);

function inspect(p, i, highlight = true) {
  plane = p;
  opening = i;
  const { origin, right, boxes } = p;

  const [kind, l, r, s, h] = boxes[i],
    c = (l + r) * 0.5;

  el("kind").textContent = kind + " size";
  el("size").textContent =
    (r - l).toFixed(2) + " × " + (h - s).toFixed(2) + " m";
  el("centre").textContent = origin
    .map((x, k) => (x + c * right[k]).toFixed(2))
    .join(" / ");
  el("sill").textContent = s.toFixed(2) + " – " + h.toFixed(2) + " m";
  outline.geometry.setFromPoints(
    [
      [l, s],
      [r, s],
      [r, h],
      [l, h],
    ].map(([u, v]) => local(p, u, v, 0.015))
  );
  outline.geometry.computeBoundingSphere();
  outline.visible = highlight;
  render();
}

function frame(detail) {
  const [x, y] = plane.right;
  const [, l, r, s, h] = plane.boxes[opening];
  const wall = sample.walls[plane.wall];
  const width = Math.hypot(wall.a[0] - wall.b[0], wall.a[1] - wall.b[1]);
  const height = Math.max(wall.a[2], wall.b[2]) - sample.ground;

  const size = detail
    ? Math.max(2.65, (1.25 * (r - l)) / Math.min(1, camera.aspect))
    : Math.max(6, (width * 1.62) / camera.aspect, height * 1.34);

  const target = local(
    plane,
    detail ? (l + r) * 0.5 : width * 0.5,
    detail
      ? (s + h) * 0.5
      : sample.ground + Math.max(1.65, Math.min(6, height * 0.48))
  );

  const front = new T.Vector3(y, 0, x),
    right = new T.Vector3(x, 0, -y);

  controls.target.copy(target);
  camera.position
    .copy(target)
    .addScaledVector(front, size * (detail ? 1.05 : 1.17))
    .addScaledVector(right, size * (detail ? 0.74 : 0.28));
  camera.position.y = detail ? target.y + 0.25 : 1.58;
  sun.target.position.copy(target);
  sun.position
    .copy(target)
    .addScaledVector(front, 27)
    .addScaledVector(right, -22);
  sun.position.y += 28;
  const entry = sample.planes[sample.focus].boxes.find((b) => b[0] === "door");
  ground.position.y = entry[3] - sample.ground - 0.045;
  controls.update();
  render();
}

function select(i) {
  sample = samples[i];
  Array.from(el("sites").children).forEach((b, k) =>
    b.setAttribute("aria-pressed", String(k === i))
  );
  el("caption").textContent =
    sample.area +
    "  ·  WCC " +
    sample.key.split("@")[0].slice(1) +
    "  ·  " +
    sample.planes.reduce((s, p) => s + p.boxes.length, 0) +
    " openings";
  const p = sample.planes[sample.focus];
  const door = p.boxes.findIndex((b) => b[0] === "door");

  const iBox = p.boxes.findIndex(
    ([kind], k) => kind === "window" && Math.abs(k - door) === 1
  );

  mesh();
  inspect(p, iBox < 0 ? door : iBox, false);
  frame(false);
}

function mode(value) {
  close = value;
  mesh();
}

el("near").onclick = () => mode(true);

el("flat").onclick = () => mode(false);

el("reset").onclick = () => select(samples.indexOf(sample));

el("focus").onclick = () => {
  outline.visible = false;
  frame(true);
};

document.onkeydown = (e) => {
  if (e.key === "1" || e.key === "2") mode(e.key === "2");
};

let start;

canvas.addEventListener("pointerdown", (e) => {
  start = [e.clientX, e.clientY];
});

canvas.addEventListener("click", (e) => {
  if (!start || Math.hypot(e.clientX - start[0], e.clientY - start[1]) > 4)
    return;
  const rect = canvas.getBoundingClientRect();
  const ray = new T.Raycaster();
  ray.setFromCamera(
    {
      x: (2 * (e.clientX - rect.x)) / rect.width - 1,
      y: 1 - (2 * (e.clientY - rect.y)) / rect.height,
    },
    camera
  );
  const hit = ray.intersectObject(object)[0];

  const p =
    hit && sample.planes[object.geometry.attributes.face.getX(hit.face.a)];

  if (p) {
    const delta = hit.point.clone().sub(local(p, 0, sample.ground));

    const u = delta.x * p.right[0] - delta.z * p.right[1],
      v = hit.point.y + sample.ground;

    const i = p.boxes.findIndex(
      ([, l, r, s, h]) => u >= l && u <= r && v >= s && v <= h
    );

    if (i >= 0) return inspect(p, i);
  }

  outline.visible = false;
  render();
});

function resize() {
  const { clientWidth: w, clientHeight: h } = canvas;
  renderer.setPixelRatio(Math.min(2, devicePixelRatio));
  renderer.setSize(w, h, false);
  camera.aspect = w / h;
  camera.updateProjectionMatrix();
  render();
}

samples.forEach(({ label }, i) => {
  const b = document.createElement("button");
  b.textContent = label;
  b.onclick = () => select(i);
  el("sites").append(b);
});

window.onresize = resize;

resize();

select(0);
