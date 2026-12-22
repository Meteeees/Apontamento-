/* Rotina › Hábitos: semana e grade de cada hábito, detalhe (corrente, força, calendário) e editor. */
import { iso, somaDias, deIso, fmtN, num } from './calc.js';
import { $, esc, ico, toast, toastAcao, folha, ir, escolher, perguntar, bolha, seg, tocarSeg, valorSeg, campoCores, campoIcones, anel, toqueLongo, aoAtualizar } from './ui.js';
import { R, MODOS, CORES, NEUTRA, salvarHabito, salvarHabitos, apagarHabito } from './rotina-estado.js';
import * as K from './rotina-calc.js';
import { tocarHabito, gravarDia, copiaDia, registrarSono } from './telas-rotina.js';

const TODO = { tipo: 'dias', dias: [0, 1, 2, 3, 4, 5, 6] }, UTIL = { tipo: 'dias', dias: [1, 2, 3, 4, 5] };
/** Ideias de hábitos (o que os apps mais usados oferecem prontos). */
export const SUGESTOES = [
  { nome: 'Estudar', ic: 'capelo', cor: '#9887ef', tipo: 'tempo', meta: 60, un: 'min', passo: 15, min: 30, freq: TODO, ess: true, auto: 'estudo' },
  { nome: 'Treinar', ic: 'treino', cor: '#e76624', tipo: 'sim', freq: { tipo: 'periodo', n: 4, p: 7 }, auto: 'treino' },
  { nome: 'Beber água', ic: 'agua', cor: '#338ced', tipo: 'num', meta: 2000, passo: 250, un: 'ml', freq: TODO, auto: 'agua' },
  { nome: 'Dormir 7 horas', ic: 'cama', cor: '#9887ef', tipo: 'num', meta: 7, passo: 1, un: 'h', freq: TODO, auto: 'sono' },
  { nome: 'Acordar na hora', ic: 'sol', cor: '#d28e05', tipo: 'sim', freq: UTIL },
  { nome: 'Ler', ic: 'livro', cor: '#0aac23', tipo: 'num', meta: 10, passo: 5, un: 'pág.', freq: TODO },
  { nome: 'Meditar', ic: 'ar', cor: '#00a888', tipo: 'sim', freq: TODO },
  { nome: 'Sem rede social na cama', ic: 'lua', cor: '#e24d8b', tipo: 'evitar', freq: TODO },
  { nome: 'Celular longe no estudo', ic: 'semcelular', cor: '#eb6263', tipo: 'evitar', freq: TODO },
  { nome: 'Sem açúcar', ic: 'cafe', cor: '#d28e05', tipo: 'evitar', freq: UTIL },
  { nome: 'Arrumar a casa', ic: 'casa', cor: '#00a888', tipo: 'sim', freq: { tipo: 'periodo', n: 2, p: 7 } },
  { nome: 'Pesar', ic: 'balanca', cor: '#338ced', tipo: 'sim', freq: { tipo: 'periodo', n: 1, p: 7 }, auto: 'peso' }
];
const ICONES_H = ['habitos', 'capelo', 'livro', 'lapis', 'redacao', 'treino', 'quimono', 'corpo', 'agua', 'dieta', 'garfo', 'cafe', 'cama', 'sol', 'lua', 'alarme', 'ar', 'coracao', 'balanca', 'celular', 'semcelular', 'camiseta', 'casa', 'planta', 'pata', 'musica', 'jogo', 'cofre', 'carteira', 'bandeira', 'fogo', 'estrela'];
const AUTOS = [['', 'Não, eu marco'], ['treino', 'Treino registrado'], ['estudo', 'Tempo de estudo'], ['agua', 'Água (Dieta)'], ['peso', 'Peso registrado'], ['sono', 'Horas de sono'], ['revisao', 'Revisão da semana'], ['questoes', 'Primeira sessão do dia ser de questões'], ['redacao', 'Sessão de redação no Foco']];

let modoLista = 'semana';

