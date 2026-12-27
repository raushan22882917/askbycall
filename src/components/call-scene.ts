import * as THREE from "three";
import { RoomEnvironment } from "three/examples/jsm/environments/RoomEnvironment.js";
import { RoundedBoxGeometry } from "three/examples/jsm/geometries/RoundedBoxGeometry.js";

/**
 * The landing page story: the phone rings, the handset lifts, the talk appears on the slip,
 * and a rubber stamp marks it done. Every position depends only on the time, so it can skip and replay.
 */
export const LENGTH = 9.6;

const INK = "#15191e";
const STAMP = "#ff3d00";
const TILT = THREE.MathUtils.degToRad(7);
const PAPER = { w: 4.05, h: 4.05, px: 1200, py: 1200 };
const MARK = { x: 880, y: 1010 }; // centre of the stamp mark on the paper, in texture pixels
const TALK: [string, string][] = [
  ["AskByCall", "Kal 5 baje ke baad slot milega?"],
  ["Clinic", "5 baje full hai. 6 baje aaiye."],
  ["AskByCall", "Kal, shaam 6 baje. Sahi hai?"],
  ["Clinic", "Haan, kal 6 baje pakka."],
];
const LINE_TIMES = [2.7, 3.6, 4.5, 5.4];
const HIT = 7.35;

export const clamp = (value: number) => Math.min(1, Math.max(0, value));
export const span = (t: number, from: number, to: number) => clamp((t - from) / (to - from));
export const smooth = (k: number) => k * k * (3 - 2 * k);

function canvas(width: number, height: number) {
  const element = document.createElement("canvas");
  element.width = width;
  element.height = height;
  return [element, element.getContext("2d")!] as const;
}

/** Repeatable noise, so the scene looks the same on every visit. */
function random(seed: number) {
  return () => {
    seed = (seed * 16807) % 2147483647;
    return seed / 2147483647;
  };
}

function woodTexture() {
  const [element, ctx] = canvas(512, 512);
  const next = random(7);
  ctx.fillStyle = "#8a5230";
  ctx.fillRect(0, 0, 512, 512);
  for (let i = 0; i < 240; i++) {
    const x = next() * 512;
    ctx.strokeStyle = next() > 0.45 ? `rgba(58,28,12,${0.06 + next() * 0.2})` : `rgba(214,150,96,${0.05 + next() * 0.13})`;
    ctx.lineWidth = 0.6 + next() * 3.2;
    ctx.beginPath();
    ctx.moveTo(x, 0);
    ctx.bezierCurveTo(x + next() * 26 - 13, 170, x + next() * 26 - 13, 340, x + next() * 14 - 7, 512);
    ctx.stroke();
  }
  const texture = new THREE.CanvasTexture(element);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.wrapS = texture.wrapT = THREE.RepeatWrapping;
  return texture;
}

function paperGrain() {
  const [element, ctx] = canvas(256, 256);
  const image = ctx.createImageData(256, 256);
  const next = random(23);
  for (let i = 0; i < image.data.length; i += 4) {
    const value = 118 + next() * 30;
    image.data.set([value, value, value, 255], i);
  }
  ctx.putImageData(image, 0, 0);
  const texture = new THREE.CanvasTexture(element);
  texture.wrapS = texture.wrapT = THREE.RepeatWrapping;
  texture.repeat.set(3, 3);
  return texture;
}

/** The inked mark, with the small gaps a real rubber stamp leaves. */
function inkMark(font: string) {
  const [element, ctx] = canvas(440, 230);
  ctx.strokeStyle = ctx.fillStyle = STAMP;
  ctx.lineWidth = 13;
  ctx.beginPath();
  ctx.roundRect(16, 16, 408, 198, 22);
  ctx.stroke();
  ctx.font = `800 126px ${font}`;
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.fillText("हो गया", 220, 128);
  ctx.globalCompositeOperation = "destination-out";
  const next = random(91);
  for (let i = 0; i < 900; i++) {
    ctx.globalAlpha = 0.25 + next() * 0.65;
    ctx.beginPath();
    ctx.arc(next() * 440, next() * 230, 0.5 + next() * next() * 3.2, 0, 7);
    ctx.fill();
  }
  return element;
}

