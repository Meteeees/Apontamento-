/* Rotina › Foco: cronômetro de estudo (livre ou pomodoro), registro de questões, matérias e a contagem para a prova. */
import { iso, somaDias, deIso, numDia, fmtN, num } from './calc.js';
import { $, esc, ico, toast, toastAcao, folha, confirmar, fichas, seg, tocarSeg, valorSeg, campoCores, campoIcones, bolha, parametros, fmtRelogio, temFolha, avisarMenus, aoAtualizar } from './ui.js';
import { R, CORES, matDe, salvarFoco, salvarSessao, apagarSessao, salvarMaterias, salvarCfg } from './rotina-estado.js';
import * as K from './rotina-calc.js';
import { copiaDia, gravarDia } from './telas-rotina.js';
import { avisar } from './avisos.js';
import { uid } from './estado.js';
import { sinc, agora, meu, sincronizar } from './sincronia.js';

const { hm, durTxt } = K;
export const TIPOS = [['questoes', 'Questões', 'lapis'], ['teoria', 'Teoria', 'livro'], ['revisao', 'Revisão', 'trocar'], ['simulado', 'Simulado', 'tempo'], ['redacao', 'Redação', 'redacao']];
const tipoN = t => TIPOS.find(x => x[0] === t)?.[1] || 'Estudo';
const ICONES_M = ['letras', 'calculadora', 'monitor', 'justica', 'livro', 'capelo', 'lapis', 'redacao', 'planta', 'luz', 'regua', 'musica', 'aviao', 'coracao', 'banco', 'estrela'];

// ---------------- cronômetro ----------------
/*
 * R.foco = { id (vira o id da sessão), desde, modo, mat, tipo, bloco, alvo (min), feitos (ms de foco já fechados), seg: { ini, acum }, pausado, fase, ciclos, avisou,
 *   ap: aparelho em que a pessoa mexeu por último, apos: id do contador anterior }
 * O tempo sai da hora do relógio, então continua certo com o app fechado, com a tela apagada ou visto de outro aparelho.
 * Só o aparelho "ap" toca e grava as trocas de fase. Os outros calculam a mesma coisa e mostram; se o "ap" não der sinal
 * (tela apagada, app fechado), toca o que estiver aberto.
 */
const naFase = (f, t = agora()) => f.seg.acum + (f.pausado ? 0 : Math.max(0, t - f.seg.ini));
/** O contador como ele está agora: passa as fases do pomodoro que já terminaram. */
export function focoAgora(f, t = agora()) {
  if (!f || f.pausado || f.modo !== 'pomo') return f;
  let x = f, fim = f.seg.ini + R.cfg.foco * 6e4 - f.seg.acum;
  if (f.fase === 'foco') { if (t < fim) return f; x = { ...f, feitos: f.feitos + R.cfg.foco * 6e4, ciclos: (f.ciclos || 0) + 1, fase: 'pausa', seg: { ini: fim, acum: 0 } }; }
  fim = x.seg.ini + R.cfg.pausa * 6e4 - x.seg.acum;
  return t < fim ? x : { ...x, fase: 'foco', pausado: true, seg: { ini: fim, acum: 0 } };
}
export const tempoFoco = (f, t = agora()) => { const x = focoAgora(f, t); return x.feitos + (x.fase === 'foco' ? naFase(x, t) : 0); };

