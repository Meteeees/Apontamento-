/* Finanças: planejar (fixas, limites, metas e futuro), análise do mês e ajustes. */
import { iso, deIso } from './calc.js';
import { $, esc, ico, toast, toastAcao, folha, escolher, confirmar, bolha, seg, fichas, tocarSeg, valorSeg, campoCores, campoIcones, parametros, avisarMenus, aoAtualizar } from './ui.js';
import { linkSinc } from './telas-sincronia.js';
import { ondeFica } from './sincronia.js';
import { CORES } from './rotina-estado.js';
import { F, TIPOS_CONTA, catDe, metaDe, salvarFixo, apagarFixo, salvarMeta, apagarMeta, salvarCat, salvarCenarios, salvarCfgF } from './fin-estado.js';
import * as M from './fin-calc.js';
import { barrasPar, barrasEmp } from './graficos.js';
import { topoMes, toqueTopo, mesAtual, linhaCat, campoValor, ligarValor, lerValor, abrirLancar, editarConta, nomeItem, CORES_SEG } from './telas-financas.js';

const { reais, reaisCurto, mesTxt, somaMes, ymHoje } = M;
const ICONES_F = ['cofre', 'carteira', 'cedula', 'cartao', 'banco', 'casa', 'wifi', 'luz', 'agua', 'celular', 'tablet', 'monitor', 'capelo', 'livro', 'treino', 'quimono', 'coracao', 'carrinho', 'garfo', 'cafe', 'onibus', 'carro', 'aviao', 'sacola', 'camiseta', 'jogo', 'musica', 'presente', 'pata', 'planta', 'chave', 'trocar', 'tempo', 'mala', 'transferir', 'estrela', 'pontos'];
const diaFixo = f => f.du ? `${f.du}º dia útil` : f.dia ? `dia ${f.dia}` : 'sem dia';
const Maiu = s => s[0].toUpperCase() + s.slice(1);

// ======================= PLANEJAR =======================
export function telaPlanejar(main) {
  let vista = parametros().get('v') || 'fixas';
  const telas = { fixas: vFixas, limites: vLimites, metas: vMetas, futuro: vFuturo };
  const desenhar = () => { main.innerHTML = `<div class="pag"><header class="topo"><h1>Planejar</h1><a class="ib" href="#/financas/ajustes" aria-label="Ajustes de finanças">${ico('ajustes')}</a></header>${seg('v', [['fixas', 'Fixas'], ['limites', 'Limites'], ['metas', 'Metas'], ['futuro', 'Futuro']], vista)}${(telas[vista] || vFixas)()}</div>`; };
  desenhar();
  aoAtualizar(desenhar);
  main.onchange = async e => { const c = e.target.closest('[data-cen]'); if (c) { await salvarCenarios(F.cenarios.map(x => x.id === c.dataset.cen ? { ...x, on: c.checked } : x)); desenhar(); } if (e.target.id === 'fuM') { await salvarCfgF({ usarMedia: e.target.checked }); desenhar(); } };
  main.onclick = async e => {
    const s = tocarSeg(e, main);
    if (s) { vista = s.v; history.replaceState(null, '', `#/financas/planejar?v=${vista}`); desenhar(); return; }
    const el = e.target.closest('[data-a]');
    if (!el) return;
    const { a, id } = el.dataset;
    if (a === 'fixo') editarFixo(id ? F.fixos.find(f => f.id === id) : el.dataset.t ? { t: el.dataset.t } : null, desenhar, !id);
    if (a === 'limite') pedirLimite(catDe(id), desenhar);
    if (a === 'novolim') { const c = await escolher('Limite para qual categoria?', F.cats.filter(c => c.t === 'd' && !c.lim && !c.arq).map(c => ({ id: c.id, n: c.n, ic: c.ic, cor: c.cor }))); if (c) pedirLimite(catDe(c), desenhar); }
    if (a === 'meta') { if (id) folhaMeta(metaDe(id), desenhar); else editarMeta(null, desenhar); }
    if (a === 'cen') editarCenario(F.cenarios.find(c => c.id === id), desenhar);
  };
}

