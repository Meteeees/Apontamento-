/*
 * Gráficos de Rotina e Finanças (SVG, sem biblioteca). Desenhados na largura real do cartão,
 * com legenda, valor ao tocar e uma tabela "Ver números" para quem prefere ler.
 */
import { esc } from './ui.js';

export const larguraCard = () => Math.min(560, innerWidth) - 28 - 30;
const f1 = v => (+v).toFixed(1);

/** Teto "redondo" para o eixo e as linhas de grade. */
function escala(max, passos = 3) {
  if (!(max > 0)) return { teto: 1, marcas: [0] };
  const bruto = max / passos, p = 10 ** Math.floor(Math.log10(bruto)), m = [1, 2, 2.5, 5, 10].find(x => x * p >= bruto) * p;
  const n = Math.ceil(max / m - 1e-9);
  return { teto: n * m, marcas: Array.from({ length: n + 1 }, (_, i) => i * m) };
}
/** Barra com a ponta de cima arredondada (4 px) e a base reta. */
function topo(x, y, w, h, r = 4) {
  if (h <= 0) return '';
  r = Math.min(r, h, w / 2);
  return `M${f1(x)} ${f1(y + h)}V${f1(y + r)}Q${f1(x)} ${f1(y)} ${f1(x + r)} ${f1(y)}H${f1(x + w - r)}Q${f1(x + w)} ${f1(y)} ${f1(x + w)} ${f1(y + r)}V${f1(y + h)}Z`;
}
const grade = (marcas, Y, L, w, R, fmt) => marcas.map(v => `<line x1="${L}" x2="${w - R}" y1="${f1(Y(v))}" y2="${f1(Y(v))}" class="${v ? 'g-grade' : 'g-base'}"/><text x="${L - 6}" y="${f1(Y(v) + 3.5)}" class="g-txt" text-anchor="end">${esc(fmt(v))}</text>`).join('');
export const legenda = series => `<div class="leg">${series.map(s => `<span><i class="${s.linha ? 'l' : ''} ${s.traco ? 't' : ''}" style="--c:${s.cor}"></i>${esc(s.n)}</span>`).join('')}</div>`;
export const tabela = (cabeca, linhas) => `<details class="tab-g"><summary>Ver números</summary><div class="rolar-x"><table><thead><tr>${cabeca.map(c => `<th>${esc(c)}</th>`).join('')}</tr></thead><tbody>${linhas.map(l => `<tr>${l.map(c => `<td>${esc(c)}</td>`).join('')}</tr>`).join('')}</tbody></table></div></details>`;
const alvo = (x, y, w, h, dica) => `<rect class="g-alvo" x="${f1(x)}" y="${f1(y)}" width="${f1(w)}" height="${f1(h)}" tabindex="0" role="img" aria-label="${esc(dica.replace(/\n/g, ', '))}" data-dica="${esc(dica)}"/>`;

/**
 * Barras empilhadas. rotulos: texto de cada coluna; series: [{ n, cor, v: [] }].
 * alvos: valor planejado por coluna (traço); fmt formata o valor; dica(i) devolve o texto ao tocar.
 */
