/* Peças de tela: elementos, ícones, folhas que sobem de baixo, avisos, sons e o botão voltar do Android. */

export const $ = (s, p = document) => p.querySelector(s);
/** el('button.icone', {onclick}, 'texto', outroElemento). html só recebe desenho feito aqui no app. */
export function el(tag, at = {}, ...filhos) {
  const [n, ...cl] = tag.split('.'), e = document.createElement(n || 'div'); if (cl.length) e.className = cl.join(' '); if (n === 'button') e.type = 'button';
  for (const [k, v] of Object.entries(at)) { if (v == null || v === false) continue; if (k === 'html') e.innerHTML = v; else if (k.startsWith('on')) e.addEventListener(k.slice(2), v); else if (k in e && !k.startsWith('aria') && typeof v !== 'string') e[k] = v; else e.setAttribute(k, v === true ? '' : v); }
  for (const f of filhos.flat(9)) if (f != null && f !== false) e.append(f); return e;
}

const I = {
  voltar: '<path d="M15 5l-7 7 7 7"/>', fechar: '<path d="M6 6l12 12M18 6L6 18"/>', ajustes: '<path d="M4 7h9M17 7h3M4 12h3M11 12h9M4 17h7M15 17h5"/><circle cx="15" cy="7" r="2"/><circle cx="9" cy="12" r="2"/><circle cx="13" cy="17" r="2"/>',
  flash: '<path d="M13 3L6 13.5h5L10 21l8-11h-5.5z"/>', flash_auto: '<path d="M10 3L4 12.5h4.5L7.5 19l6.5-9H9.5z"/><path d="M15.5 20l2.5-7 2.5 7M16.3 18h3.4"/>', flash_nao: '<path d="M10.6 6.6L13 3l-.5 7H18l-2.6 3.6M8 10.500L6 13.500h5L10 21l3.200-4.400M4 4l16 16"/>',
  trocar: '<path d="M4 9a8.500 8.500 0 0 1 14.500-2.500L20 8M20 4v4h-4M20 15a8.500 8.500 0 0 1-14.500 2.500L4 16M4 20v-4h4"/>', rolo: '<rect x="4" y="5" width="16" height="14" rx="1.500"/><path d="M8 5v14M16 5v14M4 9.700h4M4 14.300h4M16 9.700h4M16 14.300h4"/>',
  angulo: '<path d="M4 8V4h4M16 4h4v4M20 16v4h-4M8 20H4v-4"/><path d="M12 7.500l3.800 9L12 14.300l-3.800 2.200z"/>', salvar: '<path d="M12 4v11M7.500 10.500L12 15l4.500-4.500M5 19.500h14"/>', compartilhar: '<circle cx="17.500" cy="5.500" r="2.500"/><circle cx="6.500" cy="12" r="2.500"/><circle cx="17.500" cy="18.500" r="2.500"/><path d="M8.700 10.700l6.600-3.900M8.700 13.300l6.600 3.900"/>',
  lixo: '<path d="M5 7h14M10 7V4.500h4V7M7 7l.8 12.500h8.400L17 7M10.500 11v5M13.500 11v5"/>', mais: '<path d="M12 5v14M5 12h14"/>', importar: '<rect x="4" y="5" width="16" height="14" rx="1.500"/><path d="M4 16l4.500-4.500 4 4 2.500-2.500 5 5"/><circle cx="15.500" cy="9.500" r="1.500"/>', camera: '<path d="M4 8h3.500L9 5.500h6L16.500 8H20v11H4z"/><circle cx="12" cy="13" r="3.500"/>',
  pessoa: '<circle cx="12" cy="7.500" r="3.500"/><path d="M5 20c.6-4.500 3.300-6.500 7-6.500s6.400 2 7 6.500"/>', relogio: '<circle cx="12" cy="13" r="7.500"/><path d="M12 9v4l2.500 2M10 3h4"/>', certo: '<path d="M5 12.500l4.500 4.500L19 7.500"/>', info: '<circle cx="12" cy="12" r="8.500"/><path d="M12 11v5M12 8v.01"/>', ideia: '<path d="M9 17.500h6M10 20.500h4M12 3.500a6 6 0 0 0-3.500 10.900c.4.400.5 1 .5 1.600h6c0-.6.1-1.200.5-1.600A6 6 0 0 0 12 3.500z"/>', sol: '<circle cx="12" cy="12" r="3.500"/><path d="M12 3.500v2M12 18.500v2M3.500 12h2M18.500 12h2M6 6l1.400 1.400M16.600 16.600L18 18M18 6l-1.400 1.400M7.400 16.600L6 18"/>', copiar: '<rect x="8" y="8" width="11" height="11" rx="1.500"/><path d="M16 8V5H5v11h3"/>', pasta: '<path d="M4 6h5.500l2 2.500H20V19H4z"/>', filme: '<rect x="4" y="6" width="9" height="13" rx="1"/><path d="M7 6V4h3v2M13 9h7v7h-7M16.500 9v7"/>', refazer: '<path d="M5 12a7 7 0 1 0 2.500-5.400L5 9M5 4.500V9h4.500"/>', quadro: '<path d="M7 3.500V17h13.500M3.500 7H17v13.500"/>', nota: '<path d="M4 17a8.500 8.500 0 0 1 16 0M12 17l4-6"/>',
  // setas das dicas
  cima: '<path d="M12 19V5M6 11l6-6 6 6"/>', baixo: '<path d="M12 5v14M6 13l6 6 6-6"/>', esq: '<path d="M19 12H5M11 6l-6 6 6 6"/>', dir: '<path d="M5 12h14M13 6l6 6-6 6"/>', frente: '<path d="M4 4l5.500 5.500M9.500 5v4.500H5M20 4l-5.500 5.500M14.500 5v4.500H19M4 20l5.500-5.500M9.500 19v-4.500H5M20 20l-5.500-5.500M14.500 19v-4.500H19"/>', tras: '<path d="M9.500 9.500L4 4M4 8.500V4h4.500M14.500 9.500L20 4M15.500 4H20v4.500M9.500 14.500L4 20M4 15.500V20h4.500M14.500 14.500L20 20M15.500 20H20v-4.500"/>',
  volta: '<path d="M4 13c0-3.300 3.600-6 8-6s8 2.700 8 6-3.600 6-8 6c-1.500 0-2.900-.3-4-.9M11 14.500L7.500 18l3.500 3"/>', gira: '<rect x="8.500" y="7" width="7" height="12" rx="1.500" transform="rotate(24 12 13)"/><path d="M4 9a9 9 0 0 1 7-5.500M8.500 2.500L11.200 3.500 10 6.200"/>', reto: '<path d="M3 12h4M17 12h4M9.500 12h5M12 9.500v5"/><circle cx="12" cy="12" r="8.500"/>', luz: '<circle cx="12" cy="12" r="3.500"/><path d="M12 3.500v2M12 18.500v2M3.500 12h2M18.500 12h2M6 6l1.400 1.400M16.600 16.600L18 18M18 6l-1.400 1.400M7.400 16.600L6 18"/>', espera: '<circle cx="12" cy="12" r="8.500"/><path d="M12 7v5l3.500 2"/>', foco: '<path d="M4 8V4h4M16 4h4v4M20 16v4h-4M8 20H4v-4"/><circle cx="12" cy="12" r="3"/>', firme: '<rect x="8.500" y="5" width="7" height="14" rx="1.500"/><path d="M5.500 9v6M18.500 9v6"/>'
};
export const ic = (n, t = 24) => `<svg viewBox="0 0 24 24" width="${t}" height="${t}" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" focusable="false">${I[n] || I.info}</svg>`;

