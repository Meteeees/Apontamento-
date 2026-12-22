/* Rotina › Hoje: semana com o X, o que é agora, hábitos, linha do tempo, pendências, sono e replanejamento. */
import { S } from './estado.js';
import { DIAS } from './exercicios.js';
import * as C from './calc.js';
import { iso, somaDias, deIso } from './calc.js';
import { $, esc, ico, toast, toastAcao, folha, ir, escolher, perguntar, bolha, marcaX, seg, fichas, tocarSeg, valorSeg, campoCores, campoIcones, toqueLongo, parametros, temFolha, avisarMenus, aoAtualizar } from './ui.js';
import { cartaoFrase } from './telas-mensagens.js';
import { R, MODOS, CATS, CORES, NEUTRA, temRotina, diaR, matDe, salvarDiaR, salvarBloco, apagarBloco, salvarTarefa, apagarTarefa, salvarHabitos, passarMarcas } from './rotina-estado.js';
import * as K from './rotina-calc.js';
import { contasDoMes, reais } from './fin-calc.js';
import { SUGESTOES, editarHabito, folhaHabito } from './telas-habitos.js';
import { focoAgora, relogioFoco } from './telas-foco.js';

const { hm, hmInput, deHm, durTxt } = K;
const MES_L = ['janeiro', 'fevereiro', 'março', 'abril', 'maio', 'junho', 'julho', 'agosto', 'setembro', 'outubro', 'novembro', 'dezembro'];
const FEIRA = ['domingo', 'segunda', 'terça', 'quarta', 'quinta', 'sexta', 'sábado'];
const modoN = id => MODOS.find(m => m.id === id) || MODOS[0];
export const diaTxt = data => { const h = iso(); return data === h ? 'Hoje' : data === somaDias(h, 1) ? 'Amanhã' : data === somaDias(h, -1) ? 'Ontem' : FEIRA[K.dow(data)][0].toUpperCase() + FEIRA[K.dow(data)].slice(1); };
const dataTxt = data => { const d = deIso(data); return `${FEIRA[d.getDay()]}, ${d.getDate()} de ${MES_L[d.getMonth()]}`; };
export const copiaDia = data => { const d = structuredClone(diaR(data)); d.b ||= {}; d.h ||= {}; d.p ||= {}; return d; };

// ---------------- marcar ----------------
/** Grava o dia e comemora quando ele acaba de ganhar o X. */
export async function gravarDia(d) {
  const antes = K.avaliarDia(d.id).estado;
  await salvarDiaR(d);
  const a = K.avaliarDia(d.id);
  if (a.estado === 'x' && antes !== 'x') {
    navigator.vibrate?.([20, 40, 30]);
    const c = K.correnteDias();
    toast(d.id === iso() ? `Dia cumprido: X no calendário.${c.n > 1 ? ` ${c.n} dias na corrente.` : ''}` : 'X marcado nesse dia.', 3200);
  }
  avisarMenus();
}
export async function marcarBloco(b, data) {
  const h = b.hab && R.habitos.find(x => x.id === b.hab), d = copiaDia(data);
  if (h?.auto === 'revisao') { ir('#/rotina/evolucao?rev=1'); return; }
  if (h && h.auto !== 'estudo') {
    if (K.valorHab(h, data) > 0 && !(d.h[h.id] > 0)) { toast('Já conta sozinho pelo treino registrado.'); return; }
    d.h[h.id] = d.h[h.id] > 0 ? 0 : 1;
  } else if (d.b[b.id]) delete d.b[b.id]; else d.b[b.id] = 1;
  await gravarDia(d);
}
/** Um toque no hábito. Devolve false quando o toque abriu outra tela. */
export async function tocarHabito(h, data) {
  if (data > iso()) { toast('Esse dia ainda não chegou.'); return true; }
  if (h.auto === 'estudo') { ir('#/rotina/foco'); return false; }
  if (h.auto === 'revisao') { ir('#/rotina/evolucao?rev=1'); return false; }
  const d = copiaDia(data), s = K.statusHab(h, data), v = d.h[h.id];
  if (h.auto && s.feito && !(v > 0)) { toast({ treino: 'Já conta sozinho pelo treino registrado.', agua: 'Já conta pela água registrada na Dieta.', peso: 'Já conta pelo peso registrado.', sono: 'Já conta pelo sono registrado.' }[h.auto] || 'Já conta sozinho.'); return true; }
  delete d.p[h.id];
  if (h.tipo === 'num' || h.tipo === 'tempo') d.h[h.id] = s.feito ? 0 : Math.max(0, v || 0) + (h.passo || 1);
  else d.h[h.id] = v ? 0 : 1; // de "caí" (−1) também volta a zero
  await gravarDia(d);
  return true;
}

// ---------------- peças ----------------
function anelDia(data, atual) {
  const a = K.avaliarDia(data), r = 17, c = 2 * Math.PI * r, p = Math.min(1, a.pct), hj = data === iso();
  const nome = { x: 'dia cumprido', falha: 'sem X', aberto: 'em aberto', folga: 'folga', livre: 'nada pedido', fora: '', futuro: '' }[a.estado];
  return `<button class="dt e-${a.estado} ${atual ? 'on' : ''} ${hj ? 'hj' : ''}" data-dia="${data}" aria-label="${esc(dataTxt(data))}${nome ? ', ' + nome : ''}" ${atual ? 'aria-current="date"' : ''}>
    <small>${K.DIAS_CURTO[K.dow(data)]}</small><span><svg viewBox="0 0 40 40" aria-hidden="true"><circle cx="20" cy="20" r="${r}"/>${p > 0.02 && a.estado !== 'x' && a.estado !== 'futuro' ? `<circle class="p" cx="20" cy="20" r="${r}" stroke-dasharray="${(c * p).toFixed(1)} ${c.toFixed(1)}" transform="rotate(-90 20 20)"/>` : ''}</svg><b>${+data.slice(8)}</b>${a.estado === 'x' ? marcaX() : a.estado === 'folga' ? ico('cafe', 'fg') : ''}</span></button>`;
}
/** Cinco semanas para trás e quatro para a frente, uma por página. */
function tira(data) {
  const s0 = K.segunda(data);
  return `<div class="tira" aria-label="Dias">${Array.from({ length: 9 }, (_, i) => `<div class="tira-s">${K.semanaDe(somaDias(s0, (i - 4) * 7)).map(d => anelDia(d, d === data)).join('')}</div>`).join('')}</div>`;
}

