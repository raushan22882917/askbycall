import * as THREE from "three";
import { RoundedBoxGeometry } from "three/examples/jsm/geometries/RoundedBoxGeometry.js";
import answer from "@/app/screens/answer.webp";
import plan from "@/app/screens/plan.webp";
import talk from "@/app/screens/talk.webp";
import { buildPhone, follow, smooth, span, studio, type CallScene } from "./call-scene";

/**
 * The top of the landing page: the app sends a call along a wire, the clinic's phone rings and is picked up,
 * they talk, and the answer comes back to the app. Every position depends only on the time, so it can skip and replay.
 */
export const LENGTH = 10;

const W = 1.72;
const H = 3.6;
const RING = 2;
const PICK_UP = 3.3;
const HANG_UP = 6.9;
const DONE = 7.7;

function rounded(width: number, height: number, radius: number) {
  const [x, y] = [-width / 2, -height / 2];
  const shape = new THREE.Shape();
  shape.moveTo(x + radius, y);
  shape.lineTo(x + width - radius, y).quadraticCurveTo(x + width, y, x + width, y + radius);
  shape.lineTo(x + width, y + height - radius).quadraticCurveTo(x + width, y + height, x + width - radius, y + height);
  shape.lineTo(x + radius, y + height).quadraticCurveTo(x, y + height, x, y + height - radius);
  shape.lineTo(x, y + radius).quadraticCurveTo(x, y, x + radius, y);
  return shape;
}

async function buildApp(sharp: number) {
  const app = new THREE.Group();
  const body = new THREE.Mesh(
    new THREE.ExtrudeGeometry(rounded(W, H, 0.24), { depth: 0.1, bevelEnabled: true, bevelSize: 0.035, bevelThickness: 0.035, bevelSegments: 6, curveSegments: 20 }),
    new THREE.MeshPhysicalMaterial({ color: "#15191e", metalness: 0.45, roughness: 0.28, clearcoat: 1, clearcoatRoughness: 0.12 }),
  );
  body.castShadow = body.receiveShadow = true;
  app.add(body);

  const loader = new THREE.TextureLoader();
  const pictures = await Promise.all([plan, talk, answer].map((image) => loader.loadAsync(image.src)));
  const screens = pictures.map((map, i) => {
    map.colorSpace = THREE.SRGBColorSpace;
    map.anisotropy = sharp;
    const face = new THREE.ShapeGeometry(rounded(W - 0.05, H - 0.05, 0.215), 20);
    const uv = face.attributes.uv;
    // The pictures have a thin frame of their own, which is left out here.
    for (let j = 0; j < uv.count; j++) uv.setXY(j, 0.5 + (uv.getX(j) / (W - 0.05)) * 0.972, 0.5 + (uv.getY(j) / (H - 0.05)) * 0.986);
    const screen = new THREE.Mesh(face, new THREE.MeshBasicMaterial({ map, transparent: true, toneMapped: false }));
    screen.position.z = 0.137 + i * 0.002;
    screen.renderOrder = i + 1;
    app.add(screen);
    return screen;
  });
  return { app, screens };
}

/** A green button with a tick, for a finished call. */
function buildTick() {
  const tick = new THREE.Group();
  const coin = new THREE.Mesh(new THREE.CylinderGeometry(0.42, 0.42, 0.14, 56), new THREE.MeshPhysicalMaterial({ color: "#0f8a55", roughness: 0.6, clearcoat: 0.25, clearcoatRoughness: 0.4 }));
  coin.rotation.x = Math.PI / 2;
  const line = new THREE.CurvePath<THREE.Vector3>();
  const [a, b, c] = [new THREE.Vector3(-0.17, 0, 0.09), new THREE.Vector3(-0.05, -0.12, 0.09), new THREE.Vector3(0.19, 0.14, 0.09)];
  line.add(new THREE.LineCurve3(a, b));
  line.add(new THREE.LineCurve3(b, c));
  const white = new THREE.MeshStandardMaterial({ color: "#fbfaf8", roughness: 0.4 });
  tick.add(coin, new THREE.Mesh(new THREE.TubeGeometry(line, 40, 0.036, 10), white));
  for (const end of [a, c]) {
    const cap = new THREE.Mesh(new THREE.SphereGeometry(0.036, 12, 12), white);
    cap.position.copy(end);
    tick.add(cap);
  }
  tick.traverse((part) => { part.castShadow = true; });
  return tick;
}