// ---------- botão voltar ----------
const pilha = []; let esperando = null;
/** Registra uma tela aberta; o voltar do Android fecha a de cima. */
export function entrar(fechar) { pilha.push(fechar); history.pushState({ m: pilha.length }, ''); }
addEventListener('popstate', () => { const f = pilha.pop(); f?.(); const o = esperando; esperando = null; o?.(); });
/** Fecha a tela de cima, igual ao botão voltar. */
export function voltar() { return new Promise(o => { if (!pilha.length) return o(); const a = esperando; esperando = () => { a?.(); o(); }; history.back(); }); }
export const abertas = () => pilha.length;

/** Folha que sobe de baixo. Devolve {corpo, fechar}. */
export function folha(titulo, conteudo, { aoFechar, alta = false } = {}) {
  const antes = document.activeElement, x = el('button.icone', { 'aria-label': 'Fechar', onclick: () => voltar(), html: ic('fechar') }), corpo = el('div.folha-corpo', {}, conteudo);
  const cx = el('section.folha' + (alta ? '.alta' : ''), { role: 'dialog', 'aria-modal': 'true', 'aria-label': titulo, tabindex: '-1' }, el('header.folha-topo', {}, el('h2', {}, titulo), x), corpo), f = el('div.folha-fundo', { onclick: e => { if (e.target === f) voltar(); }, onkeydown: e => { if (e.key === 'Escape') { e.stopPropagation(); voltar(); } } }, cx);
  document.body.append(f); cx.focus({ preventScroll: true }); entrar(() => { f.remove(); aoFechar?.(); if (antes?.isConnected) antes.focus({ preventScroll: true }); }); return { corpo, fechar: voltar, no: cx };
}
export function confirmar(titulo, texto, sim, perigo = false) {
  return new Promise(o => { let r = false; folha(titulo, [el('p', {}, texto), el('div.linha-botoes', {}, el('button.botao', { onclick: () => voltar() }, 'Cancelar'), el('button.botao' + (perigo ? '.perigo' : '.principal'), { onclick: () => { r = true; voltar(); } }, sim))], { aoFechar: () => o(r) }); });
}