function vFixas() {
  const ym = ymHoje(), viva = f => !M.fimDoFixo(f) || M.fimDoFixo(f) >= ym, vivas = F.fixos.filter(viva), fim = F.fixos.filter(f => !viva(f));
  // o mês de referência é o primeiro em que tudo o que é recorrente já começou (hoje ou o próximo)
  const ref = M.previsao(ym, 2).find(m => m.entra || m.fixas) || M.previsao(ym, 1)[0];
  const vMes = f => M.valorNoMes(f, ym > f.de ? ym : f.de);
  const linha = f => { const k = f.n ? M.ocorrencia(f, ym > f.de ? ym : f.de)?.parc : null; return `<button class="item" data-a="fixo" data-id="${f.id}">${bolha(f.ic || (f.t === 'g' ? metaDe(f.para)?.ic : catDe(f.cat)?.ic) || 'pontos', (f.t === 'g' ? metaDe(f.para)?.cor : catDe(f.cat)?.cor) || '#737b8a', 'p')}<span class="item-t"><b>${esc(f.d)}</b><small>${[diaFixo(f), f.freq === 'ano' ? 'uma vez por ano' : '', k ? `${k.faltam === 1 ? 'falta 1 parcela' : `faltam ${k.faltam} parcelas`}, até ${mesTxt(M.fimDoFixo(f), { curto: true, ano: true })}` : f.ate ? `até ${mesTxt(f.ate, { curto: true, ano: true })}` : '', f.de > ym ? `começa em ${mesTxt(f.de, { curto: true, ano: true })}` : ''].filter(Boolean).join(' · ')}</small></span><b class="num ${f.t === 'r' ? 'pos' : ''}">${reais(vMes(f))}</b></button>`; };
  const grupo = (t, nome, novo, xs = vivas.filter(f => f.t === t).sort((a, b) => vMes(b) - vMes(a))) => `<section class="card"><div class="cab"><h3>${nome}</h3><button class="lnk" data-a="fixo" data-t="${t}">${ico('mais')} ${novo}</button></div>${xs.map(linha).join('') || `<p class="mut peq">${{ r: 'Salário e outras entradas que se repetem.', d: 'Internet, academia, aluguel, parcelas.', g: 'O que você separa todo mês para uma meta.' }[t]}</p>`}</section>`;
  return `${vivas.length ? `<div class="card destaque hero-f"><div class="rot">Por mês, a partir de ${mesTxt(ref.ym)}</div><b class="valor-g ${ref.base < 0 ? 'neg' : ''}">${reais(ref.entra - ref.fixas - ref.guarda)}</b><p class="mut">livres depois do que é fixo: entram ${reais(ref.entra)}, saem ${reais(ref.fixas)}${ref.guarda ? `, guarda ${reais(ref.guarda)}` : ''}.</p></div>` : ''}
    ${grupo('r', 'Entra todo mês', 'Entrada')}${grupo('d', 'Sai todo mês', 'Conta')}${grupo('g', 'Guardar todo mês', 'Guardar')}
    ${fim.length ? `<details class="mais-op"><summary>Encerradas (${fim.length})</summary>${fim.map(linha).join('')}</details>` : ''}`;
}

function vLimites() {
  const ym = mesAtual(), ls = M.limites(ym), ritmo = M.ritmoMes(ym), tot = ls.reduce((a, l) => a + l.lim, 0), gasto = ls.reduce((a, l) => a + l.v, 0);
  return `${ls.length ? `<div class="card destaque hero-f"><div class="rot">Limites de ${mesTxt(ym)}</div><b class="valor-g">${reais(tot - gasto)}</b><p class="mut">restam de ${reais(tot)}.</p></div>
    <section class="card">${ls.map(l => { const st = l.pct > 1 ? ['alerta', 'passou'] : l.pct > ritmo + 0.15 && ritmo < 1 ? ['info', 'gastando rápido'] : null; return `<button class="mt-l lim" data-a="limite" data-id="${l.cat.id}"><span>${ico(l.cat.ic, 'pq')}${esc(l.cat.n)}</span><small class="num">${reais(l.v)} de ${reais(l.lim)}</small><div class="barra"><i style="width:${Math.min(100, l.pct * 100).toFixed(0)}%;background:${l.cat.cor}"></i>${ritmo > 0 && ritmo < 1 ? `<u style="left:${(ritmo * 100).toFixed(0)}%"></u>` : ''}</div><small class="mut">${l.resta >= 0 ? `restam ${reais(l.resta)}${l.porDia ? `, ${reais(l.porDia)} por dia` : ''}` : `${reais(-l.resta)} acima`}${st ? ` <em class="tag-f ${l.pct > 1 ? 'ruim' : ''}">${ico(st[0], 'pq')}${st[1]}</em>` : ''}</small></button>`; }).join('')}${ritmo > 0 && ritmo < 1 ? '<p class="mut peq">O risco na barra mostra quanto do mês já passou.</p>' : ''}</section>`
    : `<div class="card vazio-card">${ico('planejar')}<b>Nenhum limite ainda</b><p class="mut peq">Escolha um teto para o que mais escapa, como comer fora. O app avisa quando estiver perto.</p></div>`}
    <button class="btn ${ls.length ? 's' : 'p'}" data-a="novolim">${ico('mais')} Limite por categoria</button>`;
}
function pedirLimite(c, depois) {
  const med = [1, 2, 3].map(k => M.porCategoria(somaMes(ymHoje(), -k)).find(x => x.id === c.id)?.v || 0).filter(Boolean), m = med.length ? Math.round(med.reduce((a, b) => a + b, 0) / med.length) : 0;
  const f = folha(`<h3 class="ft">Limite de ${esc(c.n)}</h3>${campoValor('liV', c.lim || 0, 'Por mês')}${m ? `<p class="mut peq centro">Média dos últimos meses: ${reais(m)}</p>` : ''}<div class="lin2">${c.lim ? '<button class="btn perigo-s" data-x="tirar">Tirar limite</button>' : '<button class="btn s" data-fechar>Cancelar</button>'}<button class="btn p" data-x="ok">Salvar</button></div>`);
  ligarValor(f.el); setTimeout(() => $('#liV', f.el).focus(), 280);
  f.el.addEventListener('click', async e => { const x = e.target.closest('[data-x]')?.dataset.x; if (!x) return; await salvarCat({ ...c, lim: x === 'tirar' ? 0 : lerValor(f.el, 'liV') }); f.fechar(depois); });
}

