/* Peças de interface do Forja: ícones, folhas (bottom sheets), avisos, gráficos e o mapa muscular. */
import { fmtN } from './calc.js';

export const $ = (s, r = document) => r.querySelector(s);
export const $$ = (s, r = document) => [...r.querySelectorAll(s)];
export const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

const I = {
  hoje: '<path d="M3.5 11 12 4l8.5 7"/><path d="M5.5 9.5V20h13V9.5"/><path d="M10 20v-5h4v5"/>',
  treino: '<path d="M6.5 6v12M17.5 6v12M3.5 9v6M20.5 9v6M6.5 12h11"/>',
  ia: '<path d="M4 8V5.5A1.5 1.5 0 0 1 5.5 4H8M16 4h2.5A1.5 1.5 0 0 1 20 5.5V8M20 16v2.5a1.5 1.5 0 0 1-1.5 1.5H16M8 20H5.5A1.5 1.5 0 0 1 4 18.5V16"/><circle cx="12" cy="8.2" r="1.7"/><path d="M12 10v4.2M8.8 12.2 12 11l3.2 1.2M9.8 17.6l2.2-3.4 2.2 3.4"/>',
  dieta: '<path d="M12 7.5c-1.8-1.7-6.5-1.6-6.5 3.2 0 4.4 3.2 9.3 6.5 9.3s6.5-4.9 6.5-9.3c0-4.8-4.7-4.9-6.5-3.2z"/><path d="M12 7.5c0-2 .8-3.3 2.8-4.3"/>',
  progresso: '<path d="M4 4v16h16"/><path d="m7.5 15 3.8-4.2 3 2.7L19 8"/>',
  ajustes: '<path d="M4 6.5h9M17 6.5h3M4 12h3M11 12h9M4 17.5h11M19 17.5h1"/><circle cx="15" cy="6.5" r="2"/><circle cx="9" cy="12" r="2"/><circle cx="17" cy="17.5" r="2"/>',
  mais: '<path d="M12 5v14M5 12h14"/>',
  menos: '<path d="M5 12h14"/>',
  check: '<path d="m5 12.5 4.5 4.5L19 7.5"/>',
  x: '<path d="M6 6l12 12M18 6 6 18"/>',
  voltar: '<path d="M15 5l-7 7 7 7"/>',
  seta: '<path d="m9 5 7 7-7 7"/>',
  tempo: '<circle cx="12" cy="13" r="7.5"/><path d="M12 9.5V13l2.4 2.4M9.5 2.8h5"/>',
  fogo: '<path d="M12 3c1 3.6 5.2 5.6 5.2 10.2a5.2 5.2 0 0 1-10.4 0c0-2.6 1.4-4.2 2.6-5.2.3 1.7 1 2.7 2 3.1 0-3 .1-5.6.6-8.1z"/>',
  agua: '<path d="M12 3.5c3 4 6 7.2 6 10.6a6 6 0 0 1-12 0c0-3.4 3-6.6 6-10.6z"/>',
  balanca: '<rect x="3.5" y="4" width="17" height="16" rx="3.5"/><path d="M8.3 9.5a4.4 4.4 0 0 1 7.4 0M12 9.8l1.6-2"/>',
  trofeu: '<path d="M8 4h8v5.5a4 4 0 0 1-8 0z"/><path d="M8 6H5.2a3 3 0 0 0 3.2 4.2M16 6h2.8a3 3 0 0 1-3.2 4.2M12 13.5v3.5M8.5 20h7M10 17h4"/>',
  trocar: '<path d="M4.5 10a7.8 7.8 0 0 1 13.4-3.4L20 9"/><path d="M20 4.5V9h-4.5"/><path d="M19.5 14a7.8 7.8 0 0 1-13.4 3.4L4 15"/><path d="M4 19.5V15h4.5"/>',
  pontos: '<circle cx="5.5" cy="12" r=".9"/><circle cx="12" cy="12" r=".9"/><circle cx="18.5" cy="12" r=".9"/>',
  play: '<path d="M7.5 5.2v13.6L18.5 12z"/>',
  pare: '<rect x="6.5" y="6.5" width="11" height="11" rx="2"/>',
  som: '<path d="M4 9.5h3.5L12 5.5v13l-4.5-4H4z"/><path d="M15.5 9a4.2 4.2 0 0 1 0 6M18 6.5a7.8 7.8 0 0 1 0 11"/>',
  mudo: '<path d="M4 9.5h3.5L12 5.5v13l-4.5-4H4z"/><path d="m16 9.5 5 5M21 9.5l-5 5"/>',
  camera: '<path d="M4 8h3l2-3h6l2 3h3v11H4z"/><circle cx="12" cy="13" r="3.5"/>',
  video: '<rect x="3" y="6" width="12.5" height="12" rx="2"/><path d="m15.5 10.5 5-3v9l-5-3"/>',
  gravar: '<circle cx="12" cy="12" r="8"/><circle cx="12" cy="12" r="3.2"/>',
  lixo: '<path d="M4.5 7h15M10 11v6M14 11v6M6.5 7l1 13h9l1-13M9.5 7V4.5h5V7"/>',
  estrela: '<path d="m12 3.5 2.6 5.3 5.9.9-4.3 4.1 1 5.8L12 16.9l-5.2 2.7 1-5.8-4.3-4.1 5.9-.9z"/>',
  info: '<circle cx="12" cy="12" r="8.5"/><path d="M12 11v5.5M12 7.8v.4"/>',
  lapis: '<path d="m4.5 19.5 4-1 10.5-10.5-3-3L5.5 15.5z"/><path d="m14 7 3 3"/>',
  busca: '<circle cx="11" cy="11" r="6.3"/><path d="m20 20-4.3-4.3"/>',
  copiar: '<rect x="8.5" y="8.5" width="11.5" height="11.5" rx="2"/><path d="M15.5 8.5V5.5a1.5 1.5 0 0 0-1.5-1.5H5.5A1.5 1.5 0 0 0 4 5.5V14a1.5 1.5 0 0 0 1.5 1.5h3"/>',
  baixar: '<path d="M12 4v11.5M7 10.5l5 5 5-5"/><path d="M5 20h14"/>',
  subir: '<path d="M12 16V4.5M7 9.5l5-5 5 5"/><path d="M5 20h14"/>',
  raio: '<path d="M13.5 2.5 5 14h6.5l-1 7.5L19 10h-6.5z"/>',
  livro: '<path d="M5 4.5A1.5 1.5 0 0 1 6.5 3H19v15H6.5A1.5 1.5 0 0 0 5 19.5z"/><path d="M5 19.5A1.5 1.5 0 0 0 6.5 21H19v-3M9 7.5h6"/>',
  ar: '<path d="M3 8.5h10a3 3 0 1 0-3-3M3 12.5h15a3 3 0 1 1-3 3M3 16.5h6"/>',
  alerta: '<path d="M12 4 21 19.5H3z"/><path d="M12 10v4.5M12 17v.3"/>',
  ok: '<circle cx="12" cy="12" r="8.5"/><path d="m8.3 12.3 2.6 2.6 5-5.2"/>',
  calendario: '<rect x="4" y="5" width="16" height="15" rx="2.5"/><path d="M4 10h16M9 3v4M15 3v4"/>',
  anilha: '<circle cx="12" cy="12" r="8.5"/><circle cx="12" cy="12" r="2.2"/>',
  corpo: '<circle cx="12" cy="5" r="2"/><path d="M12 8v6.5M6.5 10.3 12 11l5.5-.7M9 21l3-6.5 3 6.5"/>',
  girar: '<path d="M4 8h3l2-3h6l2 3h3v11H4z"/><path d="M9.3 13.6a2.8 2.8 0 0 1 5-1.7M14.7 12.4a2.8 2.8 0 0 1-5 1.7"/>',
  lista: '<path d="M9 6.5h11M9 12h11M9 17.5h11M4.5 6.5h.5M4.5 12h.5M4.5 17.5h.5"/>',
  garfo: '<path d="M7 3.5v6.5a2 2 0 0 0 2 2h0a2 2 0 0 0 2-2V3.5M9 12v8.5M17 20.5V3.5c-2.2 1.7-3 4.4-3 7.5 0 1.4.9 2.5 2.5 2.5h.5"/>',
  sol: '<circle cx="12" cy="12" r="4"/><path d="M12 2.5v2M12 19.5v2M2.5 12h2M19.5 12h2M5.3 5.3l1.4 1.4M17.3 17.3l1.4 1.4M5.3 18.7l1.4-1.4M17.3 6.7l1.4-1.4"/>',
  lua: '<path d="M19.5 14.5A8 8 0 0 1 9.5 4.5a8 8 0 1 0 10 10z"/>',
  regua: '<path d="m3.5 16.5 13-13 4 4-13 13z"/><path d="m7.5 12.5 2 2M10.5 9.5l1.5 1.5M13.5 6.5l2 2"/>',
  pausa: '<path d="M8.5 5.5v13M15.5 5.5v13"/>'
};
export const ICONES = I;
export const ico = (n, cls = '') => `<svg class="i ${cls}" viewBox="0 0 24 24" aria-hidden="true">${I[n] || ''}</svg>`;