export async function createAppScene(target: HTMLCanvasElement): Promise<CallScene> {
  const { renderer, scene, clear } = studio(target);
  const { app, screens } = await buildApp(renderer.capabilities.getMaxAnisotropy());

  // The block everything stands on. It runs out of the picture to the right and at the bottom.
  const block = new THREE.Mesh(new RoundedBoxGeometry(15, 6, 9.4, 10, 0.55), new THREE.MeshPhysicalMaterial({ color: "#f4f0ed", roughness: 0.55, clearcoat: 0.25, clearcoatRoughness: 0.5 }));
  block.position.set(4.6, -3, 1.2);
  block.receiveShadow = true;
  scene.add(block);

  const { phone, handset, lamp, drawCord } = buildPhone();
  phone.scale.setScalar(0.92);
  phone.position.set(-0.75, 0, -1.55);
  phone.rotation.y = 0.32;
  scene.add(phone, app);

  const wire = new THREE.CatmullRomCurve3([[1.7, 0.03, 0.4], [1.5, 0.03, -0.9], [1.95, 0.03, -2.2], [1.1, 0.03, -2.85], [-0.2, 0.03, -2.6]].map(([x, y, z]) => new THREE.Vector3(x, y, z)));
  const cable = new THREE.Mesh(new THREE.TubeGeometry(wire, 160, 0.026, 8), new THREE.MeshStandardMaterial({ color: "#ff3d00", roughness: 0.4 }));
  const whole = cable.geometry.index!.count;
  const pulses = Array.from({ length: 5 }, () => new THREE.Mesh(new THREE.SphereGeometry(0.085, 20, 20), new THREE.MeshStandardMaterial({ color: "#ff3d00", emissive: "#ff3d00", emissiveIntensity: 0.6, roughness: 0.3 })));
  scene.add(cable, ...pulses);

  const tick = buildTick();
  scene.add(tick);

  const flat = new THREE.Quaternion().setFromEuler(new THREE.Euler(-Math.PI / 2, 0, -0.24));
  const raised = new THREE.Quaternion().setFromEuler(new THREE.Euler(-0.82, -0.12, -0.13, "YXZ"));
  const camera = new THREE.PerspectiveCamera(30, 1, 0.1, 60);
  const eye = { x: 0, y: 0 };
  let now = 0;

  const pose = () => {
    const t = now;
    const lift = smooth(span(t, 0.2, 1.5));
    app.quaternion.slerpQuaternions(flat, raised, lift);
    app.position.set(2.15 - 0.05 * lift, 0.04 + 1.42 * lift + Math.sin(t * 1.5) * 0.05 * lift * (1 - smooth(span(t, LENGTH - 1.2, LENGTH))), 0.95 + 0.25 * lift);
    // Plan, then the talk, then the answer.
    (screens[1].material as THREE.Material).opacity = smooth(span(t, PICK_UP, PICK_UP + 0.5));
    (screens[2].material as THREE.Material).opacity = smooth(span(t, HANG_UP + 0.3, HANG_UP + 0.8));

    const sent = smooth(span(t, 0.9, RING));
    cable.geometry.setDrawRange(0, Math.floor((whole * sent) / 48) * 48);
    pulses.forEach((pulse, i) => {
      // While they talk, words go to the clinic and answers come back.
      const start = PICK_UP + 0.3 + i * 0.68;
      const k = span(t, start, start + 0.85);
      pulse.visible = k > 0 && k < 1;
      wire.getPointAt(i % 2 ? 1 - k : k, pulse.position);
      pulse.position.y += 0.07;
      pulse.scale.setScalar(0.4 + Math.sin(k * Math.PI) * 0.8);
    });

    const ring = Math.max(Math.sin(span(t, RING, RING + 0.55) * Math.PI), Math.sin(span(t, RING + 0.65, RING + 1.2) * Math.PI));
    const up = smooth(span(t, PICK_UP - 0.1, PICK_UP + 0.5)) * (1 - smooth(span(t, HANG_UP - 0.4, HANG_UP + 0.2)));
    const shake = ring > 0.02 ? Math.sin(t * 78) * ring : 0;
    handset.position.set(-0.86 - 0.12 * up, 0.86 + 0.6 * up + Math.abs(shake) * 0.03 + Math.sin(t * 2.2) * 0.035 * up, 0.02 + 0.05 * up);
    handset.rotation.set(0.165 - 0.1 * up, 0.12 * up, shake * 0.03 + 0.34 * up);
    phone.rotation.z = shake * 0.005;
    lamp.emissiveIntensity = ring * 2.4 + up * 1.3;
    drawCord();

    const done = span(t, DONE, DONE + 0.7);
    const pop = done === 0 ? 0 : 1 + Math.sin(done * Math.PI * 1.5) * 0.28 * (1 - done);
    tick.visible = done > 0;
    tick.scale.setScalar(Math.max(0.001, pop * smooth(Math.min(1, done * 2))));
    tick.position.set(1.12, 2.75, 0.55);
    tick.rotation.set(-0.5, -0.12 + (1 - smooth(done)) * -2.4, 0.08);

    camera.position.set(-2.2 + eye.x * 0.6, 7.1 - eye.y * 0.35, 9.4);
    camera.lookAt(0.95, 0.25, 0);
  };

  const render = () => {
    pose();
    renderer.render(scene, camera);
  };
  const resize = () => {
    const { clientWidth, clientHeight } = target;
    if (!clientWidth || !clientHeight) return;
    renderer.setSize(clientWidth, clientHeight, false);
    camera.aspect = clientWidth / clientHeight;
    camera.fov = THREE.MathUtils.radToDeg(2 * Math.atan(Math.tan(THREE.MathUtils.degToRad(17)) * Math.max(1, 1.02 / camera.aspect)));
    // On a wide page the picture also reaches behind the text, so everything moves a little to the right.
    if (clientWidth > 640) camera.setViewOffset(clientWidth, clientHeight, clientWidth * -0.09, 0, clientWidth, clientHeight);
    else camera.clearViewOffset();
    camera.updateProjectionMatrix();
    render();
  };
  resize();

  return {
    seek(time) {
      now = time;
      render();
    },
    look: (x, y) => follow(eye, x, y),
    resize,
    dispose: clear,
  };
}
