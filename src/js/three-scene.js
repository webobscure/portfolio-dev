/**
 * three-scene.js — «цифровое ядро», которое живёт на всей странице.
 *
 * Сцена привязана к прогрессу прокрутки документа (0 — верх, 1 — низ) и
 * проходит через пять состояний:
 *   0.00–0.15  ядро: плотная сеть узлов вокруг каркаса;
 *   0.15–0.40  расширение: сеть разлетается, камера отходит;
 *   0.38–0.70  плоскость данных: облако сплющивается в диск, камера смотрит сверху;
 *   0.55–0.88  вихрь: точки закручиваются, палитра уходит в бирюзу;
 *   0.86–1.00  возврат: всё собирается обратно в яркое ядро.
 *
 * Особенности:
 *  - количество частиц адаптируется к ширине экрана и возможностям устройства;
 *  - devicePixelRatio ограничен;
 *  - рендер останавливается, когда вкладка неактивна;
 *  - при prefers-reduced-motion рисуется один статичный кадр без анимации;
 *  - при отсутствии WebGL функция возвращает null, и страница показывает статичный фон.
 */

import {
  AdditiveBlending,
  BufferAttribute,
  BufferGeometry,
  Color,
  Group,
  IcosahedronGeometry,
  LineSegments,
  Mesh,
  MeshBasicMaterial,
  PerspectiveCamera,
  Points,
  Scene,
  ShaderMaterial,
  WebGLRenderer,
  WireframeGeometry
} from 'three';

/** Общая для точек и линий математика перемещения по прогрессу прокрутки. */
const DISPLACEMENT_GLSL = /* glsl */ `
  vec3 displace(vec3 base, float seed, float progress, float time) {
    vec3 dir = normalize(base + 0.0001);

    float expand   = smoothstep(0.10, 0.44, progress);
    float flatten  = smoothstep(0.36, 0.60, progress) * (1.0 - smoothstep(0.70, 0.90, progress));
    float swirl    = smoothstep(0.52, 0.88, progress);
    float converge = smoothstep(0.86, 1.0, progress);

    vec3 p = base;

    // лёгкое «дыхание» всегда
    p += dir * sin(time * 0.45 + base.x * 1.9 + base.y * 1.3) * 0.045;

    // 1. разлёт
    p *= 1.0 + expand * (1.15 + seed * 1.35);

    // 2. сплющивание в плоскость
    p.y = mix(p.y, p.y * 0.14, flatten);

    // 3. закручивание вокруг оси Y
    float angle = swirl * (2.2 + seed * 2.0) + time * 0.1 * swirl;
    float c = cos(angle);
    float s = sin(angle);
    p.xz = mat2(c, -s, s, c) * p.xz;

    // 4. возврат в ядро
    p = mix(p, dir * (0.85 + seed * 0.5), converge);

    return p;
  }
`;

const POINTS_VERTEX = /* glsl */ `
  attribute float aScale;
  attribute float aSeed;
  attribute vec3 aColor;

  uniform float uTime;
  uniform float uSize;
  uniform float uPixelRatio;
  uniform float uProgress;

  varying vec3 vColor;
  varying float vFade;

  ${DISPLACEMENT_GLSL}

  void main() {
    vec3 transformed = displace(position, aSeed, uProgress, uTime);

    vec4 mvPosition = modelViewMatrix * vec4(transformed, 1.0);
    gl_Position = projectionMatrix * mvPosition;

    float swirl = smoothstep(0.52, 0.88, uProgress);
    float converge = smoothstep(0.86, 1.0, uProgress);
    float sizeShift = 1.0 - 0.22 * smoothstep(0.12, 0.45, uProgress) - 0.35 * converge;

    gl_PointSize = uSize * aScale * sizeShift * uPixelRatio * (1.0 / max(-mvPosition.z, 0.1));

    vec3 tinted = mix(aColor, vec3(0.24, 0.85, 0.84), swirl * 0.55);
    vColor = mix(tinted, vec3(0.78, 0.72, 1.0), converge * 0.7);
    vFade = clamp(1.0 - (-mvPosition.z - 2.5) / 14.0, 0.08, 1.0);
  }
`;

