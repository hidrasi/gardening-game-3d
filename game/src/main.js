// Kebun Senja — Taman Nusantara: bootstrap, loop game, input, dan render.
import * as THREE from 'three';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { BokehPass } from 'three/addons/postprocessing/BokehPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';
import { CONFIG } from './config.js';
import { mulberry32, clamp, dist2 } from './random.js';
import { sunElevation, isDay, phaseName, skyPalette, sunDirection, clockLabel, seasonIndex, seasonDay, seasonMod } from './daynight.js';
import { makeGarden, plantSeed, buySeeds, waterBed, harvestCrop, sellHarvest, sellPrice, chasePest, stepGarden, nearestCell, nearestBed, countPlanted, stageOf, terrainHeight } from './garden.js';
import { createWorld } from './world.js';
import { makePlayerMesh, animatePlayer } from './character.js';
import { createHud } from './hud.js';
import { createAudio } from './audio.js';
import { botCommand } from './bot.js';
import { applyPreset } from './shots.js';

const params = new URLSearchParams(location.search);
const SHOT = params.get('shot');
const BOT = params.get('bot') === '1';
const HEADLESS = params.get('headless') === '1';
const SPEED = Math.max(1, Math.min(10, Number(params.get('speed') || 1)));
const SEED = Number(params.get('seed') || CONFIG.SEED);

const rng = mulberry32(SEED);

const START_SEEDS = { cabai: 3, tomat: 2, wortel: 2, jagung: 1, labu: 0 };

// ---------- state ----------
const state = {
  screen: 'title',
  paused: false,
  time: 0,
  dayTime: 20,
  day: 1,
  season: 'Hujan',
  seasonDayNum: 1,
  seasonLabel: 'Musim Hujan · Hari 1/7',
  cameraYaw: 0.6,
  cameraPitch: 0.42,
  shotCamera: null,
  selectedCrop: 'cabai',
  player: {
    x: 0, z: 8, heading: 0.4, walkPhase: 0,
    coins: CONFIG.START_COINS, water: CONFIG.CAN_MAX,
    seeds: { ...START_SEEDS },
    harvest: { cabai: 0, tomat: 0, wortel: 0, jagung: 0, labu: 0 },
    earned: 0, harvested: 0, planted: 0,
    chaseCd: 0, actCd: 0,
  },
  garden: makeGarden(SEED),
  stats: { planted: 0, harvested: 0, earned: 0, sold: 0, pestsChased: 0, pestsAte: 0 },
  isNight: false,
  phase: 'Pagi',
  clockLabel: 'Hari 1 · 06:00',
  hint: '',
  raining: false,
  overReason: '',
  seasonResult: '',
  sellPrice: (type) => sellPrice(type, state.season),
};

function resetGame() {
  state.screen = 'playing';
  state.paused = false;
  state.time = 0;
  state.dayTime = 20;
  state.day = 1;
  state.season = 'Hujan';
  state.seasonDayNum = 1;
  state.seasonLabel = 'Musim Hujan · Hari 1/7';
  state.player.x = 0;
  state.player.z = 8;
  state.player.heading = 0.4;
  state.player.coins = CONFIG.START_COINS;
  state.player.water = CONFIG.CAN_MAX;
  state.player.seeds = { ...START_SEEDS };
  state.player.harvest = { cabai: 0, tomat: 0, wortel: 0, jagung: 0, labu: 0 };
  state.player.earned = 0;
  state.player.harvested = 0;
  state.player.planted = 0;
  state.player.chaseCd = 0;
  state.player.actCd = 0;
  state.garden = makeGarden(SEED);
  state.stats = { planted: 0, harvested: 0, earned: 0, sold: 0, pestsChased: 0, pestsAte: 0 };
  state.selectedCrop = 'cabai';
  state.raining = false;
  audio.stopRain();
  world.syncCrops(state.garden.beds);
  world.syncPests(state.garden.pests);
  hud.showScreen('none');
  hud.toast('Hari 1 Musim Hujan — tanam benih, siram bed, dan panen sebelum musim berganti!', 4);
}