function slip(font: string, anisotropy: number) {
  const [element, ctx] = canvas(PAPER.px, PAPER.py);
  const texture = new THREE.CanvasTexture(element);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.anisotropy = anisotropy;
  const mark = inkMark(font);
  let drawn = "";

  const draw = (shown: number[], stamped: boolean) => {
    const key = `${shown.map((k) => k.toFixed(2))}${stamped}`;
    if (key === drawn) return;
    drawn = key;
    ctx.globalAlpha = 1;
    ctx.fillStyle = "#fffefc";
    ctx.fillRect(0, 0, PAPER.px, PAPER.py);
    ctx.textBaseline = "alphabetic";
    ctx.fillStyle = INK;
    ctx.font = `700 74px ${font}`;
    ctx.fillText("Rao Clinic", 70, 122);
    ctx.font = `400 54px ${font}`;
    ctx.fillText("Check-up, tomorrow after 5 PM", 70, 194);
    ctx.fillRect(70, 232, PAPER.px - 140, 6);
    TALK.forEach(([who, line], i) => {
      const y = 344 + i * 146;
      ctx.globalAlpha = 1;
      ctx.fillStyle = "#dfdfe7";
      ctx.fillRect(70, y + 52, PAPER.px - 140, 3);
      ctx.globalAlpha = shown[i];
      ctx.fillStyle = "#4e5155";
      ctx.font = `400 40px ${font}`;
      ctx.fillText(who, 70, y - 38);
      ctx.fillStyle = INK;
      const proof = i === TALK.length - 1;
      ctx.font = `${proof ? 700 : 500} 66px ${font}`;
      ctx.fillText(line, 70, y + 26);
      if (proof) {
        ctx.fillStyle = STAMP;
        ctx.fillRect(70, y + 38, ctx.measureText(line).width * shown[i], 6);
      }
    });
    if (stamped) {
      ctx.save();
      ctx.globalAlpha = 0.93;
      ctx.globalCompositeOperation = "multiply";
      ctx.translate(MARK.x, MARK.y);
      ctx.rotate(-TILT);
      ctx.drawImage(mark, -220, -115);
      ctx.restore();
    }
    texture.needsUpdate = true;
  };
  return { texture, draw };
}

