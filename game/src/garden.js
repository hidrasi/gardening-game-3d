// Logika kebun murni (tanpa THREE): bed, tanaman, air, hama, panen, jual.
// Satu bed = 6 petak (2 baris x 3 kolom). Tanaman tumbuh hanya bila bed berair.
// Tahap tumbuh: 0 kecambah, 1 muda, 2 tumbuh, 3 matang (siap panen).
import { CONFIG } from './config.js';
import { mulberry32, dist2, clamp } from './random.js';

// Posisi bed: 2 baris x 4 kolom, pusat kebun di (0,0). Bed 7 x 4 m, jarak antar bed 3 m.
export function bedLayout() {
  const beds = [];
  const xs = [-21, -7, 7, 21];
  const zs = [-7, 7];
  let id = 0;
  for (const bz of zs) {
    for (const bx of xs) {
      const cells = [];
      for (let r = 0; r < 2; r++) {
        for (let c = 0; c < 3; c++) {
          cells.push({
            x: bx - 2.2 + c * 2.2,
            z: bz - 0.9 + r * 1.8,
            crop: null, // { type, progress, stage }
          });
        }
      }
      beds.push({ id: id++, x: bx, z: bz, water: 40, cells });
    }
  }
  return beds;
}

export function makeGarden(seed) {
  const rng = mulberry32(seed);
  return {
    beds: bedLayout(),
    pests: [], // { bedId, cellIndex, x, z, eatAt }
    rain: { active: false, until: 0, nextRoll: 20 + rng() * 20 },
    pestTimer: CONFIG.PEST_SPAWN_EVERY,
    rng,
  };
}

export function stageOf(crop) {
  if (!crop) return -1;
  const spec = CONFIG.CROPS[crop.type];
  const f = clamp(crop.progress / spec.growTime, 0, 1);
  if (f >= 1) return 3;
  if (f >= 0.66) return 2;
  if (f >= 0.33) return 1;
  return 0;
}

export function nearestCell(beds, x, z, maxDist, predicate) {
  let best = null;
  let bestD = maxDist * maxDist;
  for (const bed of beds) {
    for (let i = 0; i < bed.cells.length; i++) {
      const cell = bed.cells[i];
      if (predicate && !predicate(cell, bed)) continue;
      const d = dist2(x, z, cell.x, cell.z);
      if (d < bestD) {
        bestD = d;
        best = { bed, cell, index: i, dist: Math.sqrt(d) };
      }
    }
  }
  return best;
}

export function nearestBed(beds, x, z, maxDist) {
  let best = null;
  let bestD = maxDist * maxDist;
  for (const bed of beds) {
    const d = dist2(x, z, bed.x, bed.z);
    if (d < bestD) {
      bestD = d;
      best = bed;
    }
  }
  return best;
}

// Tanam benih di petak kosong terdekat (memakai 1 benih dari inventaris).
// Kembalikan { ok, reason }.
export function plantSeed(player, beds, x, z, type) {
  const spec = CONFIG.CROPS[type];
  if (!spec) return { ok: false, reason: 'Benih tidak dikenal.' };
  if ((player.seeds[type] || 0) <= 0) return { ok: false, reason: `Benih ${spec.name} habis — beli di pasar (B).` };
  const spot = nearestCell(beds, x, z, CONFIG.PLANT_RANGE, (cell) => !cell.crop);
  if (!spot) return { ok: false, reason: 'Tidak ada petak kosong di dekatmu.' };
  player.seeds[type] -= 1;
  spot.cell.crop = { type, progress: 0, stage: 0 };
  return { ok: true, reason: `Menanam ${spec.name}.`, bed: spot.bed, index: spot.index };
}

// Beli 3 benih sejenis di pasar. Kembalikan { ok, reason }.
export function buySeeds(player, type) {
  const spec = CONFIG.CROPS[type];
  if (!spec) return { ok: false, reason: 'Benih tidak dikenal.' };
  const cost = spec.seed * 3;
  if (player.coins < cost) return { ok: false, reason: `3 benih ${spec.name} butuh ${cost} koin.` };
  player.coins -= cost;
  player.seeds[type] = (player.seeds[type] || 0) + 3;
  return { ok: true, reason: `Membeli 3 benih ${spec.name} (-${cost} koin).` };
}

// Siram bed terdekat. Kembalikan { ok, reason }.
export function waterBed(player, beds, x, z) {
  if (player.water < CONFIG.WATER_COST) return { ok: false, reason: 'Ember hampir kosong — isi di sumur (F).' };
  const bed = nearestBed(beds, x, z, CONFIG.WATER_RANGE);
  if (!bed) return { ok: false, reason: 'Tidak ada bed di dekatmu.' };
  if (bed.water > 92) return { ok: false, reason: 'Bed ini sudah basah.' };
  player.water -= CONFIG.WATER_COST;
  bed.water = 100;
  return { ok: true, reason: 'Menyiram bed — tanah basah, tanaman tumbuh.', bed };
}