const POINTS_FRAGMENT = /* glsl */ `
  precision mediump float;

  varying vec3 vColor;
  varying float vFade;

  void main() {
    float d = length(gl_PointCoord - vec2(0.5));
    float alpha = smoothstep(0.5, 0.06, d);
    if (alpha < 0.01) discard;
    gl_FragColor = vec4(vColor, alpha * vFade * 0.92);
  }
`;

const LINES_VERTEX = /* glsl */ `
  attribute float aSeed;

  uniform float uTime;
  uniform float uProgress;

  varying float vFade;

  ${DISPLACEMENT_GLSL}

  void main() {
    vec3 transformed = displace(position, aSeed, uProgress, uTime);
    vec4 mvPosition = modelViewMatrix * vec4(transformed, 1.0);
    gl_Position = projectionMatrix * mvPosition;
    vFade = clamp(1.0 - (-mvPosition.z - 2.5) / 16.0, 0.0, 1.0);
  }
`;

const LINES_FRAGMENT = /* glsl */ `
  precision mediump float;

  uniform vec3 uColor;
  uniform float uOpacity;

  varying float vFade;

  void main() {
    gl_FragColor = vec4(uColor, uOpacity * vFade);
  }
`;

/** Насколько «тяжёлую» сцену тянет устройство. */
function resolveQuality() {
  const width = window.innerWidth;
  const cores = navigator.hardwareConcurrency || 4;
  const memory = navigator.deviceMemory || 4;
  const coarse = window.matchMedia('(pointer: coarse)').matches;

  if (width < 640 || coarse || cores <= 4 || memory <= 3) {
    return { particles: 700, linkSources: 90, maxLinks: 200, pixelRatioCap: 1.25, antialias: false };
  }
  if (width < 1200 || cores <= 8) {
    return { particles: 1500, linkSources: 150, maxLinks: 400, pixelRatioCap: 1.5, antialias: true };
  }
  return { particles: 2400, linkSources: 220, maxLinks: 620, pixelRatioCap: 1.75, antialias: true };
}

/** Точки на сферической оболочке со случайной глубиной. */
function buildParticles(count) {
  const positions = new Float32Array(count * 3);
  const colors = new Float32Array(count * 3);
  const scales = new Float32Array(count);
  const seeds = new Float32Array(count);

  const violet = new Color('#8b6cff');
  const teal = new Color('#3ddad7');
  const blue = new Color('#4d7dff');
  const mixed = new Color();

  for (let i = 0; i < count; i += 1) {
    const u = Math.random() * 2 - 1;
    const theta = Math.random() * Math.PI * 2;
    const r = 1.85 + Math.pow(Math.random(), 1.7) * 2.6;
    const s = Math.sqrt(1 - u * u);

    positions[i * 3] = Math.cos(theta) * s * r;
    positions[i * 3 + 1] = Math.sin(theta) * s * r * 0.82;
    positions[i * 3 + 2] = u * r;

    const t = Math.random();
    if (t < 0.55) mixed.copy(violet).lerp(blue, Math.random());
    else if (t < 0.85) mixed.copy(blue).lerp(teal, Math.random());
    else mixed.copy(teal);

    colors[i * 3] = mixed.r;
    colors[i * 3 + 1] = mixed.g;
    colors[i * 3 + 2] = mixed.b;

    scales[i] = 0.35 + Math.random() * 1.35;
    seeds[i] = Math.random();
  }

  return { positions, colors, scales, seeds };
}