function anelHab({ h, s }) {
  const r = 26, c = 2 * Math.PI * r, p = s.feito ? 1 : s.falhou ? 0 : s.frac;
  const passa = s.falhou ? 'x' : s.pulo ? 'adiar' : s.feito ? 'check' : h.ic;
  const sub = s.falhou ? 'falhou' : s.pulo ? 'pulado' : h.freq.tipo === 'periodo' && s.per ? `${s.per.feitos} de ${s.per.n}` : h.tipo === 'tempo' || h.auto === 'estudo' ? `${durCurta(s.v)}/${durCurta(s.meta)}` : h.tipo === 'num' ? `${C.fmtN(Math.max(0, s.v), 1)}/${C.fmtN(s.meta, 1)}${h.un ? ' ' + h.un : ''}` : '';
  return `<button class="hb ${s.feito ? 'ok' : ''} ${s.falhou ? 'ruim' : ''} ${s.pulo ? 'pulo' : ''}" data-hab="${h.id}" style="--c:${h.cor}" aria-pressed="${s.feito}">
    <span class="hb-a"><svg viewBox="0 0 60 60" aria-hidden="true"><circle cx="30" cy="30" r="${r}"/>${p > 0.02 ? `<circle class="p" cx="30" cy="30" r="${r}" stroke-dasharray="${(c * p).toFixed(1)} ${c.toFixed(1)}" transform="rotate(-90 30 30)"/>` : ''}</svg>${ico(passa)}${h.ess ? `<i class="ess" title="Essencial">${ico('estrela')}</i>` : ''}</span>
    <b>${esc(h.nome)}</b>${sub ? `<small>${esc(sub)}</small>` : ''}</button>`;
}
export const durCurta = m => m >= 60 ? `${C.fmtN(m / 60, 1)}h` : `${Math.round(Math.max(0, m))}m`;

/** O treino que o Forja sugere hoje (para o bloco da academia). */
function treinoSugerido() {
  if (!S.perfil) return null;
  if (S.ativo) return { t: 'Continuar', href: '#/treino/ativo', n: S.ativo.nome || 'Treino em andamento' };
  const id = C.sugerirDia(S.perfil.programa, S.treinos, C.recuperacao(S.treinos)).id;
  return { t: 'Montar treino', href: `#/treino/gerar?dia=${id}`, n: DIAS[id].n };
}
const linhaHora = b => b.ini == null ? `sem horário · ${durTxt(b.dur)}` : b.dur ? `${hm(b.ini)} às ${hm(b.ini + b.dur)}` : hm(b.ini);

/** Botões do bloco: foco no estudo, treino na academia, atalho do bloco e o ✓. */
function acoesBloco(b, data, grande) {
  const feito = K.blocoFeito(b, data), out = [], hj = data === iso();
  if (b.cat === 'estudo' && hj && !feito) out.push(`<a class="btn p" href="#/rotina/foco?b=${b.id}">${ico('play')} Iniciar foco</a>`);
  if (b.cat === 'treino' && hj && !feito) { const t = treinoSugerido(); if (t) out.push(`<a class="btn p" href="${t.href}">${ico('treino')} ${esc(t.t)}</a>`); }
  if (b.link && (grande || !out.length)) out.push(`<a class="btn ${out.length ? 's' : 'p'}" href="${esc(b.link.u)}">${ico('seta')} ${esc(b.link.t)}</a>`);
  if (!K.passivo(b) && data <= iso()) out.push(`<button class="btn s" data-a="feito" data-b="${b.id}">${ico(feito ? 'x' : 'check')} ${feito ? 'Desmarcar' : 'Feito'}</button>`);
  return out.length ? `<div class="${out.length === 2 ? 'lin2' : 'pilha'}">${out.join('')}</div>` : '';
}

function cartaoAgora(data) {
  const min = K.agoraMin(), bs = K.blocosDoDia(data);
  if (R.foco) return `<a class="card destaque" href="#/rotina/foco"><div class="rot">${ico('foco')} Foco em andamento</div><h2>${esc(matDe(R.foco.mat)?.n || 'Estudo')}</h2><p class="fc-m"><b class="num" data-foco>${relogioFoco()}</b> <span class="mut">${focoAgora(R.foco).pausado ? 'pausado' : focoAgora(R.foco).fase === 'pausa' ? 'na pausa' : 'correndo'}</span></p></a>`;
  const agora = bs.filter(b => K.fase(b, data, min) === 'agora'), ativo = agora.find(b => !K.passivo(b) && !K.blocoFeito(b, data)) || agora.find(K.passivo);
  const prox = bs.find(b => b.ini != null && b.ini > min && !K.blocoFeito(b, data));
  const solto = bs.find(b => b.ini == null && !K.blocoFeito(b, data));
  const b = ativo || (solto && !prox ? solto : prox);
  if (!b) {
    if (K.avaliarDia(data).estado === 'x') return `<div class="card destaque feito-dia">${marcaX('grande')}<div><h2>Dia cumprido</h2><p class="mut">Mais um X no calendário. Descanse: amanhã tem mais.</p></div></div>`;
    return '';
  }
  const cor = K.corBloco(b), ehAgora = b === ativo, pct = ehAgora && b.dur ? (min - b.ini) / b.dur : 0, falta = b.ini == null ? null : ehAgora ? b.ini + b.dur - min : b.ini - min;
  const t = b.cat === 'treino' ? treinoSugerido() : null;
  return `<section class="card agora" style="--c:${cor}">
    <div class="rot">${ehAgora ? '<i class="pulso"></i> Agora' : b.ini == null ? 'Para fazer hoje' : `A seguir, em ${durTxt(falta)}`}</div>
    <button class="ag-l" data-bloco="${b.id}">${bolha(K.iconeBloco(b), cor, 'g')}<span><b>${esc(b.t)}</b><small>${linhaHora(b)}${ehAgora && b.dur ? ` · faltam ${durTxt(falta)}` : ''}${t ? ` · ${esc(t.n)}` : ''}</small></span></button>
    ${ehAgora && b.dur ? `<div class="barra"><i style="width:${(pct * 100).toFixed(1)}%"></i></div>` : ''}
    ${ehAgora && K.passivo(b) ? '' : acoesBloco(b, data)}
    ${ehAgora && prox ? `<p class="mut peq">Depois: ${esc(prox.t)} às ${hm(prox.ini)}</p>` : ''}
  </section>`;
}

