import * as THREE from 'three';
import { SVGLoader } from 'three/addons/loaders/SVGLoader.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';

const SVG_URL = 'assets/logos/logo-prime.svg';

function settle3d() {
  window.logo3dSettled = true;
  window.dispatchEvent(new Event('logo3d:settled'));
}

const EXTRUDE_DEPTH = 6;
const MAX_TILT = 0.16;
const EASE = 0.08;
const IDLE_AMP = 0.025;
const SCROLL_SPIN = Math.PI * 2;
const SPIN_RECENTER = 0;
const SPIN_END_SHIFT = 0;
const smallMQ = window.matchMedia
  ? window.matchMedia('(max-width: 640px)') : null;
let SMALL_SCREEN = !!(smallMQ && smallMQ.matches);
function fitMargin() { return SMALL_SCREEN ? 0.9 : 1.0; }
function syncBreakpoint() {
  const s = !!(smallMQ && smallMQ.matches);
  if (s === SMALL_SCREEN) return false;
  SMALL_SCREEN = s;
  return true;
}

const LOGO_IN_SQUARE = 0.8;
function heroScale(host) {
  const hs = window.heroShrink;
  if (!hs) return 1;
  const t = hs.progress();
  if (!t) return 1;
  const box = host.offsetWidth || 1;
  const end = Math.min(1, hs.squareSide() * LOGO_IN_SQUARE / box);
  return 1 - t * (1 - end);
}
const LEAVE_PARALLAX = 0;
const CANVAS_OVERSCAN = 2.3;
const PIVOT_OFFSET_X = -15;
const PIVOT_OFFSET_Y = 0;
const MATERIAL = {
  color: 0xffffff,
  metalness: 0.0,
  roughness: 0.33,
  clearcoat: 1.0,
  clearcoatRoughness: 0.18,
  envMapIntensity: 1.0,
};

const reduceMQ = window.matchMedia
  ? window.matchMedia('(prefers-reduced-motion: reduce)') : null;

function flatMode() {
  return document.documentElement.classList.contains('liquid-hero-reduced') ||
    (reduceMQ && reduceMQ.matches);
}

const host = document.querySelector('[data-logo-3d]');
if (host) {
  let scene3d = null;
  const relevantMedia = [reduceMQ];

  const VBH = 140.04;
  const flatImg = host.querySelector('.liquid-hero__mark');
  function updateFlatScale() {
    if (!flatImg || host.classList.contains('is-3d')) return;
    const p = (window.pageYOffset || 0) / (window.innerHeight || 1);
    const leave = Math.min(1, Math.max(0, p - 1));
    const scale = heroScale(host);
    const shiftPct = (-LEAVE_PARALLAX / VBH) * 100 * leave;
    flatImg.style.transform =
      'translateY(' + shiftPct.toFixed(2) + '%) scale(' + scale.toFixed(3) + ')';
  }
  const SHRINK_TOUCH = 1;
  const heroPin = document.querySelector('.hero-pin');
  function updateCentre() {
    let shift = 0;
    if (heroPin && !flatMode() &&
        !document.documentElement.classList.contains('has-hero-pin')) {
      const vh = window.innerHeight || 1;
      shift = Math.min(window.pageYOffset || 0, vh * SHRINK_TOUCH);
    }
    host.style.transform = shift ? 'translateY(' + shift.toFixed(1) + 'px)' : '';
  }
  window.addEventListener('scroll', () => { updateFlatScale(); updateCentre(); },
    { passive: true });
  window.addEventListener('resize', () => { syncBreakpoint(); updateFlatScale(); updateCentre(); });

  function update() {
    if (flatMode()) {
      if (scene3d) scene3d.setActive(false);
      host.classList.remove('is-3d');
      settle3d();
    } else {
      if (!scene3d) scene3d = build(host);
      if (scene3d) scene3d.setActive(true);
      else settle3d();
    }
    updateFlatScale();
    updateCentre();
  }

  relevantMedia.forEach((mq) => mq && mq.addEventListener('change', update));
  new MutationObserver(update).observe(document.documentElement,
    { attributes: true, attributeFilter: ['class'] });

  update();
}

