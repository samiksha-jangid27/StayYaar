import { test } from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { createRoomScene } from '../src/components/room/scene.mjs';

// Real geometry/materials and scene graph; replace only the GPU and browser scheduling.
// Actual WebGL appearance and controls are checked in the browser walkthrough.
function fixture() {
  const names = [
    'window',
    'document',
    'ResizeObserver',
    'requestAnimationFrame',
    'cancelAnimationFrame',
  ];
  const previous = new Map(
    names.map((name) => [name, Object.getOwnPropertyDescriptor(globalThis, name)]),
  );
  const frames = new Map(),
    renderers = [],
    resources = new Map(),
    observers = [];
  let sequence = 0;
  const document = new EventTarget();
  document.hidden = false;
  Object.assign(globalThis, {
    window: { devicePixelRatio: 3 },
    document,
    requestAnimationFrame: (fn) => {
      const id = ++sequence;
      frames.set(id, fn);
      return id;
    },
    cancelAnimationFrame: (id) => frames.delete(id),
    ResizeObserver: class {
      constructor(fn) {
        this.fn = fn;
        observers.push(this);
      }
      observe() {
        this.fn();
      }
      disconnect() {
        this.disconnected = true;
      }
    },
  });
  const host = {
    children: [],
    appendChild(node) {
      this.children.push(node);
    },
    getBoundingClientRect() {
      return { width: 600, height: 360 };
    },
  };
  class Renderer {
    constructor() {
      renderers.push(this);
      this.shadowMap = {};
      this.domElement = new EventTarget();
      this.domElement.setAttribute = () => {};
      this.domElement.setPointerCapture = () => {};
      this.domElement.remove = () => {
        host.children = host.children.filter((node) => node !== this.domElement);
      };
      this.draws = 0;
      this.disposals = 0;
    }
    setPixelRatio(value) {
      this.ratio = value;
    }
    setSize(width, height) {
      this.size = [width, height];
    }
    render(scene, camera) {
      this.cameraPosition = camera.position.clone();
      this.draws++;
      scene.traverse((node) => {
        for (const resource of [
          node.geometry,
          ...(Array.isArray(node.material) ? node.material : [node.material]),
          node.material?.map,
          node.material?.bumpMap,
        ]) {
          if (resource && !resources.has(resource)) {
            resources.set(resource, 0);
            resource.addEventListener('dispose', () =>
              resources.set(resource, resources.get(resource) + 1),
            );
          }
        }
      });
    }
    dispose() {
      this.disposals++;
    }
    forceContextLoss() {
      this.lost = true;
    }
  }
  return {
    host,
    frames,
    renderers,
    resources,
    observers,
    document,
    T: { ...THREE, WebGLRenderer: Renderer },
    frame(time) {
      const entry = frames.entries().next().value;
      assert.ok(entry, 'A render should have been scheduled');
      frames.delete(entry[0]);
      entry[1](time);
    },
    restore() {
      for (const name of names) {
        const descriptor = previous.get(name);
        if (descriptor) Object.defineProperty(globalThis, name, descriptor);
        else delete globalThis[name];
      }
    },
  };
}

test('room rendering stops when idle or hidden and releases resources after route changes', () => {
  const f = fixture();
  let room;
  try {
    room = createRoomScene(f.T, RoundedBoxGeometry, f.host, { occupants: 2 });
    const renderer = f.renderers[0];
    assert.equal(renderer.ratio, 1.5);
    assert.deepEqual(renderer.size, [600, 360]);
    f.frame(100);
    assert.equal(f.frames.size, 0, 'A still scene does not run a perpetual render loop');
    room.setMotion(true);
    f.frame(140);
    assert.equal(f.frames.size, 1);
    room.setVisible(false);
    assert.equal(f.frames.size, 0);
    f.document.dispatchEvent(new Event('visibilitychange'));
    assert.equal(f.frames.size, 0);
    f.document.hidden = true;
    room.setVisible(true);
    assert.equal(f.frames.size, 0);
    f.document.hidden = false;
    f.document.dispatchEvent(new Event('visibilitychange'));
    assert.equal(f.frames.size, 1);
    room.setMotion(false, true);
    room.rotate(0.5);
    f.frame(180);
    assert.equal(f.frames.size, 0, 'Reduced motion uses one explicit render');
    assert.ok(f.resources.size > 10);
    room.dispose();
    room.dispose();
    assert.equal(f.frames.size, 0);
    assert.equal(renderer.disposals, 1);
    assert.equal(renderer.lost, true);
    assert.equal(f.host.children.length, 0);
    assert.ok(f.observers.every((item) => item.disconnected));
    assert.ok(
      [...f.resources.values()].every((count) => count === 1),
      'All used geometries/materials are disposed exactly once',
    );
    room.rotate(0.2);
    assert.equal(f.frames.size, 0);
  } finally {
    room?.dispose();
    f.restore();
  }
});

test('a lost WebGL context cancels work and requests the accessible illustration fallback', () => {
  const f = fixture();
  let room,
    failures = 0;
  try {
    room = createRoomScene(f.T, RoundedBoxGeometry, f.host, {
      onFailure: () => {
        failures++;
      },
    });
    const event = new Event('webglcontextlost', { cancelable: true });
    f.renderers[0].domElement.dispatchEvent(event);
    assert.equal(event.defaultPrevented, true);
    assert.equal(failures, 1);
    assert.equal(f.frames.size, 0);
    assert.equal(f.host.children.length, 0);
    f.renderers[0].domElement.dispatchEvent(new Event('webglcontextlost'));
    assert.equal(failures, 1);
  } finally {
    room?.dispose();
    f.restore();
  }
});

test('scene initialisation failures also release the newly created renderer', () => {
  const f = fixture();
  try {
    class BrokenGeometry {
      constructor() {
        throw new Error('Geometry allocation fixture');
      }
    }
    assert.throws(() => createRoomScene(f.T, BrokenGeometry, f.host, {}), /Geometry allocation/);
    assert.equal(f.renderers[0].disposals, 1);
    assert.equal(f.renderers[0].lost, true);
    assert.equal(f.host.children.length, 0);
    assert.equal(f.frames.size, 0);
  } finally {
    f.restore();
  }
});

test('camera presets work without a perpetual loop and reduced motion skips interpolation', () => {
  const f = fixture();
  let room;
  try {
    room = createRoomScene(f.T, RoundedBoxGeometry, f.host, {});
    room.setMotion(false, true);
    f.frame(100);
    const overview = f.renderers[0].cameraPosition.clone();
    room.setView('bedroom');
    f.frame(140);
    const bedroom = f.renderers[0].cameraPosition.clone();
    assert.ok(overview.distanceTo(bedroom) > 1);
    assert.equal(f.frames.size, 0, 'A reduced-motion camera change uses one explicit frame');
    room.setView('living');
    f.frame(180);
    assert.ok(bedroom.distanceTo(f.renderers[0].cameraPosition) > 1);
    assert.equal(f.frames.size, 0);
    room.reset();
    f.frame(220);
    assert.ok(overview.distanceTo(f.renderers[0].cameraPosition) < 0.001);
    room.setView('unknown');
    assert.equal(f.frames.size, 0, 'Unknown camera presets do not schedule work');
  } finally {
    room?.dispose();
    f.restore();
  }
});
