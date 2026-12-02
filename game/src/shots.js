// Preset adegan untuk screenshot (?shot=...): atur posisi pemain, waktu, musim,
// isi bed, inventaris, dan hama supaya tiap gambar bercerita.
// cover: siang, bed penuh tanaman di semua tahap tumbuh, pemain menyiram, ulat di tanaman matang.
// title: layar judul di senja. harvest: panen di pasar, keranjang penuh. rain: hujan di kebun.
import { CONFIG } from './config.js';
import { seasonDay, seasonMod } from './daynight.js';
import { countPlanted } from './garden.js';

function fillBed(bed, pattern) {
  // pattern: array 6 jenis tanaman (atau null) searah petak; tahap mengikuti urutan.
  bed.cells.forEach((cell, i) => {
    const type = pattern[i % pattern.length];
    if (!type) {
      cell.crop = null;
      return;
    }
    const spec = CONFIG.CROPS[type];
    const stageFrac = [0.1, 0.45, 0.7, 1.0][i % 4];
    cell.crop = { type, progress: spec.growTime * stageFrac, stage: i % 4 };
  });
  bed.water = 80;
}

function fillGarden(state, patterns) {
  state.garden.beds.forEach((bed, bi) => {
    fillBed(bed, patterns[bi % patterns.length]);
  });
}

export const SHOT_PRESETS = {
  cover: {
    dayTime: 30, day: 3, season: 'Hujan', camera: 'chase', yaw: 0.7,
    player: { x: 0, z: 0, heading: 2.4, coins: 128, water: 80,
      seeds: { cabai: 4, tomat: 3, wortel: 2, jagung: 1, labu: 1 },
      harvest: { cabai: 3, tomat: 2, wortel: 1, jagung: 0, labu: 0 } },
    patterns: [['cabai', 'tomat', 'wortel', 'jagung', 'labu', 'cabai'], ['tomat', 'wortel', 'cabai', 'labu', 'jagung', 'tomat']],
    pest: true, rain: false,
  },
  title: {
    dayTime: 72, day: 1, season: 'Hujan', camera: 'wide', yaw: 0.6,
    player: { x: 0, z: 2, heading: 0.4, coins: 40, water: 100,
      seeds: { cabai: 3, tomat: 2, wortel: 2, jagung: 1, labu: 0 },
      harvest: { cabai: 0, tomat: 0, wortel: 0, jagung: 0, labu: 0 } },
    patterns: [['cabai', 'tomat', null, null, null, null], [null, null, null, null, null, null]],
    pest: false, rain: false,
  },
  harvest: {
    dayTime: 42, day: 10, season: 'Semi', camera: 'chase', yaw: 2.6,
    player: { x: 20, z: -14, heading: -1.8, coins: 210, water: 60,
      seeds: { cabai: 2, tomat: 1, wortel: 3, jagung: 0, labu: 0 },
      harvest: { cabai: 5, tomat: 4, wortel: 3, jagung: 2, labu: 1 } },
    patterns: [['labu', 'jagung', 'tomat', 'cabai', 'wortel', 'labu'], ['jagung', 'labu', 'cabai', 'tomat', 'wortel', 'jagung']],
    pest: false, rain: false,
  },
  rain: {
    dayTime: 36, day: 2, season: 'Hujan', camera: 'side', yaw: 1.1,
    player: { x: -7, z: 7, heading: 1.9, coins: 86, water: 100,
      seeds: { cabai: 3, tomat: 2, wortel: 2, jagung: 1, labu: 1 },
      harvest: { cabai: 1, tomat: 1, wortel: 0, jagung: 0, labu: 0 } },
    patterns: [['wortel', 'cabai', 'tomat', 'jagung', 'labu', 'wortel'], ['cabai', 'wortel', 'jagung', 'tomat', 'labu', 'cabai']],
    pest: true, rain: true,
  },
};

export function applyPreset(state, name) {
  const p = SHOT_PRESETS[name];
  if (!p) return false;
  state.dayTime = p.dayTime;
  state.day = p.day;
  state.season = p.season;
  state.seasonDayNum = seasonDay(p.day);
  state.seasonLabel = `${seasonMod(p.season).label} · Hari ${state.seasonDayNum}/7`;
  Object.assign(state.player, p.player);
  state.player.stamina = 100;
  state.shotCamera = p.camera;
  state.cameraYaw = p.yaw;
  state.cameraPitch = p.camera === 'side' ? 0.35 : 0.5;
  state.screen = name === 'title' ? 'title' : 'playing';
  fillGarden(state, p.patterns);
  // statistik pemain mengikuti isi kebun & inventaris preset
  const counts = countPlanted(state.garden.beds);
  state.player.planted = counts.planted;
  state.player.harvested = Object.values(state.player.harvest).reduce((n, v) => n + v, 0);
  state.garden.pests = [];
  if (p.pest) {
    // satu ulat di tanaman matang bed pertama
    const bed = state.garden.beds[0];
    const cell = bed.cells.find((c) => c.crop && c.crop.stage === 3) || bed.cells[3];
    state.garden.pests.push({
      bedId: bed.id, cellIndex: bed.cells.indexOf(cell),
      x: cell.x, z: cell.z, eatAt: state.time + 120,
    });
  }
  state.garden.rain.active = p.rain;
  if (p.rain) state.garden.rain.until = state.time + 120;
  if (name === 'title') {
    state.garden.pests = [];
    state.garden.rain.active = false;
  }
  return true;
}