// ---------- formatos ----------
export const fmtKg = v => fmtN(v, 2);
const SEM = ['dom', 'seg', 'ter', 'qua', 'qui', 'sex', 'sáb'];
const MES = ['jan', 'fev', 'mar', 'abr', 'mai', 'jun', 'jul', 'ago', 'set', 'out', 'nov', 'dez'];
export const fmtData = (t, ano) => { const d = new Date(t); return `${SEM[d.getDay()]}, ${d.getDate()} ${MES[d.getMonth()]}${ano && d.getFullYear() !== new Date().getFullYear() ? ' ' + d.getFullYear() : ''}`; };
export const fmtDataCurta = t => { const d = new Date(t); return `${d.getDate()} ${MES[d.getMonth()]}`; };
export const fmtHora = t => new Date(t).toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' });
export const fmtDur = ms => { const m = Math.max(0, Math.round(ms / 6e4)); return m >= 60 ? `${Math.floor(m / 60)}h ${String(m % 60).padStart(2, '0')}min` : `${m} min`; };
export const fmtRelogio = s => { s = Math.max(0, Math.round(s)); const h = Math.floor(s / 3600), m = Math.floor(s % 3600 / 60), ss = s % 60; return (h ? h + ':' + String(m).padStart(2, '0') : m) + ':' + String(ss).padStart(2, '0'); };
export const quandoFoi = t => {
  const d0 = new Date(); d0.setHours(0, 0, 0, 0);
  const dias = Math.round((d0 - new Date(t).setHours(0, 0, 0, 0)) / 864e5);
  return dias <= 0 ? 'hoje' : dias === 1 ? 'ontem' : dias < 7 ? `há ${dias} dias` : dias < 14 ? 'há 1 semana' : dias < 60 ? `há ${Math.round(dias / 7)} semanas` : `há ${Math.round(dias / 30)} meses`;
};

