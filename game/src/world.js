// Kebun Senja — Taman Nusantara: dunia 3D (terrain, bed, tanaman, bangunan kebun, langit).
import * as THREE from 'three';
import { CONFIG } from './config.js';
import { mulberry32, range } from './random.js';
import { terrainHeight } from './garden.js';

const SKY_VERT = `
varying vec3 vDir;
void main() {
  vDir = normalize(position);
  vec4 mv = modelViewMatrix * vec4(position, 1.0);
  gl_Position = projectionMatrix * mv;
  gl_Position.z = gl_Position.w;
}`;

const SKY_FRAG = `
uniform vec3 topColor;
uniform vec3 bottomColor;
uniform vec3 sunDir;
uniform vec3 sunColor;
uniform float starAlpha;
varying vec3 vDir;
float hash(vec3 p) {
  p = fract(p * 0.3183099 + 0.1);
  p *= 17.0;
  return fract(p.x * p.y * p.z * (p.x + p.y + p.z));
}
void main() {
  float h = clamp(vDir.y, -0.1, 1.0);
  vec3 col = mix(bottomColor, topColor, pow(max(h, 0.0), 0.6));
  float sunAmt = pow(max(dot(normalize(vDir), normalize(sunDir)), 0.0), 220.0);
  float glow = pow(max(dot(normalize(vDir), normalize(sunDir)), 0.0), 6.0);
  col += sunColor * (sunAmt * 1.4 + glow * 0.25);
  if (starAlpha > 0.01 && vDir.y > 0.05) {
    vec3 cell = floor(vDir * 220.0);
    float s = hash(cell);
    float star = step(0.997, s) * starAlpha * smoothstep(0.05, 0.4, vDir.y);
    col += vec3(star * 0.9);
  }
  gl_FragColor = vec4(col, 1.0);
}`;