function vMetas() {
  const ms = F.metas.filter(m => !m.arq);
  return `${ms.length > 1 ? `<div class="card destaque hero-f"><div class="rot">Guardado</div><b class="valor-g">${reais(M.totalGuardado())}</b></div>` : ''}
    ${ms.map(m => { const x = M.infoMeta(m); return `<button class="card meta" data-a="meta" data-id="${m.id}"><div class="ag-l">${bolha(m.ic || 'cofre', m.cor)}<span><b>${esc(m.n)}</b><small>${m.alvo ? `${reais(x.saldo)} de ${reais(m.alvo)}` : `${reais(x.saldo)} guardados`}</small></span>${m.alvo ? `<b class="num">${Math.round(x.pct * 100)}%</b>` : ''}</div>${m.alvo ? `<div class="barra"><i style="width:${(x.pct * 100).toFixed(0)}%;background:${m.cor}"></i></div>` : ''}
      <small class="mut">${[x.regra ? `${reais(x.mensal)} por mês${x.regra.de > ymHoje() ? `, a partir de ${mesTxt(x.regra.de)}` : ''}` : '', x.chega ? `chega em ${mesTxt(x.chega, { ano: true })}` : '', x.precisa ? `para ${mesTxt(m.prazo, { ano: true })}, guarde ${reais(x.precisa)} por mês` : ''].filter(Boolean).join(' · ') || 'Toque para guardar ou resgatar'}</small></button>`; }).join('')}
    ${ms.length ? '' : `<div class="card vazio-card">${ico('cofre')}<b>Nenhuma meta ainda</b><p class="mut peq">Reserva, viagem, matrícula: dê um nome ao que você guarda.</p></div>`}
    <button class="btn ${ms.length ? 's' : 'p'}" data-a="meta">${ico('mais')} Nova meta</button>`;
}

function vFuturo() {
  const ini = M.previsao(ymHoje(), 1)[0].entra ? ymHoje() : somaMes(ymHoje(), 1), on = F.cenarios.filter(c => c.on), media = F.cfg.usarMedia ? M.mediaAvulsos() : 0;
  const pv = M.previsao(ini, 12, { cenarios: on, media }), temBase = pv.some(m => m.entra || m.fixas), menor = pv.reduce((a, m) => m.sobra < a.sobra ? m : a, pv[0]), guardado = pv.reduce((a, m) => a + m.guarda, 0), livre = pv.reduce((a, m) => a + m.sobra, 0);
  if (!temBase) return `<div class="card vazio-card">${ico('planejar')}<b>Falta o que é fixo</b><p class="mut peq">Cadastre salário e contas fixas para ver os próximos 12 meses.</p><button class="btn p" data-a="fixo">${ico('mais')} Cadastrar</button></div>`;
  // o que muda de um mês para o outro (fim de parcela, começo de meta ou de cenário)
  const marcos = pv.slice(1).map((m, i) => { const a = pv[i], some = a.itens.filter(x => !m.itens.some(y => y.fx.id === x.fx.id)), entra = m.itens.filter(x => !a.itens.some(y => y.fx.id === x.fx.id)), c1 = on.filter(c => c.de === m.ym); return [...some.map(x => `${mesTxt(m.ym)}: acaba ${x.fx.d}`), ...entra.map(x => `${mesTxt(m.ym)}: começa ${x.fx.d}`), ...c1.map(c => `${mesTxt(m.ym)}: começa ${c.n}`)]; }).flat();
  return `<div class="card destaque hero-f"><div class="rot">${menor.sobra < 0 ? 'Atenção: falta dinheiro' : 'No mês mais apertado sobra'}</div><b class="valor-g ${menor.sobra < 0 ? 'neg' : ''}">${reais(menor.sobra)}</b><p class="mut">em ${mesTxt(menor.ym, { ano: true })}${on.length ? `, com ${esc(on.map(c => c.n).join(' e '))}` : ''}.${guardado ? ` Em 12 meses, ${reais(guardado)} vão para as metas.` : ''}</p></div>
    <section class="card"><div class="cab"><h3>Próximos 12 meses</h3></div>${barrasEmp({ cabeca: 'Mês', rotulos: pv.map(m => ({ t: M.MESES[+m.ym.slice(5) - 1][0].toUpperCase(), dica: Maiu(mesTxt(m.ym, { ano: true })), ...(m.sobra < 0 ? { alerta: true, mais: `Falta: ${reais(-m.sobra)}` } : {}) })), series: [{ n: 'Guardado', cor: CORES_SEG.guarda, v: pv.map(m => m.guarda) }, { n: 'Sobra', cor: CORES_SEG.sobra, v: pv.map(m => Math.max(0, m.sobra)) }].filter(s => s.v.some(Boolean)), fmt: (v, eixo) => eixo ? reaisCurto(v) : reais(v) })}
      ${pv.some(m => m.sobra < 0) ? `<p class="aviso-txt peq">${ico('alerta', 'pq')} Fica negativo em: ${esc(pv.filter(m => m.sobra < 0).map(m => mesTxt(m.ym)).join(', '))}.</p>` : ''}
      ${marcos.length ? `<ul class="marcos">${marcos.slice(0, 6).map(t => `<li>${esc(Maiu(t))}</li>`).join('')}</ul>` : ''}
      ${M.mediaAvulsos() ? `<label class="tog"><input type="checkbox" id="fuM" ${F.cfg.usarMedia ? 'checked' : ''}><span>Descontar meus gastos do dia a dia (média de ${reais(M.mediaAvulsos())})</span></label>` : '<p class="mut peq">Só o que é fixo. Quando houver um mês completo de gastos lançados, a média do dia a dia entra na conta.</p>'}</section>
    <section class="card"><div class="cab"><h3>E se…</h3><button class="lnk" data-a="cen">${ico('mais')} Cenário</button></div><p class="mut peq">Ligue para ver como o mês ficaria, sem mudar nada de verdade.</p>
      ${F.cenarios.map(c => { const m = pv.find(x => x.ym >= c.de) || pv.at(-1), sem = m.sobra + (c.on ? (c.t === 'r' ? -c.v : c.v) : 0), com = sem - (c.t === 'r' ? -c.v : c.v); return `<div class="cen"><label class="tog"><input type="checkbox" data-cen="${c.id}" ${c.on ? 'checked' : ''}><span><b>${esc(c.n)}</b><small>${c.t === 'r' ? '+' : '−'}${reais(c.v)} por mês, a partir de ${mesTxt(c.de, { ano: true })}</small></span></label><button class="ib s" data-a="cen" data-id="${c.id}" aria-label="Editar ${esc(c.n)}">${ico('lapis')}</button><p class="peq ${com < 0 ? 'aviso-txt' : 'mut'}">${com < 0 ? `Faltariam ${reais(-com)} por mês` : `Sobrariam ${reais(com)} por mês`}${m.guarda ? `, já guardando ${reais(m.guarda)} (${reais(com + m.guarda)} sem guardar)` : ''}.${c.nota ? ` ${esc(c.nota)}` : ''}</p></div>`; }).join('')}</section>`;
}
function editarCenario(o, depois) {
  const c = o ? { ...o } : { n: '', v: 0, t: 'd', de: somaMes(ymHoje(), 1), on: true };
  const f = folha(`<h3 class="ft">${o ? 'Cenário' : 'E se…'}</h3>${seg('t', [['d', 'Um gasto a mais'], ['r', 'Uma renda a mais']], c.t)}<label class="campo"><span>Nome</span><input id="ceN" maxlength="50" value="${esc(c.n)}" placeholder="Ex.: faculdade, aluguel, carro"></label>${campoValor('ceV', c.v, 'Por mês')}
    <div class="lin2"><label class="campo"><span>A partir de</span><input type="month" id="ceD" value="${c.de}"></label><label class="campo"><span>Até (opcional)</span><input type="month" id="ceA" value="${c.ate || ''}"></label></div><label class="campo"><span>Anotação</span><input id="ceO" maxlength="200" value="${esc(c.nota || '')}"></label>
    <div class="lin2">${o ? `<button class="btn perigo-s" data-x="apagar">${ico('lixo')} Apagar</button>` : '<button class="btn s" data-fechar>Cancelar</button>'}<button class="btn p" data-x="ok">Salvar</button></div>`);
  ligarValor(f.el);
  f.el.addEventListener('click', async e => {
    tocarSeg(e, f.el);
    const x = e.target.closest('[data-x]')?.dataset.x, v = i => $(i, f.el).value.trim();
    if (x === 'ok') { const n = { ...c, id: c.id || 'ce-' + Date.now().toString(36), t: valorSeg(f.el, 't'), n: v('#ceN') || 'Cenário', v: lerValor(f.el, 'ceV'), de: v('#ceD') || c.de, ate: v('#ceA') || null, nota: v('#ceO') }; if (!n.v) { toast('Digite o valor por mês.'); return; } await salvarCenarios(o ? F.cenarios.map(y => y.id === o.id ? n : y) : [...F.cenarios, n]); f.fechar(depois); }
    if (x === 'apagar') { await salvarCenarios(F.cenarios.filter(y => y.id !== o.id)); f.fechar(depois); }
  });
}