// ---------------- linha do tempo ----------------
function linhaTempo(data) {
  const hj = data === iso(), min = hj ? K.agoraMin() : -1, bs = K.blocosDoDia(data), soltos = bs.filter(b => b.ini == null), com = bs.filter(b => b.ini != null), conf = K.conflitos(com);
  const linha = b => {
    const f = K.fase(b, data, min < 0 ? undefined : min), feito = K.blocoFeito(b, data), pas = K.passivo(b), alt = b.ini == null ? 48 : Math.round(Math.max(48, Math.min(132, 30 + b.dur * 0.5)));
    const pct = f === 'agora' && b.dur ? Math.round((min - b.ini) / b.dur * 100) : 0;
    const mat = b.cat === 'estudo' ? matDe(K.materiaDoBloco(b)) : null;
    const sub = [b.dur ? durTxt(b.dur) : '', mat && mat.n !== b.t ? mat.n : '', b.mudou ? 'mudou só hoje' : '', conf.has(b.id) ? 'bate com outro' : ''].filter(Boolean).join(' · ');
    return `<div class="lt ${f} ${feito ? 'ok' : ''} ${pas ? 'pas' : ''}" style="--c:${K.corBloco(b)};--h:${alt}px;--p:${pct}%">
      <span class="lt-h">${b.ini == null ? '' : hm(b.ini)}</span>
      <span class="lt-p">${ico(K.iconeBloco(b))}</span>
      <button class="lt-t" data-bloco="${b.id}"><b>${esc(b.t)}</b><small class="${conf.has(b.id) ? 'aviso-txt' : ''}">${esc(sub)}</small></button>
      ${pas ? '' : `<button class="lt-ok" data-a="feito" data-b="${b.id}" aria-label="${feito ? 'Desmarcar' : 'Marcar como feito'}: ${esc(b.t)}" aria-pressed="${feito}">${ico('check')}</button>`}</div>`;
  };
  let out = soltos.length ? `<div class="lt-rot">Em qualquer horário</div>${soltos.map(linha).join('')}` : '', fim = null, marcou = false;
  const marca = resto => { marcou = true; return `<div class="lt-agora"><span class="lt-h">${hm(min)}</span><i></i><small>${resto}</small></div>`; };
  for (const b of com) {
    if (fim != null && b.ini > fim) {
      const vao = b.ini - fim, dentro = hj && min >= fim && min < b.ini;
      if (dentro) out += marca(`livre até ${hm(b.ini)}`);
      else if (vao >= 20) out += `<button class="lt-vao" data-a="novo" data-ini="${fim}" data-dur="${Math.min(vao, 60)}"><span>${durTxt(vao)} ${vao >= 120 ? 'livres' : 'livre'}</span>${ico('mais')}</button>`;
    } else if (fim == null && hj && min < b.ini) out += marca(`começa às ${hm(b.ini)}`);
    out += linha(b);
    fim = Math.max(fim ?? 0, b.ini + b.dur);
  }
  if (hj && !marcou && fim != null && min >= fim) out += marca('fim do plano de hoje');
  return out || `<p class="vazio">Nada marcado neste dia.</p>`;
}

function cartaoSono(data) {
  if (!R.cfg.sonoMeta || data !== iso()) return '';
  const h = K.horasSono(data), meta = R.cfg.sonoMeta, min = K.agoraMin();
  if (h == null) return min >= 180 && min < 960 ? `<button class="card linha-link" data-a="sono">${ico('lua')}<div><b>Como foi a noite?</b><small>Registre a hora de dormir e de acordar</small></div>${ico('seta')}</button>` : '';
  if (h >= meta) return '';
  const corte = K.blocoParaCortar(data);
  return `<div class="card aviso-c">${ico('alerta')}<div><b>Você dormiu ${durTxt(h * 60)}, menos de ${C.fmtN(meta, 1)}h</b><p>${corte ? `Melhor cortar o bloco das ${hm(corte.ini)} (${esc(corte.t)}) e proteger o sono de hoje.` : 'Hoje a prioridade é dormir na hora.'}</p>${corte ? `<button class="btn s mini-b" data-a="cortar" data-b="${corte.id}">${ico('tesoura')} Cortar este bloco</button>` : ''}</div></div>`;
}

function pendencias(data) {
  const ts = K.tarefasDoDia(data), hj = iso();
  return `<div class="card"><div class="cab"><h3>Para resolver</h3><button class="lnk" data-a="tarefa">${ico('mais')} Adicionar</button></div>
    ${ts.map(t => `<div class="tf ${t.feita ? 'ok' : ''}"><button class="tf-c" data-a="tf" data-t="${t.id}" aria-label="${t.feita ? 'Reabrir' : 'Concluir'}: ${esc(t.t)}" aria-pressed="${!!t.feita}">${ico('check')}</button><button class="tf-t" data-a="tfm" data-t="${t.id}"><span>${esc(t.t)}</span>${t.data && !t.feita ? `<small class="${t.data < hj ? 'aviso-txt' : ''}">${t.data < hj ? 'atrasada, era ' : ''}${dataTxt(t.data)}</small>` : ''}${t.nota && !t.feita ? `<small>${esc(t.nota)}</small>` : ''}</button></div>`).join('') || '<p class="mut peq">Nada pendente. Anote aqui o que não pode esquecer.</p>'}</div>`;
}