// Satu tanaman: grup mesh per tahap tumbuh. Dibangun ulang saat tahap berubah.
export function makeCropMesh(type, stage) {
  const spec = CONFIG.CROPS[type];
  const g = new THREE.Group();
  const leafMat = new THREE.MeshStandardMaterial({ color: spec.color, roughness: 1, flatShading: true });
  const fruitMat = new THREE.MeshStandardMaterial({
    color: spec.fruitColor, roughness: 0.45, emissive: spec.fruitColor, emissiveIntensity: 0.25,
  });
  const stemMat = new THREE.MeshStandardMaterial({ color: 0x4a7a2e, roughness: 1 });
  if (stage === 0) {
    // kecambah: dua daun kecil
    for (const sx of [-1, 1]) {
      const leaf = new THREE.Mesh(new THREE.SphereGeometry(0.14, 6, 5), leafMat);
      leaf.scale.set(1.4, 0.35, 0.8);
      leaf.position.set(sx * 0.12, 0.12, 0);
      leaf.rotation.z = sx * -0.5;
      g.add(leaf);
    }
    return g;
  }
  if (stage === 1) {
    const stem = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.07, 0.5, 6), stemMat);
    stem.position.y = 0.25;
    g.add(stem);
    for (let i = 0; i < 3; i++) {
      const a = (i / 3) * Math.PI * 2;
      const leaf = new THREE.Mesh(new THREE.SphereGeometry(0.2, 6, 5), leafMat);
      leaf.scale.set(1.3, 0.4, 0.8);
      leaf.position.set(Math.cos(a) * 0.16, 0.42, Math.sin(a) * 0.16);
      g.add(leaf);
    }
    return g;
  }
  const tall = type === 'jagung' ? 1.7 : type === 'labu' ? 0.7 : 1.0;
  const stem = new THREE.Mesh(new THREE.CylinderGeometry(0.07, 0.1, tall, 6), stemMat);
  stem.position.y = tall / 2;
  stem.castShadow = true;
  g.add(stem);
  const leafCount = stage === 2 ? 4 : 6;
  for (let i = 0; i < leafCount; i++) {
    const a = (i / leafCount) * Math.PI * 2 + 0.4;
    const leaf = new THREE.Mesh(new THREE.SphereGeometry(0.26, 6, 5), leafMat);
    leaf.scale.set(1.5, 0.35, 0.9);
    leaf.position.set(Math.cos(a) * 0.3, tall * (0.55 + (i % 2) * 0.2), Math.sin(a) * 0.3);
    leaf.rotation.y = -a;
    g.add(leaf);
  }
  if (stage === 3) {
    // buah/sayur matang, mengkilap dan mudah dikenali
    if (type === 'labu') {
      const pumpkin = new THREE.Mesh(new THREE.SphereGeometry(0.55, 10, 8), fruitMat);
      pumpkin.scale.set(1, 0.8, 1);
      pumpkin.position.y = 0.42;
      pumpkin.castShadow = true;
      g.add(pumpkin);
    } else if (type === 'jagung') {
      for (const sx of [-1, 1]) {
        const cob = new THREE.Mesh(new THREE.CylinderGeometry(0.13, 0.13, 0.7, 8), fruitMat);
        cob.position.set(sx * 0.22, 1.35, 0);
        cob.rotation.z = sx * 0.25;
        cob.castShadow = true;
        g.add(cob);
      }
    } else if (type === 'wortel') {
      for (let i = 0; i < 3; i++) {
        const a = (i / 3) * Math.PI * 2;
        const carrot = new THREE.Mesh(new THREE.ConeGeometry(0.11, 0.5, 6), fruitMat);
        carrot.position.set(Math.cos(a) * 0.28, 0.5, Math.sin(a) * 0.28);
        carrot.rotation.x = Math.PI * 0.85;
        g.add(carrot);
      }
    } else {
      // cabai & tomat: gugusan buah bulat
      for (let i = 0; i < 5; i++) {
        const a = (i / 5) * Math.PI * 2 + 0.3;
        const fruit = new THREE.Mesh(new THREE.SphereGeometry(type === 'cabai' ? 0.13 : 0.17, 8, 6), fruitMat);
        fruit.position.set(Math.cos(a) * 0.34, 0.55 + (i % 2) * 0.22, Math.sin(a) * 0.34);
        fruit.castShadow = true;
        g.add(fruit);
      }
    }
  }
  return g;
}

// Ulat hama: tubuh hijau beruas.
export function makePestMesh() {
  const g = new THREE.Group();
  const mat = new THREE.MeshStandardMaterial({ color: 0x7ac74f, roughness: 0.7 });
  const dark = new THREE.MeshStandardMaterial({ color: 0x3d6b1e, roughness: 0.7 });
  for (let i = 0; i < 5; i++) {
    const seg = new THREE.Mesh(new THREE.SphereGeometry(0.16 - i * 0.012, 8, 6), i === 0 ? dark : mat);
    seg.position.set(i * 0.22, 0.16, 0);
    seg.castShadow = true;
    g.add(seg);
  }
  const eyeMat = new THREE.MeshStandardMaterial({ color: 0x111111, roughness: 0.4 });
  for (const sz of [-1, 1]) {
    const eye = new THREE.Mesh(new THREE.SphereGeometry(0.04, 6, 5), eyeMat);
    eye.position.set(0.05, 0.26, sz * 0.1);
    g.add(eye);
  }
  return g;
}