let trava = null;
async function telaAcesa(liga) {
  try {
    if (liga && R.cfg.telaLigada && !trava && !document.hidden) { trava = await navigator.wakeLock?.request('screen'); trava?.addEventListener('release', () => { trava = null; }); }
    if (!liga && trava) { await trava.release(); trava = null; }
  } catch (e) { trava = null; }
}
function bipe() {
  if (!R.cfg.som) return;
  try {
    const A = window.AudioContext || window.webkitAudioContext, a = new A();
    [0, 0.22, 0.44].forEach((t, i) => { const o = a.createOscillator(), g = a.createGain(); o.frequency.value = [660, 880, 990][i]; g.gain.setValueAtTime(0.0001, a.currentTime + t); g.gain.exponentialRampToValueAtTime(0.25, a.currentTime + t + 0.02); g.gain.exponentialRampToValueAtTime(0.0001, a.currentTime + t + 0.2); o.connect(g).connect(a.destination); o.start(a.currentTime + t); o.stop(a.currentTime + t + 0.21); });
    setTimeout(() => a.close(), 1200);
  } catch (e) { /* sem áudio */ }
}
function alerta(t, d) {
  // ao reabrir o app sem tocar em nada, o celular não deixa tocar som nem vibrar: fica só o texto
  if (navigator.userActivation?.hasBeenActive !== false) { bipe(); navigator.vibrate?.([200, 100, 200]); }
  toast(t, 4200);
  if (document.hidden) avisar(t, d, './#/rotina/foco', 'foco');
}

let relogio = null, aoMudar = null, falei = '', batida = 0, vendo = false;
/** O que já terminou e ainda não foi gravado: { n (como o contador fica), k (para avisar uma vez só), t, d }, ou null. */
function vencido(f) {
  if (!f || f.pausado) return null;
  const n = focoAgora(f), bateu = f.modo !== 'pomo' && !!f.alvo && !f.avisou && tempoFoco(f) >= f.alvo * 6e4;
  if (n === f && !bateu) return null;
  const [t, d] = bateu ? ['Você bateu o tempo deste bloco.', 'Dá para terminar ou continuar.'] : n.fase === 'pausa' ? ['Fim do bloco de foco. Hora da pausa.', `${R.cfg.pausa} min para levantar e beber água.`] : ['A pausa acabou. Vamos voltar?', 'Toque para continuar o foco.'];
  return { n: bateu ? { ...f, avisou: true } : n, k: `${f.id}${n.ciclos}${n.fase}${bateu}`, t, d };
}
/** Fecha as fases que terminaram (inclusive com o app fechado) e avisa. */
async function conferir() {
  const parou = Date.now() - batida > 5000; batida = Date.now();
  let v = vencido(R.foco);
  if (!v || vendo) return;
  if (parou && sinc.ligada) { // o app estava fechado ou congelado: antes de avisar, vê se a pessoa já cuidou disso em outro aparelho
    vendo = true;
    await Promise.race([sincronizar(), new Promise(ok => setTimeout(ok, 3000))]).catch(() => {});
    vendo = false; batida = Date.now();
    if (sinc.espera || !(v = vencido(R.foco))) return;
  }
  if (meu(R.foco)) { await salvarFoco(v.n, { leve: true }); alerta(v.t, v.d); }
  else {
    if (falei === v.k) return;
    falei = v.k;
    if (!document.hidden) toast(v.t, 4200);
    ninguemTocou(v.k);
  }
  aoMudar?.();
}
/** Quem toca é o aparelho dono do contador. Se em alguns segundos ele não contar que tocou, a tela dele deve estar apagada: toca este. */
function ninguemTocou(k) {
  const falta = () => { const v = R.foco && !meu(R.foco) && vencido(R.foco); return v?.k === k ? v : null; };
  for (const ms of [2000, 5000]) setTimeout(() => { if (falta()) sincronizar(); }, ms);
  setTimeout(async () => { const v = falta(); if (!v) return; await salvarFoco(v.n, { leve: true }); alerta(v.t, v.d); aoMudar?.(); }, 7000);
}
/** Tempo de foco até agora, para mostrar em outras telas. */
export const relogioFoco = () => fmtRelogio(tempoFoco(R.foco) / 1000);
/** Liga o relógio que vigia o foco em qualquer tela (chamado na abertura do app e ao começar). */
export function retomarFoco() {
  clearInterval(relogio);
  if (!R.foco) { telaAcesa(false); return; }
  telaAcesa(!R.foco.pausado);
  conferir();
  relogio = setInterval(() => { conferir(); for (const e of document.querySelectorAll('[data-foco]')) if (R.foco) e.textContent = relogioFoco(); }, 1000);
}
if (typeof document !== 'undefined') document.addEventListener('visibilitychange', () => { if (!document.hidden && R.foco && !R.foco.pausado) { telaAcesa(true); conferir(); } });