// ---------------- a tela ----------------
export function telaRotina(main) {
  if (!temRotina() && !R.tarefas.length) return vazia(main);
  let data = /^\d{4}-\d{2}-\d{2}$/.test(parametros().get('d') || '') ? parametros().get('d') : iso(), minuto = K.agoraMin(), fixo = !!parametros().get('d');

  const desenhar = () => {
    const hj = iso(), hoje = data === hj, a = K.avaliarDia(data), modo = modoN(a.modo), c = K.correnteDias(), habs = K.habitosDoDia(data), e = K.estudoDia(data);
    const vence = contasDoMes(data.slice(0, 7)).filter(x => x.t === 'd' && !x.ok && !x.semDia && x.data === data);
    const habsOrd = [...habs].sort((x, y) => (y.h.ess ? 1 : 0) - (x.h.ess ? 1 : 0));
    main.innerHTML = `<div class="pag hoje-r">
      <header class="topo"><div class="topo-t"><div class="mut peq">${esc(dataTxt(data))}</div><h1>${diaTxt(data)}</h1></div>
        <a class="corr ${c.n ? '' : 'zero'}" href="#/rotina/evolucao" aria-label="Corrente de ${c.n} ${c.n === 1 ? 'dia' : 'dias'}">${marcaX()}<b>${c.n}</b></a>
        <a class="ib" href="#/rotina/ajustes" aria-label="Ajustes da rotina">${ico('ajustes')}</a></header>
      ${tira(data)}
      <div class="duas"><div class="meia">
      ${hoje ? cartaoFrase(c.risco) : ''}
      ${hoje ? cartaoAgora(data) : ''}
      ${vence.map(x => `<a class="card linha-link" href="#/financas">${ico('carteira')}<div><b>Vence ${hoje ? 'hoje' : 'neste dia'}: ${esc(x.d)}</b><small>${reais(x.v)}</small></div>${ico('seta')}</a>`).join('')}
      ${cartaoSono(data)}
      <section><div class="cab fora"><h3>Hábitos</h3><span class="mut peq">${a.total ? `${a.feitos} de ${a.total}` : ''}</span></div>
        ${habs.length ? `<div class="hbs">${habsOrd.map(anelHab).join('')}</div>` : `<div class="card"><p class="mut peq">${R.habitos.length ? 'Nenhum hábito pedido neste dia.' : 'Crie hábitos para marcar aqui todo dia.'}</p>${R.habitos.length ? '' : `<button class="btn s" data-a="habito">${ico('mais')} Criar hábito</button>`}</div>`}</section>
      </div><div class="meia"><section class="card lts"><div class="cab"><h3>${e.plano ? `${durTxt(e.plano)} de estudo` : 'Seu dia'}</h3><button class="chip" data-a="modo">${ico(modo.ic, 'pq')} ${esc(modo.n)} ${ico('seta', 'pq baixo')}</button></div>
        ${linhaTempo(data)}
        <div class="lt-pe">${data >= hj ? `<button class="btn s mini-b" data-a="replanejar">${ico('adiar')} Atrasei</button>` : ''}<button class="btn s mini-b" data-a="novo">${ico('mais')} Bloco</button></div></section>
      ${pendencias(data)}
      ${hoje ? amanha() : `<button class="btn s" data-a="hoje">${ico('sol')} Voltar para hoje</button>`}
      </div></div></div>`;
    const t = $('.tira', main);
    t.scrollLeft = t.clientWidth * 4;
  };
  const amanha = () => {
    const d = somaDias(iso(), 1), bs = K.blocosDoDia(d).filter(b => !K.passivo(b)), p = bs.find(b => b.ini != null), e = K.estudoDia(d), m = modoN(K.modoDe(d));
    return bs.length ? `<button class="card linha-link" data-dia="${d}">${ico(m.ic)}<div><b>Amanhã${p ? ` começa às ${hm(p.ini)}` : ''}</b><small>${m.id === 'normal' ? '' : m.n + ' · '}${e.plano ? `${durTxt(e.plano)} de estudo` : `${bs.length} ${bs.length > 1 ? 'blocos' : 'bloco'}`}</small></div>${ico('seta')}</button>` : '';
  };
  desenhar();
  aoAtualizar(() => temRotina() || R.tarefas.length ? desenhar() : false);

  const acha = id => K.blocosDoDia(data).find(b => b.id === id) || R.blocos.find(b => b.id === id);
  const longo = toqueLongo(main, '[data-hab]', el => folhaHabito(R.habitos.find(h => h.id === el.dataset.hab), data, desenhar));
  main.onclick = async e => {
    if (longo()) return;
    const el = e.target.closest('[data-a],[data-dia],[data-hab],[data-bloco]');
    if (!el) return;
    const D = el.dataset;
    if (D.dia) { data = D.dia; fixo = data !== iso(); desenhar(); scrollTo({ top: 0, behavior: 'smooth' }); return; }
    if (D.hab) { if (await tocarHabito(R.habitos.find(h => h.id === D.hab), data)) desenhar(); return; }
    if (D.bloco) { folhaBloco(acha(D.bloco), data, desenhar); return; }
    const b = D.b && acha(D.b);
    if (D.a === 'feito') { if (data > iso()) { toast('Esse dia ainda não chegou.'); return; } await marcarBloco(b, data); desenhar(); }
    if (D.a === 'hoje') { data = iso(); fixo = false; desenhar(); scrollTo(0, 0); }
    if (D.a === 'modo') mudarModo(data, desenhar);
    if (D.a === 'novo') editarBloco(null, data, { ini: D.ini ? +D.ini : null, dur: D.dur ? +D.dur : 60, depois: desenhar });
    if (D.a === 'habito') editarHabito(null, desenhar);
    if (D.a === 'replanejar') replanejar(data, desenhar);
    if (D.a === 'sono') registrarSono(data, desenhar);
    if (D.a === 'cortar') tirarDoDia(b, data, desenhar);
    if (D.a === 'tarefa') editarTarefa(null, data, desenhar);
    if (D.a === 'tf') { const t = R.tarefas.find(x => x.id === D.t); t.feita = t.feita ? null : Date.now(); await salvarTarefa(t); desenhar(); }
    if (D.a === 'tfm') editarTarefa(R.tarefas.find(x => x.id === D.t), data, desenhar);
  };
  // acompanha o relógio enquanto a tela está aberta
  const tique = () => { const m = K.agoraMin(); if (m === minuto || document.hidden || temFolha()) return; minuto = m; if (!fixo) data = iso(); if (data === iso()) { const y = scrollY; desenhar(); scrollTo(0, y); } };
  const relogio = setInterval(tique, 5000);
  document.addEventListener('visibilitychange', tique);
  return () => { clearInterval(relogio); document.removeEventListener('visibilitychange', tique); };
}

