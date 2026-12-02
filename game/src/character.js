// Kebun Senja: model Sari si pekebun + ember siram di tangan.
import * as THREE from 'three';

// Sari: topi jerami, baju hijau, apron cokelat, ember siram di tangan kanan.
export function makePlayerMesh() {
  const g = new THREE.Group();
  const skin = new THREE.MeshStandardMaterial({ color: 0xe8b88a, roughness: 0.9 });
  const shirt = new THREE.MeshStandardMaterial({ color: 0x4d8f4a, roughness: 1 });
  const apron = new THREE.MeshStandardMaterial({ color: 0x8a6a3a, roughness: 1 });
  const hatMat = new THREE.MeshStandardMaterial({ color: 0xd9b25c, roughness: 1 });

  const body = new THREE.Mesh(new THREE.CylinderGeometry(0.32, 0.42, 0.85, 10), shirt);
  body.position.y = 0.85;
  body.castShadow = true;
  const apronMesh = new THREE.Mesh(new THREE.BoxGeometry(0.5, 0.6, 0.08), apron);
  apronMesh.position.set(0, 0.8, 0.38);
  const head = new THREE.Mesh(new THREE.SphereGeometry(0.26, 12, 10), skin);
  head.position.y = 1.5;
  head.castShadow = true;
  const hatBrim = new THREE.Mesh(new THREE.CylinderGeometry(0.55, 0.55, 0.05, 12), hatMat);
  hatBrim.position.y = 1.68;
  hatBrim.castShadow = true;
  const hatTop = new THREE.Mesh(new THREE.ConeGeometry(0.3, 0.28, 12), hatMat);
  hatTop.position.y = 1.83;
  hatTop.castShadow = true;
  const legMat = new THREE.MeshStandardMaterial({ color: 0x5a4a3a, roughness: 1 });
  const legL = new THREE.Mesh(new THREE.CylinderGeometry(0.1, 0.11, 0.55, 8), legMat);
  legL.position.set(-0.15, 0.28, 0);
  legL.castShadow = true;
  const legR = legL.clone();
  legR.position.x = 0.15;
  const armL = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.09, 0.6, 8), shirt);
  armL.position.set(-0.45, 0.95, 0);
  armL.rotation.z = 0.25;
  armL.castShadow = true;
  // lengan kanan memegang ember siram
  const armR = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.09, 0.55, 8), shirt);
  armR.position.set(0.45, 0.95, 0.15);
  armR.rotation.z = -0.5;
  armR.rotation.x = -0.4;
  armR.castShadow = true;
  // ember siram: badan + moncong + gagang
  const canMat = new THREE.MeshStandardMaterial({ color: 0x3f8fd2, roughness: 0.35, metalness: 0.4 });
  const can = new THREE.Group();
  const canBody = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.19, 0.34, 10), canMat);
  canBody.castShadow = true;
  const spout = new THREE.Mesh(new THREE.CylinderGeometry(0.035, 0.06, 0.42, 8), canMat);
  spout.position.set(0.22, 0.08, 0);
  spout.rotation.z = -1.1;
  const rose = new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.07, 0.06, 8), canMat);
  rose.position.set(0.4, 0.22, 0);
  rose.rotation.z = -1.1;
  can.add(canBody, spout, rose);
  can.position.set(0.62, 0.72, 0.3);
  g.add(body, apronMesh, head, hatBrim, hatTop, legL, legR, armL, armR, can);
  g.userData = { legL, legR, armR, can, body };
  return g;
}

// Animasi jalan: kaki mengayun, badan naik-turun, ember ikut bergoyang.
// py = tinggi terrain di bawah pemain (jangan menimpa position.y = 0).
export function animatePlayer(mesh, walkPhase, moving, _attackT, py) {
  const u = mesh.userData;
  const swing = moving ? Math.sin(walkPhase) * 0.55 : 0;
  u.legL.rotation.x = swing;
  u.legR.rotation.x = -swing;
  u.armR.rotation.x = -0.4 + (moving ? Math.sin(walkPhase) * 0.12 : 0);
  const bob = moving ? Math.abs(Math.sin(walkPhase)) * 0.08 : 0;
  u.body.position.y = 0.85 + bob;
  mesh.position.y = py + bob * 0.5;
}
