// @vitest-environment happy-dom
import { BufferAttribute } from "three/webgpu";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import {
  sendRange,
  sendWhatsThere,
  startsEmpty,
} from "../../src/components/scene/upload";

/** As much of three's WebGPU backend as makes attributes' buffers. */
function fakeBackend() {
  const data = new Map<BufferAttribute, { buffer?: { size: number } }>();
  const whole: BufferAttribute[] = [];
  const sent: { start: number; count: number }[] = [];

  const backend = {
    isWebGPUBackend: true,
    device: {
      createBuffer: ({ size, usage }: { size: number; usage: number }) => ({
        size,
        usage,
      }),
    },
    get(attribute: BufferAttribute) {
      const found = data.get(attribute) ?? {};
      data.set(attribute, found);

      return found;
    },
    createAttribute: (attribute: BufferAttribute) => {
      whole.push(attribute);
    },
    createIndexAttribute: (attribute: BufferAttribute) => {
      whole.push(attribute);
    },
    updateAttribute(attribute: BufferAttribute) {
      sent.push(...attribute.updateRanges);
      attribute.clearUpdateRanges();
    },
  };

  return { backend, whole, sent };
}

beforeEach(() => {
  vi.stubGlobal("GPUBufferUsage", {
    VERTEX: 32,
    INDEX: 16,
    COPY_SRC: 4,
    COPY_DST: 8,
  });
});

afterEach(() => vi.unstubAllGlobals());

const room = () => new BufferAttribute(new Float32Array(3000), 3);

it("sends only what's been queued as a buffer with room to spare is made", () => {
  const { backend, whole, sent } = fakeBackend();
  sendWhatsThere({ backend });
  const attribute = startsEmpty(room());
  sendRange(attribute, 30, 60);
  backend.createAttribute(attribute);

  expect(backend.get(attribute).buffer).toEqual({ size: 12000, usage: 44 });
  expect(sent).toEqual([{ start: 30, count: 60 }]);
  expect(attribute.updateRanges).toEqual([]);
  expect(whole).toEqual([]);
});

it("makes an index's buffer an index, and sends nothing if nothing's there", () => {
  const { backend, whole, sent } = fakeBackend();
  sendWhatsThere({ backend });
  const index = startsEmpty(new BufferAttribute(new Uint16Array(7), 1));
  backend.createIndexAttribute(index);

  expect(backend.get(index).buffer).toEqual({ size: 16, usage: 28 });
  expect([sent, whole]).toEqual([[], []]);
});

it("leaves every other attribute to three, and all of one that's made again", () => {
  const { backend, whole } = fakeBackend();
  const { createAttribute } = backend;
  const restore = sendWhatsThere({ backend });
  const [other, again] = [room(), startsEmpty(room())];
  sendRange(other, 0, 3);
  backend.createAttribute(other);
  expect(whole).toEqual([other]);
  expect(other.updateRanges).toHaveLength(1);

  // Its ranges have gone, and with the buffer what they sent.
  backend.createAttribute(again);
  delete backend.get(again).buffer;
  backend.createAttribute(again);
  expect(whole).toEqual([other, again]);

  restore();
  expect(backend.createAttribute).toBe(createAttribute);
});

it("leaves the WebGL fallback alone", () => {
  const { backend } = fakeBackend();
  const { createAttribute } = backend;
  sendWhatsThere({ backend: { ...backend, isWebGPUBackend: false } });

  expect(backend.createAttribute).toBe(createAttribute);
});