async function comecar({ mat, tipo, bloco, alvo, modo, lembra = true }) {
  const t = agora();
  await salvarFoco({ id: 's-' + uid(), apos: R.focoFim, desde: t, modo, mat: mat || null, tipo, bloco: bloco || null, alvo: alvo || 0, feitos: 0, seg: { ini: t, acum: 0 }, pausado: false, fase: 'foco', ciclos: 0 });
  if (lembra && R.cfg.modoFoco !== modo) await salvarCfg({ modoFoco: modo });
  retomarFoco(); avisarMenus();
}
async function pausar() {
  const x = focoAgora(R.foco), t = agora(), f = x.pausado ? { ...x, seg: { ...x.seg, ini: t }, pausado: false } : { ...x, seg: { ini: t, acum: naFase(x, t) }, pausado: true };
  await salvarFoco(f); telaAcesa(!f.pausado);
}
/** Começou outro contador em outro aparelho enquanto este corria aqui sem internet: o tempo daqui vira uma sessão, para não se perder. */
export async function focoTrocado(antes) {
  const f = R.foco;
  if (!antes || !f || !meu(antes) || f.id === antes.id || f.apos === antes.id || R.sessoes.some(s => s.id === antes.id)) return;
  const fim = Math.max(antes.desde, f.desde), min = Math.round(tempoFoco(antes, fim) / 6e4);
  if (min < 1) return;
  await salvarSessao({ id: antes.id, data: iso(new Date(antes.desde)), ini: antes.desde, fim, min, mat: antes.mat, tipo: antes.tipo, q: 0, c: 0, bloco: antes.bloco, nota: '' });
  toast(`O contador que corria aqui virou uma sessão de ${durTxt(min)}.`, 4200);
}

// ---------------- registro ----------------
const campoMat = (id, v) => `<label class="campo"><span>Matéria</span><select id="${id}"><option value="">Mista ou sem matéria</option>${R.materias.map(m => `<option value="${m.id}" ${m.id === v ? 'selected' : ''}>${esc(m.n)}</option>`).join('')}</select></label>`;