/** Quadradinho de um dia: classe pelo que aconteceu. */
function classeDia(h, d) {
  const s = K.statusHab(h, d), hj = iso();
  if (d > hj) return 'fut';
  if (s.feito) return 'ok';
  if (s.falhou) return 'ruim';
  if (s.pulo) return 'pulo';
  if (d < h.de || !s.ag) return 'nada';
  return s.frac > 0 ? 'meio' : d === hj ? 'hj' : h.freq.tipo === 'dias' ? 'falta' : 'vago';
}
const nomeClasse = { fut: '', ok: 'feito', ruim: 'falhou', pulo: 'pulado', nada: 'não pedido', meio: 'em parte', hj: 'em aberto', falta: 'não feito', vago: 'sem registro' };

export function telaHabitos(main) {
  const desenhar = () => {
    const hs = R.habitos.filter(h => !h.arq), arq = R.habitos.filter(h => h.arq), sem = K.semanaDe(iso()), hj = iso();
    const cartao = h => {
      const c = K.correnteHab(h), s = K.statusHab(h, hj);
      return `<div class="card hc" style="--c:${h.cor}"><a class="hc-c" href="#/rotina/h/${h.id}">${bolha(h.ic, h.cor)}<span><b>${esc(h.nome)}${h.ess ? ` ${ico('estrela', 'ouro pq')}` : ''}</b><small>${esc(K.freqTxt(h))}${s.per ? ` · ${s.per.feitos} de ${s.per.n} ${h.freq.p === 7 ? 'nesta semana' : 'neste período'}` : ''}</small></span>
        <span class="hc-n"><b>${c.n}</b><small>${c.n === 1 ? c.un[0] : c.un[1]}</small></span></a>
        ${modoLista === 'semana' ? `<div class="hc-s">${sem.map(d => { const k = classeDia(h, d); return `<button class="q ${k}" data-h="${h.id}" data-d="${d}" ${d > hj ? 'disabled' : ''} aria-label="${K.DIAS_NOME[K.dow(d)]}: ${nomeClasse[k]}"><small>${K.DIAS_CURTO[K.dow(d)][0]}</small><i>${k === 'ok' ? ico('check') : k === 'ruim' ? ico('x') : k === 'pulo' ? ico('adiar') : ''}</i></button>`; }).join('')}</div>` : grade(h, 18)}</div>`;
    };
    main.innerHTML = `<div class="pag"><header class="topo"><h1>Hábitos</h1><button class="ib" data-a="novo" aria-label="Novo hábito">${ico('mais')}</button></header>
      ${hs.length ? `${seg('modo', [['semana', 'Semana'], ['grade', 'Últimos 4 meses']], modoLista)}
        <div class="lista2">${hs.map(cartao).join('')}</div>
        <button class="btn s" data-a="novo">${ico('mais')} Novo hábito</button>
        ${hs.length > 1 ? `<button class="btn s" data-a="ordem">${ico('trocar')} Mudar a ordem</button>` : ''}
        <div class="card dica">${ico('info')}<p>Toque no dia para marcar. Segure para ver mais opções: pular, falhou, valor. Pular não quebra a corrente.</p></div>`
      : `<div class="card vazio-card">${ico('habitos')}<b>Nenhum hábito ainda</b><p class="mut peq">Comece com dois ou três. Depois você aumenta.</p><button class="btn p" data-a="novo">${ico('mais')} Criar hábito</button></div>`}
      ${arq.length ? `<details class="mais-op"><summary>Arquivados (${arq.length})</summary>${arq.map(h => `<a class="item" href="#/rotina/h/${h.id}">${ico(h.ic)}<span class="item-t"><b>${esc(h.nome)}</b></span>${ico('seta')}</a>`).join('')}</details>` : ''}</div>`;
  };
  desenhar();
  aoAtualizar(desenhar);
  const longo = toqueLongo(main, '.hc-s [data-h]', el => folhaHabito(R.habitos.find(h => h.id === el.dataset.h), el.dataset.d, desenhar));
  main.onclick = async e => {
    if (longo()) return;
    const s = tocarSeg(e, main);
    if (s) { modoLista = s.v; desenhar(); return; }
    const q = e.target.closest('[data-h]');
    if (q) { const h = R.habitos.find(x => x.id === q.dataset.h); if (h.auto === 'estudo' && q.dataset.d !== iso()) { toast('O estudo vem do Foco e dos blocos marcados.'); return; } if (await tocarHabito(h, q.dataset.d)) desenhar(); return; }
    const a = e.target.closest('[data-a]')?.dataset.a;
    if (a === 'novo') escolherModelo(desenhar);
    if (a === 'ordem') ordenar(desenhar);
  };
}