export function buildPhone() {
  const phone = new THREE.Group();
  const shell = new THREE.MeshPhysicalMaterial({ color: "#f02e00", roughness: 0.34, clearcoat: 0.55, clearcoatRoughness: 0.22 });
  const cast = (mesh: THREE.Mesh) => {
    mesh.castShadow = mesh.receiveShadow = true;
    return mesh;
  };

  // Body: a rounded box that is lower at the front.
  const bodyShape = new RoundedBoxGeometry(2.6, 0.55, 2.15, 6, 0.14);
  const points = bodyShape.attributes.position;
  for (let i = 0; i < points.count; i++) {
    const y = points.getY(i);
    if (y > 0) points.setY(i, y * THREE.MathUtils.mapLinear(points.getZ(i), -1.075, 1.075, 1.9, 0.6));
  }
  bodyShape.computeVertexNormals();
  const body = cast(new THREE.Mesh(bodyShape, shell));
  body.position.y = 0.275;
  phone.add(body);

  // Everything on the sloping face sits in this group.
  const face = new THREE.Group();
  face.position.set(0.42, 0.622, 0);
  face.rotation.x = Math.atan((0.5225 - 0.165) / 2.15);
  phone.add(face);

  const [labels, ctx] = canvas(768, 1024);
  ctx.fillStyle = "#fbfaf8";
  ctx.fillRect(0, 0, 768, 1024);
  ctx.fillStyle = INK;
  ctx.font = "600 122px system-ui, sans-serif";
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  "123456789*0#".split("").forEach((digit, i) => ctx.fillText(digit, (i % 3) * 256 + 128, Math.floor(i / 3) * 256 + 134));
  const labelMap = new THREE.CanvasTexture(labels);
  labelMap.colorSpace = THREE.SRGBColorSpace;
  labelMap.anisotropy = 8;
  const plastic = new THREE.MeshStandardMaterial({ color: "#fbfaf8", roughness: 0.45 });
  const top = new THREE.MeshStandardMaterial({ map: labelMap, roughness: 0.45 });
  const keyShape = new RoundedBoxGeometry(0.33, 0.12, 0.23, 4, 0.045);
  for (let i = 0; i < 12; i++) {
    const column = i % 3;
    const row = Math.floor(i / 3);
    const key = cast(new THREE.Mesh(keyShape, plastic));
    key.position.set((column - 1) * 0.42, 0.04, 0.02 + row * 0.27);
    const digit = new THREE.PlaneGeometry(0.22, 0.13);
    const uv = digit.attributes.uv;
    for (let j = 0; j < uv.count; j++) uv.setXY(j, (column + uv.getX(j)) / 3, (3 - row + (0.22 + uv.getY(j) * 0.56)) / 4);
    const label = new THREE.Mesh(digit, top);
    label.rotation.x = -Math.PI / 2;
    label.position.y = 0.0615;
    key.add(label);
    face.add(key);
  }
  const screen = new THREE.Mesh(
    new RoundedBoxGeometry(1.2, 0.05, 0.46, 4, 0.024),
    new THREE.MeshPhysicalMaterial({ color: "#2a2f36", roughness: 0.18, clearcoat: 1, clearcoatRoughness: 0.05 }),
  );
  screen.position.set(0, 0.01, -0.58);
  face.add(screen);
  const lamp = new THREE.MeshStandardMaterial({ color: "#c9f2de", emissive: "#20a66b", emissiveIntensity: 0, roughness: 0.3 });
  const bulb = new THREE.Mesh(new RoundedBoxGeometry(0.3, 0.05, 0.07, 4, 0.024), lamp);
  bulb.position.set(0.4, 0.01, -0.22);
  face.add(bulb);

  // Handset: an arched grip with two round ends.
  const handset = new THREE.Group();
  const grip = new RoundedBoxGeometry(0.46, 0.24, 2.1, 8, 0.115);
  const bend = grip.attributes.position;
  for (let i = 0; i < bend.count; i++) {
    const z = bend.getZ(i) / 1.05;
    bend.setY(i, bend.getY(i) + 0.17 * (1 - z * z));
    bend.setX(i, bend.getX(i) * (0.86 + 0.3 * z * z));
  }
  grip.computeVertexNormals();
  handset.add(cast(new THREE.Mesh(grip, shell)));
  const cup = new THREE.LatheGeometry(
    [[0, -0.17], [0.2, -0.17], [0.27, -0.14], [0.31, -0.05], [0.31, 0.03], [0.26, 0.1], [0.12, 0.13], [0, 0.13]].map(([x, y]) => new THREE.Vector2(x, y)),
    48,
  );
  for (const z of [-0.8, 0.8]) {
    const end = cast(new THREE.Mesh(cup, shell));
    end.position.set(0, -0.06, z);
    handset.add(end);
  }
  phone.add(handset);

  const cord = new THREE.Mesh(new THREE.BufferGeometry(), new THREE.MeshStandardMaterial({ color: "#15191e", roughness: 0.5 }));
  cord.castShadow = true;
  phone.add(cord);
  const plug = new THREE.Vector3(-1.3, 0.16, 0.62);
  const socket = new THREE.Vector3();
  let cordKey = "";
  const drawCord = () => {
    handset.updateMatrix();
    socket.set(0, -0.08, 1.06).applyMatrix4(handset.matrix);
    const key = socket.toArray().map((n) => n.toFixed(3)).join();
    if (key === cordKey) return;
    cordKey = key;
    const path = new THREE.CatmullRomCurve3([
      socket,
      new THREE.Vector3(socket.x - 0.2, Math.max(0.12, socket.y * 0.45), 1.42),
      new THREE.Vector3(-1.72, 0.1, 1.3),
      new THREE.Vector3(-1.75, 0.1, 0.8),
      plug,
    ]);
    const coil: THREE.Vector3[] = [];
    const frames = path.computeFrenetFrames(260);
    for (let i = 0; i <= 260; i++) {
      const k = i / 260;
      const radius = 0.055 * Math.min(1, k * 14, (1 - k) * 14);
      const angle = k * Math.PI * 2 * 30;
      coil.push(
        path.getPointAt(k)
          .addScaledVector(frames.normals[i], Math.cos(angle) * radius)
          .addScaledVector(frames.binormals[i], Math.sin(angle) * radius),
      );
    }
    cord.geometry.dispose();
    cord.geometry = new THREE.TubeGeometry(new THREE.CatmullRomCurve3(coil), 620, 0.019, 5);
  };
  return { phone, handset, lamp, drawCord };
}