/** Folha de registro: ao terminar o cronômetro, à mão ou para corrigir uma sessão. */
export function registrarEstudo({ s = null, id = null, min = 0, mat = null, tipo = 'questoes', bloco = null, data = iso(), ini = null, titulo, depois = () => {}, aoSalvar = null }) {
  const x = s || { data, mat, tipo, bloco, min: Math.round(min) }, bl = !s && x.bloco ? K.blocosDoDia(x.data).find(b => b.id === x.bloco) : null;
  const f = folha(`<h3 class="ft">${titulo || (s ? 'Corrigir sessão' : 'Registrar estudo')}</h3>
    <div class="lin2"><label class="campo"><span>Tempo (min)</span><input id="rgM" inputmode="numeric" value="${x.min || ''}" placeholder="60"></label><label class="campo"><span>Dia</span><input type="date" id="rgD" value="${x.data}" max="${iso()}"></label></div>
    ${campoMat('rgT', x.mat)}
    ${fichas('tipo', TIPOS.map(([k, n, ic]) => [k, n, null, ic]), x.tipo, 'rolar')}
    <div class="lin2"><label class="campo"><span>Questões feitas</span><input id="rgQ" inputmode="numeric" value="${x.q || ''}" placeholder="0"></label><label class="campo"><span>Acertos</span><input id="rgC" inputmode="numeric" value="${x.c || ''}" placeholder="0"></label></div>
    <p class="mut peq" id="rgP"></p>
    <label class="campo"><span>O que travou ou precisa rever (opcional)</span><input id="rgN" maxlength="200" value="${esc(x.nota || '')}"></label>
    ${bl ? `<label class="tog"><input type="checkbox" id="rgB" ${x.min >= bl.dur * 0.6 ? 'checked' : ''}><span>Marcar o bloco "${esc(bl.t)}" como feito</span></label>` : ''}
    <div class="lin2">${s ? `<button class="btn perigo-s" id="rgX">${ico('lixo')} Apagar</button>` : '<button class="btn s" data-fechar>Voltar</button>'}<button class="btn p" id="rgOk">${ico('check')} Salvar</button></div>`);
  const pct = () => { const q = num($('#rgQ', f.el).value), c = num($('#rgC', f.el).value); $('#rgP', f.el).textContent = q > 0 && c >= 0 ? (c > q ? 'Os acertos não podem passar das questões.' : `${Math.round(c / q * 100)}% de acerto`) : ''; };
  pct();
  f.el.oninput = pct;
  f.el.addEventListener('click', async e => {
    tocarSeg(e, f.el);
    if (e.target.closest('#rgX')) { const c = structuredClone(s); await apagarSessao(s.id); f.fechar(() => { depois(); toastAcao('Sessão apagada.', 'Desfazer', async () => { await salvarSessao(c); depois(); }); }); }
    if (!e.target.closest('#rgOk')) return;
    const m = Math.round(num($('#rgM', f.el).value)) || 0, q = Math.max(0, Math.round(num($('#rgQ', f.el).value)) || 0), c = Math.max(0, Math.round(num($('#rgC', f.el).value)) || 0);
    if (m <= 0 || m > 1440) { toast('Informe o tempo em minutos.'); return; }
    if (c > q) { toast('Os acertos não podem passar das questões.'); return; }
    const dia = $('#rgD', f.el).value || x.data, d0 = deIso(dia), t0 = s && s.data === dia ? s.ini : ini ?? d0.setHours(12, 0, 0, 0);
    const antes = K.avaliarDia(dia).estado;
    await salvarSessao({ ...(s || { id }), data: dia, ini: t0, fim: t0 + m * 6e4, min: m, mat: $('#rgT', f.el).value || null, tipo: valorSeg(f.el, 'tipo') || 'questoes', q, c, bloco: dia === x.data ? x.bloco || null : null, nota: $('#rgN', f.el).value.trim() });
    if (bl && $('#rgB', f.el).checked && dia === x.data && !K.blocoFeito(bl, dia)) { const d = copiaDia(dia); d.b[bl.id] = 1; await gravarDia(d); }
    else if (antes !== 'x' && K.avaliarDia(dia).estado === 'x') toast(`Dia cumprido: X no calendário. ${K.correnteDias().n > 1 ? K.correnteDias().n + ' dias na corrente.' : ''}`, 3200);
    await aoSalvar?.();
    f.fechar(depois);
  });
}

/** Bloco de estudo de agora (ou o próximo do dia) para já vir escolhido. */
function blocoSugerido() {
  const id = parametros().get('b'), hj = iso(), bs = K.blocosDoDia(hj).filter(b => b.cat === 'estudo' && !K.blocoFeito(b, hj));
  return K.blocosDoDia(hj).find(b => b.id === id) || bs.find(b => K.fase(b, hj) === 'agora') || bs.find(b => K.fase(b, hj) === 'solto') || bs.find(b => K.fase(b, hj) === 'vem' && b.ini - K.agoraMin() <= 90) || null;
}