/** Grade estilo calendário de contribuições: cada coluna é uma semana. */
function grade(h, semanas) {
  const s0 = somaDias(K.segunda(iso()), -(semanas - 1) * 7);
  return `<div class="hg" style="grid-template-columns:repeat(${semanas},1fr)" role="img" aria-label="Últimas ${semanas} semanas de ${esc(h.nome)}">${Array.from({ length: semanas }, (_, i) => `<div>${K.semanaDe(somaDias(s0, i * 7)).map(d => `<i class="${classeDia(h, d)}"></i>`).join('')}</div>`).join('')}</div>`;
}

function escolherModelo(depois) {
  const usados = new Set(R.habitos.map(h => h.nome));
  const f = folha(`<h3 class="ft">Novo hábito</h3><button class="btn p" data-i="-1">${ico('mais')} Criar do zero</button><h4>Ou comece por um modelo</h4><div class="menu">${SUGESTOES.map((h, i) => usados.has(h.nome) ? '' : `<button data-i="${i}">${bolha(h.ic, h.cor, 'p')}<span class="menu-t"><b>${esc(h.nome)}</b><small>${esc(K.freqTxt(h))}</small></span></button>`).join('')}</div>`, { classe: 'alta' });
  f.el.addEventListener('click', e => { const b = e.target.closest('[data-i]'); if (b) f.fechar(() => editarHabito(null, depois, +b.dataset.i >= 0 ? structuredClone(SUGESTOES[+b.dataset.i]) : null)); });
}

function ordenar(depois) {
  const l = R.habitos.filter(h => !h.arq);
  const f = folha('<h3 class="ft">Ordem dos hábitos</h3><div id="orL"></div><button class="btn p" data-fechar>Pronto</button>', { aoFechar: depois });
  const pinta = () => { $('#orL', f.el).innerHTML = l.map((h, i) => `<div class="item">${bolha(h.ic, h.cor, 'p')}<span class="item-t"><b>${esc(h.nome)}</b></span><button class="ib s" data-i="${i}" data-n="-1" ${i ? '' : 'disabled'} aria-label="Subir ${esc(h.nome)}">${ico('sobe')}</button><button class="ib s" data-i="${i}" data-n="1" ${i < l.length - 1 ? '' : 'disabled'} aria-label="Descer ${esc(h.nome)}">${ico('desce')}</button></div>`).join(''); };
  pinta();
  f.el.addEventListener('click', async e => { const b = e.target.closest('[data-n]'); if (!b) return; const i = +b.dataset.i, j = i + +b.dataset.n; [l[i], l[j]] = [l[j], l[i]]; l.forEach((h, k) => { h.ordem = k; }); pinta(); await salvarHabitos(l); });
}