export function barrasEmp({ rotulos, series, alvos = null, nomeAlvo = 'Plano', fmt, h = 168, atual = -1, cabeca = '' }) {
  const w = larguraCard(), L = 34, R = 4, T = 10, B = 22, n = rotulos.length, tot = rotulos.map((_, i) => series.reduce((a, s) => a + (s.v[i] || 0), 0));
  const { teto, marcas } = escala(Math.max(...tot, ...(alvos || [0])));
  const cx = (w - L - R) / n, bw = Math.min(24, cx * 0.62), Y = v => T + (1 - v / teto) * (h - T - B);
  const cols = rotulos.map((r, i) => {
    const x = L + i * cx + (cx - bw) / 2, partes = series.map(s => ({ s, v: s.v[i] || 0 })).filter(p => p.v > 0);
    let y = Y(0), out = '';
    partes.forEach((p, k) => {
      const alt = p.v / teto * (h - T - B), ultimo = k === partes.length - 1, vao = k ? 2 : 0, hh = Math.max(1, alt - vao);
      y -= alt;
      out += ultimo ? `<path d="${topo(x, y, bw, hh)}" fill="${p.s.cor}"/>` : `<rect x="${f1(x)}" y="${f1(y)}" width="${f1(bw)}" height="${f1(hh)}" fill="${p.s.cor}"/>`;
    });
    if (alvos?.[i]) out += `<line x1="${f1(x - 4)}" x2="${f1(x + bw + 4)}" y1="${f1(Y(alvos[i]))}" y2="${f1(Y(alvos[i]))}" class="g-meta"/>`;
    if (r.alerta) out += `<path d="M${f1(x + bw / 2)} ${f1(y - 15)}l5.5 9.5h-11z" class="g-alerta"/>`;
    const dica = [r.dica || r.t || r, ...(r.mais ? [r.mais] : []), ...partes.slice().reverse().map(p => `${p.s.n}: ${fmt(p.v)}`), partes.length === 1 ? null : `Total: ${fmt(tot[i])}`, alvos?.[i] ? `${nomeAlvo}: ${fmt(alvos[i])}` : null].filter(Boolean).join('\n');
    return out + `<text x="${f1(x + bw / 2)}" y="${h - 6}" class="g-txt ${i === atual ? 'on' : ''}" text-anchor="middle">${esc(r.t || r)}</text>` + alvo(L + i * cx, T, cx, h - T, dica);
  }).join('');
  const leg = (series.length > 1 || alvos) ? legenda([...series, ...(alvos ? [{ n: nomeAlvo, cor: 'var(--mut)', linha: true, traco: true }] : [])]) : '';
  return `${leg}<svg class="graf2" viewBox="0 0 ${w} ${h}" role="group" aria-label="${esc(cabeca)}">${grade(marcas, Y, L, w, R, v => fmt(v, true))}${cols}</svg>` +
    tabela([cabeca || '', ...series.map(s => s.n), ...(series.length > 1 ? ['Total'] : []), ...(alvos ? [nomeAlvo] : [])], rotulos.map((r, i) => [r.dica || r.t || r, ...series.map(s => s.v[i] ? fmt(s.v[i]) : '–'), ...(series.length > 1 ? [r.mais || fmt(tot[i])] : []), ...(alvos ? [alvos[i] ? fmt(alvos[i]) : '–'] : [])]));
}

/** Duas barras por coluna (receitas e gastos). */
export function barrasPar({ rotulos, series, fmt, h = 168, atual = -1, cabeca = '' }) {
  const w = larguraCard(), L = 40, R = 4, T = 10, B = 22, n = rotulos.length;
  const { teto, marcas } = escala(Math.max(...series.flatMap(s => s.v)));
  const cx = (w - L - R) / n, bw = Math.min(16, cx * 0.32), Y = v => T + (1 - v / teto) * (h - T - B), larg = series.length * bw + (series.length - 1) * 2;
  const cols = rotulos.map((r, i) => {
    const x0 = L + i * cx + (cx - larg) / 2;
    return series.map((s, k) => `<path d="${topo(x0 + k * (bw + 2), Y(s.v[i] || 0), bw, Y(0) - Y(s.v[i] || 0))}" fill="${s.cor}"/>`).join('') +
      `<text x="${f1(x0 + larg / 2)}" y="${h - 6}" class="g-txt ${i === atual ? 'on' : ''}" text-anchor="middle">${esc(r.t || r)}</text>` +
      alvo(L + i * cx, T, cx, h - T, [r.dica || r.t || r, ...series.map(s => `${s.n}: ${fmt(s.v[i] || 0)}`), ...(r.mais ? [r.mais] : [])].join('\n'));
  }).join('');
  return `${legenda(series)}<svg class="graf2" viewBox="0 0 ${w} ${h}" role="group" aria-label="${esc(cabeca)}">${grade(marcas, Y, L, w, R, v => fmt(v, true))}${cols}</svg>` +
    tabela([cabeca, ...series.map(s => s.n)], rotulos.map((r, i) => [r.dica || r.t || r, ...series.map(s => fmt(s.v[i] || 0))]));
}

/**
 * Linhas no mesmo eixo. series: [{ n, cor, v: [], area, traco }] (v pode ter null). rotulos: texto de cada ponto.
 * ref: { n, v } desenha uma linha de referência. marcasX: índices que ganham rótulo.
 */