function continueSeason() {
  state.screen = 'playing';
  // sinkronkan musim dengan hari absolut (hari 8 = Musim Semi hari ke-1)
  state.season = seasonIndex(state.day);
  state.seasonDayNum = seasonDay(state.day);
  const mod = seasonMod(state.season);
  state.seasonLabel = `${mod.label} · Hari ${state.seasonDayNum}/7`;
  hud.showScreen('none');
  hud.toast(`${state.seasonLabel} — musim baru, tanamanmu tetap tumbuh!`, 4);
}

// ---------- renderer / scene ----------
const renderer = new THREE.WebGLRenderer({ antialias: true, preserveDrawingBuffer: true });
renderer.setSize(innerWidth, innerHeight);
renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.12;
document.getElementById('app').appendChild(renderer.domElement);

const scene = new THREE.Scene();
scene.fog = new THREE.Fog(0x8aa8c8, 90, 320);
const camera = new THREE.PerspectiveCamera(58, innerWidth / innerHeight, 0.5, 2000);

const world = createWorld(scene, SEED);
world.syncCrops(state.garden.beds);

const playerMesh = makePlayerMesh();
scene.add(playerMesh);

// post-processing: bloom + depth of field
const composer = new EffectComposer(renderer);
composer.addPass(new RenderPass(scene, camera));
const bokeh = new BokehPass(scene, camera, { focus: 14, aperture: 0.0006, maxblur: 0.011 });
composer.addPass(bokeh);
const bloom = new UnrealBloomPass(new THREE.Vector2(innerWidth, innerHeight), 0.5, 0.45, 0.85);
composer.addPass(bloom);
composer.addPass(new OutputPass());

const hud = createHud();
const audio = createAudio();
if (!HEADLESS) audio.unlock();

// ---------- input ----------
const keys = new Set();
let dragging = false;
let lastMX = 0;
let lastMY = 0;
let clickChase = false;

addEventListener('keydown', (e) => {
  if (e.repeat) return;
  keys.add(e.code);
  if (e.code === 'Enter' && state.screen === 'title') startGame();
  if (e.code === 'Enter' && state.screen === 'season') continueSeason();
  if (e.code === 'KeyR' && (state.screen === 'season' || state.screen === 'over')) resetGame();
  if (e.code === 'KeyM') {
    audio.setMuted(!audio.isMuted());
    hud.toast(audio.isMuted() ? 'Suara mati' : 'Suara hidup');
  }
  if (e.code === 'KeyP' && state.screen === 'playing') {
    state.paused = !state.paused;
    hud.toast(state.paused ? 'Jeda — tekan P untuk lanjut' : 'Lanjut!');
  }
  if (e.code === 'Space') {
    e.preventDefault();
    clickChase = true;
  }
  audio.unlock();
});
addEventListener('keyup', (e) => keys.delete(e.code));
addEventListener('blur', () => keys.clear());

renderer.domElement.addEventListener('pointerdown', (e) => {
  dragging = true;
  lastMX = e.clientX;
  lastMY = e.clientY;
  audio.unlock();
  if (state.screen === 'title') startGame();
});
addEventListener('pointerup', () => {
  dragging = false;
});
addEventListener('pointermove', (e) => {
  if (!dragging) return;
  const dx = e.clientX - lastMX;
  const dy = e.clientY - lastMY;
  lastMX = e.clientX;
  lastMY = e.clientY;
  state.cameraYaw -= dx * 0.005;
  state.cameraPitch = clamp(state.cameraPitch + dy * 0.004, 0.12, 1.1);
});
renderer.domElement.addEventListener('click', () => {
  if (state.screen === 'playing') clickChase = true;
});

function startGame() {
  if (state.screen !== 'title') return;
  resetGame();
  audio.chime();
}

