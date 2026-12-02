// Autopilot: memainkan game dengan antarmuka input yang sama seperti pemain.
// Dipakai ?bot=1 — menanam, menyiram, memanen, menjual, membeli benih, mengusir hama.
// Kembalikan aksi { mx, mz, sprint, interact, water, buy, refill, chase, selectCrop }.
// mx/mz: arah gerak relatif kamera (-1..1). Semua jarak dalam meter.
import { CONFIG } from './config.js';
import { nearestCell, nearestBed, countPlanted, stageOf } from './garden.js';
import { dist2 } from './random.js';

export function botCommand(s) {
  const p = s.player;
  const out = { mx: 0, mz: 0, sprint: false, interact: false, water: false, buy: false, refill: false, chase: false, selectCrop: null };
  const toTarget = (tx, tz, arrive = 1.5) => {
    const dx = tx - p.x;
    const dz = tz - p.z;
    const d = Math.sqrt(dx * dx + dz * dz);
    if (d < arrive) return true;
    const cx = Math.sin(s.cameraYaw);
    const cz = Math.cos(s.cameraYaw);
    const fwd = (dx * cx + dz * cz) / d;
    const right = (dx * cz - dz * cx) / d;
    out.mz = fwd;
    out.mx = right;
    out.sprint = d > 12;
    return false;
  };

  // --- 1. hama di tanaman matang: usir dulu ---
  let pest = null;
  let pestD = CONFIG.PEST_CHASE_RANGE * CONFIG.PEST_CHASE_RANGE * 4;
  for (const pt of s.garden.pests) {
    const d = dist2(p.x, p.z, pt.x, pt.z);
    if (d < pestD) {
      pestD = d;
      pest = pt;
    }
  }
  if (pest) {
    if (Math.sqrt(pestD) < CONFIG.PEST_CHASE_RANGE) {
      out.chase = true;
      return out;
    }
    toTarget(pest.x, pest.z, CONFIG.PEST_CHASE_RANGE - 0.4);
    return out;
  }

  // --- 2. panen tanaman matang ---
  const mature = nearestCell(s.garden.beds, p.x, p.z, 60, (cell) => cell.crop && stageOf(cell.crop) === 3);
  if (mature) {
    if (toTarget(mature.cell.x, mature.cell.z, CONFIG.HARVEST_RANGE - 0.6)) out.interact = true;
    return out;
  }

  // --- 3. jual hasil panen di pasar bila ada ---
  const hasHarvest = CONFIG.CROP_ORDER.some((t) => (p.harvest[t] || 0) > 0);
  if (hasHarvest) {
    const m = CONFIG.MARKET;
    if (toTarget(m.x, m.z, 3.5)) {
      out.interact = true; // jual saat dekat pasar
      return out;
    }
    return out;
  }

  // --- 4. isi ember di sumur bila air menipis ---
  if (p.water < CONFIG.WATER_COST) {
    const w = CONFIG.WELL;
    if (toTarget(w.x, w.z, 3.5)) {
      out.refill = true;
      return out;
    }
    return out;
  }

  // --- 5. siram bed yang kering dan punya tanaman ---
  let dryBed = null;
  let dryD = Infinity;
  for (const bed of s.garden.beds) {
    const hasCrop = bed.cells.some((c) => c.crop);
    if (!hasCrop || bed.water > 55) continue;
    const d = dist2(p.x, p.z, bed.x, bed.z);
    if (d < dryD) {
      dryD = d;
      dryBed = bed;
    }
  }
  if (dryBed) {
    if (toTarget(dryBed.x, dryBed.z, CONFIG.WATER_RANGE - 0.6)) out.water = true;
    return out;
  }

  // --- 6. beli benih bila habis (di pasar) ---
  const totalSeeds = CONFIG.CROP_ORDER.reduce((n, t) => n + (p.seeds[t] || 0), 0);
  const planted = countPlanted(s.garden.beds);
  if (totalSeeds === 0 && planted.planted < CONFIG.BED_COUNT * CONFIG.CELLS_PER_BED) {
    const m = CONFIG.MARKET;
    if (toTarget(m.x, m.z, 3.5)) {
      out.buy = true; // beli 3 benih jenis terpilih
      return out;
    }
    return out;
  }

  // --- 7. tanam di petak kosong ---
  const empty = nearestCell(s.garden.beds, p.x, p.z, 60, (cell) => !cell.crop);
  if (empty) {
    // pilih jenis benih: yang stoknya ada, utamakan nilai jual tinggi bila koin cukup
    let choice = null;
    for (const type of ['labu', 'jagung', 'tomat', 'wortel', 'cabai']) {
      if ((p.seeds[type] || 0) > 0) {
        choice = type;
        break;
      }
    }
    if (choice) {
      out.selectCrop = choice;
      if (toTarget(empty.cell.x, empty.cell.z, CONFIG.PLANT_RANGE - 0.6)) out.interact = true;
      return out;
    }
  }

  // --- 8. tidak ada kerjaan: tunggu di tengah kebun ---
  return out;
}