// ---------------- um dia do hábito ----------------
export function folhaHabito(h, data, depois) {
  if (!h) return;
  const s = K.statusHab(h, data), c = K.correnteHab(h), fut = data > iso(), d = deIso(data);
  const quanto = h.tipo === 'num' || h.tipo === 'tempo';
  const f = folha(`<div class="ag-l" style="--c:${h.cor}">${bolha(h.ic, h.cor, 'g')}<span><b class="ft">${esc(h.nome)}</b><small>${K.DIAS_NOME[d.getDay()]}, ${d.getDate()} · corrente: ${c.n} ${c.n === 1 ? c.un[0] : c.un[1]}</small></span></div>
    ${h.nota ? `<p class="nota-b">${esc(h.nota)}</p>` : ''}
    ${fut ? '<p class="mut">Esse dia ainda não chegou.</p>' : `<div class="menu">
      ${h.auto === 'estudo' ? `<button data-m="foco">${ico('foco')} Abrir o Foco</button>` : h.auto === 'sono' ? `<button data-m="sono">${ico('lua')} Registrar o sono</button>` : quanto ? `<button data-m="valor">${ico('lapis')}<span class="menu-t"><b>Digitar o valor</b><small>agora: ${fmtN(Math.max(0, s.v), 1)} de ${fmtN(s.meta, 1)} ${esc(h.un || '')}</small></span></button>` : ''}
      ${h.auto === 'estudo' ? '' : s.feito ? `<button data-m="zerar">${ico('x')} Desmarcar</button>` : `<button data-m="feito">${ico('check')} ${h.tipo === 'evitar' ? 'Consegui' : 'Feito'}</button>`}
      ${s.falhou ? `<button data-m="zerar">${ico('trocar')} Tirar a falha</button>` : `<button data-m="falhou">${ico('x')} ${h.tipo === 'evitar' ? 'Caí nesse dia' : 'Não fiz'}</button>`}
      <button data-m="pular">${ico('adiar')}<span class="menu-t"><b>${s.pulo ? 'Não pular mais' : 'Pular este dia'}</b><small>${s.pulo ? '' : 'Não conta como falha.'}</small></span></button></div>`}
    <a class="btn s" href="#/rotina/h/${h.id}">${ico('progresso')} Ver histórico</a>`);
  f.el.addEventListener('click', async e => {
    const m = e.target.closest('[data-m]')?.dataset.m;
    if (!m) return;
    if (m === 'foco') { ir('#/rotina/foco'); return; }
    if (m === 'sono') { f.fechar(() => registrarSono(data, depois)); return; }
    if (m === 'valor') { f.fechar(async () => { const v = await perguntar(h.nome, { valor: s.v > 0 ? fmtN(s.v, 2) : '', modo: 'decimal', ph: `Meta: ${fmtN(s.meta, 1)} ${h.un || ''}` }); if (v === null) return; const x = copiaDia(data); x.h[h.id] = Math.max(0, num(v) || 0); delete x.p[h.id]; await gravarDia(x); depois(); }); return; }
    const x = copiaDia(data);
    if (m === 'pular') { if (s.pulo) delete x.p[h.id]; else x.p[h.id] = 1; }
    else { delete x.p[h.id]; x.h[h.id] = m === 'falhou' ? -1 : m === 'zerar' ? 0 : quanto ? s.meta : 1; }
    await gravarDia(x);
    if (m === 'zerar' && K.statusHab(h, data).feito) toast('Continua marcado porque o app contou sozinho.');
    f.fechar(depois);
  });
}