// ---------- aksi pemain ----------
// E kontekstual: jual di pasar > panen matang > tanam benih.
function doInteract() {
  const p = state.player;
  if (p.actCd > 0) return;
  const nearMarket = dist2(p.x, p.z, CONFIG.MARKET.x, CONFIG.MARKET.z) < 4 * 4;
  if (nearMarket) {
    const res = sellHarvest(p, state.season);
    if (res.ok) {
      p.actCd = 0.4;
      state.stats.sold += res.count;
      state.stats.earned += res.earned;
      audio.coin();
      hud.toast(res.reason);
      return;
    }
  }
  const mature = nearestCell(state.garden.beds, p.x, p.z, CONFIG.HARVEST_RANGE, (cell) => cell.crop && stageOf(cell.crop) === 3);
  if (mature) {
    const res = harvestCrop(p, state.garden.beds, p.x, p.z);
    if (res.ok) {
      p.actCd = 0.4;
      p.harvested += 1;
      state.stats.harvested += 1;
      audio.harvest();
      hud.toast(`${res.reason} Jual di lapak pasar (E).`);
      world.syncCrops(state.garden.beds);
      return;
    }
  }
  const res = plantSeed(p, state.garden.beds, p.x, p.z, state.selectedCrop);
  if (res.ok) {
    p.actCd = 0.4;
    p.planted += 1;
    state.stats.planted += 1;
    audio.plant();
    hud.toast(res.reason + ' Siram dengan Q agar tumbuh.');
    world.syncCrops(state.garden.beds);
  } else {
    hud.toast(res.reason);
  }
}

function doWater() {
  const p = state.player;
  if (p.actCd > 0) return;
  const res = waterBed(p, state.garden.beds, p.x, p.z);
  if (res.ok) {
    p.actCd = 0.4;
    audio.water();
    hud.toast(res.reason);
  } else {
    hud.toast(res.reason);
  }
}

function doRefill() {
  const p = state.player;
  if (p.actCd > 0) return;
  if (dist2(p.x, p.z, CONFIG.WELL.x, CONFIG.WELL.z) > 4 * 4) {
    hud.toast('Isi ember di sumur (F) — sumur ada di sisi barat kebun.');
    return;
  }
  if (p.water > 92) {
    hud.toast('Ember masih penuh.');
    return;
  }
  p.actCd = 0.4;
  p.water = CONFIG.CAN_MAX;
  audio.refill();
  hud.toast('Ember terisi penuh di sumur.');
}

function doBuy() {
  const p = state.player;
  if (p.actCd > 0) return;
  if (dist2(p.x, p.z, CONFIG.MARKET.x, CONFIG.MARKET.z) > 4 * 4) {
    hud.toast('Beli benih di lapak pasar (B) — lapak ada di sisi timur kebun.');
    return;
  }
  const res = buySeeds(p, state.selectedCrop);
  if (res.ok) {
    p.actCd = 0.4;
    audio.buy();
    hud.toast(res.reason);
  } else {
    hud.toast(res.reason);
  }
}

function doChase() {
  const p = state.player;
  if (p.chaseCd > 0) return;
  p.chaseCd = 0.5;
  const res = chasePest(p, state.garden.pests, p.x, p.z);
  if (res.ok) {
    state.stats.pestsChased += 1;
    audio.chase();
    hud.toast(res.reason);
    world.syncPests(state.garden.pests);
  }
}