let tAviso;
/** Aviso curto embaixo. acao: [nome, função]. */
export function aviso(texto, { acao, ms = 3600 } = {}) {
  let a = $('#aviso'); a.replaceChildren(el('span', {}, texto), acao ? el('button.elo', { onclick: () => { a.hidden = true; acao[1](); } }, acao[0]) : ''); a.hidden = false; clearTimeout(tAviso); tAviso = setTimeout(() => { a.hidden = true; }, acao ? Math.max(ms, 7000) : ms);
}

/** Chave liga/desliga com nome e explicação. */
export function chave(nome, frase, ligado, muda) { const i = el('input', { type: 'checkbox', checked: !!ligado, role: 'switch', onchange: () => muda(i.checked) }); return el('label.chave', {}, el('span', {}, el('b', {}, nome), frase ? el('small', {}, frase) : ''), i, el('i')); }
/** Botões em que só um fica escolhido. itens: [[valor, nome]] */
export function escolha(nome, itens, atual, muda) { const g = el('div.escolha', { role: 'group', 'aria-label': nome }); for (const [v, t] of itens) g.append(el('button', { 'aria-pressed': String(v === atual), onclick: e => { for (const b of g.children) b.setAttribute('aria-pressed', 'false'); e.currentTarget.setAttribute('aria-pressed', 'true'); muda(v); } }, t)); return g; }
/** Controle deslizante com nome, valor e volta ao zero com dois toques. */
export function regua(nome, { min = -100, max = 100, valor = 0, zero = 0, passo = 1, texto = v => (v > 0 && min < 0 ? '+' : '') + v } = {}, muda, solta) {
  const o = el('output', {}, texto(valor)), i = el('input', { type: 'range', min: String(min), max: String(max), step: String(passo), 'aria-label': nome }); i.value = valor; const pinta = () => { const p = v => (v - min) / (max - min) * 100, a = p(zero), b = p(+i.value); i.style.setProperty('--a', Math.min(a, b) + '%'); i.style.setProperty('--b', Math.max(a, b) + '%'); o.textContent = texto(+i.value); };
  i.addEventListener('input', () => { pinta(); muda(+i.value); }); i.addEventListener('change', () => solta?.(+i.value)); let t = 0; i.addEventListener('pointerup', () => { const n = performance.now(); if (n - t < 320) { i.value = zero; pinta(); muda(zero); solta?.(zero); } t = n; }); pinta(); return el('div.regua', {}, el('div', {}, el('span', {}, nome), o), i);
}

// ---------- som e vibração ----------
let ac = null; const audio = () => { try { ac ||= new AudioContext(); if (ac.state === 'suspended') ac.resume(); return ac; } catch { return null; } };
/** Clique de obturador: dois estalos secos de ruído. */
export function clique() {
  const a = audio(); if (!a) return; const t = a.currentTime;
  for (const [d, dur, fr, g] of [[0, 0.018, 3200, 0.5], [0.055, 0.03, 1500, 0.42]]) { const n = a.sampleRate * dur | 0, b = a.createBuffer(1, n, a.sampleRate), x = b.getChannelData(0); for (let i = 0; i < n; i++) x[i] = (Math.random() * 2 - 1) * (1 - i / n) ** 3; const s = a.createBufferSource(), f = a.createBiquadFilter(), v = a.createGain(); s.buffer = b; f.type = 'bandpass'; f.frequency.value = fr; f.Q.value = 0.8; v.gain.value = g; s.connect(f).connect(v).connect(a.destination); s.start(t + d); }
}
export function bip(fr = 880, dur = 0.09, vol = 0.18) { const a = audio(); if (!a) return; const o = a.createOscillator(), g = a.createGain(), t = a.currentTime; o.frequency.value = fr; g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(0.001, t + dur); o.connect(g).connect(a.destination); o.start(t); o.stop(t + dur); }

// ---------- arquivos ----------
/** Abre o compartilhar do Android com as fotos. Devolve 'ok', 'cancelou', 'toque' (precisa de outro toque) ou 'nao'. */
export async function compartilhar(arqs) {
  const fs = arqs.map(([b, n]) => new File([b], n, { type: 'image/jpeg' })); if (!navigator.canShare?.({ files: fs })) return 'nao';
  try { await navigator.share({ files: fs }); return 'ok'; } catch (e) { return e.name === 'AbortError' ? 'cancelou' : e.name === 'NotAllowedError' ? 'toque' : 'nao'; }
}
export function baixar(b, nome) { const u = URL.createObjectURL(b), a = el('a', { href: u, download: nome }); document.body.append(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(u), 60000); }
