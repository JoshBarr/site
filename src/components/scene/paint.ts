import {
  CanvasTexture,
  Color,
  LinearSRGBColorSpace,
  Mesh,
  MeshBasicNodeMaterial,
  NoToneMapping,
  type PerspectiveCamera,
  QuadMesh,
  RenderTarget,
  Scene,
  type Texture,
  type WebGPURenderer,
} from "three/webgpu";
import {
  cameraFar,
  cameraNear,
  dFdx,
  dFdy,
  float,
  log,
  max,
  mix,
  perspectiveDepthToViewZ,
  positionView,
  screenSize,
  screenUV,
  smoothstep,
  texture,
  uniform,
  vec2,
  vec3,
  vec4,
} from "three/tsl";

/**
 * The opening drawing over the live scene. Borrow the buildings' actual
 * geometry, including the indirect draw lists. A change of face normal
 * gives a corner or roofline without drawing the triangles across a wall.
 */
export function createPaint(canvas: HTMLCanvasElement, depth: Texture) {
  const paper = new CanvasTexture(canvas);
  paper.flipY = false;
  paper.generateMipmaps = false;
  const sampled = texture(depth);
  const faces = new RenderTarget(canvas.width, canvas.height);
  const buildings = new Scene();
  const surface = new MeshBasicNodeMaterial();
  const normal = dFdx(positionView).cross(dFdy(positionView)).normalize();

  const z = perspectiveDepthToViewZ(
    sampled.sample(screenUV).r,
    cameraNear,
    cameraFar
  );

  // Don't draw through a hillside. Allow for the scene pass's MSAA.
  const visible = positionView.z.greaterThanEqual(z.mul(1.002));

  surface.fragmentNode = vec4(normal.mul(0.5).add(0.5), float(visible));

  const near = uniform(1);
  const far = uniform(1);
  const start = uniform(1);
  const span = uniform(1);
  const ink = uniform(0);
  const paint = uniform(0);

  const overlay = new MeshBasicNodeMaterial({
    transparent: true,
    depthTest: false,
    depthWrite: false,
  });

  // Space the sweep in log metres so the distant ranges and the nearby
  // waterfront both get time on screen. The sky comes first.
  const metres = perspectiveDepthToViewZ(
    sampled.sample(screenUV).r,
    near,
    far
  ).negate();

  const distance = start.sub(log(metres)).div(span).clamp();
  const drawing = texture(paper, screenUV).rgb;
  const face = texture(faces.texture, screenUV);
  const pixel = screenSize.reciprocal();
  const horizontal = face.sample(screenUV.add(pixel.mul(vec2(1, 0))));
  const vertical = face.sample(screenUV.add(pixel.mul(vec2(0, 1))));
  const edge = max(face.sub(horizontal).length(), face.sub(vertical).length());
  const outline = smoothstep(0.08, 0.72, edge);

  const building = vec3(0.085).add(
    vec3(0.45, 0.51, 0.49).mul(outline).mul(distance.mul(0.55).add(0.68))
  );

  const drawn = smoothstep(0, 0.2, ink.sub(distance.mul(0.8)));
  const wires = mix(drawing, building, face.a.mul(drawn));
  const front = distance.mul(0.72).add(face.a.mul(0.06));
  const alpha = smoothstep(front, front.add(0.22), paint).oneMinus();
  overlay.fragmentNode = vec4(wires, alpha);

  const quad = new QuadMesh(overlay);
  const clear = new Color();

  return {
    // The camera stays put. Keep the face map for the entire sweep, unless
    // the viewport changes. Only the depth under the drawing is live.
    trace(
      renderer: WebGPURenderer,
      scene: Scene,
      camera: PerspectiveCamera,
      source: Texture
    ) {
      sampled.value = source;

      // CanvasTexture updates reuse their allocation, even when the canvas
      // itself has changed size (for example on a phone rotating).
      if (faces.width !== canvas.width || faces.height !== canvas.height) {
        paper.dispose();
        faces.setSize(canvas.width, canvas.height);
      }

      paper.needsUpdate = true;
      buildings.clear();
      scene.getObjectByName("buildings")?.traverseVisible((child) => {
        if (
          !(child instanceof Mesh) ||
          !child.layers.test(camera.layers) ||
          !child.geometry.hasAttribute("extra")
        ) {
          return;
        }

        // Tile positions are in world space for both pooled and standalone
        // meshes. Skip the other copies used for mirrors and shadows.
        const copy = new Mesh(child.geometry, surface);
        copy.frustumCulled = false;
        buildings.add(copy);
      });

      const target = renderer.getRenderTarget();
      const alpha = renderer.getClearAlpha();
      renderer.getClearColor(clear);

      try {
        renderer.setRenderTarget(faces);
        renderer.setClearColor(0, 0);
        renderer.render(buildings, camera);
      } finally {
        renderer.setRenderTarget(target);
        renderer.setClearColor(clear, alpha);
      }
    },

    draw(
      renderer: WebGPURenderer,
      camera: PerspectiveCamera,
      source: Texture,
      closest: number,
      lines: number,
      filled: number
    ) {
      sampled.value = source;
      near.value = camera.near;
      far.value = camera.far;
      start.value = Math.log(Math.max(18000, closest * 6));
      span.value = start.value - Math.log(closest);
      ink.value = lines;
      paint.value = filled;

      const { toneMapping, outputColorSpace, autoClear } = renderer;

      try {
        // The composite is already display encoded. Blend onto it directly.
        renderer.autoClear = false;
        renderer.outputColorSpace = LinearSRGBColorSpace;
        renderer.toneMapping = NoToneMapping;
        quad.render(renderer);
      } finally {
        renderer.autoClear = autoClear;
        renderer.outputColorSpace = outputColorSpace;
        renderer.toneMapping = toneMapping;
      }
    },
    dispose() {
      buildings.clear();
      faces.dispose();
      paper.dispose();
      surface.dispose();
      overlay.dispose();
    },
  };
}