// ---------- update ----------
function update(dt) {
  const p = state.player;
  const prevDayTime = state.dayTime;
  state.time += dt;
  state.dayTime += dt;
  if (state.dayTime >= CONFIG.DAY_LENGTH) {
    state.dayTime -= CONFIG.DAY_LENGTH;
    state.day += 1;
    // musim selesai tiap kelipatan 7 hari (hari 8 = akhir musim pertama)
    if ((state.day - 1) % CONFIG.DAYS_PER_SEASON === 0) {
      endSeason();
      return;
    }
    state.season = seasonIndex(state.day);
    state.seasonDayNum = seasonDay(state.day);
    const mod = seasonMod(state.season);
    state.seasonLabel = `${mod.label} · Hari ${state.seasonDayNum}/7`;
    audio.chime();
    hud.toast(`${state.seasonLabel} — hari baru di kebun!`, 3.5);
  }
  const night = !isDay(state.dayTime);
  state.isNight = night;
  state.phase = phaseName(state.dayTime);
  state.clockLabel = clockLabel(state.dayTime, state.day);

  // --- input (pemain atau bot) ---
  let inp = { mx: 0, mz: 0, sprint: false, interact: false, water: false, buy: false, refill: false, chase: false, selectCrop: null };
  if (BOT) {
    inp = botCommand(state);
  } else {
    const fwd = (keys.has('KeyW') || keys.has('ArrowUp') ? 1 : 0) - (keys.has('KeyS') || keys.has('ArrowDown') ? 1 : 0);
    const right = (keys.has('KeyD') || keys.has('ArrowRight') ? 1 : 0) - (keys.has('KeyA') || keys.has('ArrowLeft') ? 1 : 0);
    inp.mx = right;
    inp.mz = fwd;
    inp.sprint = keys.has('ShiftLeft') || keys.has('ShiftRight');
    inp.interact = keys.has('KeyE');
    inp.water = keys.has('KeyQ');
    inp.buy = keys.has('KeyB');
    inp.refill = keys.has('KeyF');
    inp.chase = clickChase;
    for (let i = 0; i < 5; i++) {
      if (keys.has(`Digit${i + 1}`)) inp.selectCrop = CONFIG.CROP_ORDER[i];
    }
    keys.delete('KeyQ');
    keys.delete('KeyB');
    keys.delete('KeyF');
    for (let i = 0; i < 5; i++) keys.delete(`Digit${i + 1}`);
    clickChase = false;
  }
  if (inp.selectCrop) {
    state.selectedCrop = inp.selectCrop;
    hud.toast(`Benih dipilih: ${CONFIG.CROPS[inp.selectCrop].name} (tanam dengan E)`);
  }

  // --- gerak ---
  const moving = inp.mx !== 0 || inp.mz !== 0;
  state.moving = moving;
  if (moving) {
    const len = Math.hypot(inp.mx, inp.mz) || 1;
    const nx = inp.mx / len;
    const nz = inp.mz / len;
    const sin = Math.sin(state.cameraYaw);
    const cos = Math.cos(state.cameraYaw);
    const wx = nx * cos + nz * sin;
    const wz = -nx * sin + nz * cos;
    const sprinting = inp.sprint;
    const speed = sprinting ? CONFIG.SPRINT_SPEED : CONFIG.WALK_SPEED;
    p.x += wx * speed * dt;
    p.z += wz * speed * dt;
    p.heading = Math.atan2(wx, wz);
    p.walkPhase += dt * speed * 1.4;
    const r = Math.hypot(p.x, p.z);
    if (r > CONFIG.WORLD_RADIUS - 2) {
      p.x *= (CONFIG.WORLD_RADIUS - 2) / r;
      p.z *= (CONFIG.WORLD_RADIUS - 2) / r;
    }
  }

  // --- aksi ---
  p.actCd = Math.max(0, p.actCd - dt);
  p.chaseCd = Math.max(0, p.chaseCd - dt);
  if (inp.interact) doInteract();
  if (inp.water) doWater();
  if (inp.buy) doBuy();
  if (inp.refill) doRefill();
  if (inp.chase) doChase();

  // --- kebun: tumbuh, hujan, hama ---
  const step = stepGarden(state.garden, dt, state.season, state.time);
  if (step.eaten > 0) {
    state.stats.pestsAte += step.eaten;
    audio.pest();
    hud.toast(`Ulat memakan ${step.eaten} tanaman! Usir ulat dengan klik/Spasi.`, 4);
  }
  if (step.raining !== state.raining) {
    state.raining = step.raining;
    if (state.raining) {
      audio.startRain();
      hud.toast('Hujan turun — semua bed tersiram gratis!', 3);
    } else {
      audio.stopRain();
    }
  }
  world.syncCrops(state.garden.beds);
  world.syncPests(state.garden.pests);

  // --- petunjuk kontekstual ---
  const mature = nearestCell(state.garden.beds, p.x, p.z, CONFIG.HARVEST_RANGE, (cell) => cell.crop && stageOf(cell.crop) === 3);
  const hasHarvest = CONFIG.CROP_ORDER.some((t) => (p.harvest[t] || 0) > 0);
  const nearMarket = dist2(p.x, p.z, CONFIG.MARKET.x, CONFIG.MARKET.z) < 4 * 4;
  const nearWell = dist2(p.x, p.z, CONFIG.WELL.x, CONFIG.WELL.z) < 4 * 4;
  const empty = nearestCell(state.garden.beds, p.x, p.z, CONFIG.PLANT_RANGE, (cell) => !cell.crop);
  const dryBed = nearestBed(state.garden.beds, p.x, p.z, CONFIG.WATER_RANGE);
  if (mature) state.hint = 'Tekan E — panen tanaman matang';
  else if (nearMarket && hasHarvest) state.hint = 'Tekan E — jual hasil panen di pasar';
  else if (nearWell && p.water < 80) state.hint = 'Tekan F — isi ember di sumur';
  else if (nearMarket && (p.seeds[state.selectedCrop] || 0) === 0) state.hint = 'Tekan B — beli benih di pasar';
  else if (p.water < CONFIG.WATER_COST) state.hint = 'Ember kosong — isi di sumur (F)';
  else if (dryBed && dryBed.water < 55) state.hint = 'Tekan Q — siram bed yang kering';
  else if (empty && (p.seeds[state.selectedCrop] || 0) > 0) state.hint = `Tekan E — tanam ${CONFIG.CROPS[state.selectedCrop].name} · 1-5 ganti benih`;
  else if (state.garden.pests.length > 0) state.hint = 'Ada ulat di kebun — dekati dan tekan Spasi!';
  else if (state.raining) state.hint = 'Hujan — tanaman tersiram sendiri, waktunya menanam!';
  else state.hint = 'WASD jalan · E tanam/panen/jual · Q siram · F isi ember · B beli benih · 1-5 pilih benih';
}

