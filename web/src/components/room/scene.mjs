// Original architectural study. Geometry, surface grain and lighting are
// generated locally. No model/texture service, remote assets or scene subscription.
export function createRoomScene(T, RoundedBoxGeometry, host, { occupants = 1, onFailure }) {
  const renderer = new T.WebGLRenderer({
    antialias: true,
    alpha: true,
    powerPreference: 'low-power',
  });
  const geometries = new Set(),
    materials = new Map(),
    textures = new Set(),
    teardowns = [];
  let disposed = false;
  function dispose() {
    if (disposed) return;
    disposed = true;
    for (const teardown of teardowns.reverse()) teardown();
    for (const geometry of geometries) geometry.dispose();
    for (const mat of materials.values()) mat.dispose();
    for (const texture of textures) texture.dispose();
    renderer.dispose();
    renderer.forceContextLoss();
    renderer.domElement.remove();
  }
  try {
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.5));
    renderer.shadowMap.enabled = true;
    renderer.shadowMap.type = T.PCFShadowMap;
    renderer.outputColorSpace = T.SRGBColorSpace;
    renderer.toneMapping = T.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.05;
    renderer.domElement.setAttribute('aria-hidden', 'true');
    host.appendChild(renderer.domElement);
    const scene = new T.Scene(),
      camera = new T.PerspectiveCamera(36, 1, 0.1, 100);
    const room = new T.Group();
    scene.add(room);

    // Deterministic fine surface grain. Data textures work without a canvas/DOM.
    function grain(wood = false) {
      const size = 128,
        data = new Uint8Array(size * size * 4);
      let seed = 47;
      for (let y = 0; y < size; y++)
        for (let x = 0; x < size; x++) {
          seed = (seed * 16807) % 2147483647;
          const noise = seed / 2147483647;
          const v = wood
            ? 145 + Math.sin(x * 0.52 + Math.sin(y * 0.055) * 2) * 24 + noise * 16
            : 180 + noise * 55;
          const i = (y * size + x) * 4;
          data[i] = data[i + 1] = data[i + 2] = v;
          data[i + 3] = 255;
        }
      const texture = new T.DataTexture(data, size, size);
      texture.wrapS = texture.wrapT = T.RepeatWrapping;
      texture.repeat.set(wood ? 3 : 4, wood ? 1 : 4);
      texture.needsUpdate = true;
      textures.add(texture);
      return texture;
    }
    const timber = grain(true),
      plaster = grain(),
      fabric = grain();
    function material(key, color, props = {}) {
      if (!materials.has(key))
        materials.set(key, new T.MeshStandardMaterial({ color, roughness: 0.78, ...props }));
      return materials.get(key);
    }
    const walnut = material('walnut', '#755039', {
      map: timber,
      bumpMap: timber,
      bumpScale: 0.025,
      roughness: 0.58,
    });
    const oak = material('oak', '#ba966a', { map: timber, bumpMap: timber, bumpScale: 0.018 });
    const concrete = material('concrete', '#b2aaa0', { bumpMap: plaster, bumpScale: 0.045 });
    const wall = material('wall', '#d2c8b8', { bumpMap: plaster, bumpScale: 0.025 });
    const linen = material('linen', '#e9e3d7', {
      bumpMap: fabric,
      bumpScale: 0.023,
      roughness: 0.98,
    });
    const rust = material('rust', '#a65b3d', {
      bumpMap: fabric,
      bumpScale: 0.018,
      roughness: 0.95,
    });
    const metal = material('metal', '#333a38', { metalness: 0.82, roughness: 0.32 });
    const bronze = material('bronze', '#bd8250', { metalness: 0.74, roughness: 0.3 });
    const warm = material('warm', '#fff0d8', { emissive: '#ffc581', emissiveIntensity: 2.2 });
    const glass = material('glass', '#bdced0', {
      metalness: 0.2,
      roughness: 0.1,
      transparent: true,
      opacity: 0.2,
      depthWrite: false,
    });
    function mesh(geometry, surface, pos, parent = room) {
      geometries.add(geometry);
      const object = new T.Mesh(
        geometry,
        typeof surface === 'string' ? material(surface, surface) : surface,
      );
      object.position.set(...pos);
      object.castShadow = true;
      object.receiveShadow = true;
      parent.add(object);
      return object;
    }
    const box = (w, h, d, surface, x, y, z, r = 0.015, parent = room) =>
      mesh(
        new RoundedBoxGeometry(w, h, d, 2, Math.min(r, w / 3, h / 3, d / 3)),
        surface,
        [x, y, z],
        parent,
      );
    const cylinder = (r1, r2, h, surface, x, y, z) =>
      mesh(new T.CylinderGeometry(r1, r2, h, 32), surface, [x, y, z]);
    function rod(a, b, r, surface) {
      const start = new T.Vector3(...a),
        end = new T.Vector3(...b),
        direction = end.clone().sub(start);
      const object = cylinder(r, r, direction.length(), surface, 0, 0, 0);
      object.position.copy(start.add(end).multiplyScalar(0.5));
      object.quaternion.setFromUnitVectors(new T.Vector3(0, 1, 0), direction.normalize());
      return object;
    }

    // Cantilevered architectural section with real thickness and parquet joints.
    box(6.7, 0.23, 4.9, concrete, 0, -0.14, 0, 0.035);
    box(6.45, 0.05, 4.68, oak, 0, 0.005, 0);
    for (let i = 0; i < 22; i++) {
      const x = -3.1 + i * 0.294;
      box(0.008, 0.004, 4.57, '#6d5138', x, 0.034, 0, 0.001);
      for (let j = 0; j < 3; j++)
        box(
          0.284,
          0.004,
          0.008,
          '#8f6c4c',
          x + 0.143,
          0.036,
          -1.4 + j * 1.58 + (i % 2) * 0.4,
          0.001,
        );
    }
    box(6.7, 0.16, 4.9, metal, 0, -0.32, 0);
    box(0.14, 2.85, 4.72, wall, -3.26, 1.42, 0);
    box(2.45, 2.85, 0.14, wall, -1.96, 1.42, -2.36);
    box(6.4, 0.07, 0.06, metal, 0, 0.09, -2.25);
    // Floor-to-ceiling glazing in the living zone, with joinery and pleated linen.
    box(3.92, 0.12, 0.22, concrete, 1.25, 2.8, -2.35);
    for (const x of [-0.68, 1.21, 3.12]) box(0.055, 2.72, 0.12, metal, x, 1.4, -2.35);
    box(3.82, 0.045, 0.11, metal, 1.22, 1.1, -2.35);
    box(3.8, 2.6, 0.035, glass, 1.22, 1.39, -2.34);
    const view = box(
      3.84,
      2.7,
      0.02,
      material('view', '#53605f', { emissive: '#6f827b', emissiveIntensity: 0.24 }),
      1.22,
      1.4,
      -2.45,
    );
    for (let i = 0; i < 12; i++) {
      const curtain = box(0.075, 2.63, 0.08, linen, 2.65 + i * 0.042, 1.43, -2.16, 0.03);
      curtain.rotation.y = Math.sin(i) * 0.14;
    }
    // Bedroom / living divider: a screen, not a sealed box hiding the furniture.
    for (let i = 0; i < 12; i++)
      box(0.048, 2.34, 0.11, walnut, -0.53, 0.0 + 1.23, -1.88 + i * 0.112);
    box(0.17, 0.07, 1.4, walnut, -0.53, 2.4, -1.26);
    box(0.16, 0.07, 1.4, walnut, -0.53, 0.06, -1.26);
    // Recessed light across the headboard, with a dimensional timber panel.
    box(2.54, 1.17, 0.12, walnut, -1.94, 0.68, -2.19);
    box(2.45, 0.025, 0.04, warm, -1.94, 1.28, -2.1);
    const beds = occupants > 1 ? [-2.53, -1.22] : [-1.95];
    for (const x of beds) {
      const w = occupants > 1 ? 1.06 : 1.94;
      box(w, 0.19, 2.35, walnut, x, 0.24, -0.69, 0.025);
      box(w - 0.06, 0.23, 2.22, linen, x, 0.44, -0.69, 0.09);
      box(w - 0.04, 0.08, 1.42, rust, x, 0.58, -0.2, 0.055);
      box(
        w - 0.06,
        0.04,
        0.3,
        material('fold', '#bb7e5d', { bumpMap: fabric, bumpScale: 0.02 }),
        x,
        0.64,
        -0.77,
        0.025,
      );
      for (let i = 0; i < 2; i++) {
        const pillow = box(
          w * 0.41,
          0.16,
          0.46,
          linen,
          x + (i ? 1 : -1) * w * 0.235,
          0.61,
          -1.52,
          0.09,
        );
        pillow.rotation.y = (i ? 1 : -1) * 0.05;
      }
      for (const lx of [-1, 1])
        for (const lz of [-1, 1])
          box(0.06, 0.2, 0.06, metal, x + lx * (w / 2 - 0.13), 0.11, -0.69 + lz * 0.98, 0.01);
    }
    // Two bedside lights make the evening state a lighting change, not a tint.
    for (const x of [-3.02, -0.87]) {
      box(0.33, 0.08, 0.4, walnut, x, 0.6, -1.73);
      cylinder(0.1, 0.1, 0.018, bronze, x, 0.65, -1.73);
      cylinder(0.013, 0.013, 0.28, bronze, x, 0.8, -1.73);
      mesh(new T.SphereGeometry(0.11, 24, 16), warm, [x, 0.98, -1.73]);
    }
    // Woven rug, a softly upholstered sofa and a walnut coffee table.
    box(
      2.7,
      0.025,
      2.7,
      material('rug', '#8c8a7d', { bumpMap: fabric, bumpScale: 0.035 }),
      1.66,
      0.055,
      0.52,
      0.03,
    );
    for (let i = 0; i < 24; i++)
      box(2.66, 0.002, 0.008, '#a9a28e', 1.66, 0.071, -0.75 + i * 0.11, 0.001);
    box(2.42, 0.3, 0.95, linen, 1.57, 0.3, -0.76, 0.15);
    box(2.5, 0.65, 0.26, linen, 1.57, 0.65, -1.17, 0.12);
    for (const x of [0.39, 2.74]) box(0.25, 0.57, 0.97, linen, x, 0.5, -0.77, 0.1);
    for (const x of [0.93, 2.09]) {
      const cushion = box(
        0.67,
        0.4,
        0.15,
        material('cushion', '#7e8576', { bumpMap: fabric, bumpScale: 0.02 }),
        x,
        0.69,
        -0.99,
        0.08,
      );
      cushion.rotation.x = -0.12;
    }
    cylinder(0.65, 0.65, 0.065, walnut, 1.58, 0.51, 0.73);
    for (let i = 0; i < 3; i++) {
      const angle = (i * Math.PI * 2) / 3;
      rod(
        [1.58 + Math.cos(angle) * 0.4, 0.08, 0.73 + Math.sin(angle) * 0.4],
        [1.58 + Math.cos(angle) * 0.32, 0.48, 0.73 + Math.sin(angle) * 0.32],
        0.025,
        metal,
      );
    }
    box(0.32, 0.04, 0.24, '#ccc7b8', 1.54, 0.57, 0.7, 0.005);
    const book = box(0.31, 0.035, 0.23, '#8a4d36', 1.55, 0.61, 0.7, 0.005);
    book.rotation.y = 0.12;
    cylinder(
      0.065,
      0.055,
      0.12,
      material('ceramic', '#b4b0a2', { roughness: 0.36 }),
      1.88,
      0.6,
      0.88,
    );
    // Desk and tapered chair with a subtle metallic laptop.
    box(1.5, 0.065, 0.56, walnut, 2.18, 0.98, -2.03);
    for (const x of [1.54, 2.82]) box(0.035, 0.91, 0.05, metal, x, 0.51, -2.03);
    box(0.51, 0.025, 0.33, metal, 2.15, 1.04, -2.01);
    const screen = box(0.51, 0.32, 0.018, metal, 2.15, 1.21, -2.14);
    screen.rotation.x = -0.14;
    box(
      0.46,
      0.27,
      0.006,
      material('screen', '#343e3f', { emissive: '#83918e', emissiveIntensity: 0.25 }),
      2.15,
      1.21,
      -2.127,
    );
    box(0.45, 0.08, 0.42, walnut, 2.2, 0.56, -1.48, 0.06);
    box(0.45, 0.43, 0.06, walnut, 2.2, 0.79, -1.27, 0.06);
    for (const x of [2.02, 2.38]) rod([x, 0.08, -1.3], [x, 0.54, -1.56], 0.022, metal);
    // Sculptural floor lamp, framed art and a broad-leaf indoor plant.
    cylinder(0.18, 0.2, 0.045, metal, 3, 0.08, -0.8);
    cylinder(0.013, 0.013, 1.8, bronze, 3, 1, -0.8);
    const shade = mesh(
      new T.ConeGeometry(0.28, 0.3, 40, 1, true),
      material('shade', '#d7c8b0', { side: T.DoubleSide }),
      [3, 1.98, -0.8],
    );
    cylinder(0.23, 0.23, 0.012, warm, 3, 1.83, -0.8);
    const lamp = new T.PointLight('#ffc07a', 8, 7, 2);
    lamp.position.set(2.8, 1.6, -0.75);
    room.add(lamp);
    box(0.045, 0.84, 0.63, walnut, -3.16, 1.8, 0.82);
    box(0.05, 0.74, 0.54, '#d6c8ae', -3.13, 1.8, 0.82);
    const art = mesh(new T.CircleGeometry(0.2, 40), rust, [-3.096, 1.83, 0.82]);
    art.rotation.y = Math.PI / 2;
    cylinder(
      0.23,
      0.17,
      0.48,
      material('pot', '#675d4e', { bumpMap: plaster, bumpScale: 0.02 }),
      2.82,
      0.29,
      1.55,
    );
    for (let i = 0; i < 8; i++) {
      const a = i * 2.4,
        y = 0.68 + i * 0.12;
      rod(
        [2.82, 0.47, 1.55],
        [2.82 + Math.cos(a) * 0.28, y, 1.55 + Math.sin(a) * 0.26],
        0.009,
        '#404936',
      );
      const leaf = mesh(
        new T.SphereGeometry(0.2, 16, 10),
        material('leaf', '#4c5b44', { roughness: 0.45 }),
        [2.82 + Math.cos(a) * 0.28, y, 1.55 + Math.sin(a) * 0.26],
      );
      leaf.scale.set(1, 0.09, 1.8);
      leaf.rotation.set(0.3, a, 0.3);
    }
    // Small entry bench / shoe ledge makes the front edge read as a home.
    box(1.3, 0.09, 0.4, walnut, -1.6, 0.38, 1.92);
    for (const x of [-2.13, -1.08]) box(0.06, 0.32, 0.33, metal, x, 0.18, 1.92);
    box(0.34, 0.08, 0.28, linen, -1.97, 0.46, 1.92, 0.04);

    const ambient = new T.HemisphereLight('#b9c8d0', '#222526', 1.15);
    scene.add(ambient);
    const light = new T.DirectionalLight('#ffdfb4', 3.2);
    light.position.set(2, 7, 3);
    light.castShadow = true;
    light.shadow.mapSize.set(1024, 1024);
    Object.assign(light.shadow.camera, { left: -6, right: 6, top: 6, bottom: -6 });
    light.shadow.normalBias = 0.035;
    light.shadow.bias = -0.0002;
    light.shadow.radius = 4;
    scene.add(light);
    const rim = new T.DirectionalLight('#adc4dc', 1.8);
    rim.position.set(-4, 3, -5);
    scene.add(rim);
    const fill = new T.DirectionalLight('#ffbc7e', 0.6);
    fill.position.set(5, 2, 0);
    scene.add(fill);
    const ground = mesh(
      new T.PlaneGeometry(100, 100),
      new T.ShadowMaterial({ opacity: 0.24 }),
      [0, -0.44, 0],
      scene,
    );
    ground.rotation.x = -Math.PI / 2;
    ground.castShadow = false;
    materials.set('ground-shadow', ground.material);
    teardowns.push(() => light.shadow.map?.dispose());

    let visible = true,
      motion = false,
      reduced = false,
      frameId = 0,
      lastFrame = 0,
      target = 0,
      drag = null,
      viewName = 'overview',
      aspect = 1;
    const views = {
      overview: { position: new T.Vector3(8, 6.9, 9.5), look: new T.Vector3(0, 0.9, 0) },
      bedroom: { position: new T.Vector3(4.2, 4.5, 7.8), look: new T.Vector3(-1.5, 0.7, -0.45) },
      living: { position: new T.Vector3(6.8, 3.7, 7.4), look: new T.Vector3(1.5, 0.7, -0.4) },
    };
    const cameraTarget = new T.Vector3(),
      look = new T.Vector3(0, 0.9, 0),
      lookTarget = new T.Vector3();
    function viewTargets() {
      const v = views[viewName],
        scale = Math.max(1, 1.25 / aspect);
      cameraTarget.copy(v.position).sub(v.look).multiplyScalar(scale).add(v.look);
      lookTarget.copy(v.look);
    }
    viewTargets();
    camera.position.copy(cameraTarget);
    camera.lookAt(look);
    teardowns.push(() => cancelAnimationFrame(frameId));
    function request() {
      if (!disposed && visible && !document.hidden && !frameId)
        frameId = requestAnimationFrame(draw);
    }
    function draw(time) {
      frameId = 0;
      if (disposed || !visible || document.hidden) return;
      if (time - lastFrame < 32) {
        request();
        return;
      }
      lastFrame = time;
      room.rotation.y = reduced ? target : T.MathUtils.lerp(room.rotation.y, target, 0.1);
      camera.position.lerp(cameraTarget, reduced ? 1 : 0.085);
      look.lerp(lookTarget, reduced ? 1 : 0.085);
      const offset = motion && !reduced ? Math.sin(time * 0.00022) * 0.018 : 0;
      camera.lookAt(look.x + offset, look.y, look.z);
      renderer.render(scene, camera);
      if (
        motion ||
        Math.abs(room.rotation.y - target) > 0.001 ||
        camera.position.distanceTo(cameraTarget) > 0.002 ||
        look.distanceTo(lookTarget) > 0.002
      )
        request();
    }
    function resize() {
      const { width, height } = host.getBoundingClientRect();
      if (!width || !height) return;
      aspect = width / height;
      camera.aspect = aspect;
      camera.updateProjectionMatrix();
      viewTargets();
      camera.position.copy(cameraTarget);
      look.copy(lookTarget);
      renderer.setSize(width, height, false);
      request();
    }
    const observer = new ResizeObserver(resize);
    teardowns.push(() => observer.disconnect());
    observer.observe(host);
    resize();
    function down(e) {
      if (e.button !== 0) return;
      drag = { x: e.clientX, target };
      renderer.domElement.setPointerCapture(e.pointerId);
    }
    function move(e) {
      if (!drag) return;
      target = T.MathUtils.clamp(drag.target + (e.clientX - drag.x) * 0.004, -0.85, 0.85);
      request();
    }
    function up() {
      drag = null;
    }
    function lost(e) {
      e.preventDefault();
      if (!disposed) {
        dispose();
        onFailure?.();
      }
    }
    const events = [
      ['pointerdown', down],
      ['pointermove', move],
      ['pointerup', up],
      ['pointercancel', up],
      ['webglcontextlost', lost],
    ];
    for (const [name, handler] of events) renderer.domElement.addEventListener(name, handler);
    document.addEventListener('visibilitychange', request);
    teardowns.push(() => {
      document.removeEventListener('visibilitychange', request);
      for (const [name, handler] of events) renderer.domElement.removeEventListener(name, handler);
    });
    return {
      rotate(delta) {
        target = T.MathUtils.clamp(target + delta, -0.85, 0.85);
        request();
      },
      reset() {
        target = 0;
        viewName = 'overview';
        viewTargets();
        request();
      },
      setView(value) {
        if (!views[value]) return;
        viewName = value;
        target = 0;
        viewTargets();
        request();
      },
      setVisible(value) {
        visible = value;
        if (!value) {
          cancelAnimationFrame(frameId);
          frameId = 0;
        } else request();
      },
      setMotion(value, reduce = false) {
        motion = value;
        reduced = reduce;
        request();
      },
      setMood(night) {
        lamp.intensity = night ? 13 : 3;
        ambient.intensity = night ? 0.6 : 1.15;
        light.intensity = night ? 1.3 : 3.2;
        rim.intensity = night ? 2 : 1.8;
        fill.intensity = night ? 1.3 : 0.6;
        light.color.set(night ? '#d3dcf1' : '#ffdfb4');
        view.material.color.set(night ? '#24333c' : '#53605f');
        warm.emissiveIntensity = night ? 3 : 1.2;
        shade.material.color.set(night ? '#caa16c' : '#d7c8b0');
        request();
      },
      dispose,
    };
  } catch (error) {
    dispose();
    throw error;
  }
}