function vazia(main) {
  main.innerHTML = `<div class="pag"><header class="topo"><h1>Rotina</h1></header>
    <div class="card destaque"><div class="rot">${ico('habitos')} Comece por aqui</div><h2>Hábitos, horários e foco no mesmo lugar</h2>
      <p class="mut">Marque o X do dia, veja o que vem agora e acompanhe o estudo. Tudo fica só neste aparelho.</p>
      <a class="btn p" href="#/plano">${ico('subir')} Usar um plano pronto</a></div>
    <div class="card"><h3>Escolha alguns hábitos</h3><p class="mut peq">Dá para mudar tudo depois.</p>
      <div class="chips sel" id="sug">${SUGESTOES.map((h, i) => `<button type="button" class="chip" data-i="${i}" aria-pressed="false">${ico(h.ic, 'pq')} ${esc(h.nome)}</button>`).join('')}</div>
      <button class="btn p mt" data-a="comecar" disabled>${ico('check')} Começar</button></div>
    <button class="btn s" data-a="bloco">${ico('mais')} Criar o primeiro bloco de horário</button></div>`;
  main.onclick = async e => {
    const c = e.target.closest('#sug .chip');
    if (c) { c.classList.toggle('on'); c.setAttribute('aria-pressed', c.classList.contains('on')); $('[data-a=comecar]', main).disabled = !$('#sug .on', main); return; }
    const a = e.target.closest('[data-a]')?.dataset.a;
    if (a === 'bloco') editarBloco(null, iso(), { ini: 480, dur: 60, depois: () => telaRotina(main) });
    if (a === 'comecar') {
      const { salvarCfg } = await import('./rotina-estado.js');
      const lista = [...main.querySelectorAll('#sug .on')].map((x, i) => ({ ...structuredClone(SUGESTOES[+x.dataset.i]), id: 'h-' + Date.now().toString(36) + i, de: iso(), ordem: i }));
      await salvarHabitos(lista); await salvarCfg({ inicio: iso() });
      ir('#/rotina', true); telaRotina(main);
    }
  };
}

// ---------------- tipo de dia, replanejar e sono ----------------
export async function mudarModo(data, depois) {
  const m = await escolher(`Como é ${diaTxt(data).toLowerCase()}?`, MODOS.map(x => ({ id: x.id, n: x.n, ic: x.ic, d: x.d })), { valor: K.modoDe(data) });
  if (!m) return;
  const d = copiaDia(data);
  if (m === (R.cfg.modoSemana?.[K.dow(data)] || 'normal')) delete d.modo; else d.modo = m;
  await gravarDia(d);
  depois();
}

/** Muda só um dia de um bloco que se repete (ou o próprio bloco, se for de um dia só). */
async function mudarNoDia(b, data, p) {
  const o = R.blocos.find(x => x.id === b.id);
  if (!K.repete(o)) { await salvarBloco({ ...o, ...p }); return; }
  o.exc = { ...o.exc, [data]: { ...(o.exc?.[data] || {}), ...p } };
  await salvarBloco(o);
}
async function tirarDoDia(b, data, depois) {
  const o = R.blocos.find(x => x.id === b.id), copia = structuredClone(o);
  if (K.repete(o)) { o.exc = { ...o.exc, [data]: 0 }; await salvarBloco(o); } else await apagarBloco(o.id);
  depois();
  toastAcao(`${b.t} saiu ${data === iso() ? 'de hoje' : 'deste dia'}.`, 'Desfazer', async () => { await salvarBloco(copia); depois(); });
}

/** "Atrasei": empurra o que ainda falta do dia, sem mexer no trabalho nem no sono. */
function replanejar(data, depois) {
  const min = data === iso() ? K.agoraMin() : 0;
  const alvo = K.blocosDoDia(data).filter(b => b.ini != null && !K.passivo(b) && b.cat !== 'sono' && !K.blocoFeito(b, data) && b.ini + b.dur > min);
  if (!alvo.length) { toast('Não falta nenhum bloco para empurrar.'); return; }
  const sono = K.blocosDoDia(data).find(b => b.cat === 'sono' && b.ini > 720);
  const linhas = n => alvo.map(b => { const i = b.ini + n, passa = sono ? i + b.dur > sono.ini : i + b.dur > 1440; return `<div class="rp"><span style="--c:${K.corBloco(b)}"></span><b>${esc(b.t)}</b><small>${hm(b.ini)} → <strong class="${passa ? 'aviso-txt' : ''}">${hm(i)}</strong></small></div>`; }).join('') + (sono && alvo.some(b => b.ini + n + b.dur > sono.ini) ? `<p class="aviso-txt peq">${ico('alerta', 'pq')} Passa da hora de dormir (${hm(sono.ini)}). Talvez valha tirar um bloco em vez de empurrar.</p>` : '');
  const f = folha(`<h3 class="ft">Atrasei: empurrar o que falta</h3>${seg('n', [[15, '15 min'], [30, '30 min'], [60, '1h'], [120, '2h']], 30)}<div id="rpL">${linhas(30)}</div><p class="mut peq">Muda só ${data === iso() ? 'hoje' : 'este dia'}. Trabalho e sono ficam no lugar.</p><button class="btn p" id="rpOk">${ico('check')} Empurrar</button>`);
  f.el.onclick = async e => {
    if (tocarSeg(e, f.el)) $('#rpL', f.el).innerHTML = linhas(+valorSeg(f.el, 'n'));
    if (e.target.closest('#rpOk')) {
      const n = +valorSeg(f.el, 'n'), antes = structuredClone(R.blocos.filter(b => alvo.some(a => a.id === b.id)));
      for (const b of alvo) await mudarNoDia(b, data, { ini: Math.min(1425, b.ini + n) });
      f.fechar(() => { depois(); toastAcao(`O resto do dia foi empurrado ${durTxt(n)}.`, 'Desfazer', async () => { for (const b of antes) await salvarBloco(b); depois(); }); });
    }
  };
}