function endSeason() {
  const st = state.stats;
  const reached = state.player.earned >= CONFIG.SEASON_TARGET_COINS;
  state.screen = 'season';
  state.seasonResult = reached
    ? `PANEN RAYA! Kamu meraup ${state.player.earned} koin musim ini — target ${CONFIG.SEASON_TARGET_COINS} koin tercapai!`
    : `Musim selesai. Kamu meraup ${state.player.earned} koin — target Panen Raya ${CONFIG.SEASON_TARGET_COINS} koin belum tercapai.`;
  document.getElementById('season-reason').textContent = state.seasonResult;
  document.getElementById('season-stats').textContent =
    `Ditanam: ${st.planted} · Dipanen: ${st.harvested} · Dijual: ${st.sold} · Ulat diusir: ${st.pestsChased} · Tanaman dimakan ulat: ${st.pestsAte}`;
  audio.seasonEnd();
  audio.stopRain();
  hud.showScreen('screen-season');
}

// ---------- render ----------
const V3 = new THREE.Vector3();
function render() {
  const p = state.player;
  const pal = skyPalette(state.dayTime);
  const u = world.skyUniforms;
  u.topColor.value.setRGB(pal.skyTop[0], pal.skyTop[1], pal.skyTop[2]);
  u.bottomColor.value.setRGB(pal.skyBottom[0], pal.skyBottom[1], pal.skyBottom[2]);
  u.sunColor.value.setRGB(pal.sunColor[0], pal.sunColor[1], pal.sunColor[2]);
  u.starAlpha.value = pal.starAlpha;
  const sd = sunDirection(state.dayTime);
  u.sunDir.value.set(sd.x, sd.y, sd.z);
  world.sun.color.setRGB(pal.sunColor[0], pal.sunColor[1], pal.sunColor[2]);
  world.sun.intensity = pal.sunIntensity;
  world.hemi.intensity = pal.hemiIntensity;
  scene.fog.color.setRGB(pal.fogColor[0], pal.fogColor[1], pal.fogColor[2]);

  const px = p.x;
  const pz = p.z;
  world.sun.position.set(px + sd.x * 130, Math.max(20, sd.y * 130), pz + sd.z * 130);
  world.sun.target.position.set(px, 0, pz);
  world.sun.target.updateMatrixWorld();
  world.moon.position.set(px - sd.x * 700, Math.max(60, -sd.y * 700), pz - sd.z * 700);
  world.moon.lookAt(camera.position);
  world.moon.material.opacity = pal.starAlpha;

  // warna tanah bed mengikuti kadar air
  state.garden.beds.forEach((bed, i) => {
    const bm = world.bedMeshes[i];
    if (bm) bm.soil.material = bed.water > 50 ? bm.soilWetMat : bm.soilMat;
  });

  // pemain
  const py = terrainHeight(p.x, p.z);
  playerMesh.position.set(p.x, py, p.z);
  playerMesh.rotation.y = p.heading;
  animatePlayer(playerMesh, p.walkPhase, state.moving, 0, py);

  // hujan mengikuti pemain
  world.setRainVisible(state.raining, state.time);
  if (state.raining) {
    world.rain.position.set(px, 0, pz);
  }

  // kamera
  const camMode = state.shotCamera || 'chase';
  if (state.screen === 'title' || camMode === 'wide') {
    camera.position.set(p.x + 34, 26, p.z + 34);
    camera.lookAt(p.x, 2, p.z);
    bokeh.uniforms.focus.value = 40;
  } else if (camMode === 'side') {
    const sx = p.x - Math.sin(state.cameraYaw) * 27;
    const sz = p.z - Math.cos(state.cameraYaw) * 27;
    camera.position.set(sx, py + 9, sz);
    camera.lookAt(p.x, py + 2, p.z);
    bokeh.uniforms.focus.value = 27;
  } else {
    const dist = 13;
    const cx = p.x - Math.sin(state.cameraYaw) * dist * Math.cos(state.cameraPitch);
    const cz = p.z - Math.cos(state.cameraYaw) * dist * Math.cos(state.cameraPitch);
    const cy = py + 2 + Math.sin(state.cameraPitch) * dist;
    camera.position.set(cx, Math.max(cy, terrainHeight(cx, cz) + 2.0), cz);
    camera.lookAt(p.x, py + 1.8, p.z);
    bokeh.uniforms.focus.value = 13;
  }
  composer.render();
}