// ---------- avisos ----------
let tToast;
export function toast(msg, ms = 2800) {
  let t = $('#toast');
  if (!t) { t = document.createElement('div'); t.id = 'toast'; t.setAttribute('role', 'status'); document.body.appendChild(t); }
  t.textContent = msg;
  t.classList.add('show');
  clearTimeout(tToast);
  tToast = setTimeout(() => t.classList.remove('show'), ms);
}

// ---------- folhas (sobem de baixo; o botão Voltar do celular fecha) ----------
const pilha = [];
let aposPop = null;
addEventListener('popstate', () => {
  if (aposPop) { const f = aposPop; aposPop = null; f(); return; }
  if (pilha.length) pilha.at(-1).fecharSemHistorico();
});
export const temFolha = () => pilha.length > 0;
/** Fecha tudo sem mexer no histórico (usado quando a tela muda por outro caminho). */
export const fecharFolhas = () => [...pilha].forEach(f => f.fecharSemHistorico());
/** Parâmetros depois do "?" no endereço (#/rota?chave=valor). */
export const parametros = () => new URLSearchParams(location.hash.split('?')[1] || '');

export function folha(html, { aoFechar, classe = '' } = {}) {
  const raiz = document.createElement('div');
  raiz.className = 'camada';
  raiz.innerHTML = `<div class="veu"></div><div class="folha ${classe}" role="dialog" aria-modal="true"><div class="pega" aria-hidden="true"></div>${html}</div>`;
  document.body.appendChild(raiz);
  requestAnimationFrame(() => requestAnimationFrame(() => raiz.classList.add('aberta')));
  history.pushState({ folha: pilha.length + 1 }, '');
  let fechada = false;
  const sumir = () => {
    if (fechada) return false;
    fechada = true;
    pilha.splice(pilha.indexOf(api), 1);
    raiz.classList.remove('aberta');
    setTimeout(() => raiz.remove(), 280);
    aoFechar?.();
    return true;
  };
  const api = {
    el: raiz.querySelector('.folha'),
    fechar() { if (sumir()) { aposPop = () => {}; history.back(); } },
    fecharSemHistorico: sumir
  };
  pilha.push(api);
  raiz.querySelector('.veu').onclick = () => api.fechar();
  raiz.addEventListener('click', e => {
    if (e.target.closest('[data-fechar]')) { api.fechar(); return; }
    const a = e.target.closest('a[href^="#"]');
    if (a) { e.preventDefault(); ir(a.getAttribute('href')); }
  });
  return api;
}

