// Kebun Senja — Taman Nusantara: semua angka penyeimbang dalam satu tempat.
// Satu musim = 7 hari, satu hari game = 120 detik. Skor = koin + panen.
export const CONFIG = {
  SEED: 20261201,
  WORLD_RADIUS: 62, // kebun berpagar di dalam radius ini
  DAY_LENGTH: 120, // detik per hari game
  DAYS_PER_SEASON: 7,
  SEASONS: ['Hujan', 'Semi', 'Kemarau', 'Panen'],
  WALK_SPEED: 7,
  SPRINT_SPEED: 11,
  PLAYER_RADIUS: 1.1,
  START_COINS: 40,
  SEASON_TARGET_COINS: 500, // target koin satu musim untuk "Panen Raya"
  // --- air ---
  CAN_MAX: 100,
  WATER_COST: 20, // per bed disiram
  WATER_DRAIN: 100 / 240, // bed kering dalam 240 detik bila tidak disiram
  WATER_DRAIN_DRY: 100 / 110, // musim Kemarau: lebih cepat kering
  RAIN_WATER: 55, // hujan menambah air tiap bed
  // --- bed ---
  BED_COUNT: 8,
  CELLS_PER_BED: 6,
  PLANT_RANGE: 3.6,
  WATER_RANGE: 4.2,
  HARVEST_RANGE: 3.6,
  // --- tanaman: biaya benih, harga jual, waktu tumbuh (detik), tahap ---
  CROPS: {
    cabai: { name: 'Cabai', seed: 3, sell: 8, growTime: 75, color: 0xd23b2e, fruitColor: 0xe33d2a },
    tomat: { name: 'Tomat', seed: 5, sell: 14, growTime: 110, color: 0x3f8f3a, fruitColor: 0xe8442a },
    wortel: { name: 'Wortel', seed: 4, sell: 12, growTime: 95, color: 0x4d8f35, fruitColor: 0xe87a1e },
    jagung: { name: 'Jagung', seed: 8, sell: 25, growTime: 150, color: 0x6a9a2e, fruitColor: 0xf2c230 },
    labu: { name: 'Labu', seed: 12, sell: 40, growTime: 200, color: 0x4d7a2e, fruitColor: 0xe8861e },
  },
  CROP_ORDER: ['cabai', 'tomat', 'wortel', 'jagung', 'labu'],
  GROWTH_STAGES: 4, // 0 kecambah, 1 muda, 2 tumbuh, 3 matang (siap panen)
  // --- musim: pengali tumbuh, hujan, harga jual ---
  SEASON_MODS: {
    Hujan: { grow: 1.4, rainChance: 0.55, sell: 1.0, label: 'Musim Hujan' },
    Semi: { grow: 1.15, rainChance: 0.3, sell: 1.1, label: 'Musim Semi' },
    Kemarau: { grow: 0.85, rainChance: 0.06, sell: 1.2, label: 'Musim Kemarau' },
    Panen: { grow: 1.0, rainChance: 0.2, sell: 1.5, label: 'Musim Panen' },
  },
  // --- hama ---
  PEST_SPAWN_EVERY: 55, // detik, bila ada tanaman matang
  PEST_EAT_TIME: 35, // detik sebelum ulat memakan tanaman
  PEST_CHASE_RANGE: 2.8,
  // --- hujan ---
  RAIN_MIN: 18,
  RAIN_MAX: 40,
  // --- dunia ---
  TREE_COUNT: 26,
  FLOWER_COUNT: 60,
  WELL: { x: -24, z: -18 },
  MARKET: { x: 24, z: -18 },
  COMPOST: { x: -24, z: 20 },
  SCARECROW: { x: 0, z: -26 },
};