// ---------------- detalhe ----------------
export function telaHabito(main, id) {
  let mes = iso().slice(0, 7);
  const desenhar = () => {
    const h = R.habitos.find(x => x.id === id);
    if (!h) { ir('#/rotina/habitos', true); return; }
    const c = K.correnteHab(h), forca = K.forcaHab(h), hj = iso(), [a, m] = mes.split('-').map(Number), ult = new Date(a, m, 0).getDate(), vazios = (new Date(a, m - 1, 1).getDay() + 6) % 7;
    const texto = forca >= 0.8 ? 'firme' : forca >= 0.5 ? 'pegando' : forca >= 0.2 ? 'crescendo' : 'começando';
    main.innerHTML = `<div class="pag" style="--acc:${h.cor}"><header class="topo"><button class="ib" data-a="voltar" aria-label="Voltar">${ico('voltar')}</button><h1 class="h-ex">${esc(h.nome)}</h1><button class="ib" data-a="editar" aria-label="Editar">${ico('lapis')}</button></header>
      <div class="card resumo-h">${anel(forca, { tam: 104, esp: 10, cor: h.cor, html: `<b>${Math.round(forca * 100)}%</b><small>força</small>` })}
        <div class="rel-nums"><div><b>${c.n}</b><small>corrente (${c.un[1]})</small></div><div><b>${c.melhor}</b><small>melhor corrente</small></div><div><b>${c.taxa == null ? '–' : Math.round(c.taxa * 100) + '%'}</b><small>${h.freq.tipo === 'periodo' ? 'últimos períodos' : 'últimas 30 vezes'}</small></div><div><b>${c.total}</b><small>${h.freq.tipo === 'periodo' ? 'períodos cumpridos' : 'vezes no total'}</small></div></div></div>
      <p class="mut peq">Hábito ${texto}. A força sobe a cada vez feita e cai pouco em uma falha isolada: vale mais a constância do que a perfeição.</p>
      <div class="card"><div class="cab"><button class="ib s" data-a="mes" data-n="-1" aria-label="Mês anterior">${ico('voltar')}</button><h3>${new Date(a, m - 1, 1).toLocaleDateString('pt-BR', { month: 'long', year: 'numeric' })}</h3><button class="ib s" data-a="mes" data-n="1" ${mes >= hj.slice(0, 7) ? 'disabled' : ''} aria-label="Próximo mês">${ico('seta')}</button></div>
        <div class="mesh">${['S', 'T', 'Q', 'Q', 'S', 'S', 'D'].map(x => `<small>${x}</small>`).join('')}${'<span></span>'.repeat(vazios)}${Array.from({ length: ult }, (_, i) => { const d = `${mes}-${String(i + 1).padStart(2, '0')}`, k = classeDia(h, d); return `<button class="q ${k} ${d === hj ? 'hoje' : ''}" data-d="${d}" ${d > hj ? 'disabled' : ''} aria-label="dia ${i + 1}: ${nomeClasse[k]}"><i>${i + 1}</i></button>`; }).join('')}</div></div>
      <div class="card"><h3>Últimos 6 meses</h3>${grade(h, 26)}<div class="leg"><span><i style="--c:${h.cor}"></i>feito</span><span><i style="--c:var(--bad)"></i>falhou</span><span><i style="--c:var(--card3)"></i>não feito</span></div></div>
      <div class="card"><h3>Como funciona</h3><p class="mut peq">${esc(K.freqTxt(h))}${h.ess ? ' · essencial para o X do dia' : ''}${h.auto ? ` · marca sozinho: ${AUTOS.find(x => x[0] === h.auto)?.[1].toLowerCase()}` : ''}. Desde ${deIso(h.de).toLocaleDateString('pt-BR')}.</p></div>
      <button class="btn s" data-a="arquivar">${ico('cofre')} ${h.arq ? 'Voltar a usar' : 'Arquivar (guarda o histórico)'}</button></div>`;
  };
  desenhar();
  aoAtualizar(desenhar);
  main.onclick = async e => {
    const q = e.target.closest('[data-d]'), h = R.habitos.find(x => x.id === id);
    if (q) { folhaHabito(h, q.dataset.d, desenhar); return; }
    const b = e.target.closest('[data-a]');
    if (!b) return;
    if (b.dataset.a === 'voltar') { if (history.length > 1) history.back(); else ir('#/rotina/habitos', true); }
    if (b.dataset.a === 'mes') { const [a, m] = mes.split('-').map(Number), d = new Date(a, m - 1 + +b.dataset.n, 1); mes = iso(d).slice(0, 7); desenhar(); }
    if (b.dataset.a === 'editar') editarHabito(h, desenhar);
    if (b.dataset.a === 'arquivar') { h.arq = !h.arq; await salvarHabito(h); toast(h.arq ? 'Hábito arquivado.' : 'De volta à lista.'); desenhar(); }
  };
}