// ---------------- conta fixa, parcela, entrada ou guardar ----------------
/** "ref" é o mês que está sendo editado: um valor novo pode valer dele em diante, sem mexer no que passou. */
export function editarFixo(o, depois, modelo = false, ref = ymHoje()) {
  const novo = !o || modelo || !o.id, x = { t: 'd', v: 0, d: '', cat: null, conta: null, de: ymHoje(), freq: 'mes', ...(o ? structuredClone(o) : {}) }, vAntes = novo ? null : M.valorNoMes(o, ref);
  if (!novo) x.v = vAntes;
  let fim = x.n ? 'n' : x.ate ? 'ate' : 'nao', quando = x.du ? 'du' : x.dia ? 'dia' : novo ? 'dia' : 'sem', todas = false;
  const f = folha('', { classe: 'alta' }), corpo = document.createElement('div');
  f.el.append(corpo); ligarValor(corpo);
  const v = s => $(s, corpo), int = (s, a, b, p) => Math.max(a, Math.min(b, Math.round(+v(s)?.value) || p));
  const ler = () => {
    if (!v('#fxV')) return;
    x.v = lerValor(corpo, 'fxV'); x.d = v('#fxD').value.trim(); x.de = v('#fxDe').value || x.de; x.freq = valorSeg(corpo, 'freq') || 'mes';
    if (v('#fxDia')) { x.dia = v('#fxDia').value ? int('#fxDia', 1, 31, 1) : null; x.du = null; }
    if (v('#fxDu')) { x.du = int('#fxDu', 1, 20, 5); x.dia = null; }
    if (quando === 'sem') { x.dia = null; x.du = null; }
    x.n = fim === 'n' && v('#fxN') ? int('#fxN', 1, 420, 1) : fim === 'n' ? x.n || 12 : null; x.ate = fim === 'ate' ? v('#fxAte')?.value || x.ate || null : null;
  };
  const pinta = () => {
    const cats = F.cats.filter(c => c.t === x.t && !c.arq), vis = todas ? cats : cats.slice(0, 8), metas = F.metas.filter(m => !m.arq), cts = F.contas.filter(c => !c.arq && (x.t === 'd' || c.tipo !== 'cartao'));
    if (x.cat && !vis.some(c => c.id === x.cat) && catDe(x.cat)) vis.splice(Math.max(0, vis.length - 1), 1, catDe(x.cat));
    corpo.innerHTML = `<h3 class="ft">${novo ? 'Todo mês' : 'Editar'}</h3>${seg('t', [['d', 'Conta a pagar'], ['r', 'Entrada'], ['g', 'Guardar']], x.t)}
      ${campoValor('fxV', x.v, fim === 'n' ? 'Valor da parcela' : 'Valor')}
      <label class="campo"><span>Nome</span><input id="fxD" maxlength="50" value="${esc(x.d)}" placeholder="${{ d: 'Ex.: internet', r: 'Ex.: salário', g: 'Ex.: guardar para a reserva' }[x.t]}"></label>
      ${x.t === 'g' ? `<div class="campo"><span>Para qual meta</span>${fichas('para', [...metas.map(m => [m.id, m.n, m.cor]), ['nova', 'Nova meta', null, 'mais']], x.para || metas[0]?.id || 'nova')}</div>` : `<div class="cats" data-seg="cat" role="group" aria-label="Categoria">${vis.map(c => `<button type="button" data-v="${c.id}" class="${x.cat === c.id ? 'on' : ''}" style="--c:${c.cor}"><span>${ico(c.ic)}</span><small>${esc(c.n)}</small></button>`).join('')}</div>${cats.length > vis.length ? '<button type="button" class="lnk centro-l" data-todas>Todas as categorias</button>' : ''}`}
      <h4>${x.t === 'r' ? 'Quando cai' : 'Quando vence'}</h4>${seg('quando', [['dia', 'Dia do mês'], ['du', 'Dia útil'], ['sem', 'Sem dia']], quando)}
      ${quando === 'dia' ? `<label class="campo"><span>Dia (1 a 31)</span><input id="fxDia" inputmode="numeric" value="${x.dia || ''}" placeholder="10"></label>` : quando === 'du' ? `<label class="campo"><span>Qual dia útil (o 5º é o mais comum no salário)</span><input id="fxDu" inputmode="numeric" value="${x.du || 5}"></label>` : ''}
      ${seg('freq', [['mes', 'Todo mês'], ['ano', 'Uma vez por ano']], x.freq || 'mes')}
      <label class="campo"><span>Primeiro mês</span><input type="month" id="fxDe" value="${x.de}"></label>
      <h4>Até quando</h4>${seg('fim', [['nao', 'Sem fim'], ['n', 'Parcelas'], ['ate', 'Até um mês']], fim)}
      ${fim === 'n' ? `<label class="campo"><span>Quantas parcelas, contando a do primeiro mês</span><input id="fxN" inputmode="numeric" value="${x.n || 12}"></label>` : fim === 'ate' ? `<label class="campo"><span>Último mês</span><input type="month" id="fxAte" value="${x.ate || somaMes(x.de, 11)}"></label>` : ''}
      ${cts.length > 1 ? `<div class="campo"><span>${x.t === 'r' ? 'Cai em' : 'Sai de'}</span>${fichas('conta', cts.map(c => [c.id, c.n, c.cor]), x.conta || F.cfg.contaPadrao)}</div>` : ''}
      <details class="mais-op"><summary>Ícone</summary>${campoIcones(ICONES_F, x.ic || '')}</details>
      <div class="pe-fixo lin2">${novo ? '<button class="btn s" data-fechar>Cancelar</button>' : `<button class="btn perigo-s" data-x="apagar">${ico('lixo')} Apagar</button>`}<button class="btn p" data-x="ok">Salvar</button></div>`;
  };
  pinta();
  if (novo) setTimeout(() => v('#fxV')?.focus(), 300);
  corpo.addEventListener('input', e => { if (e.target.id === 'fxD' && !x.cat && x.t !== 'g') { const g = M.adivinharCat(e.target.value, x.t); corpo.querySelectorAll('.cats [data-v]').forEach(b => b.classList.toggle('on', b.dataset.v === g)); } });
  corpo.addEventListener('click', async e => {
    if (e.target.closest('[data-todas]')) { ler(); todas = true; pinta(); return; }
    const s = tocarSeg(e, corpo);
    if (s) {
      ler();
      if (s.nome === 't') { x.t = s.v; x.cat = null; pinta(); }
      if (s.nome === 'cat') x.cat = s.v;
      if (s.nome === 'para') x.para = s.v;
      if (s.nome === 'conta') x.conta = s.v;
      if (s.nome === 'ic') x.ic = s.v;
      if (s.nome === 'quando') { quando = s.v; pinta(); }
      if (s.nome === 'fim') { fim = s.v; if (fim === 'n') x.n ||= 12; pinta(); }
      return;
    }
    const a = e.target.closest('[data-x]')?.dataset.x;
    if (a === 'ok') {
      ler();
      if (!x.v) { toast('Digite o valor.'); v('#fxV').focus(); return; }
      if (x.t !== 'g') { x.cat ||= corpo.querySelector('.cats .on')?.dataset.v || M.adivinharCat(x.d, x.t) || (x.t === 'd' ? 'outros' : 'outrasr'); x.d ||= catDe(x.cat).n; x.para = null; }
      else { x.cat = null; x.para = valorSeg(corpo, 'para') || x.para; if (!metaDe(x.para)) x.para = (await salvarMeta({ n: 'Reserva', ic: 'cofre', cor: '#00a888', alvo: 0, ini: 0 })).id; x.d ||= `Guardar: ${metaDe(x.para).n}`; }
      if (fim !== 'ate') x.ate = null; if (fim !== 'n') x.n = null;
      const v = x.v, gravar = async () => { await salvarFixo(x); avisarMenus(); depois(); };
      if (novo || o.de >= ref) { x.vs = null; f.fechar(gravar); return; }
      x.v = o.v;
      if (v === vAntes) { f.fechar(gravar); return; }
      f.fechar(async () => {
        const q = await escolher(`${reais(v)} a partir de quando?`, [{ id: 'frente', n: `De ${mesTxt(ref)} em diante`, ic: 'seta', d: 'Os meses anteriores ficam como estavam.' }, { id: 'so', n: `Só em ${mesTxt(ref)}`, ic: 'calendario' }, { id: 'todos', n: 'Em todos os meses', ic: 'trocar', d: 'O valor estava errado desde o começo.' }]);
        if (!q) { toast('Nada mudou.'); return; }
        if (q === 'so') x.exc = { ...x.exc, [ref]: { v } };
        else {
          x.exc = Object.fromEntries(Object.entries(x.exc || {}).filter(([k, e]) => e === 0 || (q === 'frente' && k < ref)));
          if (q === 'todos') { x.v = v; x.vs = null; } else x.vs = [...(o.vs || []).filter(h => h.de < ref), { de: ref, v }];
        }
        await gravar();
      });
    }
    if (a === 'apagar') f.fechar(async () => {
      const r = await escolher(`${o.d}`, [{ id: 'fim', n: 'Encerrar', ic: 'pare', d: 'Para de aparecer a partir deste mês. O que já foi pago fica.' }, { id: 'apagar', n: 'Apagar', ic: 'lixo', d: 'Foi cadastrada por engano. O que já foi pago continua no extrato.', perigo: true }]);
      if (!r) return;
      const copia = structuredClone(o);
      if (r === 'fim' && o.de < ymHoje()) await salvarFixo({ ...o, ate: somaMes(ymHoje(), -1), n: null }); else await apagarFixo(o.id);
      avisarMenus(); depois();
      toastAcao(r === 'fim' ? 'Encerrada.' : 'Apagada.', 'Desfazer', async () => { await salvarFixo(copia); depois(); });
    });
  });
}

