// Kebun Senja: HUD DOM (koin, air, hari & kalender musim, inventaris benih/panen).
import { CONFIG } from './config.js';
import { seasonIndex, seasonDay } from './daynight.js';

export function createHud() {
  const el = (id) => document.getElementById(id);
  const hud = {
    showScreen(name) {
      for (const id of ['screen-title', 'screen-over', 'screen-season']) {
        el(id).classList.toggle('hidden', id !== name);
      }
      el('hud').classList.toggle('hidden', name === 'title' || name === 'over' || name === 'screen-season');
    },
    toast(text, seconds = 3) {
      const m = el('hud-message');
      m.textContent = text;
      m.classList.add('show');
      clearTimeout(hud._toastTimer);
      hud._toastTimer = setTimeout(() => m.classList.remove('show'), seconds * 1000);
    },
    tick(_dt) {},
    update(state) {
      const p = state.player;
      el('hud-day').textContent = `${state.clockLabel} · ${state.seasonLabel}`;
      const phase = el('hud-phase');
      phase.textContent = `${state.phase}${state.raining ? ' · Hujan' : ''}`;
      phase.className = state.isNight ? 'night' : 'day';
      el('hud-coins').textContent = `Koin ${p.coins}`;
      el('hud-water-text').textContent = `Air ${Math.round(p.water)}`;
      el('hud-water-fill').style.width = `${p.water}%`;
      // kalender musim: 4 musim x 7 hari, musim & hari ini ditandai
      const cal = el('hud-calendar');
      let html = '';
      for (let s = 0; s < CONFIG.SEASONS.length; s++) {
        const season = CONFIG.SEASONS[s];
        const current = season === state.season;
        html += `<div class="cal-season${current ? ' current' : ''}"><div class="cal-name">${season}</div><div class="cal-days">`;
        for (let d = 1; d <= CONFIG.DAYS_PER_SEASON; d++) {
          const done = current && d < state.seasonDayNum;
          const today = current && d === state.seasonDayNum;
          html += `<span class="cal-day${done ? ' done' : ''}${today ? ' today' : ''}"></span>`;
        }
        html += '</div></div>';
      }
      cal.innerHTML = html;
      // inventaris benih & panen
      let inv = '';
      for (const type of CONFIG.CROP_ORDER) {
        const spec = CONFIG.CROPS[type];
        const seeds = p.seeds[type] || 0;
        const harv = p.harvest[type] || 0;
        inv += `<div class="inv-row${type === state.selectedCrop ? ' selected' : ''}">` +
          `<span class="inv-key">${CONFIG.CROP_ORDER.indexOf(type) + 1}</span> ${spec.name}: ` +
          `🌱 ${seeds} · 🧺 ${harv} · jual ${state.sellPrice(type)}</div>`;
      }
      inv += `<div class="inv-row total">Panen: ${p.harvested} · Ditanam: ${p.planted} · Target musim: ${CONFIG.SEASON_TARGET_COINS} koin</div>`;
      el('hud-inv').innerHTML = inv;
      el('hud-hint').textContent = state.hint;
    },
  };
  return hud;
}
