// Siklus hari & musim, murni matematika (tanpa THREE) supaya bisa dites di Node.
// dayTime dalam [0, DAY_LENGTH). t = dayTime / DAY_LENGTH.
// Matahari terbit di t=0, tengah hari t=0.25, terbenam t=0.5, tengah malam t=0.75.
// Musim berjalan 7 hari: Hujan -> Semi -> Kemarau -> Panen -> Hujan ...
import { CONFIG } from './config.js';
import { clamp, lerp } from './random.js';

export function sunElevation(dayTime) {
  const t = (dayTime % CONFIG.DAY_LENGTH) / CONFIG.DAY_LENGTH;
  return Math.sin(t * Math.PI * 2);
}

export function isDay(dayTime) {
  return sunElevation(dayTime) > -0.02;
}

export function phaseName(dayTime) {
  const t = (dayTime % CONFIG.DAY_LENGTH) / CONFIG.DAY_LENGTH;
  if (t < 0.25) return 'Pagi';
  if (t < 0.42) return 'Siang';
  if (t < 0.5) return 'Sore';
  if (t < 0.58) return 'Senja';
  return 'Malam';
}

// Musim ke-N (0 = Hujan pertama). Hari absolut 1..7 = Hujan, 8..14 = Semi, dst.
export function seasonIndex(absoluteDay) {
  const i = Math.floor((absoluteDay - 1) / CONFIG.DAYS_PER_SEASON) % CONFIG.SEASONS.length;
  return CONFIG.SEASONS[i];
}

export function seasonDay(absoluteDay) {
  return ((absoluteDay - 1) % CONFIG.DAYS_PER_SEASON) + 1;
}

export function seasonMod(season) {
  return CONFIG.SEASON_MODS[season];
}

// Warna langit & cahaya berdasarkan ketinggian matahari.
const DAY = {
  skyTop: [0.22, 0.5, 0.85], skyBottom: [0.78, 0.9, 0.95],
  sunColor: [1.0, 0.95, 0.82], sunIntensity: 2.6, hemiIntensity: 0.9,
  fogColor: [0.72, 0.83, 0.92], starAlpha: 0,
};
const DUSK = {
  skyTop: [0.2, 0.22, 0.5], skyBottom: [0.98, 0.6, 0.3],
  sunColor: [1.0, 0.55, 0.25], sunIntensity: 1.5, hemiIntensity: 0.45,
  fogColor: [0.85, 0.62, 0.45], starAlpha: 0.15,
};
const NIGHT = {
  skyTop: [0.02, 0.03, 0.1], skyBottom: [0.08, 0.1, 0.22],
  sunColor: [0.6, 0.7, 1.0], sunIntensity: 0.35, hemiIntensity: 0.16,
  fogColor: [0.05, 0.07, 0.16], starAlpha: 1,
};

function mixPalette(a, b, t) {
  const out = {};
  for (const k of Object.keys(a)) {
    if (Array.isArray(a[k])) out[k] = a[k].map((v, i) => lerp(v, b[k][i], t));
    else out[k] = lerp(a[k], b[k], t);
  }
  return out;
}

export function skyPalette(dayTime) {
  const e = sunElevation(dayTime);
  if (e > 0.35) return DAY;
  if (e > 0.02) return mixPalette(DUSK, DAY, (e - 0.02) / 0.33);
  if (e > -0.18) return mixPalette(NIGHT, DUSK, (e + 0.18) / 0.2);
  return NIGHT;
}

export function sunDirection(dayTime) {
  const t = (dayTime % CONFIG.DAY_LENGTH) / CONFIG.DAY_LENGTH;
  const a = t * Math.PI * 2;
  return { x: Math.cos(a) * 0.8, y: Math.sin(a), z: 0.35 };
}

export function clockLabel(dayTime, day) {
  const t = (dayTime % CONFIG.DAY_LENGTH) / CONFIG.DAY_LENGTH;
  const hours = (6 + t * 24) % 24;
  const h = Math.floor(hours);
  const m = Math.floor((hours - h) * 60);
  return `Hari ${day} · ${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}`;
}

export function justTurnedNight(prevDayTime, dayTime) {
  return sunElevation(prevDayTime) > -0.02 && sunElevation(dayTime) <= -0.02;
}

export function clamp01(v) {
  return clamp(v, 0, 1);
}