// ---------------- metas ----------------
function folhaMeta(m, depois) {
  const x = M.infoMeta(m), ls = F.lancs.filter(l => l.para === m.id && (l.t === 'g' || l.t === 'u')).sort((a, b) => b.data.localeCompare(a.data)).slice(0, 12);
  const f = folha(`<div class="ag-l">${bolha(m.ic || 'cofre', m.cor, 'g')}<span><b class="ft">${esc(m.n)}</b><small>${m.alvo ? `faltam ${reais(x.falta)} de ${reais(m.alvo)}` : 'sem valor final'}</small></span></div><b class="valor-g centro">${reais(x.saldo)}</b>
    <div class="lin2"><button class="btn p" data-m="g">${ico('desce')} Guardar</button><button class="btn s" data-m="u" ${x.saldo > 0 ? '' : 'disabled'}>${ico('sobe')} Resgatar</button></div>
    <div class="menu">${x.regra ? `<button data-m="regra">${ico('trocar')}<span class="menu-t"><b>${reais(x.regra.v)} por mês</b><small>${diaFixo(x.regra)}${x.regra.de > ymHoje() ? `, a partir de ${mesTxt(x.regra.de)}` : ''}</small></span></button>` : `<button data-m="nregra">${ico('trocar')} Guardar um valor todo mês</button>`}<button data-m="editar">${ico('lapis')} Editar a meta</button></div>
    ${ls.length ? `<h4>Movimentos</h4>${ls.map(l => `<button class="item" data-l="${l.id}"><span class="item-t"><b>${esc(nomeItem(l))}</b><small>${deIso(l.data).toLocaleDateString('pt-BR')}</small></span><b class="num ${l.t === 'g' ? 'pos' : ''}">${reais(l.t === 'g' ? l.v : -l.v, { sinal: true })}</b></button>`).join('')}` : ''}`);
  f.el.addEventListener('click', e => {
    const a = e.target.closest('[data-m]')?.dataset.m, l = e.target.closest('[data-l]');
    if (l) { f.fechar(() => abrirLancar({ lanc: F.lancs.find(y => y.id === l.dataset.l), depois })); return; }
    if (a) f.fechar(() => { if (a === 'g' || a === 'u') abrirLancar({ t: a, para: m.id, depois }); if (a === 'regra') editarFixo(x.regra, depois); if (a === 'nregra') editarFixo({ t: 'g', para: m.id, d: `Guardar: ${m.n}` }, depois, true); if (a === 'editar') editarMeta(m, depois); });
  });
}
export function editarMeta(o, depois) {
  const m = o ? { ...o } : { n: '', ic: 'cofre', cor: CORES[(F.metas.length + 4) % CORES.length], alvo: 0, prazo: null, ini: 0 };
  const f = folha(`<h3 class="ft">${o ? 'Editar meta' : 'Nova meta'}</h3><label class="campo"><span>Nome</span><input id="meN" maxlength="40" value="${esc(m.n)}" placeholder="Ex.: reserva de emergência"></label>${campoValor('meV', m.alvo, 'Quanto quer juntar (opcional)')}
    <label class="campo"><span>Até quando (opcional)</span><input type="month" id="meP" value="${m.prazo || ''}"></label>${campoValor('meI', m.ini, 'Já tem guardado')}
    ${campoCores(CORES, m.cor)}${campoIcones(ICONES_F, m.ic)}<div class="pe-fixo lin2">${o ? `<button class="btn perigo-s" data-x="apagar">${ico('lixo')} Apagar</button>` : '<button class="btn s" data-fechar>Cancelar</button>'}<button class="btn p" data-x="ok">Salvar</button></div>`, { classe: 'alta' });
  ligarValor(f.el);
  f.el.addEventListener('click', async e => {
    tocarSeg(e, f.el);
    const x = e.target.closest('[data-x]')?.dataset.x;
    if (x === 'ok') { m.n = $('#meN', f.el).value.trim(); if (!m.n) { $('#meN', f.el).focus(); return; } Object.assign(m, { alvo: lerValor(f.el, 'meV'), ini: lerValor(f.el, 'meI'), prazo: $('#meP', f.el).value || null, cor: valorSeg(f.el, 'cor') || m.cor, ic: valorSeg(f.el, 'ic') || m.ic }); await salvarMeta(m); f.fechar(depois); }
    if (x === 'apagar') f.fechar(async () => { if (!await confirmar(`Apagar a meta "${o.n}"?`, { ok: 'Apagar', perigo: true, detalhe: 'O que já foi guardado continua no extrato. O depósito de todo mês dela também sai.' })) return; for (const r of F.fixos.filter(y => y.t === 'g' && y.para === o.id)) await apagarFixo(r.id); await apagarMeta(o.id); depois(); });
  });
}

