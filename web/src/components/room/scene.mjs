// Loaded only when the room enters the viewport. All geometry is authored here;
// no models, HDR environments, texture downloads or external scene services.
export function createRoomScene(T, RoundedBoxGeometry, host, { occupants = 1, onFailure }) {
  const renderer = new T.WebGLRenderer({
    antialias: true,
    alpha: true,
    powerPreference: 'low-power',
  });
  const geometries = new Set(),
    materials = new Map(),
    teardowns = [];
  let disposed = false;
  function dispose() {
    if (disposed) return;
    disposed = true;
    for (const teardown of teardowns.reverse()) teardown();
    for (const geometry of geometries) geometry.dispose();
    for (const mat of materials.values()) mat.dispose();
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
    renderer.toneMappingExposure = 1.15;
    renderer.domElement.setAttribute('aria-hidden', 'true');
    host.appendChild(renderer.domElement);
    const scene = new T.Scene(),
      camera = new T.OrthographicCamera(-4, 4, 4, -4, 0.1, 60);
    camera.position.set(7, 6, 8);
    camera.lookAt(0, 1, 0);
    const room = new T.Group();
    scene.add(room);
    const material = (color) => {
      if (!materials.has(color))
        materials.set(
          color,
          new T.MeshStandardMaterial({ color, roughness: 0.82, metalness: 0.02 }),
        );
      return materials.get(color);
    };
    function mesh(geometry, color, position, parent = room) {
      geometries.add(geometry);
      const object = new T.Mesh(geometry, typeof color === 'string' ? material(color) : color);
      object.position.set(...position);
      object.castShadow = true;
      object.receiveShadow = true;
      parent.add(object);
      return object;
    }
    const box = (w, h, d, color, x, y, z, r = 0.05, parent = room) =>
      mesh(
        new RoundedBoxGeometry(w, h, d, 2, Math.min(r, w / 3, h / 3, d / 3)),
        color,
        [x, y, z],
        parent,
      );
    const cylinder = (r1, r2, h, color, x, y, z) =>
      mesh(new T.CylinderGeometry(r1, r2, h, 20), color, [x, y, z]);
    box(4.4, 0.24, 3.8, '#c58d63', 0, -0.1, 0, 0.09);
    box(4.15, 0.05, 3.55, '#e6c69f', 0, 0.04, 0, 0.02);
    for (let i = 0; i < 13; i++)
      box(0.012, 0.006, 3.48, '#d3af88', -1.98 + i * 0.33, 0.071, 0, 0.001);
    box(0.15, 2.85, 3.72, '#e6dccb', -2.12, 1.45, 0);
    box(0.09, 0.16, 3.6, '#c3b7a1', -2.01, 0.18, 0);
    // Back wall with an actual arched opening, rather than a window pasted on a box.
    const wall = new T.Shape();
    wall.moveTo(-2.2, 0);
    wall.lineTo(2.2, 0);
    wall.lineTo(2.2, 2.9);
    wall.lineTo(-2.2, 2.9);
    wall.closePath();
    const hole = new T.Path();
    hole.moveTo(0.05, 0.65);
    hole.lineTo(0.05, 1.85);
    hole.absarc(0.8, 1.85, 0.75, Math.PI, 0, true);
    hole.lineTo(1.55, 0.65);
    hole.closePath();
    wall.holes.push(hole);
    mesh(
      new T.ExtrudeGeometry(wall, { depth: 0.15, bevelEnabled: false }),
      '#f4ead5',
      [0, 0, -1.87],
    );
    const sky = box(1.52, 2, 0.04, '#b9d9e9', 0.8, 1.64, -1.94, 0.03);
    sky.material = new T.MeshStandardMaterial({
      color: '#b9d9e9',
      emissive: '#b9d9e9',
      emissiveIntensity: 0.35,
    });
    materials.set('sky', sky.material);
    const sun = mesh(new T.SphereGeometry(0.21, 24, 16), '#f6ca64', [1.1, 2.18, -1.89]);
    box(1.68, 0.12, 0.38, '#d8b489', 0.8, 0.65, -1.65);
    box(0.045, 1.6, 0.07, '#faf4e7', 0.8, 1.48, -1.69, 0.01);
    box(1.5, 0.04, 0.07, '#faf4e7', 0.8, 1.72, -1.69, 0.01);
    box(1.85, 0.025, 1.7, '#ece6d4', -0.52, 0.086, 0.55, 0.01);
    const beds = occupants > 1 ? [-1.05, 0.45] : [-0.75];
    for (const x of beds) {
      const width = occupants > 1 ? 1.18 : 1.55;
      box(width, 0.28, 2.05, '#b47b52', x, 0.28, 0.3);
      box(width, 0.75, 0.12, '#bd8b64', x, 0.61, -0.77);
      box(width - 0.07, 0.23, 1.94, '#fff8e9', x, 0.51, 0.3, 0.09);
      box(width - 0.04, 0.13, 1.2, '#3555cd', x, 0.65, 0.65, 0.06);
      box(width - 0.05, 0.05, 0.28, '#7389de', x, 0.73, 0.21, 0.02);
      box(width * 0.63, 0.15, 0.44, '#fffdf4', x, 0.69, -0.39, 0.08);
      for (const legX of [-1, 1])
        for (const legZ of [-1, 1])
          box(
            0.09,
            0.22,
            0.09,
            '#8e6347',
            x + legX * (width / 2 - 0.13),
            0.09,
            0.3 + legZ * 0.82,
            0.02,
          );
    }
    if (occupants === 1) {
      box(1.1, 0.1, 0.65, '#c79163', 1.3, 0.99, -0.62);
      for (const x of [0.86, 1.73]) box(0.07, 0.91, 0.07, '#96765a', x, 0.5, -0.62);
      box(0.55, 0.035, 0.35, '#263042', 1.28, 1.07, -0.62, 0.02);
      const laptop = box(0.55, 0.36, 0.025, '#374b7b', 1.28, 1.25, -0.79, 0.02);
      laptop.rotation.x = -0.16;
      box(0.47, 0.18, 0.48, '#9fae7b', 1.32, 0.62, 0.07, 0.1);
      box(0.46, 0.5, 0.08, '#9fae7b', 1.32, 0.92, 0.29, 0.07);
      for (const x of [1.16, 1.48]) box(0.04, 0.5, 0.04, '#7e654c', x, 0.3, 0.09, 0.01);
    }
    box(0.55, 0.46, 0.58, '#c3916b', -0.97, 0.32, -1.32);
    cylinder(0.17, 0.2, 0.08, '#ede3cc', -0.97, 0.6, -1.32);
    cylinder(0.025, 0.025, 0.34, '#8e775b', -0.97, 0.79, -1.32);
    const shade = mesh(new T.ConeGeometry(0.26, 0.28, 28, 1, true), '#f9d68d', [-0.97, 1, -1.32]);
    shade.material.side = T.DoubleSide;
    const lamp = new T.PointLight('#ffd492', 0, 4, 2);
    lamp.position.set(-0.97, 0.91, -1.32);
    room.add(lamp);
    // Ceramic planter and a small, stylised rubber plant.
    cylinder(0.24, 0.18, 0.48, '#bd6346', 1.68, 0.32, 1.32);
    cylinder(0.025, 0.035, 0.85, '#57664a', 1.68, 0.94, 1.32);
    for (let i = 0; i < 7; i++) {
      const angle = i * 2.4;
      const leaf = mesh(new T.SphereGeometry(0.2, 12, 8), '#637c53', [
        1.68 + Math.cos(angle) * 0.2,
        0.76 + i * 0.105,
        1.32 + Math.sin(angle) * 0.17,
      ]);
      leaf.scale.set(1, 0.4, 1.7);
      leaf.rotation.set(0.2, angle, 0.4);
    }
    box(0.16, 0.12, 1.6, '#b78c69', -1.98, 1.85, -0.22);
    for (let i = 0; i < 4; i++)
      box(
        0.22,
        0.32,
        0.1,
        ['#3e568b', '#d49662', '#e5d49e', '#84916b'][i],
        -1.85,
        2.06,
        -0.7 + i * 0.15,
        0.015,
      );
    const art = box(0.035, 0.64, 0.52, '#c28d67', -2.01, 1.3, 1.05, 0.02);
    box(0.04, 0.51, 0.4, '#f6ead2', art.position.x + 0.025, 1.3, 1.05, 0.01);
    const artDot = mesh(new T.SphereGeometry(0.16, 16, 12), '#d48752', [-1.97, 1.32, 1.05]);
    artDot.scale.x = 0.05;
    const ambient = new T.HemisphereLight('#fff5e1', '#c5bca8', 2.5);
    scene.add(ambient);
    const light = new T.DirectionalLight('#fff1d0', 3.5);
    light.position.set(3, 8, 4);
    light.castShadow = true;
    light.shadow.mapSize.set(1024, 1024);
    light.shadow.camera.left = -5;
    light.shadow.camera.right = 5;
    light.shadow.camera.top = 5;
    light.shadow.camera.bottom = -5;
    light.shadow.normalBias = 0.04;
    scene.add(light);
    const ground = mesh(
      new T.CircleGeometry(4.2, 64),
      new T.ShadowMaterial({ opacity: 0.12 }),
      [0, -0.25, 0],
      scene,
    );
    ground.rotation.x = -Math.PI / 2;
    ground.castShadow = false;
    materials.set('shadow', ground.material);
    let visible = true,
      motion = false,
      reduced = false,
      frameId = 0,
      lastFrame = 0,
      target = 0,
      drag = null;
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
      room.rotation.y = reduced ? target : T.MathUtils.lerp(room.rotation.y, target, 0.12);
      room.position.y = motion && !reduced ? Math.sin(time * 0.00065) * 0.035 : 0;
      renderer.render(scene, camera);
      if (motion || Math.abs(room.rotation.y - target) > 0.001) request();
    }
    function resize() {
      const { width, height } = host.getBoundingClientRect();
      if (!width || !height) return;
      const aspect = width / height;
      const vertical = aspect < 1 ? 3.3 : 2.8;
      camera.left = -vertical * aspect;
      camera.right = vertical * aspect;
      camera.top = vertical;
      camera.bottom = -vertical;
      camera.updateProjectionMatrix();
      renderer.setSize(width, height, false);
      request();
    }
    const observer = new ResizeObserver(resize);
    teardowns.push(() => observer.disconnect());
    observer.observe(host);
    resize();
    function down(event) {
      if (event.button !== 0) return;
      drag = { x: event.clientX, target };
      renderer.domElement.setPointerCapture(event.pointerId);
    }
    function move(event) {
      if (!drag) return;
      target = T.MathUtils.clamp(drag.target + (event.clientX - drag.x) * 0.005, -0.7, 0.7);
      request();
    }
    function up() {
      drag = null;
    }
    function lost(event) {
      event.preventDefault();
      if (!disposed) {
        dispose();
        onFailure?.();
      }
    }
    renderer.domElement.addEventListener('pointerdown', down);
    renderer.domElement.addEventListener('pointermove', move);
    renderer.domElement.addEventListener('pointerup', up);
    renderer.domElement.addEventListener('pointercancel', up);
    renderer.domElement.addEventListener('webglcontextlost', lost);
    document.addEventListener('visibilitychange', request);
    teardowns.push(() => {
      document.removeEventListener('visibilitychange', request);
      for (const [name, handler] of [
        ['pointerdown', down],
        ['pointermove', move],
        ['pointerup', up],
        ['pointercancel', up],
        ['webglcontextlost', lost],
      ])
        renderer.domElement.removeEventListener(name, handler);
    });
    teardowns.push(() => light.shadow.map?.dispose());
    return {
      rotate(delta) {
        target = T.MathUtils.clamp(target + delta, -0.7, 0.7);
        request();
      },
      reset() {
        target = 0;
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
        sky.material.color.set(night ? '#263a65' : '#b9d9e9');
        sky.material.emissive.set(night ? '#3c527f' : '#b9d9e9');
        sun.visible = !night;
        lamp.intensity = night ? 4 : 0;
        ambient.intensity = night ? 1.3 : 2.5;
        light.intensity = night ? 1.1 : 3.5;
        light.color.set(night ? '#b9ccff' : '#fff1d0');
        request();
      },
      dispose,
    };
  } catch (error) {
    dispose();
    throw error;
  }
}