/** Fecha as folhas abertas e então navega (sem bagunçar o histórico do botão Voltar). */
export function ir(hash, substituir) {
  const go = () => { if (substituir) location.replace(hash); else location.hash = hash; };
  if (!pilha.length) return go();
  const n = pilha.length;
  [...pilha].forEach(f => f.fecharSemHistorico());
  aposPop = go;
  history.go(-n);
}

export function confirmar(msg, { ok = 'Confirmar', perigo = false, detalhe = '' } = {}) {
  return new Promise(res => {
    let r = false;
    const f = folha(`<h3 class="ft">${esc(msg)}</h3>${detalhe ? `<p class="mut">${esc(detalhe)}</p>` : ''}
      <div class="lin2"><button class="btn s" data-fechar>Cancelar</button><button class="btn ${perigo ? 'perigo' : 'p'}" data-sim>${esc(ok)}</button></div>`,
    { aoFechar: () => res(r) });
    f.el.querySelector('[data-sim]').onclick = () => { r = true; f.fechar(); };
  });
}

// ---------- gráficos ----------
export function anel(pct, { tam = 120, esp = 11, cor = 'var(--acc)', fundo = 'var(--card3)', html = '' } = {}) {
  const r = (tam - esp) / 2, c = 2 * Math.PI * r, p = Math.max(0, Math.min(1, pct || 0));
  return `<div class="anel" style="width:${tam}px;height:${tam}px"><svg viewBox="0 0 ${tam} ${tam}" aria-hidden="true">
    <circle cx="${tam / 2}" cy="${tam / 2}" r="${r}" fill="none" stroke="${fundo}" stroke-width="${esp}"/>
    ${p > 0.004 ? `<circle cx="${tam / 2}" cy="${tam / 2}" r="${r}" fill="none" stroke="${cor}" stroke-width="${esp}" stroke-linecap="round"
      stroke-dasharray="${(c * p).toFixed(1)} ${c.toFixed(1)}" transform="rotate(-90 ${tam / 2} ${tam / 2})"/>` : ''}</svg><div class="anel-c">${html}</div></div>`;
}

export const barra = (pct, cor = 'var(--acc)') => `<div class="barra"><i style="width:${Math.max(0, Math.min(100, (pct || 0) * 100)).toFixed(1)}%;background:${cor}"></i></div>`;

function limites(vals, folga = 0.08) {
  let a = Math.min(...vals), b = Math.max(...vals);
  if (a === b) { a -= 1; b += 1; }
  const d = (b - a) * folga;
  return [a - d, b + d];
}

/** Linha no tempo: pontos (bolinhas) e, opcionalmente, uma linha de tendência. */
export function grafLinha({ pontos = [], linha = null, w = 340, h = 160, fmtY = v => fmtN(v, 1), fmtX = v => fmtDataCurta(v), cor = 'var(--acc)', area = false }) {
  if (!pontos.length) return '<div class="vazio">Sem dados ainda.</div>';
  const L = 38, R = 10, T = 10, B = 24;
  const xs = pontos.map(p => p.x).concat(linha ? linha.map(p => p.x) : []);
  const ys = pontos.map(p => p.y).concat(linha ? linha.map(p => p.y) : []);
  let [x0, x1] = [Math.min(...xs), Math.max(...xs)];
  if (x0 === x1) { x0 -= 864e5; x1 += 864e5; }
  const [y0, y1] = limites(ys);
  const X = x => L + (x - x0) / (x1 - x0) * (w - L - R), Y = y => T + (1 - (y - y0) / (y1 - y0)) * (h - T - B);
  const grade = [y0 + (y1 - y0) * 0.1, (y0 + y1) / 2, y1 - (y1 - y0) * 0.1].map(v =>
    `<line x1="${L}" x2="${w - R}" y1="${Y(v).toFixed(1)}" y2="${Y(v).toFixed(1)}" class="g-grade"/><text x="${L - 6}" y="${(Y(v) + 3.5).toFixed(1)}" class="g-txt" text-anchor="end">${esc(fmtY(v))}</text>`).join('');
  const caminho = arr => arr.map((p, i) => `${i ? 'L' : 'M'}${X(p.x).toFixed(1)} ${Y(p.y).toFixed(1)}`).join(' ');
  const base = linha || pontos;
  const areaP = area ? `<path d="${caminho(base)} L${X(base.at(-1).x).toFixed(1)} ${h - B} L${X(base[0].x).toFixed(1)} ${h - B} Z" fill="${cor}" opacity=".12"/>` : '';
  const pts = pontos.length > 120 ? '' : pontos.map(p => `<circle cx="${X(p.x).toFixed(1)}" cy="${Y(p.y).toFixed(1)}" r="${linha ? 2.4 : 3}" fill="${linha ? 'var(--mut)' : cor}"/>`).join('');
  return `<svg class="graf" viewBox="0 0 ${w} ${h}" preserveAspectRatio="none" role="img">${grade}${areaP}
    <path d="${caminho(base)}" fill="none" stroke="${cor}" stroke-width="2.4" stroke-linejoin="round" stroke-linecap="round"/>${pts}
    <text x="${L}" y="${h - 6}" class="g-txt">${esc(fmtX(x0))}</text><text x="${w - R}" y="${h - 6}" class="g-txt" text-anchor="end">${esc(fmtX(x1))}</text></svg>`;
}