// ======================= ANÁLISE =======================
export function telaAnalise(main) {
  let t = 'd';
  const desenhar = () => {
    const ym = mesAtual(), r = M.resumoMes(ym), ant = somaMes(ym, -1), ra = M.resumoMes(ant), cats = M.porCategoria(ym, t), tot = cats.reduce((a, c) => a + c.v, 0), hj = iso(), diasC = ym === ymHoje() ? +hj.slice(8) : M.ultimoDia(ym);
    const meses = Array.from({ length: 6 }, (_, i) => somaMes(ym, i - 5)), rs = meses.map(M.resumoMes), gastos = M.itensDoMes(ym).filter(i => i.t === 'd').sort((a, b) => b.v - a.v).slice(0, 5);
    const dif = ra.sai ? (r.sai - ra.sai) / ra.sai : null, g = { ess: 0, livre: 0 };
    for (const c of M.porCategoria(ym)) g[c.cat.g === 'ess' ? 'ess' : 'livre'] += c.v;
    const regra = r.entra ? [['Essencial', 'contas, mercado, transporte, saúde', g.ess, 0.5, '#338ced'], ['Estilo de vida', 'lazer, comer fora, compras', g.livre, 0.3, '#e24d8b'], ['Futuro', 'o que foi guardado e o que sobra', Math.max(0, r.entra - g.ess - g.livre), 0.2, '#17a97d']] : null;
    main.innerHTML = `<div class="pag">${topoMes('Análise')}<div class="duas"><div class="meia">
      <div class="grade3 numeros"><div class="card mini"><b>${reaisCurto(r.gas)}</b><small>gastos até agora (R$)</small></div><div class="card mini"><b>${reaisCurto(r.gas && diasC ? r.gas / diasC : 0)}</b><small>por dia, em média (R$)</small></div><div class="card mini"><b>${dif == null ? '–' : `${dif > 0 ? '+' : dif < 0 ? '−' : ''}${Math.abs(Math.round(dif * 100))}%`}</b><small>${ra.sai ? `contra ${mesTxt(ant)}` : 'sem mês anterior'}</small></div></div>
      <section class="card"><div class="cab"><h3>Por categoria</h3><b class="num">${reais(tot)}</b></div>${seg('t', [['d', 'Gastos'], ['r', 'Receitas']], t)}<div class="mt">${cats.map(c => linhaCat(c, cats[0].v, tot)).join('') || '<p class="mut peq">Nada lançado neste mês.</p>'}</div></section>
      </div><div class="meia">${rs.some(x => x.entra || x.sai) ? `<section class="card"><h3>Entradas e saídas</h3>${barrasPar({ cabeca: 'Mês', rotulos: meses.map((m, i) => ({ t: mesTxt(m, { curto: true }).slice(0, 3), dica: Maiu(mesTxt(m, { ano: true })), mais: `Sobra: ${reais(rs[i].sobra)}` })), series: [{ n: 'Entrou', cor: '#17a97d', v: rs.map(x => x.entra) }, { n: 'Saiu', cor: '#e76624', v: rs.map(x => x.sai) }], fmt: (v, eixo) => eixo ? reaisCurto(v) : reais(v), atual: 5 })}<p class="mut peq">Conta também o que está previsto no mês.</p></section>` : ''}
      ${regra ? `<section class="card"><h3>Regra 50 / 30 / 20</h3><p class="mut peq">Uma referência comum: metade para o essencial, 30% para o estilo de vida e 20% para o futuro.</p>${regra.map(([n, d, v, alvo, cor]) => `<div class="mt-l lim"><span><i style="--c:${cor}"></i>${n}</span><small class="num">${Math.round(v / r.entra * 100)}% (alvo ${alvo * 100}%)</small><div class="barra"><i style="width:${Math.min(100, v / r.entra * 100).toFixed(0)}%;background:${cor}"></i><u style="left:${alvo * 100}%"></u></div><small class="mut">${reais(v)} · ${d}</small></div>`).join('')}</section>` : ''}
      ${gastos.length ? `<section class="card"><h3>Maiores gastos</h3>${gastos.map((i, k) => `<div class="item"><b class="mut num">${k + 1}</b><span class="item-t"><b>${esc(nomeItem(i))}</b><small>${esc(catDe(i.cat)?.n || '')}${i.ok ? '' : ' · previsto'}</small></span><b class="num">${reais(i.v)}</b></div>`).join('')}</section>` : ''}
      ${r.sai ? `<section class="card"><h3>Fixo e variável</h3>${[['Contas fixas', r.fixas, CORES_SEG.fixas], ['Outros gastos', r.avulsos, CORES_SEG.outros]].map(([n, v, c]) => `<div class="mt-l"><span><i style="--c:${c}"></i>${n}</span><small class="num">${reais(v)} · ${Math.round(v / r.sai * 100)}%</small><div class="barra"><i style="width:${(v / r.sai * 100).toFixed(0)}%;background:${c}"></i></div></div>`).join('')}</section>` : ''}</div></div></div>`;
  };
  desenhar();
  aoAtualizar(desenhar);
  main.onclick = async e => { if (await toqueTopo(e, desenhar)) return; const s = tocarSeg(e, main); if (s) { t = s.v; desenhar(); } };
}