function buildStamp() {
  const stamp = new THREE.Group();
  const grain = woodTexture();
  const wood = new THREE.MeshPhysicalMaterial({ map: grain, roughness: 0.42, clearcoat: 0.6, clearcoatRoughness: 0.18, bumpMap: grain, bumpScale: 0.6 });
  const rubber = new THREE.Mesh(new RoundedBoxGeometry(1.32, 0.09, 0.68, 3, 0.02), new THREE.MeshStandardMaterial({ color: "#15191e", roughness: 0.85 }));
  rubber.position.y = 0.045;
  const block = new THREE.Mesh(new RoundedBoxGeometry(1.42, 0.26, 0.78, 5, 0.05), wood);
  block.position.y = 0.22;
  const handle = new THREE.Mesh(
    new THREE.LatheGeometry(
      new THREE.SplineCurve(
        [[0.3, 0], [0.31, 0.06], [0.2, 0.14], [0.135, 0.34], [0.15, 0.56], [0.255, 0.78], [0.285, 0.96], [0.22, 1.13], [0.09, 1.2], [0.001, 1.21]].map(
          ([x, y]) => new THREE.Vector2(x, y),
        ),
      ).getPoints(64),
      56,
    ),
    wood,
  );
  handle.position.y = 0.34;
  stamp.add(rubber, block, handle);
  stamp.traverse((part) => {
    part.castShadow = part.receiveShadow = true;
  });
  return stamp;
}

/** Moves the camera a little toward the pointer. Returns false once it has settled. */
export function follow(eye: { x: number; y: number }, x: number, y: number) {
  const dx = x - eye.x;
  const dy = y - eye.y;
  if (Math.abs(dx) + Math.abs(dy) < 0.002) return false;
  eye.x += dx * 0.06;
  eye.y += dy * 0.06;
  return true;
}

export type CallScene = { seek(time: number): void; look(x: number, y: number): boolean; resize(): void; dispose(): void };

/** The renderer, soft room light and sun that both scenes share. */
export function studio(target: HTMLCanvasElement) {
  const renderer = new THREE.WebGLRenderer({ canvas: target, antialias: true, alpha: true });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
  renderer.toneMapping = THREE.NeutralToneMapping;
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.VSMShadowMap;

  const scene = new THREE.Scene();
  const generator = new THREE.PMREMGenerator(renderer);
  const room = new RoomEnvironment();
  const environment = generator.fromScene(room, 0.04);
  scene.environment = environment.texture;
  scene.environmentIntensity = 0.62;
  room.dispose();
  generator.dispose();

  const sun = new THREE.DirectionalLight("#ffffff", 2.1);
  sun.position.set(-4.5, 8, 3.2);
  sun.castShadow = true;
  sun.shadow.mapSize.set(2048, 2048);
  Object.assign(sun.shadow.camera, { left: -7, right: 7, top: 7, bottom: -7, near: 1, far: 20 });
  sun.shadow.radius = 5;
  sun.shadow.blurSamples = 16;
  sun.shadow.bias = -0.0004;
  scene.add(sun);

  const clear = () => {
    scene.traverse((part) => {
      if (!(part instanceof THREE.Mesh)) return;
      part.geometry.dispose();
      for (const material of [part.material].flat() as THREE.MeshStandardMaterial[]) {
        material.map?.dispose();
        material.bumpMap?.dispose();
        material.dispose();
      }
    });
    sun.shadow.map?.dispose();
    environment.dispose();
    renderer.dispose();
  };
  return { renderer, scene, clear };
}