// Panen tanaman matang terdekat. Kembalikan { ok, reason, type }.
export function harvestCrop(player, beds, x, z) {
  const spot = nearestCell(beds, x, z, CONFIG.HARVEST_RANGE, (cell) => cell.crop && stageOf(cell.crop) === 3);
  if (!spot) return { ok: false, reason: 'Tidak ada tanaman matang di dekatmu.' };
  const type = spot.cell.crop.type;
  spot.cell.crop = null;
  player.harvest[type] = (player.harvest[type] || 0) + 1;
  return { ok: true, reason: `Memanen ${CONFIG.CROPS[type].name}!`, type };
}

// Harga jual satu hasil panen, mengikuti pengali musim.
export function sellPrice(type, season) {
  return Math.round(CONFIG.CROPS[type].sell * CONFIG.SEASON_MODS[season].sell);
}

// Jual semua hasil panen. Kembalikan { ok, reason, earned, count }.
export function sellHarvest(player, season) {
  let earned = 0;
  let count = 0;
  for (const type of CONFIG.CROP_ORDER) {
    const n = player.harvest[type] || 0;
    if (n > 0) {
      earned += n * sellPrice(type, season);
      count += n;
      player.harvest[type] = 0;
    }
  }
  if (count === 0) return { ok: false, reason: 'Tidak ada hasil panen untuk dijual.', earned: 0, count: 0 };
  player.coins += earned;
  player.earned += earned;
  return { ok: true, reason: `Menjual ${count} hasil panen: +${earned} koin.`, earned, count };
}

// Usir hama terdekat (klik/Spasi). Kembalikan { ok, reason }.
export function chasePest(player, pests, x, z) {
  let best = null;
  let bestD = CONFIG.PEST_CHASE_RANGE * CONFIG.PEST_CHASE_RANGE;
  for (const pest of pests) {
    const d = dist2(x, z, pest.x, pest.z);
    if (d < bestD) {
      bestD = d;
      best = pest;
    }
  }
  if (!best) return { ok: false, reason: '' };
  pests.splice(pests.indexOf(best), 1);
  return { ok: true, reason: 'Ulat diusir!' };
}

// Satu tick logika kebun: tumbuh, kering, hujan, hama.
export function stepGarden(garden, dt, season, time) {
  const mod = CONFIG.SEASON_MODS[season];
  const drain = (season === 'Kemarau' ? CONFIG.WATER_DRAIN_DRY : CONFIG.WATER_DRAIN) * dt;
  for (const bed of garden.beds) {
    bed.water = Math.max(0, bed.water - drain);
    if (garden.rain.active) bed.water = Math.min(100, bed.water + (CONFIG.RAIN_WATER / 20) * dt);
    for (const cell of bed.cells) {
      if (!cell.crop) continue;
      const spec = CONFIG.CROPS[cell.crop.type];
      if (bed.water > 0) cell.crop.progress += dt * mod.grow;
      const stage = stageOf(cell.crop);
      if (stage !== cell.crop.stage) cell.crop.stage = stage;
    }
  }
  // hujan: mulai / berhenti
  if (garden.rain.active) {
    if (time >= garden.rain.until) garden.rain.active = false;
  } else if (time >= garden.rain.nextRoll) {
    const roll = garden.rng();
    if (roll < mod.rainChance) {
      garden.rain.active = true;
      garden.rain.until = time + CONFIG.RAIN_MIN + garden.rng() * (CONFIG.RAIN_MAX - CONFIG.RAIN_MIN);
    }
    garden.rain.nextRoll = time + 25 + garden.rng() * 25;
  }
  // hama: muncul di tanaman matang
  garden.pestTimer -= dt;
  if (garden.pestTimer <= 0) {
    garden.pestTimer = CONFIG.PEST_SPAWN_EVERY;
    const mature = [];
    for (const bed of garden.beds) {
      bed.cells.forEach((cell, i) => {
        if (cell.crop && stageOf(cell.crop) === 3) mature.push({ bed, cell, index: i });
      });
    }
    if (mature.length > 0 && garden.pests.length < 3) {
      const pick = mature[Math.floor(garden.rng() * mature.length)];
      garden.pests.push({
        bedId: pick.bed.id, cellIndex: pick.index,
        x: pick.cell.x, z: pick.cell.z,
        eatAt: time + CONFIG.PEST_EAT_TIME,
      });
    }
  }
  // hama memakan tanaman bila dibiarkan
  const eaten = [];
  for (const pest of garden.pests) {
    if (time >= pest.eatAt) eaten.push(pest);
  }
  for (const pest of eaten) {
    const bed = garden.beds[pest.bedId];
    if (bed && bed.cells[pest.cellIndex]) bed.cells[pest.cellIndex].crop = null;
    garden.pests.splice(garden.pests.indexOf(pest), 1);
  }
  return { eaten: eaten.length, raining: garden.rain.active };
}

export function countPlanted(beds) {
  let n = 0;
  let mature = 0;
  for (const bed of beds) {
    for (const cell of bed.cells) {
      if (cell.crop) {
        n++;
        if (stageOf(cell.crop) === 3) mature++;
      }
    }
  }
  return { planted: n, mature };
}

export function terrainHeight(x, z) {
  // Kebun datar dengan undulasi lembut di luar pagar.
  const r = Math.hypot(x, z);
  if (r < 55) return 0.12 * Math.sin(x * 0.11) * Math.cos(z * 0.13);
  return 0.12 * Math.sin(x * 0.11) * Math.cos(z * 0.13) + (r - 55) * 0.06;
}