// ======================= AJUSTES =======================
export function telaAjustesFin(main) {
  const desenhar = () => {
    main.innerHTML = `<div class="pag"><header class="topo"><a class="ib" href="#/financas" aria-label="Voltar">${ico('voltar')}</a><h1>Ajustes de finanças</h1><span></span></header>
      <section class="card"><div class="cab"><h3>Contas e cartões</h3><button class="lnk" data-a="conta">${ico('mais')} Conta</button></div>${F.contas.map(c => `<button class="item" data-conta="${c.id}">${bolha(TIPOS_CONTA[c.tipo].ic, c.cor || '#338ced', 'p')}<span class="item-t"><b>${esc(c.n)}</b><small>${TIPOS_CONTA[c.tipo].n}${F.cfg.contaPadrao === c.id ? ' · principal' : ''}</small></span>${ico('seta')}</button>`).join('') || '<p class="mut peq">Nenhuma conta criada. Se você lançar sem criar, o app usa uma "Conta principal".</p>'}
        ${F.contas.filter(c => c.tipo !== 'cartao').length > 1 ? `<label class="lin-sel"><span>Já vem marcada ao lançar</span><select id="afP">${F.contas.filter(c => c.tipo !== 'cartao').map(c => `<option value="${c.id}" ${F.cfg.contaPadrao === c.id ? 'selected' : ''}>${esc(c.n)}</option>`).join('')}</select></label>` : ''}</section>
      ${['d', 'r'].map(t => `<section class="card"><div class="cab"><h3>Categorias de ${t === 'd' ? 'gastos' : 'receitas'}</h3><button class="lnk" data-a="cat" data-t="${t}">${ico('mais')} Categoria</button></div><div class="cats ver">${F.cats.filter(c => c.t === t && !c.arq).map(c => `<button type="button" data-cat="${c.id}" style="--c:${c.cor}"><span>${ico(c.ic)}</span><small>${esc(c.n)}</small></button>`).join('')}</div></section>`).join('')}
      <a class="card linha-link" href="#/plano">${ico('subir')}<div><b>Usar um plano pronto</b><small>Importa contas, metas e rotina de um arquivo ou link</small></div>${ico('seta')}</a>
      ${linkSinc()}<a class="card linha-link" href="#/dados">${ico('cofre')}<div><b>Dados e backup</b><small>Guardar uma cópia, restaurar ou apagar</small></div>${ico('seta')}</a>
      <div class="card dica">${ico('cadeado')}<p>${ondeFica()} O app não se conecta ao banco.</p></div></div>`;
  };
  desenhar();
  aoAtualizar(desenhar);
  main.onchange = async e => { if (e.target.id === 'afP') { await salvarCfgF({ contaPadrao: e.target.value }); desenhar(); } };
  main.onclick = e => { const c = e.target.closest('[data-conta]'), k = e.target.closest('[data-cat]'), a = e.target.closest('[data-a]'); if (c) editarConta(F.contas.find(x => x.id === c.dataset.conta), desenhar); else if (k) editarCat(catDe(k.dataset.cat), k.dataset.t, desenhar); else if (a?.dataset.a === 'conta') editarConta(null, desenhar); else if (a?.dataset.a === 'cat') editarCat(null, a.dataset.t, desenhar); };
}
function editarCat(o, t, depois) {
  const c = o ? { ...o } : { t, n: '', ic: 'estrela', cor: CORES[F.cats.length % CORES.length], g: 'livre' }, usos = o ? F.lancs.filter(l => l.cat === o.id).length + F.fixos.filter(x => x.cat === o.id).length : 0;
  const f = folha(`<h3 class="ft">${o ? 'Categoria' : 'Nova categoria'}</h3><label class="campo"><span>Nome</span><input id="caN" maxlength="30" value="${esc(c.n)}"></label>${c.t === 'd' ? `<div class="campo"><span>Na regra 50/30/20</span>${seg('g', [['ess', 'Essencial'], ['livre', 'Estilo de vida']], c.g || 'livre')}</div>` : ''}${campoCores(CORES, c.cor)}${campoIcones(ICONES_F, c.ic)}
    <div class="lin2">${o ? `<button class="btn perigo-s" data-x="apagar">${ico('lixo')} ${usos ? 'Esconder' : 'Apagar'}</button>` : '<button class="btn s" data-fechar>Cancelar</button>'}<button class="btn p" data-x="ok">Salvar</button></div>`);
  f.el.addEventListener('click', async e => {
    tocarSeg(e, f.el);
    const x = e.target.closest('[data-x]')?.dataset.x;
    if (x === 'ok') { c.n = $('#caN', f.el).value.trim(); if (!c.n) { $('#caN', f.el).focus(); return; } c.cor = valorSeg(f.el, 'cor') || c.cor; c.ic = valorSeg(f.el, 'ic') || c.ic; c.g = valorSeg(f.el, 'g') || c.g; await salvarCat(c); f.fechar(depois); }
    // categoria já usada (ou "Outros") só some das listas: o histórico continua com o nome dela
    if (x === 'apagar') { if (o.id === 'outros' || o.id === 'outrasr') { toast('Esta categoria é usada quando nenhuma outra serve.'); return; } await salvarCat({ ...o, arq: true }); f.fechar(depois); }
  });
}