export function grafBarras({ valores, rotulos, w = 340, h = 140, cor = 'var(--acc)', fmt = v => fmtN(v, 0), faixa = null }) {
  const L = 8, R = 8, T = 16, B = 20, n = valores.length, max = Math.max(1, ...valores, faixa ? faixa[1] : 0);
  const bw = (w - L - R) / n, Y = v => T + (1 - v / max) * (h - T - B);
  const fx = faixa ? `<rect x="${L}" y="${Y(faixa[1]).toFixed(1)}" width="${w - L - R}" height="${(Y(faixa[0]) - Y(faixa[1])).toFixed(1)}" fill="var(--ok)" opacity=".09"/>` : '';
  const bars = valores.map((v, i) => {
    const x = L + i * bw + bw * 0.18, bh = Math.max(v > 0 ? 2 : 0, h - B - Y(v));
    return `<rect x="${x.toFixed(1)}" y="${(h - B - bh).toFixed(1)}" width="${(bw * 0.64).toFixed(1)}" height="${bh.toFixed(1)}" rx="3" fill="${cor}" opacity="${v > 0 ? 1 : 0.25}"/>` +
      (v > 0 ? `<text x="${(x + bw * 0.32).toFixed(1)}" y="${(h - B - bh - 4).toFixed(1)}" class="g-txt" text-anchor="middle">${esc(fmt(v))}</text>` : '') +
      `<text x="${(x + bw * 0.32).toFixed(1)}" y="${h - 5}" class="g-txt" text-anchor="middle">${esc(rotulos[i])}</text>`;
  }).join('');
  return `<svg class="graf" viewBox="0 0 ${w} ${h}" role="img">${fx}${bars}</svg>`;
}