export function createWorld(scene, seed) {
  const rng = mulberry32(seed);
  const world = { cropMeshes: new Map(), pestMeshes: new Map() };

  // ---------- terrain: halaman kebun datar, bukit lembut di luar pagar ----------
  const SIZE = 220;
  const SEG = 100;
  const geo = new THREE.PlaneGeometry(SIZE, SIZE, SEG, SEG);
  geo.rotateX(-Math.PI / 2);
  const pos = geo.attributes.position;
  const colors = new Float32Array(pos.count * 3);
  const grass = new THREE.Color(0x6a9a45);
  const grassDry = new THREE.Color(0x9aa050);
  const pathC = new THREE.Color(0xc9b285);
  const tmp = new THREE.Color();
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i);
    const z = pos.getZ(i);
    const y = terrainHeight(x, z);
    pos.setY(i, y);
    // jalan tanah: sumur - pasar dan jalur antar bed
    const onPath = (Math.abs(z + 18) < 1.6 && Math.abs(x) < 30) || (Math.abs(x) < 1.6 && z > -28 && z < 26);
    if (onPath) tmp.copy(pathC);
    else tmp.copy(grass).lerp(grassDry, Math.max(0, Math.sin(x * 0.05 + z * 0.07)) * 0.5);
    const v = 0.92 + 0.16 * ((Math.sin(x * 1.7 + z * 2.3) + 1) / 2);
    colors[i * 3] = tmp.r * v;
    colors[i * 3 + 1] = tmp.g * v;
    colors[i * 3 + 2] = tmp.b * v;
  }
  geo.setAttribute('color', new THREE.BufferAttribute(colors, 3));
  geo.computeVertexNormals();
  const terrain = new THREE.Mesh(geo, new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 1, metalness: 0 }));
  terrain.receiveShadow = true;
  scene.add(terrain);

  // ---------- pagar kayu keliling kebun ----------
  const fenceMat = new THREE.MeshStandardMaterial({ color: 0x8a6a42, roughness: 1 });
  const postGeo = new THREE.BoxGeometry(0.22, 1.4, 0.22);
  const railGeo = new THREE.BoxGeometry(1, 0.12, 0.12);
  const fence = new THREE.Group();
  const R = 58;
  for (let x = -R; x <= R; x += 4) {
    for (const z of [-R, R]) {
      const post = new THREE.Mesh(postGeo, fenceMat);
      post.position.set(x, terrainHeight(x, z) + 0.7, z);
      post.castShadow = true;
      fence.add(post);
    }
  }
  for (let z = -R + 4; z < R; z += 4) {
    for (const x of [-R, R]) {
      const post = new THREE.Mesh(postGeo, fenceMat);
      post.position.set(x, terrainHeight(x, z) + 0.7, z);
      post.castShadow = true;
      fence.add(post);
    }
  }
  for (const z of [-R, R]) {
    const rail = new THREE.Mesh(new THREE.BoxGeometry(R * 2, 0.12, 0.12), fenceMat);
    rail.position.set(0, 1.0, z);
    fence.add(rail);
  }
  for (const x of [-R, R]) {
    const rail = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.12, R * 2), fenceMat);
    rail.position.set(x, 1.0, 0);
    fence.add(rail);
  }
  scene.add(fence);

  // ---------- bed: tanah gembur + bingkai kayu ----------
  const soilMat = new THREE.MeshStandardMaterial({ color: 0x4a3220, roughness: 1 });
  const soilWetMat = new THREE.MeshStandardMaterial({ color: 0x2e1f12, roughness: 0.85 });
  const frameMat = new THREE.MeshStandardMaterial({ color: 0x7a5c38, roughness: 1 });
  world.bedMeshes = [];
  const xs = [-21, -7, 7, 21];
  const zs = [-7, 7];
  for (const bz of zs) {
    for (const bx of xs) {
      const g = new THREE.Group();
      g.position.set(bx, terrainHeight(bx, bz), bz);
      const soil = new THREE.Mesh(new THREE.BoxGeometry(6.8, 0.35, 3.8), soilMat);
      soil.position.y = 0.18;
      soil.receiveShadow = true;
      g.add(soil);
      for (const [w, d, px, pz] of [[7.2, 0.3, 0, -2.05], [7.2, 0.3, 0, 2.05], [0.3, 4.4, -3.45, 0], [0.3, 4.4, 3.45, 0]]) {
        const frame = new THREE.Mesh(new THREE.BoxGeometry(w, 0.3, d), frameMat);
        frame.position.set(px, 0.32, pz);
        frame.castShadow = true;
        g.add(frame);
      }
      scene.add(g);
      world.bedMeshes.push({ group: g, soil, soilMat, soilWetMat });
    }
  }

  // ---------- pohon & bunga di luar bed ----------
  const trunkGeo = new THREE.CylinderGeometry(0.35, 0.55, 3.4, 7);
  const trunkMat = new THREE.MeshStandardMaterial({ color: 0x6b4a2b, roughness: 1 });
  const canopyGeo = new THREE.IcosahedronGeometry(2.1, 1);
  const canopyMat = new THREE.MeshStandardMaterial({ color: 0x3f7031, roughness: 1, flatShading: true });
  const m4 = new THREE.Matrix4();
  const q = new THREE.Quaternion();
  const s = new THREE.Vector3();
  const p = new THREE.Vector3();
  const up = new THREE.Vector3(0, 1, 0);
  const treePositions = [];
  for (let i = 0; i < CONFIG.TREE_COUNT; i++) {
    const a = rng() * Math.PI * 2;
    const r = 34 + rng() * 20;
    const x = Math.cos(a) * r;
    const z = Math.sin(a) * r;
    if (Math.abs(x) < 30 && Math.abs(z) < 26) continue; // jangan di dalam area bed
    treePositions.push({ x, z, sway: rng() * Math.PI * 2 });
  }
  const trunks = new THREE.InstancedMesh(trunkGeo, trunkMat, Math.max(1, treePositions.length));
  const canopies = new THREE.InstancedMesh(canopyGeo, canopyMat, Math.max(1, treePositions.length * 2));
  treePositions.forEach((t, i) => {
    const y = terrainHeight(t.x, t.z);
    const sc = 0.85 + ((i * 37) % 10) / 22;
    p.set(t.x, y + 1.7 * sc, t.z);
    q.setFromAxisAngle(up, t.sway);
    s.set(sc, sc, sc);
    m4.compose(p, q, s);
    trunks.setMatrixAt(i, m4);
    for (let k = 0; k < 2; k++) {
      p.set(t.x + (k === 0 ? 0.5 : -0.6) * sc, y + (3.6 + k * 1.1) * sc, t.z + (k === 0 ? 0.3 : -0.4) * sc);
      s.set(sc * (k === 0 ? 1 : 0.75), sc * (k === 0 ? 1 : 0.75), sc * (k === 0 ? 1 : 0.75));
      m4.compose(p, q, s);
      canopies.setMatrixAt(i * 2 + k, m4);
    }
  });
  trunks.castShadow = true;
  canopies.castShadow = true;
  scene.add(trunks, canopies);

  // bunga warna-warni di tepi kebun
  const petalColors = [0xe85a7a, 0xf2c230, 0xffffff, 0xc96ae8, 0xff8a5c];
  const flowerGeo = new THREE.SphereGeometry(0.16, 6, 5);
  const flowerMats = petalColors.map((c) => new THREE.MeshStandardMaterial({ color: c, roughness: 0.6 }));
  const stemGeo = new THREE.CylinderGeometry(0.03, 0.03, 0.5, 5);
  const stemMat = new THREE.MeshStandardMaterial({ color: 0x3d7a2e, roughness: 1 });
  const flowers = new THREE.Group();
  for (let i = 0; i < CONFIG.FLOWER_COUNT; i++) {
    const a = rng() * Math.PI * 2;
    const r = 30 + rng() * 24;
    const x = Math.cos(a) * r;
    const z = Math.sin(a) * r;
    if (Math.abs(x) < 30 && Math.abs(z) < 26) continue;
    const y = terrainHeight(x, z);
    const stem = new THREE.Mesh(stemGeo, stemMat);
    stem.position.set(x, y + 0.25, z);
    const head = new THREE.Mesh(flowerGeo, flowerMats[i % flowerMats.length]);
    head.position.set(x, y + 0.55, z);
    flowers.add(stem, head);
  }
  scene.add(flowers);

  // ---------- sumur ----------
  const well = new THREE.Group();
  well.position.set(CONFIG.WELL.x, terrainHeight(CONFIG.WELL.x, CONFIG.WELL.z), CONFIG.WELL.z);
  const stoneMat = new THREE.MeshStandardMaterial({ color: 0x8a857c, roughness: 1, flatShading: true });
  const wellBase = new THREE.Mesh(new THREE.CylinderGeometry(1.3, 1.5, 1.1, 10), stoneMat);
  wellBase.position.y = 0.55;
  wellBase.castShadow = true;
  wellBase.receiveShadow = true;
  well.add(wellBase);
  const waterMat = new THREE.MeshStandardMaterial({ color: 0x2a6f8f, roughness: 0.15, metalness: 0.2 });
  const water = new THREE.Mesh(new THREE.CircleGeometry(1.1, 16), waterMat);
  water.rotation.x = -Math.PI / 2;
  water.position.y = 1.0;
  well.add(water);
  const roofMat = new THREE.MeshStandardMaterial({ color: 0x9a4a3a, roughness: 0.9 });
  for (const sx of [-1, 1]) {
    const post = new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.09, 2.0, 6), frameMat);
    post.position.set(sx * 1.1, 1.9, 0);
    post.castShadow = true;
    well.add(post);
  }
  const roof = new THREE.Mesh(new THREE.ConeGeometry(1.7, 0.9, 4), roofMat);
  roof.position.y = 3.2;
  roof.rotation.y = Math.PI / 4;
  roof.castShadow = true;
  well.add(roof);
  const bucket = new THREE.Mesh(new THREE.CylinderGeometry(0.3, 0.25, 0.4, 8), new THREE.MeshStandardMaterial({ color: 0x5a3a20, roughness: 1 }));
  bucket.position.y = 1.35;
  well.add(bucket);
  scene.add(well);

  // ---------- lapak pasar ----------
  const market = new THREE.Group();
  market.position.set(CONFIG.MARKET.x, terrainHeight(CONFIG.MARKET.x, CONFIG.MARKET.z), CONFIG.MARKET.z);
  market.rotation.y = Math.PI;
  const counterMat = new THREE.MeshStandardMaterial({ color: 0x7a5c38, roughness: 1 });
  const counter = new THREE.Mesh(new THREE.BoxGeometry(4.2, 1.0, 1.6), counterMat);
  counter.position.y = 0.5;
  counter.castShadow = true;
  counter.receiveShadow = true;
  market.add(counter);
  const awnMat = new THREE.MeshStandardMaterial({ color: 0xe85a4a, roughness: 0.9, side: THREE.DoubleSide });
  const awning = new THREE.Mesh(new THREE.PlaneGeometry(5.0, 2.2), awnMat);
  awning.position.set(0, 2.6, 0.2);
  awning.rotation.x = -0.5;
  awning.castShadow = true;
  market.add(awning);
  for (const sx of [-1, 1]) {
    const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.08, 2.6, 6), frameMat);
    pole.position.set(sx * 2.3, 1.3, -0.6);
    pole.castShadow = true;
    market.add(pole);
  }
  // keranjang hasil panen di lapak
  const basketColors = [0xe33d2a, 0xe87a1e, 0xf2c230, 0x3f8f3a];
  for (let i = 0; i < 4; i++) {
    const basket = new THREE.Mesh(
      new THREE.SphereGeometry(0.32, 8, 6),
      new THREE.MeshStandardMaterial({ color: basketColors[i], roughness: 0.6 }),
    );
    basket.position.set(-1.5 + i * 1.0, 1.2, 0);
    basket.castShadow = true;
    market.add(basket);
  }
  scene.add(market);

  // ---------- orang-orangan sawah ----------
  const scare = new THREE.Group();
  scare.position.set(CONFIG.SCARECROW.x, terrainHeight(CONFIG.SCARECROW.x, CONFIG.SCARECROW.z), CONFIG.SCARECROW.z);
  const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.08, 2.6, 6), frameMat);
  pole.position.y = 1.3;
  pole.castShadow = true;
  scare.add(pole);
  const cross = new THREE.Mesh(new THREE.CylinderGeometry(0.07, 0.07, 1.8, 6), frameMat);
  cross.rotation.z = Math.PI / 2;
  cross.position.y = 2.0;
  scare.add(cross);
  const shirt = new THREE.Mesh(new THREE.ConeGeometry(0.7, 1.1, 8), new THREE.MeshStandardMaterial({ color: 0x4a6a9a, roughness: 1 }));
  shirt.position.y = 1.7;
  shirt.castShadow = true;
  scare.add(shirt);
  const hat = new THREE.Mesh(new THREE.ConeGeometry(0.55, 0.4, 10), new THREE.MeshStandardMaterial({ color: 0xd9b25c, roughness: 1 }));
  hat.position.y = 2.45;
  hat.castShadow = true;
  scare.add(hat);
  const head = new THREE.Mesh(new THREE.SphereGeometry(0.26, 8, 6), new THREE.MeshStandardMaterial({ color: 0xe8c9a0, roughness: 1 }));
  head.position.y = 2.2;
  scare.add(head);
  scene.add(scare);

  // ---------- kompos ----------
  const compost = new THREE.Group();
  compost.position.set(CONFIG.COMPOST.x, terrainHeight(CONFIG.COMPOST.x, CONFIG.COMPOST.z), CONFIG.COMPOST.z);
  const heap = new THREE.Mesh(new THREE.SphereGeometry(1.1, 10, 8), new THREE.MeshStandardMaterial({ color: 0x5a4a28, roughness: 1, flatShading: true }));
  heap.scale.set(1.4, 0.6, 1.4);
  heap.position.y = 0.35;
  heap.castShadow = true;
  compost.add(heap);
  scene.add(compost);

  // ---------- langit: kubah shader + bulan ----------
  const skyUniforms = {
    topColor: { value: new THREE.Color(0x2a5fb0) },
    bottomColor: { value: new THREE.Color(0xbfe0f5) },
    sunDir: { value: new THREE.Vector3(0, 1, 0) },
    sunColor: { value: new THREE.Color(0xfff2cc) },
    starAlpha: { value: 0 },
  };
  const sky = new THREE.Mesh(
    new THREE.SphereGeometry(880, 32, 20),
    new THREE.ShaderMaterial({ uniforms: skyUniforms, vertexShader: SKY_VERT, fragmentShader: SKY_FRAG, side: THREE.BackSide, depthWrite: false, fog: false }),
  );
  scene.add(sky);
  world.skyUniforms = skyUniforms;

  const moon = new THREE.Mesh(
    new THREE.CircleGeometry(26, 24),
    new THREE.MeshBasicMaterial({ color: 0xe8ecf5, fog: false, transparent: true, opacity: 0.95 }),
  );
  scene.add(moon);
  world.moon = moon;

  // ---------- pencahayaan ----------
  const sun = new THREE.DirectionalLight(0xfff2cc, 2.6);
  sun.castShadow = true;
  sun.shadow.mapSize.set(2048, 2048);
  sun.shadow.camera.left = -70;
  sun.shadow.camera.right = 70;
  sun.shadow.camera.top = 70;
  sun.shadow.camera.bottom = -70;
  sun.shadow.camera.near = 10;
  sun.shadow.camera.far = 400;
  sun.shadow.bias = -0.0004;
  sun.shadow.normalBias = 0.03;
  scene.add(sun);
  scene.add(sun.target);
  world.sun = sun;

  const hemi = new THREE.HemisphereLight(0xbfd8ff, 0x3a5a2e, 0.9);
  scene.add(hemi);
  world.hemi = hemi;

  // peta lingkungan dari langit prosedural (senja kebun)
  const envCanvas = document.createElement('canvas');
  envCanvas.width = 512;
  envCanvas.height = 256;
  const eg = envCanvas.getContext('2d');
  const egrad = eg.createLinearGradient(0, 0, 0, 256);
  egrad.addColorStop(0, '#2a4a8a');
  egrad.addColorStop(0.45, '#7fa8d0');
  egrad.addColorStop(0.55, '#f2c95c');
  egrad.addColorStop(0.7, '#6a9a55');
  egrad.addColorStop(1, '#2a4a2e');
  eg.fillStyle = egrad;
  eg.fillRect(0, 0, 512, 256);
  const envTex = new THREE.CanvasTexture(envCanvas);
  envTex.mapping = THREE.EquirectangularReflectionMapping;
  envTex.colorSpace = THREE.SRGBColorSpace;
  scene.environment = envTex;
  scene.environmentIntensity = 0.35;

  // ---------- hujan: partikel garis tipis ----------
  const RAIN_COUNT = 900;
  const rainGeo = new THREE.BufferGeometry();
  const rainPos = new Float32Array(RAIN_COUNT * 3);
  for (let i = 0; i < RAIN_COUNT; i++) {
    rainPos[i * 3] = (rng() - 0.5) * 90;
    rainPos[i * 3 + 1] = rng() * 30;
    rainPos[i * 3 + 2] = (rng() - 0.5) * 90;
  }
  rainGeo.setAttribute('position', new THREE.BufferAttribute(rainPos, 3));
  const rain = new THREE.Points(rainGeo, new THREE.PointsMaterial({
    color: 0xaaccee, size: 0.28, transparent: true, opacity: 0.55, sizeAttenuation: true,
  }));
  rain.visible = false;
  scene.add(rain);
  world.rain = rain;
  world.rainPositions = rainPos;

  // ---------- sinkron tanaman & hama ----------
  world.syncCrops = function syncCrops(beds) {
    // bangun ulang mesh tiap petak yang tahap/jenisnya berubah
    for (const bed of beds) {
      bed.cells.forEach((cell, ci) => {
        const key = `${bed.id}:${ci}`;
        const sig = cell.crop ? `${cell.crop.type}:${cell.crop.stage}` : 'empty';
        if (world.cropMeshes.get(key)?.userData.sig === sig) return;
        const old = world.cropMeshes.get(key);
        if (old) {
          scene.remove(old);
          old.userData.sig = null;
        }
        if (!cell.crop) {
          world.cropMeshes.set(key, null);
          return;
        }
        const mesh = makeCropMesh(cell.crop.type, cell.crop.stage);
        mesh.position.set(cell.x, terrainHeight(cell.x, cell.z) + 0.35, cell.z);
        mesh.userData.sig = sig;
        scene.add(mesh);
        world.cropMeshes.set(key, mesh);
      });
    }
  };

  world.syncPests = function syncPests(pests) {
    const seen = new Set();
    for (const pest of pests) {
      const key = `${pest.bedId}:${pest.cellIndex}`;
      seen.add(key);
      let mesh = world.pestMeshes.get(key);
      if (!mesh) {
        mesh = makePestMesh();
        scene.add(mesh);
        world.pestMeshes.set(key, mesh);
      }
      mesh.position.set(pest.x, terrainHeight(pest.x, pest.z) + 0.45, pest.z);
      mesh.rotation.y = Math.sin(pest.eatAt * 0.4) * 0.6;
    }
    for (const [key, mesh] of world.pestMeshes) {
      if (!seen.has(key)) {
        scene.remove(mesh);
        world.pestMeshes.delete(key);
      }
    }
  };

  world.setRainVisible = function setRainVisible(on, time) {
    world.rain.visible = on;
    if (!on) return;
    // jatuhkan tetes di sekitar pemain
    const arr = world.rainPositions;
    for (let i = 0; i < arr.length; i += 3) {
      arr[i + 1] -= 0.35;
      if (arr[i + 1] < 0) arr[i + 1] = 28 + Math.random() * 4;
    }
    world.rain.geometry.attributes.position.needsUpdate = true;
  };

  return world;
}