export async function createCallScene(target: HTMLCanvasElement): Promise<CallScene> {
  const font = getComputedStyle(document.body).fontFamily;
  await Promise.all([400, 500, 700, 800].map((weight) => document.fonts.load(`${weight} 50px ${font}`, "Rao हो गया")));

  const { renderer, scene, clear } = studio(target);

  const table = new THREE.Mesh(new THREE.CircleGeometry(4.8, 48), new THREE.ShadowMaterial({ color: "#15191e", opacity: 0.2 }));
  table.rotation.x = -Math.PI / 2;
  table.receiveShadow = true;
  scene.add(table);

  const paper = slip(font, renderer.capabilities.getMaxAnisotropy());
  const sheetShape = new THREE.PlaneGeometry(PAPER.w, PAPER.h, 40, 40);
  const curl = sheetShape.attributes.position;
  for (let i = 0; i < curl.count; i++) {
    // The bottom left corner and the top edge lift slightly, as paper does.
    const u = curl.getX(i) / PAPER.w + 0.5;
    const v = curl.getY(i) / PAPER.h + 0.5;
    curl.setZ(i, 0.012 + 0.34 * Math.max(0, 0.34 - (u + v) * 0.8) ** 1.5 + 0.05 * Math.max(0, v - 0.8) ** 2);
  }
  sheetShape.computeVertexNormals();
  const sheet = new THREE.Mesh(
    sheetShape,
    new THREE.MeshStandardMaterial({ map: paper.texture, roughness: 0.92, bumpMap: paperGrain(), bumpScale: 0.35, side: THREE.DoubleSide }),
  );
  sheet.castShadow = sheet.receiveShadow = true;
  const desk = new THREE.Group();
  desk.position.set(-0.42, 0, 1.3);
  desk.rotation.y = 0.05;
  sheet.rotation.x = -Math.PI / 2;
  desk.add(sheet);
  scene.add(desk);

  const { phone, handset, lamp, drawCord } = buildPhone();
  phone.position.set(0.3, 0, -1.95);
  phone.rotation.y = -0.16;
  scene.add(phone);

  const stamp = buildStamp();
  desk.add(stamp);
  const mark = new THREE.Vector3((MARK.x / PAPER.px - 0.5) * PAPER.w, 0.016, (MARK.y / PAPER.py - 0.5) * PAPER.h);
  const rest = new THREE.Vector3(2.62, 0, -0.55);

  const camera = new THREE.PerspectiveCamera(30, 1, 0.1, 40);
  const eye = { x: 0, y: 0 };
  let now = 0;

  const pose = () => {
    const t = now;
    // Two rings, then the handset lifts.
    const ring = Math.max(Math.sin(span(t, 0.35, 1.05) * Math.PI), Math.sin(span(t, 1.3, 2.0) * Math.PI));
    const up = smooth(span(t, 1.95, 2.6)) * (1 - smooth(span(t, 5.95, 6.6)));
    const shake = ring > 0.02 ? Math.sin(t * 78) * ring : 0;
    handset.position.set(-0.86 - 0.12 * up, 0.86 + 0.6 * up + Math.abs(shake) * 0.022 + Math.sin(t * 2.2) * 0.035 * up, 0.02 + 0.05 * up);
    handset.rotation.set(0.165 - 0.1 * up, 0.12 * up, shake * 0.022 + 0.34 * up);
    phone.rotation.z = shake * 0.0035;
    lamp.emissiveIntensity = ring * 2.4 + up * 1.3;
    drawCord();

    paper.draw(LINE_TIMES.map((start) => smooth(span(t, start, start + 0.4))), t >= HIT);

    // The stamp swings over the slip, waits, drops fast, presses and goes back.
    const over = smooth(span(t, 6.35, 7.05));
    const drop = span(t, 7.12, HIT) ** 2.4;
    const lift = smooth(span(t, 7.62, 8.1));
    const home = smooth(span(t, 7.95, 8.75));
    const reach = over * (1 - home);
    stamp.position.lerpVectors(rest, mark, reach);
    stamp.position.y += 1.25 * (over * (1 - drop) + lift * (1 - home)) + 0.5 * Math.sin(home * Math.PI);
    const hover = over * (1 - drop) + lift * (1 - home);
    stamp.rotation.set(-0.1 * hover, THREE.MathUtils.lerp(-0.5, TILT, reach), -0.14 * hover);

    const thud = t > HIT && t < HIT + 0.3 ? Math.sin((t - HIT) * 60) * (1 - (t - HIT) / 0.3) * 0.012 : 0;
    camera.position.set(eye.x * 0.7, 9.6 - eye.y * 0.4 + thud, 8.1);
    camera.lookAt(0.16, 0, 0.1);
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
    // Keep the whole desk visible in tall, narrow spaces.
    camera.fov = THREE.MathUtils.radToDeg(2 * Math.atan(Math.tan(THREE.MathUtils.degToRad(15)) * Math.max(1, 1 / camera.aspect)));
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