// ---------------- editor ----------------
export function editarHabito(o, depois, modelo) {
  const novo = !o, h = novo ? { nome: '', ic: 'habitos', cor: CORES[R.habitos.length % CORES.length], tipo: 'sim', freq: structuredClone(TODO), de: iso(), ordem: R.habitos.length, ...(modelo || {}) } : structuredClone(o);
  const f = folha('', { classe: 'alta' }), corpo = document.createElement('div');
  f.el.append(corpo);
  const v = s => $(s, corpo);
  const ler = () => {
    h.nome = v('#hN').value.trim(); h.ess = v('#hE').checked; h.auto = v('#hA').value || null; h.nota = v('#hO').value.trim();
    if (v('#hM')) { h.meta = Math.max(0, num(v('#hM').value) || 0); h.un = h.tipo === 'tempo' ? 'min' : v('#hU').value.trim(); h.passo = Math.max(0.1, num(v('#hP').value) || 1); }
    if (v('#hMin')) h.min = Math.max(0, num(v('#hMin').value) || 0);
    const fq = valorSeg(corpo, 'fq');
    if (fq === 'dias' && v('#hD')) h.freq = { tipo: 'dias', dias: [...corpo.querySelectorAll('#hD .on')].map(x => +x.dataset.d) };
    if (fq === 'semana' && v('#hS')) h.freq = { tipo: 'periodo', n: Math.max(1, Math.min(7, Math.round(num(v('#hS').value)) || 1)), p: 7 };
    if (fq === 'cada' && v('#hC')) h.freq = { tipo: 'periodo', n: 1, p: Math.max(2, Math.min(365, Math.round(num(v('#hC').value)) || 15)), ref: h.freq.ref };
    const ms = [...corpo.querySelectorAll('#hModos .on')].map(x => x.dataset.m);
    h.modos = ms.length >= MODOS.length - 1 || !ms.length ? null : ms;
    h.cor = valorSeg(corpo, 'cor') || h.cor; h.ic = valorSeg(corpo, 'ic') || h.ic;
  };
  const pinta = () => {
    const fq = h.freq.tipo === 'dias' ? 'dias' : h.freq.p === 7 ? 'semana' : 'cada';
    corpo.innerHTML = `<h3 class="ft">${novo ? 'Novo hábito' : 'Editar hábito'}</h3>
      <label class="campo"><span>Nome</span><input id="hN" maxlength="50" value="${esc(h.nome)}" placeholder="Ex.: Ler antes de dormir"></label>
      ${seg('tipo', [['sim', 'Feito ou não'], ['num', 'Quantidade'], ['tempo', 'Tempo'], ['evitar', 'Evitar']], h.tipo)}
      <p class="mut peq">${{ sim: 'Marca uma vez e pronto.', num: 'Soma até bater a meta (páginas, copos, ml).', tempo: 'Soma minutos até a meta.', evitar: 'Para largar algo: marque os dias em que conseguiu e os dias em que caiu.' }[h.tipo]}</p>
      ${h.tipo === 'num' || h.tipo === 'tempo' ? `<div class="lin3"><label class="campo"><span>${h.tipo === 'tempo' ? 'Meta (min)' : 'Meta do dia'}</span><input id="hM" inputmode="decimal" value="${h.meta ? fmtN(h.meta, 2).replace(/\./g, '') : ''}" placeholder="${h.auto === 'estudo' ? 'pelo plano' : ''}"></label><label class="campo"><span>Unidade</span><input id="hU" maxlength="8" value="${esc(h.tipo === 'tempo' ? 'min' : h.un || '')}" ${h.tipo === 'tempo' ? 'disabled' : ''}></label><label class="campo"><span>A cada toque</span><input id="hP" inputmode="decimal" value="${fmtN(h.passo || 1, 2).replace(/\./g, '')}"></label></div>` : ''}
      ${h.auto === 'estudo' ? '<p class="mut peq">Meta vazia: vale o tempo de estudo planejado nos blocos de cada dia.</p>' : ''}
      <h4>Quando</h4>${seg('fq', [['dias', 'Dias certos'], ['semana', 'X por semana'], ['cada', 'A cada X dias']], fq)}
      ${fq === 'dias' ? `<div class="dias7" id="hD">${[1, 2, 3, 4, 5, 6, 0].map(d => `<button type="button" data-d="${d}" class="${h.freq.dias.includes(d) ? 'on' : ''}">${K.DIAS_CURTO[d]}</button>`).join('')}</div>` : fq === 'semana' ? `<label class="campo"><span>Vezes por semana</span><input id="hS" inputmode="numeric" value="${h.freq.n}"></label>` : `<label class="campo"><span>Uma vez a cada quantos dias</span><input id="hC" inputmode="numeric" value="${h.freq.p === 7 ? 15 : h.freq.p}"></label>`}
      <label class="tog"><input type="checkbox" id="hE" ${h.ess ? 'checked' : ''}><span>Essencial: sem ele o dia não ganha X</span></label>
      <label class="campo"><span>Marcar sozinho com</span><select id="hA">${AUTOS.map(([k, n]) => `<option value="${k}" ${(h.auto || '') === k ? 'selected' : ''}>${n}</option>`).join('')}</select></label>
      <details class="mais-op"><summary>Mais opções</summary>
        <div class="campo"><span>Pedido em quais tipos de dia</span><div class="chips" id="hModos">${MODOS.filter(m => m.id !== 'folga').map(m => `<button type="button" class="chip ${!h.modos || h.modos.includes(m.id) ? 'on' : ''}" data-m="${m.id}">${ico(m.ic, 'pq')} ${m.n}</button>`).join('')}</div></div>
        ${h.tipo === 'num' || h.tipo === 'tempo' ? `<label class="campo"><span>Mínimo no dia pauleira (só para não zerar)</span><input id="hMin" inputmode="decimal" value="${h.min || ''}"></label>` : ''}
        <label class="campo"><span>Por que isso importa (aparece ao segurar)</span><input id="hO" maxlength="160" value="${esc(h.nota || '')}"></label></details>
      <h4>Aparência</h4>${campoCores([...CORES, NEUTRA], h.cor)}${campoIcones(ICONES_H, h.ic)}
      <div class="pe-fixo lin2">${novo ? '<button class="btn s" data-fechar>Cancelar</button>' : `<button class="btn perigo-s" data-x="apagar">${ico('lixo')} Apagar</button>`}<button class="btn p" data-x="ok">Salvar</button></div>`;
  };
  pinta();
  corpo.onchange = e => { if (e.target.id === 'hA') { ler(); if (h.auto === 'estudo') { h.tipo = 'tempo'; h.passo ||= 15; } if (h.auto === 'treino' || h.auto === 'peso' || h.auto === 'revisao') h.tipo = 'sim'; if (h.auto === 'agua') { h.tipo = 'num'; h.un = 'ml'; h.passo = 250; h.meta ||= 2000; } if (h.auto === 'sono') { h.tipo = 'num'; h.un = 'h'; h.meta ||= 7; } pinta(); } };
  corpo.onclick = async e => {
    const c = e.target.closest('#hD button, #hModos .chip');
    if (c) { c.classList.toggle('on'); return; }
    const s = tocarSeg(e, corpo);
    if (s?.nome === 'tipo') { ler(); h.tipo = s.v; if (h.tipo === 'tempo') { h.meta ||= 30; h.passo = 15; h.un = 'min'; } pinta(); return; }
    if (s?.nome === 'fq') { ler(); h.freq = s.v === 'dias' ? structuredClone(TODO) : s.v === 'semana' ? { tipo: 'periodo', n: 3, p: 7 } : { tipo: 'periodo', n: 1, p: 15 }; pinta(); return; }
    const x = e.target.closest('[data-x]')?.dataset.x;
    if (x === 'ok') {
      ler();
      if (!h.nome) { v('#hN').focus(); toast('Dê um nome ao hábito.'); return; }
      if (h.freq.tipo === 'dias' && !h.freq.dias.length) { toast('Escolha pelo menos um dia.'); return; }
      await salvarHabito(h); f.fechar(depois);
    }
    if (x === 'apagar') f.fechar(async () => {
      const r = await escolher(`Apagar "${o.nome}"?`, [{ id: 'arq', n: 'Arquivar', ic: 'cofre', d: 'Sai da lista, mas o histórico fica.' }, { id: 'apagar', n: 'Apagar de vez', ic: 'lixo', d: 'Some com o histórico deste hábito.', perigo: true }]);
      if (r === 'arq') { o.arq = true; await salvarHabito(o); depois(); }
      if (r === 'apagar') { const copia = structuredClone(o); await apagarHabito(o.id); depois(); toastAcao('Hábito apagado.', 'Desfazer', async () => { await salvarHabito(copia); depois(); }); }
    });
  };
}