// ---------- mapa muscular (frente e costas) ----------
// Formas do lado esquerdo da figura; o lado direito é o espelho.
const F = {
  trapF: 'M44 25Q38 29 31 31.5L44 31Z',
  ombro: 'M31 31.5Q23 32.5 22.5 41Q22.5 47 25.5 51Q28 44 33 39.5Q36 35 41 33Z',
  peito: 'M49.2 33L41 33Q34.5 36 33 41.5Q33 50 38 54Q44 56.5 49.2 53Z',
  braco: 'M25.5 52Q22 58 22 67Q23 71.5 26 72Q29.5 69 30.5 62Q31.5 56 32.5 50Q28.5 49 25.5 52Z',
  antebraco: 'M22 74Q18.5 82 18 93Q19 96 21.5 96Q24.5 88 27 81Q28 76 27 73Q24 72.5 22 74Z',
  obliquo: 'M35.5 55Q39 57 41.5 58Q40.5 73 41.5 87Q37.5 84 36 76Q34.5 64 35.5 55Z',
  quad: 'M36.5 94Q32.5 106 33 122Q34 134 38.5 139Q44 139.5 46.5 131Q48 117 48.5 103Q46 96 41.5 91Q38 91 36.5 94Z',
  adutor: 'M48.5 100Q49.5 102 49.8 106L49.8 121Q47.5 122 47 118Q47 108 48.5 100Z',
  pantF: 'M36 150Q33.5 160 35 174Q36.5 181 39.5 181.5Q42 172 43.5 160Q44 153 42.5 149Q39 147 36 150Z',
  dorsal: 'M34.5 40Q33 50 35.5 61Q39 72 45.5 79Q48 70 49 60Q47 50 44 43Q40 39.5 34.5 40Z',
  gluteo: 'M37 91Q34.5 98 36 106Q40 112.5 47 111Q49.8 108 49.8 100L49.8 93Q44 89 37 91Z',
  posterior: 'M36.5 113Q33.5 124 35 136Q37.5 141 42 140.5Q46.5 138 47.5 128Q48.5 120 48 113.5Q42 115.5 36.5 113Z',
  pantB: 'M36.5 148Q33 156 35 167Q37 174 40.5 174Q44.5 170 45 160Q45.5 152 43.5 148Q40 145.5 36.5 148Z',
  canela: 'M37 175Q37 180 38.5 182L42.5 182Q43.5 178 43.5 173Z',
  mao: 'M19.5 96.8a3.2 4.2 0 1 0 .01 0Z',
  joelho: 'M40.5 140a4.5 4 0 1 0 .01 0Z',
  pe: 'M36 184Q35 190 38.5 192L44 192Q44.5 187 42.5 184Z'
};
const CENTRO = {
  cabeca: 'M50 2.5a8.5 10.5 0 1 0 .01 0Z',
  pescoco: 'M45 21L55 21L56 29L44 29Z',
  abdomen: 'M42.5 56Q50 58 57.5 56Q59 72 58 88Q54 94 50 94.5Q46 94 42 88Q41 72 42.5 56Z',
  trapB: 'M50 21Q46 27 38 30Q33 31.5 31 32Q38 34 42 38Q46 44 50 56Q54 44 58 38Q62 34 69 32Q67 31.5 62 30Q54 27 50 21Z',
  lombar: 'M45.5 78Q50 80 54.5 78Q56.5 84 56 90Q50 92 44 90Q43.5 84 45.5 78Z'
};
const FRENTE = [['trapezio', ['trapF']], ['ombros', ['ombro']], ['peito', ['peito']], ['biceps', ['braco']], ['antebracos', ['antebraco']],
  ['abdomen', ['obliquo'], ['abdomen']], ['quadriceps', ['quad']], ['adutores', ['adutor']], ['panturrilhas', ['pantF']]];
const COSTAS = [['trapezio', [], ['trapB']], ['ombros', ['ombro']], ['dorsais', ['dorsal']], ['triceps', ['braco']], ['antebracos', ['antebraco']],
  ['lombar', [], ['lombar']], ['gluteos', ['gluteo']], ['posteriores', ['posterior']], ['panturrilhas', ['pantB']]];
let nMapa = 0;

/** cores: { musculo: cor }. Músculos sem cor ficam neutros. */
export function mapaCorpo(cores = {}, { neutro = 'var(--corpo)', titulo = 'Mapa muscular' } = {}) {
  const u = 'm' + (++nMapa);
  const defs = Object.entries(F).map(([k, d]) => `<path id="${u}${k}" d="${d}"/>`).join('');
  const par = (k, fill, extra = '') => `<g fill="${fill}"${extra}><use href="#${u}${k}"/><use href="#${u}${k}" transform="matrix(-1 0 0 1 100 0)"/></g>`;
  const fig = (lista, dx, rotulo) => {
    let s = `<g transform="translate(${dx} 0)">` + `<path d="${CENTRO.cabeca}" fill="${neutro}"/><path d="${CENTRO.pescoco}" fill="${neutro}"/>` +
      par('mao', neutro) + par('joelho', neutro) + par('pe', neutro) + (dx ? par('canela', neutro) : '');
    for (const [m, lados, centro = []] of lista) {
      const c = cores[m] || neutro;
      for (const k of lados) s += par(k, c, ` data-m="${m}"`);
      for (const k of centro) s += `<path d="${CENTRO[k]}" fill="${c}" data-m="${m}"/>`;
    }
    return s + `<text x="50" y="199" class="g-txt" text-anchor="middle">${rotulo}</text></g>`;
  };
  return `<svg class="corpo" viewBox="0 0 210 202" role="img" aria-label="${esc(titulo)}"><defs>${defs}</defs>${fig(FRENTE, 0, 'frente')}${fig(COSTAS, 110, 'costas')}</svg>`;
}

/** Cor da recuperação: vermelho (cansado) → amarelo → verde (pronto). */
export function corRec(p) {
  const h = Math.round(Math.max(0, Math.min(100, p)) * 1.25); // 0 → vermelho, 100 → verde
  return `hsl(${h} 72% ${p >= 90 ? 46 : 52}%)`;
}