/** Соединяем близкие узлы — получается «сеть», которая деформируется вместе с точками. */
function buildLinks(positions, seeds, sourceCount, maxLinks) {
  const total = positions.length / 3;
  const step = Math.max(1, Math.floor(total / sourceCount));
  const segments = [];
  const segmentSeeds = [];
  const threshold = 1.15;

  for (let i = 0; i < total && segmentSeeds.length < maxLinks * 2; i += step) {
    const ax = positions[i * 3];
    const ay = positions[i * 3 + 1];
    const az = positions[i * 3 + 2];

    let found = 0;
    for (let j = i + step; j < total && found < 2; j += step) {
      const dx = ax - positions[j * 3];
      const dy = ay - positions[j * 3 + 1];
      const dz = az - positions[j * 3 + 2];
      if (dx * dx + dy * dy + dz * dz < threshold * threshold) {
        segments.push(ax, ay, az, positions[j * 3], positions[j * 3 + 1], positions[j * 3 + 2]);
        // оба конца отрезка двигаются по «своему» сиду — сеть тянется вместе с точками
        segmentSeeds.push(seeds[i], seeds[j]);
        found += 1;
      }
    }
  }

  return {
    positions: new Float32Array(segments),
    seeds: new Float32Array(segmentSeeds)
  };
}

const clamp01 = (value) => Math.min(Math.max(value, 0), 1);
const lerp = (a, b, t) => a + (b - a) * t;

/** Плавная «дорожка» камеры по прогрессу прокрутки. */
function cameraPath(progress) {
  const expand = smooth(progress, 0.08, 0.42);
  const plane = smooth(progress, 0.38, 0.64);
  const vortex = smooth(progress, 0.58, 0.86);
  const back = smooth(progress, 0.86, 1);

  const z = lerp(lerp(lerp(lerp(7.4, 11.2, expand), 10.2, plane), 12.4, vortex), 8.2, back);
  const y = lerp(lerp(lerp(lerp(0, 0.6, expand), 3.4, plane), 1.2, vortex), 0.2, back);
  const x = lerp(lerp(lerp(0, -1.4, expand), 1.6, plane), 0, back);

  return { x, y, z };
}

function smooth(value, from, to) {
  return clamp01((value - from) / (to - from));
}

/**
 * @param {HTMLCanvasElement} canvas
 * @returns {{destroy: () => void} | null} null, если WebGL недоступен
 */