export function registrarSono(data, depois) {
  const s = diaR(data).sono, ant = Object.values(R.dias).filter(d => d.sono && d.id < data).sort((a, b) => a.id < b.id ? 1 : -1)[0]?.sono;
  const cama = K.blocosDoDia(somaDias(data, -1)).find(b => b.cat === 'sono' && b.ini > 720), acorda = K.blocosDoDia(data).find(b => b.cat === 'sono' && b.ini != null && b.ini < 720);
  const d0 = s?.d ?? cama?.ini ?? ant?.d ?? 1350, a0 = s?.a ?? acorda?.ini ?? ant?.a ?? 390;
  const conta = () => { const d = deHm($('#snD', f.el).value), a = deHm($('#snA', f.el).value); if (d == null || a == null) return null; return { d, a, h: ((a - d + 1440) % 1440) / 60 }; };
  const f = folha(`<h3 class="ft">Sono de ${data === iso() ? 'hoje' : dataTxt(data)}</h3><div class="lin2"><label class="campo"><span>Dormi às</span><input type="time" id="snD" value="${hmInput(d0)}"></label><label class="campo"><span>Acordei às</span><input type="time" id="snA" value="${hmInput(a0)}"></label></div>
    <p class="centro" id="snT"></p><div class="lin2">${s ? '<button class="btn perigo-s" id="snX">Apagar</button>' : '<button class="btn s" data-fechar>Cancelar</button>'}<button class="btn p" id="snOk">Salvar</button></div>`);
  const mostra = () => { const x = conta(); $('#snT', f.el).innerHTML = x ? `<b class="grande">${durTxt(x.h * 60)}</b><br><span class="mut peq">${x.h >= R.cfg.sonoMeta ? 'dentro da meta' : 'abaixo da meta'} de ${C.fmtN(R.cfg.sonoMeta, 1)}h</span>` : ''; };
  mostra();
  f.el.oninput = mostra;
  f.el.onclick = async e => {
    if (e.target.closest('#snOk')) { const x = conta(); if (!x) return; const d = copiaDia(data); d.sono = { d: x.d, a: x.a }; await gravarDia(d); f.fechar(depois); }
    if (e.target.closest('#snX')) { const d = copiaDia(data); delete d.sono; await gravarDia(d); f.fechar(depois); }
  };
}

function editarTarefa(t, data, depois) {
  const f = folha(`<h3 class="ft">${t ? 'Pendência' : 'Nova pendência'}</h3><label class="campo"><span>O que precisa resolver</span><input id="tfT" maxlength="140" value="${esc(t?.t || '')}" placeholder="Ex.: separar provas antigas"></label>
    <label class="campo"><span>Data (opcional)</span><input type="date" id="tfD" value="${t ? t.data || '' : data > iso() ? data : ''}"></label><label class="campo"><span>Anotação (opcional)</span><input id="tfN" maxlength="200" value="${esc(t?.nota || '')}"></label>
    <div class="lin2">${t ? `<button class="btn perigo-s" id="tfX">${ico('lixo')} Apagar</button>` : '<button class="btn s" data-fechar>Cancelar</button>'}<button class="btn p" id="tfOk">Salvar</button></div>`);
  if (!t) setTimeout(() => $('#tfT', f.el).focus(), 280);
  const ok = async () => { const n = $('#tfT', f.el).value.trim(); if (!n) { $('#tfT', f.el).focus(); return; } await salvarTarefa({ ...(t || {}), t: n, data: $('#tfD', f.el).value || null, nota: $('#tfN', f.el).value.trim() }); f.fechar(depois); };
  f.el.onkeydown = e => { if (e.key === 'Enter') ok(); };
  f.el.onclick = async e => { if (e.target.closest('#tfOk')) ok(); if (e.target.closest('#tfX')) { const c = structuredClone(t); await apagarTarefa(t.id); f.fechar(() => { depois(); toastAcao('Pendência apagada.', 'Desfazer', async () => { await salvarTarefa(c); depois(); }); }); } };
}

// ---------------- bloco: ver e editar ----------------
export function folhaBloco(b, data, depois) {
  if (!b) return;
  const cor = K.corBloco(b), o = R.blocos.find(x => x.id === b.id), d0 = diaR(data), mat = matDe(K.materiaDoBloco(b));
  const marcados = d0.i?.[b.id] || [];
  const f = folha(`<div class="ag-l" style="--c:${cor}">${bolha(K.iconeBloco(b), cor, 'g')}<span><b class="ft">${esc(b.t)}</b><small>${linhaHora(b)}${b.dur && b.ini != null ? ` · ${durTxt(b.dur)}` : ''}${K.repete(o) ? ` · ${K.diasTxt(o.dias)}` : ''}</small></span></div>
    ${b.mat === 'fraca' ? `<p class="mut peq">${mat ? `Hoje a mais fraca é ${esc(mat.n)}, pelo seu percentual de acertos.` : 'A matéria aparece sozinha quando houver pelo menos 10 questões registradas em duas matérias.'}</p>` : mat && mat.n !== b.t ? `<p class="mut peq">${esc(mat.n)}</p>` : ''}
    ${b.nota ? `<p class="nota-b">${esc(b.nota)}</p>` : ''}
    ${(b.itens || []).map((t, i) => `<label class="tf ${marcados[i] ? 'ok' : ''}"><input type="checkbox" data-i="${i}" ${marcados[i] ? 'checked' : ''}><span class="tf-c">${ico('check')}</span><span class="tf-t">${esc(t)}</span></label>`).join('')}
    ${acoesBloco(b, data, true)}
    <div class="menu">${b.ini != null ? `<button data-m="hora">${ico('tempo')} Mudar o horário só ${data === iso() ? 'hoje' : 'neste dia'}</button>` : ''}<button data-m="tirar">${ico('adiar')} Tirar ${data === iso() ? 'de hoje' : 'deste dia'}</button>${b.mudou ? `<button data-m="volta">${ico('trocar')} Voltar ao horário de sempre</button>` : ''}<button data-m="editar">${ico('lapis')} Editar o bloco</button></div>`);
  f.el.onchange = async e => { const i = e.target.dataset?.i; if (i == null) return; const d = copiaDia(data); d.i ||= {}; const l = d.i[b.id] = [...(d.i[b.id] || [])]; l[+i] = e.target.checked ? 1 : 0; e.target.closest('.tf').classList.toggle('ok', e.target.checked); await salvarDiaR(d); };
  f.el.addEventListener('click', async e => {
    if (e.target.closest('[data-a=feito]')) { if (R.habitos.find(h => h.id === b.hab)?.auto === 'revisao') { ir('#/rotina/evolucao?rev=1'); return; } await marcarBloco(b, data); f.fechar(depois); return; }
    const m = e.target.closest('[data-m]')?.dataset.m;
    if (m === 'tirar') f.fechar(() => tirarDoDia(b, data, depois));
    if (m === 'editar') f.fechar(() => editarBloco(o, data, { depois }));
    if (m === 'volta') { const x = { ...o.exc }; delete x[data]; o.exc = x; await salvarBloco(o); f.fechar(depois); }
    if (m === 'hora') f.fechar(() => horaDoDia(b, data, depois));
  });
}
function horaDoDia(b, data, depois) {
  const f = folha(`<h3 class="ft">${esc(b.t)}</h3><div class="lin2"><label class="campo"><span>Começa às</span><input type="time" id="hdI" value="${hmInput(b.ini)}"></label><label class="campo"><span>Duração (min)</span><input id="hdD" inputmode="numeric" value="${b.dur}"></label></div>
    <p class="mut peq">Vale só para ${dataTxt(data)}.</p><button class="btn p" id="hdOk">Salvar</button>`);
  $('#hdOk', f.el).onclick = async () => { const ini = deHm($('#hdI', f.el).value), dur = Math.max(0, Math.min(1440, Math.round(C.num($('#hdD', f.el).value)) || 0)); if (ini == null) return; await mudarNoDia(b, data, { ini, dur }); f.fechar(depois); };
}

