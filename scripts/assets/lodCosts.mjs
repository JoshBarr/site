// This test-only adapter observes the buffers and sampled textures Three
// actually binds. Shared resources count once per representation.
export function resources(renderer, render) {
  const { backend, info } = renderer;
  const { draw } = backend;

  const buffers = new Set(),
    textures = new Set();

  backend.draw = function (object, ...args) {
    const result = draw.call(this, object, ...args);

    for (const buffer of object.getVertexBuffers()) buffers.add(buffer);
    const index = object.getIndex();

    if (index) buffers.add(index);

    for (const group of object.getBindings()) {
      for (const binding of group.bindings) {
        if (binding.isSampledTexture && binding.texture)
          textures.add(binding.texture);
      }
    }

    return result;
  };

  try {
    info.reset();
    render();
    const { triangles, drawCalls } = info.render;

    if (!triangles || !drawCalls) throw Error("Missing model draw");

    let geometryBytes = 0,
      textureBytes = 0;

    for (const buffer of buffers) geometryBytes += buffer.array.byteLength;

    for (const map of textures) {
      let bytes = info.memoryMap.get(map)?.size;

      // Three records one byte for compressed textures and can miss the
      // dimensions of a cube uploaded as six DataTextures (the vehicle sky).
      if (map.isCompressedTexture) {
        bytes = map.mipmaps.reduce((n, mip) => n + mip.data.byteLength, 0);
      } else if (map.isCubeTexture && map.image[0]?.isDataTexture) {
        bytes = map.image.reduce(
          (n, face) => n + face.image.data.byteLength,
          0
        );

        if (map.generateMipmaps) bytes = Math.round((bytes * 4) / 3);
      }

      if (!Number.isFinite(bytes) || !bytes)
        throw Error("Untracked texture " + map.name);
      textureBytes += bytes;
    }

    return {
      triangles,
      drawCalls,
      geometryBytes,
      textureBytes,
      textures: textures.size,
    };
  } finally {
    backend.draw = draw;
  }
}

// Warm, isolated pass times in microseconds. Resolve previous passes before
// each measurement. All draws in a synchronous batch share one Three frame.
export async function timings(renderer, render) {
  const batch = 12;

  const cpu = [],
    gpu = [];

  const timestamps = renderer.backend.trackTimestamp;

  if (timestamps) await renderer.resolveTimestampsAsync();

  for (let trial = 0; trial < 5; trial++) {
    const start = performance.now();

    for (let i = 0; i < batch; i++) render();
    cpu.push(((performance.now() - start) * 1000) / batch);

    if (timestamps) {
      const duration = await renderer.resolveTimestampsAsync();

      if (Number.isFinite(duration)) gpu.push((duration * 1000) / batch);
    }
  }

  const median = (times) => times.sort((a, b) => a - b)[2] || null;

  return { cpu: median(cpu), gpu: median(gpu) };
}