export function createHeroScene(canvas) {
  if (!canvas) return null;

  const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  const quality = resolveQuality();
  const sceneEl = canvas.closest('[data-scene]') || canvas.parentElement;

  let renderer;
  try {
    renderer = new WebGLRenderer({
      canvas,
      alpha: true,
      antialias: quality.antialias,
      powerPreference: 'high-performance',
      failIfMajorPerformanceCaveat: false
    });
  } catch (error) {
    console.warn('[three-scene] WebGL недоступен:', error);
    return null;
  }

  const getSize = () => ({
    width: Math.max(window.innerWidth, 1),
    height: Math.max(window.innerHeight, 1)
  });

  let { width, height } = getSize();
  const pixelRatio = Math.min(window.devicePixelRatio || 1, quality.pixelRatioCap);

  renderer.setPixelRatio(pixelRatio);
  renderer.setSize(width, height, false);
  renderer.setClearColor(0x000000, 0);

  const scene = new Scene();
  const camera = new PerspectiveCamera(52, width / height, 0.1, 100);
  camera.position.set(0, 0, 7.4);

  const world = new Group();
  scene.add(world);

  // ——— Ядро: два вложенных каркаса + мягкая сердцевина ———
  const core = new Group();
  world.add(core);

  const outerShell = new LineSegments(
    new WireframeGeometry(new IcosahedronGeometry(1.62, 1)),
    new ShaderMaterial({
      vertexShader: 'varying float vFade;\nvoid main(){ vec4 mv = modelViewMatrix * vec4(position,1.0); gl_Position = projectionMatrix * mv; vFade = 1.0; }',
      fragmentShader:
        'precision mediump float;\nuniform vec3 uColor;\nuniform float uOpacity;\nvarying float vFade;\nvoid main(){ gl_FragColor = vec4(uColor, uOpacity); }',
      uniforms: { uColor: { value: new Color(0x8b6cff) }, uOpacity: { value: 0.34 } },
      transparent: true,
      depthWrite: false,
      blending: AdditiveBlending
    })
  );
  core.add(outerShell);

  const innerShell = new LineSegments(
    new WireframeGeometry(new IcosahedronGeometry(1.06, 0)),
    new ShaderMaterial({
      vertexShader: 'void main(){ gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.0); }',
      fragmentShader:
        'precision mediump float;\nuniform vec3 uColor;\nuniform float uOpacity;\nvoid main(){ gl_FragColor = vec4(uColor, uOpacity); }',
      uniforms: { uColor: { value: new Color(0x3ddad7) }, uOpacity: { value: 0.4 } },
      transparent: true,
      depthWrite: false,
      blending: AdditiveBlending
    })
  );
  core.add(innerShell);

  const heart = new Mesh(
    new IcosahedronGeometry(0.72, 2),
    new MeshBasicMaterial({ color: 0x5f4bd8, transparent: true, opacity: 0.28, blending: AdditiveBlending, depthWrite: false })
  );
  core.add(heart);

  // ——— Облако частиц ———
  const { positions, colors, scales, seeds } = buildParticles(quality.particles);
  const particleGeometry = new BufferGeometry();
  particleGeometry.setAttribute('position', new BufferAttribute(positions, 3));
  particleGeometry.setAttribute('aColor', new BufferAttribute(colors, 3));
  particleGeometry.setAttribute('aScale', new BufferAttribute(scales, 1));
  particleGeometry.setAttribute('aSeed', new BufferAttribute(seeds, 1));

  const particleMaterial = new ShaderMaterial({
    vertexShader: POINTS_VERTEX,
    fragmentShader: POINTS_FRAGMENT,
    transparent: true,
    depthWrite: false,
    blending: AdditiveBlending,
    uniforms: {
      uTime: { value: 0 },
      uSize: { value: 62 },
      uPixelRatio: { value: pixelRatio },
      uProgress: { value: 0 }
    }
  });

  const particles = new Points(particleGeometry, particleMaterial);
  world.add(particles);

  // ——— Связи между узлами ———
  const linkData = buildLinks(positions, seeds, quality.linkSources, quality.maxLinks);
  let links = null;
  if (linkData.positions.length > 0) {
    const linkGeometry = new BufferGeometry();
    linkGeometry.setAttribute('position', new BufferAttribute(linkData.positions, 3));
    linkGeometry.setAttribute('aSeed', new BufferAttribute(linkData.seeds, 1));

    links = new LineSegments(
      linkGeometry,
      new ShaderMaterial({
        vertexShader: LINES_VERTEX,
        fragmentShader: LINES_FRAGMENT,
        transparent: true,
        depthWrite: false,
        blending: AdditiveBlending,
        uniforms: {
          uTime: { value: 0 },
          uProgress: { value: 0 },
          uColor: { value: new Color(0x6f7dff) },
          uOpacity: { value: 0.16 }
        }
      })
    );
    world.add(links);
  }

  // ——— Прогресс прокрутки ———
  let scrollProgress = 0;
  let smoothProgress = 0;

  const readScroll = () => {
    const max = document.documentElement.scrollHeight - window.innerHeight;
    scrollProgress = max > 0 ? clamp01(window.scrollY / max) : 0;
  };

  // Насколько ярко сцена светится под контентом
  const applySceneOpacity = (progress) => {
    if (!sceneEl) return;
    const dim = 1 - 0.78 * smooth(progress, 0.03, 0.15);
    const revive = 0.16 * smooth(progress, 0.84, 1);
    sceneEl.style.setProperty('--scene-opacity', (dim + revive).toFixed(3));
  };

  // ——— Курсор ———
  const pointer = { x: 0, y: 0 };
  const smoothed = { x: 0, y: 0 };

  const onPointerMove = (event) => {
    pointer.x = (event.clientX / window.innerWidth) * 2 - 1;
    pointer.y = (event.clientY / window.innerHeight) * 2 - 1;
  };

  const onScroll = () => {
    readScroll();
  };

  const onResize = () => {
    const size = getSize();
    width = size.width;
    height = size.height;
    camera.aspect = width / height;
    camera.updateProjectionMatrix();
    renderer.setSize(width, height, false);
    readScroll();
    if (!running) renderOnce();
  };

  // ——— Цикл ———
  let frame = 0;
  let running = false;
  let time = 0;
  let last = performance.now();

  function applyProgress(progress) {
    particleMaterial.uniforms.uProgress.value = progress;
    if (links) links.material.uniforms.uProgress.value = progress;

    // Ядро: раздувается, сплющивается вместе с облаком и возвращается в конце
    const expand = smooth(progress, 0.08, 0.42);
    const flatten = smooth(progress, 0.36, 0.6) * (1 - smooth(progress, 0.7, 0.9));
    const converge = smooth(progress, 0.86, 1);

    const coreScale = lerp(1, 2.1, expand) * lerp(1, 0.5, converge);
    core.scale.set(coreScale, coreScale * lerp(1, 0.2, flatten), coreScale);

    // В финале собранное ядро уводится вправо, чтобы не перекрывать текст контактов
    world.position.x = converge * 2.9;
    world.position.y = converge * 0.35;

    outerShell.material.uniforms.uOpacity.value = lerp(0.34, 0.1, expand) + converge * 0.22;
    innerShell.material.uniforms.uOpacity.value = lerp(0.4, 0.12, expand) + converge * 0.24;
    heart.material.opacity = lerp(0.28, 0.06, expand) + converge * 0.14;

    if (links) {
      links.material.uniforms.uOpacity.value = lerp(0.16, 0.045, smooth(progress, 0.1, 0.4)) + converge * 0.07;
    }

    const path = cameraPath(progress);
    camera.position.x = path.x + smoothed.x * 0.5;
    camera.position.y = path.y - smoothed.y * 0.35;
    camera.position.z = path.z;
    camera.lookAt(0, 0, 0);

    applySceneOpacity(progress);
  }

  function renderOnce() {
    renderer.render(scene, camera);
  }

  function tick(now) {
    frame = requestAnimationFrame(tick);
    const delta = Math.min((now - last) / 1000, 0.05);
    last = now;
    time += delta;

    smoothed.x += (pointer.x - smoothed.x) * 0.045;
    smoothed.y += (pointer.y - smoothed.y) * 0.045;
    smoothProgress += (scrollProgress - smoothProgress) * 0.07;

    world.rotation.y = time * 0.055 + smoothed.x * 0.5 + smoothProgress * 1.5;
    world.rotation.x = smoothed.y * 0.3 + smoothProgress * 0.35;

    core.rotation.y = -time * 0.16;
    core.rotation.z = time * 0.05;
    innerShell.rotation.y = time * 0.42;
    innerShell.rotation.x = -time * 0.22;

    particleMaterial.uniforms.uTime.value = time;
    if (links) links.material.uniforms.uTime.value = time;

    applyProgress(smoothProgress);
    renderer.render(scene, camera);
  }

  function start() {
    if (running || reduceMotion) return;
    running = true;
    last = performance.now();
    frame = requestAnimationFrame(tick);
  }

  function stop() {
    if (!running) return;
    running = false;
    cancelAnimationFrame(frame);
  }

  const onVisibility = () => {
    if (document.visibilityState === 'visible') start();
    else stop();
  };

  window.addEventListener('resize', onResize, { passive: true });
  window.addEventListener('orientationchange', onResize, { passive: true });
  document.addEventListener('visibilitychange', onVisibility);

  readScroll();

  if (reduceMotion) {
    // статичный кадр без анимации и без реакции на прокрутку
    world.rotation.set(0.18, 0.6, 0);
    applyProgress(0);
    renderOnce();
  } else {
    window.addEventListener('pointermove', onPointerMove, { passive: true });
    window.addEventListener('scroll', onScroll, { passive: true });
    smoothProgress = scrollProgress;
    applyProgress(smoothProgress);
    renderOnce();
    start();
  }

  canvas.classList.add('is-ready');

  return {
    destroy() {
      stop();
      window.removeEventListener('resize', onResize);
      window.removeEventListener('orientationchange', onResize);
      window.removeEventListener('pointermove', onPointerMove);
      window.removeEventListener('scroll', onScroll);
      document.removeEventListener('visibilitychange', onVisibility);

      scene.traverse((object) => {
        if (object.geometry) object.geometry.dispose();
        if (object.material) object.material.dispose();
      });
      renderer.dispose();
    }
  };
}

export default createHeroScene;