// ---------- loop ----------
let last = performance.now();
let hudTimer = 0;
function loop(now) {
  requestAnimationFrame(loop);
  let dt = Math.min(0.05, (now - last) / 1000);
  last = now;
  dt *= SPEED;
  if (state.screen === 'playing' && !state.paused) update(dt);
  if (state.screen === 'playing' || state.screen === 'season') {
    hudTimer -= dt;
    if (hudTimer <= 0) {
      hud.update(state);
      hudTimer = 0.12;
    }
    hud.tick(dt);
  }
  render();
}

addEventListener('resize', () => {
  camera.aspect = innerWidth / innerHeight;
  camera.updateProjectionMatrix();
  renderer.setSize(innerWidth, innerHeight);
  composer.setSize(innerWidth, innerHeight);
});

// preset screenshot
if (SHOT) {
  applyPreset(state, SHOT);
  if (state.screen === 'playing') {
    hud.showScreen('none');
    world.syncCrops(state.garden.beds);
    world.syncPests(state.garden.pests);
  }
}

if (SHOT && state.screen === 'playing') hud.showScreen('none');
else if (!SHOT) hud.showScreen('screen-title');
window.__game = { state, CONFIG };
window.__ready = false;
requestAnimationFrame(loop);
setTimeout(() => {
  window.__ready = true;
}, 2500);