function build(host) {
  let renderer;
  const existing = host.querySelector(':scope > canvas');
  try {
    renderer = new THREE.WebGLRenderer({ antialias: !window.lite, alpha: true, canvas: existing || undefined });
  } catch (e) {
    return null;
  }
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, window.lite ? 1.5 : 2));
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.15;
  if (!existing) host.appendChild(renderer.domElement);

  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(32, 1, 0.1, 4000);

  const pmrem = new THREE.PMREMGenerator(renderer);
  scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;

  scene.add(new THREE.AmbientLight(0xffffff, 0.5));
  const key = new THREE.DirectionalLight(0xffffff, 3.0);
  key.position.set(4, 6, 6);
  scene.add(key);
  const rim = new THREE.DirectionalLight(0xaac4ff, 1.2);
  rim.position.set(-6, -2, -4);
  scene.add(rim);

  const material = new THREE.MeshPhysicalMaterial(MATERIAL);
  const pivot = new THREE.Group();
  scene.add(pivot);

  const rot = { x: 0, y: 0 };
  const target = { x: 0, y: 0 };
  const clock = new THREE.Clock();
  let raf = null;
  let onScreen = true;
  let active = false;
  let ready = false;
  let logoSize = new THREE.Vector3(1, 1, 1);

  new SVGLoader().load(SVG_URL, (data) => {
    const group = new THREE.Group();
    for (const path of data.paths) {
      for (const shape of SVGLoader.createShapes(path)) {
        const geo = new THREE.ExtrudeGeometry(shape, {
          depth: EXTRUDE_DEPTH,
          bevelEnabled: false,
          curveSegments: 24,
        });
        geo.scale(1, -1, 1);
        flipWinding(geo);
        geo.computeVertexNormals();
        group.add(new THREE.Mesh(geo, material));
      }
    }

    const box = new THREE.Box3().setFromObject(group);
    const center = box.getCenter(new THREE.Vector3());
    logoSize = box.getSize(new THREE.Vector3());
    group.children.forEach((m) => m.geometry.translate(
      -center.x + PIVOT_OFFSET_X,
      -center.y - PIVOT_OFFSET_Y,
      -center.z));
    pivot.add(group);

    camera.lookAt(0, 0, 0);
    ready = true;
    if (active) { host.classList.add('is-3d'); resize(); start(); }
    requestAnimationFrame(() => requestAnimationFrame(settle3d));
  }, undefined, () => {  settle3d(); });

  function resize() {
    // CSS sets how big the canvas is (smaller on touch screens, to draw
    // fewer pixels). The camera keeps the same distance and zooms to match,
    // so the mark looks the same size with the same perspective.
    const hostH = host.clientHeight || 1;
    const w = renderer.domElement.clientWidth || 1;
    const h = renderer.domElement.clientHeight || 1;
    renderer.setSize(w, h, false);
    camera.aspect = (host.clientWidth || 1) / hostH;
    camera.zoom = CANVAS_OVERSCAN * hostH / h;

    const vFov = camera.fov * Math.PI / 180;
    const hFov = 2 * Math.atan(Math.tan(vFov / 2) * camera.aspect);
    const fitH = (logoSize.y / 2) / Math.tan(vFov / 2);
    const fitW = (logoSize.x / 2) / Math.tan(hFov / 2);
    camera.position.z =
      Math.max(fitH, fitW) * fitMargin() * CANVAS_OVERSCAN + logoSize.z / 2;
    camera.aspect = w / h;

    camera.updateProjectionMatrix();
  }

  function frame() {
    rot.x += (target.x - rot.x) * EASE;
    rot.y += (target.y - rot.y) * EASE;

    var raw = (window.pageYOffset || 0) / (window.innerHeight || 1);
    var sp = Math.min(1, raw);
    var spinAngle = raw * SCROLL_SPIN;
    pivot.rotation.x = rot.x;
    pivot.rotation.y = rot.y + spinAngle +
      Math.sin(clock.getElapsedTime() * 0.5) * IDLE_AMP;
    pivot.scale.setScalar(heroScale(host));
    pivot.position.x = (SMALL_SCREEN ? SPIN_RECENTER * 0.5 : SPIN_RECENTER) *
      (1 - Math.cos(spinAngle)) * 0.5 +
      SPIN_END_SHIFT * sp;
    var leave = Math.min(1, Math.max(0,
      (window.pageYOffset || 0) / (window.innerHeight || 1) - 1));
    pivot.position.y = LEAVE_PARALLAX * leave;
    renderer.render(scene, camera);
    raf = (active && onScreen) ? requestAnimationFrame(frame) : null;
  }

  function start() {
    if (raf || !active || !onScreen || !ready) return;
    raf = requestAnimationFrame(frame);
  }

  window.addEventListener('pointermove', (e) => {
    if (!active) return;
    const r = host.getBoundingClientRect();
    if (!r.width) return;
    const px = (e.clientX - (r.left + r.width / 2)) / (window.innerWidth / 2);
    const py = (e.clientY - (r.top + r.height / 2)) / (window.innerHeight / 2);
    target.y = Math.max(-1, Math.min(1, px)) * MAX_TILT;
    target.x = -Math.max(-1, Math.min(1, py)) * MAX_TILT;
    start();
  }, { passive: true });

  document.addEventListener('pointerleave', () => { target.x = target.y = 0; });
  window.addEventListener('blur', () => { target.x = target.y = 0; });
  window.addEventListener('resize', () => {
    syncBreakpoint();
    if (active && ready) resize();
  });

  if (window.IntersectionObserver) {
    new IntersectionObserver((entries) => {
      onScreen = entries[0].isIntersecting;
      if (onScreen) start();
    }, { threshold: 0 }).observe(host);
  }
  document.addEventListener('visibilitychange', () => {
    onScreen = !document.hidden;
    if (onScreen) start();
  });

  return {
    setActive(v) {
      active = v;
      if (v) {
        if (ready) { host.classList.add('is-3d'); resize(); start(); }
      } else {
        host.classList.remove('is-3d');
        if (raf) { cancelAnimationFrame(raf); raf = null; }
      }
    },
  };
}

function flipWinding(geo) {
  for (const name of ['position', 'normal', 'uv']) {
    const attr = geo.getAttribute(name);
    if (!attr) continue;
    const arr = attr.array;
    const n = attr.itemSize;
    for (let i = 0; i < arr.length; i += n * 3) {
      for (let k = 0; k < n; k++) {
        const tmp = arr[i + n + k];
        arr[i + n + k] = arr[i + 2 * n + k];
        arr[i + 2 * n + k] = tmp;
      }
    }
    attr.needsUpdate = true;
  }
}