const ICONES_B = ['bandeira', 'capelo', 'livro', 'lapis', 'letras', 'calculadora', 'monitor', 'justica', 'treino', 'quimono', 'mala', 'casa', 'carro', 'onibus', 'garfo', 'cafe', 'cama', 'sol', 'lua', 'camiseta', 'coracao', 'musica', 'jogo', 'carrinho', 'planta', 'pata'];

/** Editor de bloco. Em bloco que se repete, pergunta se a mudança vale só neste dia, daqui em diante ou em todos. */
export function editarBloco(o, data, { ini = null, dur = 60, dias = null, depois = () => {} } = {}) {
  const novo = !o, b = novo ? { t: '', cat: 'estudo', ini, dur, de: data, dias, modos: null, mat: null, nota: '' } : { ...structuredClone(o), ...(o.exc?.[data] || {}) };
  let cat = b.cat, aparencia = false;
  const f = folha('', { classe: 'alta' });
  const corpo = document.createElement('div');
  f.el.append(corpo);
  const ler = () => {
    const v = s => $(s, corpo);
    if (!v('#bT')) return;
    b.t = v('#bT').value.trim(); b.ini = v('#bSem').checked ? null : deHm(v('#bI').value) ?? b.ini ?? 480; b.dur = Math.max(0, Math.min(1440, Math.round(C.num(v('#bD').value)) || 0));
    b.nota = v('#bN').value.trim(); b.hab = v('#bH')?.value || null; b.corte = !!v('#bC')?.checked;
    if (v('#bM')) b.mat = v('#bM').value || null;
    b.dias = valorSeg(corpo, 'rep') === '1' ? [...corpo.querySelectorAll('#bDias .on')].map(x => +x.dataset.d) : null;
    const ms = [...corpo.querySelectorAll('#bModos .on')].map(x => x.dataset.m);
    b.modos = ms.length === MODOS.length || !ms.length ? null : ms;
    const de = v('#bDe')?.value; if (de) b.de = de;
    b.ate = v('#bAte')?.value || null;
    if (v('[data-seg=cor]')) { b.cor = valorSeg(corpo, 'cor') || b.cor || null; b.ic = valorSeg(corpo, 'ic') || b.ic || null; }
  };
  const pinta = () => {
    const rep = !!b.dias;
    corpo.innerHTML = `<h3 class="ft">${novo ? 'Novo bloco' : 'Editar bloco'}</h3>
      <label class="campo"><span>Nome</span><input id="bT" maxlength="60" value="${esc(b.t)}" placeholder="${cat === 'estudo' ? 'Ex.: Português' : 'Ex.: ' + CATS[cat].n}"></label>
      ${fichas('cat', Object.entries(CATS).map(([k, c]) => [k, c.n, null, c.ic]), cat, 'rolar')}
      ${cat === 'estudo' ? `<label class="campo"><span>Matéria</span><select id="bM"><option value="">Mista ou sem matéria</option>${R.materias.map(m => `<option value="${m.id}" ${b.mat === m.id ? 'selected' : ''}>${esc(m.n)}</option>`).join('')}${R.materias.length > 1 ? `<option value="fraca" ${b.mat === 'fraca' ? 'selected' : ''}>A mais fraca (o app escolhe)</option>` : ''}</select></label>` : ''}
      <div class="lin2"><label class="campo"><span>Começa às</span><input type="time" id="bI" value="${b.ini == null ? '' : hmInput(b.ini)}" ${b.ini == null ? 'disabled' : ''}></label><label class="campo"><span>Duração (min)</span><input id="bD" inputmode="numeric" value="${b.dur}"></label></div>
      <div class="chips rolar" id="bDur">${[15, 30, 45, 60, 90, 120, 180, 240].map(n => `<button type="button" class="chip ${b.dur === n ? 'on' : ''}" data-dur="${n}">${durTxt(n)}</button>`).join('')}</div>
      <label class="tog"><input type="checkbox" id="bSem" ${b.ini == null ? 'checked' : ''}><span>Sem horário certo (em qualquer hora do dia)</span></label>
      ${seg('rep', [['0', 'Só um dia'], ['1', 'Toda semana']], rep ? '1' : '0')}
      ${rep ? `<div class="dias7" id="bDias">${[1, 2, 3, 4, 5, 6, 0].map(d => `<button type="button" data-d="${d}" class="${b.dias.includes(d) ? 'on' : ''}" aria-pressed="${b.dias.includes(d)}" aria-label="${FEIRA[d]}">${K.DIAS_CURTO[d]}</button>`).join('')}</div>` : ''}
      <div class="lin2"><label class="campo"><span>${rep ? 'A partir de' : 'Dia'}</span><input type="date" id="bDe" value="${b.de}"></label>${rep ? `<label class="campo"><span>Até (opcional)</span><input type="date" id="bAte" value="${b.ate || ''}"></label>` : ''}</div>
      <label class="campo"><span>Anotação</span><textarea id="bN" maxlength="300" rows="2">${esc(b.nota || '')}</textarea></label>
      <details class="mais-op" ${aparencia ? 'open' : ''}><summary>Mais opções</summary>
        <div class="campo"><span>Aparece em quais tipos de dia</span><div class="chips" id="bModos">${MODOS.map(m => `<button type="button" class="chip ${!b.modos || b.modos.includes(m.id) ? 'on' : ''}" data-m="${m.id}">${ico(m.ic, 'pq')} ${m.n}</button>`).join('')}</div></div>
        ${R.habitos.length ? `<label class="campo"><span>Ao marcar, cumpre o hábito</span><select id="bH"><option value="">Nenhum</option>${R.habitos.filter(h => !h.arq).map(h => `<option value="${h.id}" ${b.hab === h.id ? 'selected' : ''}>${esc(h.nome)}</option>`).join('')}</select></label>` : ''}
        ${cat === 'estudo' ? `<label class="tog"><input type="checkbox" id="bC" ${b.corte ? 'checked' : ''}><span>É o primeiro a sair se eu dormir pouco</span></label>` : ''}
        <div class="campo"><span>Cor</span>${campoCores([...CORES, NEUTRA], b.cor)}</div><div class="campo"><span>Ícone</span>${campoIcones(ICONES_B, b.ic)}</div></details>
      <div class="pe-fixo lin2">${novo ? '<button class="btn s" data-fechar>Cancelar</button>' : `<button class="btn perigo-s" data-x="apagar">${ico('lixo')} Apagar</button>`}<button class="btn p" data-x="ok">Salvar</button></div>`;
    corpo.querySelector('details').ontoggle = e => { aparencia = e.target.open; };
  };
  pinta();
  corpo.onchange = e => { if (e.target.id === 'bSem') { ler(); if (b.ini === null && !e.target.checked) b.ini = 480; pinta(); } if (e.target.id === 'bM' && !$('#bT', corpo).value.trim()) $('#bT', corpo).value = matDe(e.target.value)?.n || ''; };
  corpo.onclick = async e => {
    const c = e.target.closest('#bModos .chip, #bDias button');
    if (c) { c.classList.toggle('on'); return; }
    const dd = e.target.closest('[data-dur]');
    if (dd) { $('#bD', corpo).value = dd.dataset.dur; corpo.querySelectorAll('[data-dur]').forEach(x => x.classList.toggle('on', x === dd)); return; }
    const s = tocarSeg(e, corpo);
    if (s?.nome === 'cat') { ler(); cat = b.cat = s.v; if (cat !== 'estudo') { b.mat = null; b.corte = false; } pinta(); return; }
    if (s?.nome === 'rep') { ler(); b.dias = s.v === '1' ? [K.dow(b.de)] : null; pinta(); return; }
    const x = e.target.closest('[data-x]')?.dataset.x;
    if (!x) return;
    if (x === 'ok') {
      ler();
      if (!b.t) b.t = matDe(b.mat)?.n || CATS[cat].n;
      if (b.dias && !b.dias.length) { toast('Escolha pelo menos um dia da semana.'); return; }
      if (novo) { await salvarBloco({ ...b, exc: undefined }); f.fechar(depois); return; }
      const alcance = K.repete(o) ? 'perguntar' : 'todos';
      f.fechar(async () => {
        const q = alcance === 'todos' ? 'todos' : await escolher('Onde vale a mudança?', [{ id: 'so', n: `Só em ${dataTxt(data)}`, ic: 'calendario' }, { id: 'frente', n: 'Deste dia em diante', ic: 'seta', d: 'O que já passou fica como estava.' }, { id: 'todos', n: 'Em todos os dias', ic: 'semana' }]);
        if (!q) return;
        await aplicarMudanca(o, b, data, q);
        depois();
      });
    }
    if (x === 'apagar') f.fechar(() => apagarComAlcance(o, data, depois));
  };
}
/** Grava a edição de um bloco no alcance escolhido: so (este dia), frente (deste dia em diante) ou todos. */
export async function aplicarMudanca(o, b, data, q) {
  if (q === 'so') { const p = {}; for (const k of ['t', 'cat', 'mat', 'ini', 'dur', 'nota', 'cor', 'ic', 'hab', 'corte']) if ((b[k] ?? null) !== (o[k] ?? null)) p[k] = b[k] ?? null; o.exc = { ...o.exc, [data]: Object.keys(p).length ? p : undefined }; if (!o.exc[data]) delete o.exc[data]; await salvarBloco(o); return; }
  const exc = { ...(o.exc || {}) };
  if (q === 'todos') { delete exc[data]; await salvarBloco({ ...b, id: o.id, exc }); return; }
  if (data <= o.de) { delete exc[data]; await salvarBloco({ ...b, id: o.id, exc }); return; }
  const depoisDe = Object.fromEntries(Object.entries(exc).filter(([d]) => d > data)), antes = Object.fromEntries(Object.entries(exc).filter(([d]) => d < data));
  await salvarBloco({ ...o, ate: somaDias(data, -1), exc: antes });
  const novo = await salvarBloco({ ...b, id: null, pai: o.pai || o.id, de: data, exc: depoisDe });
  await passarMarcas(o.id, novo.id, data);
  return novo;
}
async function apagarComAlcance(o, data, depois) {
  const copia = structuredClone(o);
  const q = K.repete(o) ? await escolher(`Apagar "${o.t}"`, [{ id: 'so', n: `Só em ${dataTxt(data)}`, ic: 'calendario' }, { id: 'frente', n: 'Deste dia em diante', ic: 'seta', d: 'O que já passou continua no histórico.' }, { id: 'todos', n: 'Em todos os dias', ic: 'lixo', d: 'Some também do histórico.', perigo: true }]) : 'todos';
  if (!q) return;
  if (q === 'so') { o.exc = { ...o.exc, [data]: 0 }; await salvarBloco(o); }
  else if (q === 'frente' && data > o.de) await salvarBloco({ ...o, ate: somaDias(data, -1) });
  else await apagarBloco(o.id);
  depois();
  toastAcao('Bloco apagado.', 'Desfazer', async () => { await salvarBloco(copia); depois(); });
}