export function linhas({ rotulos, series, fmt, h = 160, ref = null, marcasX = null, min = 0, cabeca = '', semTabela = false }) {
  const w = larguraCard(), L = 40, R = 10, T = 12, B = 22, n = rotulos.length;
  const vals = series.flatMap(s => s.v).filter(v => v != null).concat(ref ? [ref.v] : []);
  const topoY = Math.ceil(Math.max(...vals, min + 1)), passo = Math.ceil((topoY - min) / 4);
  const { teto, marcas } = min ? { teto: topoY + 0.4, marcas: Array.from({ length: Math.floor((topoY - min) / passo) + 1 }, (_, i) => min + i * passo) } : escala(Math.max(...vals, 0));
  const X = i => L + (n > 1 ? i / (n - 1) : 0.5) * (w - L - R), Y = v => T + (1 - (v - min) / (teto - min)) * (h - T - B);
  let s = grade(marcas, Y, L, w, R, v => fmt(v, true));
  if (ref) s += `<line x1="${L}" x2="${w - R}" y1="${f1(Y(ref.v))}" y2="${f1(Y(ref.v))}" class="g-meta"/><text x="${w - R}" y="${f1(Y(ref.v) - 5)}" class="g-txt on" text-anchor="end">${esc(ref.n)}</text>`;
  for (const k of series) {
    const p = k.v.map((v, i) => v == null ? null : [X(i), Y(Math.max(min, v))]);
    let d = '', novo = true;
    for (const q of p) { if (!q) { if (!k.liga) novo = true; continue; } d += `${novo ? 'M' : 'L'}${f1(q[0])} ${f1(q[1])}`; novo = false; }
    const vivos = p.filter(Boolean), ult = vivos.at(-1);
    if (!ult) continue;
    if (k.area) s += `<path d="${d}L${f1(ult[0])} ${f1(h - B)}L${f1(vivos[0][0])} ${f1(h - B)}Z" fill="${k.cor}" opacity=".1"/>`;
    s += `<path d="${d}" fill="none" stroke="${k.cor}" stroke-width="2" stroke-linejoin="round" stroke-linecap="round" ${k.traco ? 'stroke-dasharray="4 4"' : ''}/>`;
    if (k.pontos) s += vivos.map(q => `<circle cx="${f1(q[0])}" cy="${f1(q[1])}" r="4" fill="${k.cor}" class="g-pt"/>`).join('');
    else if (!k.traco) s += `<circle cx="${f1(ult[0])}" cy="${f1(ult[1])}" r="4.5" fill="${k.cor}" class="g-pt"/>`;
  }
  const mx = marcasX || [0, Math.floor((n - 1) / 2), n - 1];
  s += mx.map(i => `<text x="${f1(X(i))}" y="${h - 6}" class="g-txt" text-anchor="${i === 0 ? 'start' : i === n - 1 ? 'end' : 'middle'}">${esc(rotulos[i].t || rotulos[i])}</text>`).join('');
  const cx = (w - L - R) / Math.max(1, n - 1);
  s += rotulos.map((r, i) => { const l = series.filter(k => k.v[i] != null); return l.length ? alvo(X(i) - cx / 2, T, cx, h - T - B, [r.dica || r.t || r, ...l.map(k => (series.length > 1 ? k.n + ': ' : '') + fmt(k.v[i]))].join('\n')) : ''; }).join('');
  return `${series.length > 1 ? legenda(series.map(k => ({ ...k, linha: true }))) : ''}<svg class="graf2" viewBox="0 0 ${w} ${h}" role="group" aria-label="${esc(cabeca)}">${s}</svg>` +
    (semTabela ? '' : tabela([cabeca, ...series.map(k => k.n)], rotulos.map((r, i) => [r.dica || r.t || r, ...series.map(k => k.v[i] == null ? '–' : fmt(k.v[i]))]).filter(l => l.slice(1).some(c => c !== '–'))));
}

// ---------- valor ao tocar ----------
let balao = null, dono = null;
function some() { balao?.classList.remove('on'); dono?.classList.remove('on'); dono = null; }
function mostra(el) {
  if (el === dono) return;
  some();
  dono = el; el.classList.add('on');
  if (!balao) { balao = document.createElement('div'); balao.id = 'balao'; document.body.append(balao); }
  const [t, ...ls] = el.dataset.dica.split('\n');
  balao.innerHTML = `<b>${esc(t)}</b>${ls.map(l => `<span>${esc(l)}</span>`).join('')}`;
  const r = el.getBoundingClientRect(), larg = balao.offsetWidth, alt = balao.offsetHeight;
  balao.style.left = Math.max(8, Math.min(innerWidth - larg - 8, r.left + r.width / 2 - larg / 2)) + 'px';
  balao.style.top = Math.max(8, r.top - alt - 6) + 'px';
  balao.classList.add('on');
}
if (typeof document !== 'undefined') {
  document.addEventListener('pointerover', e => { const el = e.target.closest?.('[data-dica]'); if (el) mostra(el); else if (dono) some(); });
  document.addEventListener('pointerdown', e => { const el = e.target.closest?.('[data-dica]'); if (el) mostra(el); else if (dono) some(); });
  document.addEventListener('focusin', e => { const el = e.target.closest?.('[data-dica]'); if (el) mostra(el); });
  document.addEventListener('focusout', some);
  addEventListener('scroll', () => { if (dono) some(); }, { passive: true });
  addEventListener('hashchange', some);
}