// ---------------- a tela ----------------
export function telaFoco(main) {
  let bl = blocoSugerido(), mat = bl ? K.materiaDoBloco(bl) : R.sessoes.at(-1)?.mat || null, tipo = bl?.tipo || 'questoes', modo = R.cfg.modoFoco, semBloco = false;
  const anelG = (pct, cor) => { const r = 116, c = 2 * Math.PI * r; return `<svg viewBox="0 0 250 250" aria-hidden="true"><circle cx="125" cy="125" r="${r}"/><circle class="p" cx="125" cy="125" r="${r}" style="stroke:${cor}" stroke-dasharray="${(c * Math.min(1, pct)).toFixed(1)} ${c.toFixed(1)}" transform="rotate(-90 125 125)"/></svg>`; };

  const desenhar = () => {
    const f = focoAgora(R.foco), hj = iso(), e = K.estudoDia(hj);
    if (f) {
      const m = matDe(f.mat), cor = f.fase === 'pausa' ? 'var(--ok)' : m?.cor || 'var(--acc)', b = f.bloco && K.blocosDoDia(iso(new Date(f.desde))).find(x => x.id === f.bloco);
      main.innerHTML = `<div class="pag foco-on"><header class="topo"><h1>${f.fase === 'pausa' ? 'Pausa' : f.pausado ? 'Pausado' : 'Em foco'}</h1></header>
        <div class="fc-r" id="fcR">${anelG(0, cor)}<div><small>${esc(m?.n || 'Estudo')}</small><b id="fcT">0:00</b><small id="fcS"></small></div></div>
        <p class="centro mut">${tipoN(f.tipo)}${b ? ` · bloco das ${b.ini != null ? hm(b.ini) : 'qualquer hora'}` : ''}${f.modo === 'pomo' ? ` · ${f.ciclos} ${f.ciclos === 1 ? 'ciclo' : 'ciclos'}` : ''}</p>
        <div class="lin2"><button class="btn s" data-a="pausar">${ico(f.pausado ? 'play' : 'pausa')} ${f.pausado ? 'Continuar' : 'Pausar'}</button><button class="btn p" data-a="terminar">${ico('check')} Terminar</button></div>
        ${meu(f) ? '' : `<p class="centro mut peq">O aviso do fim toca no outro aparelho. Se a tela dele estiver apagada, toca neste.</p>`}
        ${f.fase === 'pausa' ? `<button class="btn s" data-a="pular">${ico('play')} Voltar ao foco agora</button>` : ''}
        <button class="btn perigo-s" data-a="descartar">Descartar</button>
        <div class="card dica">${ico('semcelular')}<p>Deixe o celular longe ou virado para baixo. O tempo continua contando com a tela apagada.</p></div></div>`;
      pulso();
      return;
    }
    const ss = K.sessoesDe(hj), d30 = K.desempenho(30), tot30 = R.materias.reduce((a, m) => a + d30[m.id].min, 0), fraca = K.matFraca(), prova = R.cfg.prova;
    const soltas = R.sessoes.filter(s => !matDe(s.mat) && s.data > somaDias(hj, -30)).reduce((a, s) => a + s.min, 0), maxM = Math.max(1, ...R.materias.map(m => d30[m.id].min));
    main.innerHTML = `<div class="pag"><header class="topo"><h1>Foco</h1><div class="hj-e"><b>${durTxt(e.min)}</b><small>${e.plano ? `de ${durTxt(e.plano)} hoje` : 'hoje'}</small></div></header><div class="duas"><div class="meia">
      <div class="card foco-c">
        ${bl && !semBloco ? `<div class="fc-b" style="--c:${K.corBloco(bl)}">${bolha(K.iconeBloco(bl), K.corBloco(bl), 'p')}<span><b>${esc(bl.t)}</b><small>${bl.ini != null ? `${hm(bl.ini)} às ${hm(bl.ini + bl.dur)}` : durTxt(bl.dur)}</small></span><button class="ib s" data-a="sembloco" aria-label="Estudar sem ligar ao bloco">${ico('x')}</button></div>` : ''}
        ${R.materias.length ? fichas('mat', [...R.materias.map(m => [m.id, m.n, m.cor]), ['', 'Mista']], mat || '') : `<button class="btn s" data-a="mat">${ico('mais')} Criar as matérias</button>`}
        ${fichas('tipo', TIPOS.map(([k, n]) => [k, n]), tipo, 'rolar')}
        ${seg('modo', [['livre', 'Livre'], ['pomo', `Pomodoro ${R.cfg.foco}/${R.cfg.pausa}`]], modo)}
        <button class="btn p grande-b" data-a="comecar">${ico('play')} Começar</button>
        <button class="lnk centro-l" data-a="mao">${ico('lapis', 'pq')} Registrar sem cronômetro</button></div>
      ${ss.length ? `<div class="card"><div class="cab"><h3>Hoje</h3><span class="mut peq">${e.q ? `${e.q} questões · ${Math.round(e.c / e.q * 100)}%` : `${ss.length} ${ss.length === 1 ? 'sessão' : 'sessões'}`}</span></div>${ss.map(linhaSessao).join('')}</div>` : ''}
      </div><div class="meia">${prova ? cartaoProva(prova) : ''}
      <div class="card"><div class="cab"><h3>Matérias <small class="mut">30 dias</small></h3><button class="lnk" data-a="mat">${ico('mais')} Matéria</button></div>
        ${R.materias.map(m => { const x = d30[m.id]; return `<button class="mt-l" data-mat="${m.id}"><span>${ico(m.ic, 'pq')}${esc(m.n)}${fraca?.id === m.id ? ' <em class="tag-f">mais fraca</em>' : ''}</span><small class="num">${durTxt(x.min)}${x.q ? ` · ${Math.round(x.pct * 100)}% de ${x.q}` : ''}</small><div class="barra"><i style="width:${(x.min / maxM * 100).toFixed(0)}%;background:${m.cor}"></i></div></button>`; }).join('') || '<p class="mut peq">Crie as matérias para ver horas e acertos de cada uma.</p>'}
        ${tot30 + soltas ? `<p class="mut peq">Total: ${durTxt(tot30 + soltas)} em 30 dias${soltas ? ` (${durTxt(soltas)} sem matéria)` : ''}.</p>` : ''}</div>
      ${prova ? '' : `<button class="btn s" data-a="prova">${ico('bandeira')} Contar os dias para uma prova</button>`}
      ${R.sessoes.length > ss.length ? `<button class="btn s" data-a="hist">${ico('lista')} Todas as sessões</button>` : ''}</div></div></div>`;
  };
  const pulso = () => {
    const f = focoAgora(R.foco), t = $('#fcT', main);
    if (!f || !t) return;
    const pomo = f.modo === 'pomo', dur = pomo ? (f.fase === 'foco' ? R.cfg.foco : R.cfg.pausa) * 6e4 : f.alvo * 6e4, x = pomo ? naFase(f) : tempoFoco(f);
    t.textContent = fmtRelogio((pomo ? Math.max(0, dur - x) : x) / 1000);
    $('#fcS', main).textContent = pomo ? (f.fase === 'foco' ? `foco total: ${durTxt(tempoFoco(f) / 6e4)}` : 'respire, levante, beba água') : dur ? (x < dur ? `meta: ${durTxt(f.alvo)}` : 'meta batida') : '';
    const c = $('#fcR .p', main), tam = 2 * Math.PI * 116; c.setAttribute('stroke-dasharray', `${(tam * Math.min(1, dur ? x / dur : (x / 36e5) % 1)).toFixed(1)} ${tam.toFixed(1)}`);
  };
  desenhar();
  // veio de um aviso ("Começar agora") ou de "dez minutos agora": já entra contando
  const p = parametros(), ja = Math.min(240, +p.get('min') || 0) || (p.has('ja') ? bl?.dur || 25 : 0);
  if (ja > 0) { history.replaceState(null, '', '#/rotina/foco'); if (!R.foco) comecar({ mat, tipo, bloco: bl?.id, alvo: ja, modo: 'livre', lembra: false }).then(desenhar); }
  aoMudar = () => { if (!temFolha()) desenhar(); };
  aoAtualizar(() => { if (!semBloco) bl = blocoSugerido(); desenhar(); });
  const t = setInterval(pulso, 500);

  main.onclick = async e => {
    const s = tocarSeg(e, main);
    if (s) { if (s.nome === 'mat') mat = s.v || null; if (s.nome === 'tipo') tipo = s.v; if (s.nome === 'modo') modo = s.v; return; }
    const ms = e.target.closest('[data-s]'), mm = e.target.closest('[data-mat]'), a = e.target.closest('[data-a]')?.dataset.a;
    if (ms) { registrarEstudo({ s: R.sessoes.find(x => x.id === ms.dataset.s), depois: desenhar }); return; }
    if (mm) { editarMateria(R.materias.find(m => m.id === mm.dataset.mat), desenhar); return; }
    const usa = semBloco ? null : bl;
    if (a === 'comecar') { await comecar({ mat, tipo, bloco: usa?.id, alvo: usa?.dur || 0, modo }); desenhar(); }
    if (a === 'sembloco') { semBloco = true; desenhar(); }
    if (a === 'mao') registrarEstudo({ mat, tipo, bloco: usa?.id, min: usa?.dur || 0, depois: () => { bl = blocoSugerido(); desenhar(); } });
    if (a === 'mat') editarMateria(null, desenhar);
    if (a === 'prova') editarProva(desenhar);
    if (a === 'hist') historico(desenhar);
    if (a === 'pausar') { await pausar(); desenhar(); }
    if (a === 'pular') { await salvarFoco({ ...focoAgora(R.foco), fase: 'foco', pausado: false, seg: { ini: agora(), acum: 0 } }); retomarFoco(); desenhar(); }
    if (a === 'descartar') { if (await confirmar('Descartar este tempo?', { ok: 'Descartar', perigo: true, detalhe: 'Nada é registrado.' })) { await salvarFoco(null); retomarFoco(); avisarMenus(); desenhar(); } }
    if (a === 'terminar') {
      const f = R.foco, min = tempoFoco(f) / 6e4;
      if (min < 1) { if (await confirmar('Menos de 1 minuto. Descartar?', { ok: 'Descartar', perigo: true })) { await salvarFoco(null); retomarFoco(); avisarMenus(); desenhar(); } return; }
      if (!focoAgora(f).pausado) { await pausar(); desenhar(); }
      registrarEstudo({ titulo: 'Como foi?', id: f.id, min, mat: f.mat, tipo: f.tipo, bloco: f.bloco, data: iso(new Date(f.desde)), ini: f.desde, depois: () => { bl = blocoSugerido(); semBloco = false; if (bl) { mat = K.materiaDoBloco(bl); tipo = bl.tipo || tipo; } desenhar(); }, aoSalvar: async () => { await salvarFoco(null); retomarFoco(); avisarMenus(); } });
    }
  };
  return () => { clearInterval(t); aoMudar = null; };
}

const linhaSessao = s => { const m = matDe(s.mat); return `<button class="item" data-s="${s.id}">${bolha(m?.ic || 'capelo', m?.cor || '#9887ef', 'p')}<span class="item-t"><b>${esc(m?.n || 'Estudo misto')}</b><small>${tipoN(s.tipo)}${s.q ? ` · ${s.c} de ${s.q} certas (${Math.round(s.c / s.q * 100)}%)` : ''}${s.nota ? ` · ${esc(s.nota)}` : ''}</small></span><b class="num">${durTxt(s.min)}</b></button>`; };
function historico(depois) {
  const f = folha('<h3 class="ft">Sessões de estudo</h3><div id="hsL"></div>', { classe: 'alta', aoFechar: depois });
  const pinta = () => { let dia = ''; $('#hsL', f.el).innerHTML = [...R.sessoes].reverse().slice(0, 200).map(s => { const cab = s.data !== dia ? `<div class="mes">${K.DIAS_NOME[K.dow(s.data)]}, ${deIso(s.data).toLocaleDateString('pt-BR')}</div>` : ''; dia = s.data; return cab + linhaSessao(s); }).join(''); };
  pinta();
  f.el.addEventListener('click', e => { const b = e.target.closest('[data-s]'); if (b) registrarEstudo({ s: R.sessoes.find(x => x.id === b.dataset.s), depois: pinta }); });
}

// ---------------- prova e matérias ----------------
export function cartaoProva(p) {
  const hj = iso(), dias = p.data ? numDia(p.data) - numDia(hj) : null;
  let horas = 0;
  if (dias > 0) for (let d = hj; d < p.data; d = somaDias(d, 1)) horas += K.estudoDia(d).plano;
  return `<button class="card prova" data-a="prova"><span>${ico('bandeira')}</span><div><b>${esc(p.nome)}</b>${dias > 0 ? `<p><strong>${dias}</strong> ${dias === 1 ? 'dia' : 'dias'}${horas ? ` · ${Math.round(horas / 60)}h de estudo no plano até lá` : ''}</p>` : dias === 0 ? '<p><strong>É hoje.</strong> Boa prova!</p>' : p.data ? '<p>Já passou. Toque para atualizar.</p>' : `<p>${p.previsao ? `Previsão: ${esc(p.previsao)}. ` : ''}Toque para pôr a data quando sair.</p>`}${p.nota ? `<small>${esc(p.nota)}</small>` : ''}</div></button>`;
}
export function editarProva(depois) {
  const p = R.cfg.prova || {};
  const f = folha(`<h3 class="ft">Prova</h3><label class="campo"><span>Nome</span><input id="pvN" maxlength="60" value="${esc(p.nome || '')}" placeholder="Ex.: concurso"></label><label class="campo"><span>Data (se já saiu)</span><input type="date" id="pvD" value="${p.data || ''}"></label>
    <label class="campo"><span>Previsão, enquanto não tem data</span><input id="pvP" maxlength="60" value="${esc(p.previsao || '')}" placeholder="Ex.: segundo semestre"></label><label class="campo"><span>Anotação</span><textarea id="pvO" maxlength="400" rows="3">${esc(p.nota || '')}</textarea></label>
    <div class="lin2">${R.cfg.prova ? '<button class="btn perigo-s" id="pvX">Tirar</button>' : '<button class="btn s" data-fechar>Cancelar</button>'}<button class="btn p" id="pvOk">Salvar</button></div>`);
  f.el.addEventListener('click', async e => {
    if (e.target.closest('#pvX')) { await salvarCfg({ prova: null }); f.fechar(depois); }
    if (e.target.closest('#pvOk')) { const v = i => $(i, f.el).value.trim(); if (!v('#pvN')) { $('#pvN', f.el).focus(); return; } await salvarCfg({ prova: { nome: v('#pvN'), data: v('#pvD') || null, previsao: v('#pvP'), nota: v('#pvO') } }); f.fechar(depois); }
  });
}
export function editarMateria(o, depois) {
  const m = o ? { ...o } : { n: '', cor: CORES[R.materias.length % CORES.length], ic: ICONES_M[R.materias.length % ICONES_M.length], peso: 1 }, d = o && K.desempenho(60)[o.id];
  const f = folha(`<h3 class="ft">${o ? 'Matéria' : 'Nova matéria'}</h3>${d?.q ? `<p class="mut peq">Últimos 60 dias: ${durTxt(d.min)}, ${d.q} questões, ${Math.round(d.pct * 100)}% de acerto.</p>` : ''}
    <label class="campo"><span>Nome</span><input id="mtN" maxlength="40" value="${esc(m.n)}" placeholder="Ex.: Português"></label><label class="campo"><span>Peso na prova (quando sair o edital)</span><input id="mtP" inputmode="decimal" value="${fmtN(m.peso || 1, 1)}"></label>
    ${campoCores(CORES, m.cor)}${campoIcones(ICONES_M, m.ic)}<div class="lin2">${o ? `<button class="btn perigo-s" id="mtX">${ico('lixo')} Apagar</button>` : '<button class="btn s" data-fechar>Cancelar</button>'}<button class="btn p" id="mtOk">Salvar</button></div>`);
  f.el.addEventListener('click', async e => {
    tocarSeg(e, f.el);
    if (e.target.closest('#mtOk')) { m.n = $('#mtN', f.el).value.trim(); if (!m.n) { $('#mtN', f.el).focus(); return; } m.peso = Math.max(0.1, num($('#mtP', f.el).value) || 1); m.cor = valorSeg(f.el, 'cor') || m.cor; m.ic = valorSeg(f.el, 'ic') || m.ic; await salvarMaterias(o ? R.materias.map(x => x.id === o.id ? m : x) : [...R.materias, { id: 'mt-' + Date.now().toString(36), ...m }]); f.fechar(depois); }
    if (e.target.closest('#mtX')) f.fechar(async () => { if (await confirmar(`Apagar "${o.n}"?`, { ok: 'Apagar', perigo: true, detalhe: 'As horas já registradas continuam, mas sem matéria.' })) { await salvarMaterias(R.materias.filter(x => x.id !== o.id)); depois(); } });
  });
}
