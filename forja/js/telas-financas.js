/* Finanças: resumo do mês, lançar, extrato e contas/cartões. Valores em centavos. */
import { iso, somaDias, deIso } from './calc.js';
import { $, esc, ico, toast, toastAcao, folha, ir, escolher, confirmar, bolha, seg, fichas, tocarSeg, valorSeg, campoCores, parametros, avisarMenus, aoAtualizar } from './ui.js';
import { CORES } from './rotina-estado.js';
import { F, TIPOS_CONTA, temFinancas, catDe, contaDe, metaDe, ehCartao, salvarLanc, apagarLanc, salvarFixo, salvarConta, apagarConta, garantirConta, salvarCfgF } from './fin-estado.js';
import * as M from './fin-calc.js';
import { linhas } from './graficos.js';
import { editarFixo } from './telas-fin-plano.js';
import { baixar } from './agenda.js';

const { reais, reaisCurto, centavos, mesTxt, somaMes, ymHoje, ymDe } = M;
export const CORES_SEG = { fixas: '#9887ef', outros: '#e76624', guarda: '#338ced', sobra: '#17a97d' };
const dm = d => `${+d.slice(8)}/${+d.slice(5, 7)}`;
const SEMANA = ['domingo', 'segunda', 'terça', 'quarta', 'quinta', 'sexta', 'sábado'];
const Maiu = s => s[0].toUpperCase() + s.slice(1);
let mesVisto = null; // mês em exibição, igual em todas as telas de Finanças
export const mesAtual = () => mesVisto || ymHoje();
export const mudarMes = n => { mesVisto = somaMes(mesAtual(), n); if (mesVisto === ymHoje()) mesVisto = null; };

/** Cabeçalho com o mês, o olho que esconde os valores e os ajustes. */
export function topoMes(titulo) {
  const ym = mesAtual();
  return `<header class="topo"><div class="topo-t"><div class="mut peq">${titulo}</div><div class="mes-n"><button class="ib s" data-mes="-1" aria-label="Mês anterior">${ico('voltar')}</button><h1>${Maiu(mesTxt(ym))}</h1><button class="ib s" data-mes="1" aria-label="Próximo mês">${ico('seta')}</button></div></div>
    <button class="ib" data-olho aria-label="${F.cfg.oculto ? 'Mostrar' : 'Esconder'} valores" aria-pressed="${F.cfg.oculto}">${ico(F.cfg.oculto ? 'semolho' : 'olho')}</button><a class="ib" href="#/financas/ajustes" aria-label="Ajustes de finanças">${ico('ajustes')}</a></header>`;
}
/** Trata os toques do cabeçalho. Devolve true se era com ele. */
export async function toqueTopo(e, desenhar) {
  const m = e.target.closest('[data-mes]');
  if (m) { mudarMes(+m.dataset.mes); desenhar(); return true; }
  if (e.target.closest('[data-olho]')) { await salvarCfgF({ oculto: !F.cfg.oculto }); desenhar(); return true; }
  return false;
}
const iconeItem = i => i.fx?.ic || (i.t === 'x' ? 'transferir' : i.t === 'g' || i.t === 'u' ? metaDe(i.para)?.ic || 'cofre' : catDe(i.cat)?.ic || (i.t === 'r' ? 'cedula' : 'pontos'));
const corItem = i => i.t === 'x' ? '#737b8a' : i.t === 'g' || i.t === 'u' ? metaDe(i.para)?.cor || '#338ced' : catDe(i.cat)?.cor || '#737b8a';
export const nomeItem = i => i.d || (i.t === 'x' ? 'Transferência' : i.t === 'g' ? `Guardado${metaDe(i.para) ? ': ' + metaDe(i.para).n : ''}` : i.t === 'u' ? 'Resgate' : catDe(i.cat)?.n) || 'Lançamento';
const parcTxt = p => p ? (p.n > 1 ? `parcela ${p.k} de ${p.n}` : '') : '';

// ---------------- pagar conta fixa ----------------
/** Transforma a previsão do mês em lançamento. */
export async function pagar(i, { v = i.v, data = null, conta = null } = {}) {
  const c = conta || i.conta || (await garantirConta()).id, hj = iso();
  const quando = data || (ymDe(hj) === i.ym || i.data > hj ? hj : i.data);
  const l = await salvarLanc({ t: i.t, v, data: quando, d: i.d, cat: i.cat || null, conta: c, para: i.para || null, ok: true, fixo: i.fx.id, ym: i.ym, ...(i.parc ? { parc: i.parc } : {}) });
  avisarMenus();
  return l;
}
export async function alternarPaga(i, depois) {
  if (i.lanc) { const l = { ...i.lanc }; await apagarLanc(l.id); avisarMenus(); depois(); toastAcao(`${nomeItem(l)} voltou para a lista.`, 'Desfazer', async () => { await salvarLanc(l); depois(); }); return; }
  const l = await pagar(i);
  depois();
  toastAcao({ r: `Recebido: ${reais(l.v)}.`, g: `Guardado: ${reais(l.v)}.` }[i.t] || `Pago: ${nomeItem(l)}.`, 'Desfazer', async () => { await apagarLanc(l.id); avisarMenus(); depois(); });
}
/** Linha de conta do mês com o ✓. */
export function linhaConta(i) {
  const st = i.st, quando = i.ok ? `${i.t === 'r' ? 'recebido' : i.t === 'g' ? 'guardado' : 'pago'} em ${dm(i.data)}` : i.semDia ? 'sem dia marcado' : st === 'atrasada' ? `${i.t === 'r' ? 'era para cair' : 'venceu'} ${dm(i.data)}` : st === 'hoje' ? (i.t === 'r' ? 'cai hoje' : 'vence hoje') : `${i.t === 'r' ? 'cai' : 'vence'} dia ${+i.data.slice(8)}`;
  return `<div class="cta ${i.ok ? 'ok' : ''} ${st}"><button class="tf-c" data-pagar="${i.chave}" aria-label="${i.ok ? 'Desfazer' : i.t === 'r' ? 'Marcar como recebido' : i.t === 'g' ? 'Marcar como guardado' : 'Marcar como pago'}: ${esc(nomeItem(i))}" aria-pressed="${i.ok}">${ico('check')}</button>
    <button class="cta-t" data-conta="${i.chave}">${bolha(iconeItem(i), corItem(i), 'p')}<span><b>${esc(nomeItem(i))}</b><small>${st === 'atrasada' || st === 'hoje' ? ico('alerta', 'pq') : ''}${[quando, parcTxt(i.parc || i.lanc?.parc)].filter(Boolean).map(s => `<span class="jt">${s}</span>`).join(' · ')}</small></span><b class="num ${i.t === 'r' ? 'pos' : ''}">${reais(i.t === 'r' ? i.v : -i.v, { sinal: true })}</b></button></div>`;
}
export function folhaConta(i, depois) {
  const verbo = i.t === 'r' ? 'Recebi' : i.t === 'g' ? 'Guardei' : 'Paguei';
  const f = folha(`<div class="ag-l">${bolha(iconeItem(i), corItem(i), 'g')}<span><b class="ft">${esc(nomeItem(i))}</b><small>${reais(i.v)} · ${mesTxt(i.ym || ymDe(i.data))}${parcTxt(i.parc) ? ' · ' + parcTxt(i.parc) : ''}</small></span></div>
    ${i.ok ? `<button class="btn s" data-m="volta">${ico('trocar')} Desfazer: ainda não ${i.t === 'r' ? 'recebi' : i.t === 'g' ? 'guardei' : 'paguei'}</button>` : `<button class="btn p" data-m="paga">${ico('check')} ${verbo} hoje</button><button class="btn s" data-m="outro">${ico('lapis')} ${verbo} outro valor ou em outro dia</button>`}
    <div class="menu">${!i.ok ? `<button data-m="pula">${ico('adiar')} Não tem neste mês</button>` : ''}${i.lanc ? `<button data-m="lanc">${ico('lapis')} Editar este lançamento</button>` : ''}${i.fx ? `<button data-m="fixo">${ico('trocar')} Editar a conta fixa</button>` : ''}</div>`);
  f.el.addEventListener('click', e => {
    const m = e.target.closest('[data-m]')?.dataset.m;
    if (!m) return;
    f.fechar(async () => {
      if (m === 'paga' || m === 'volta') alternarPaga(i, depois);
      if (m === 'outro') { const l = await pagarOutro(i); if (l) depois(); }
      if (m === 'pula') { const fx = i.fx, antes = structuredClone(fx); fx.exc = { ...fx.exc, [i.ym]: 0 }; await salvarFixo(fx); avisarMenus(); depois(); toastAcao(`${nomeItem(i)} saiu de ${mesTxt(i.ym)}.`, 'Desfazer', async () => { await salvarFixo(antes); depois(); }); }
      if (m === 'lanc') abrirLancar({ lanc: i.lanc, depois });
      if (m === 'fixo') editarFixo(i.fx, depois, false, i.ym || ymDe(i.data));
    });
  });
}
function pagarOutro(i) {
  return new Promise(res => {
    let r = null; const cs = M.contasSaldo();
    const f = folha(`<h3 class="ft">${esc(nomeItem(i))}</h3>${campoValor('pgV', i.v)}<label class="campo"><span>Dia</span><input type="date" id="pgD" value="${iso()}"></label>${cs.length > 1 ? `<div class="campo"><span>Conta</span>${fichas('conta', cs.map(c => [c.id, c.n]), i.conta || F.cfg.contaPadrao)}</div>` : ''}<button class="btn p" id="pgOk">${ico('check')} Confirmar</button>`, { aoFechar: () => { if (!r) res(null); } });
    ligarValor(f.el);
    f.el.addEventListener('click', async e => { tocarSeg(e, f.el); if (!e.target.closest('#pgOk')) return; const v = lerValor(f.el, 'pgV'); if (!v) return; r = await pagar(i, { v, data: $('#pgD', f.el).value || iso(), conta: valorSeg(f.el, 'conta') }); f.fechar(() => res(r)); });
  });
}

// ---------------- campo de valor (digita os centavos primeiro, como nos bancos) ----------------
const mascara = v => (v / 100).toLocaleString('pt-BR', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
export const campoValor = (id, v = 0, rotulo = 'Valor') => `<label class="valor-in"><span>${rotulo}</span><div><i>R$</i><input id="${id}" data-valor inputmode="numeric" autocomplete="off" value="${v ? mascara(v) : ''}" placeholder="0,00" aria-label="${rotulo} em reais"></div></label>`;
export function ligarValor(raiz) {
  raiz.addEventListener('input', e => { if (e.target.matches?.('[data-valor]')) { const v = Math.min(99999999999, +e.target.value.replace(/\D/g, '') || 0); e.target.value = v ? mascara(v) : ''; } });
}
export const lerValor = (raiz, id) => +($('#' + id, raiz)?.value || '').replace(/\D/g, '') || 0;

// ======================= RESUMO =======================
export function telaFinancas(main) {
  if (!temFinancas()) return vazia(main);
  const desenhar = () => {
    const ym = mesAtual(), r = M.resumoMes(ym), hj = iso(), atual = ym === ymHoje(), cs = M.contasDoMes(ym), atras = atual ? M.atrasadas() : [], prox = somaMes(ym, 1), rp = M.resumoMes(prox);
    const pagas = cs.filter(i => i.ok).length, falta = cs.filter(i => !i.ok && i.t !== 'r').reduce((a, i) => a + i.v, 0), faturas = F.contas.filter(c => c.tipo === 'cartao' && !c.arq).map(c => ({ c, f: M.fatura(c, ym) })).filter(x => x.f.total > 0);
    const cats = M.porCategoria(ym), maxC = cats[0]?.v || 1, contas = F.contas.filter(c => !c.arq), metas = F.metas.filter(m => !m.arq);
    const partes = [['fixas', 'Contas fixas', r.fixas], ['outros', 'Outros gastos', r.avulsos], ['guarda', 'Guardado', r.guarda], ['sobra', 'Sobra', Math.max(0, r.sobra)]].filter(p => p[2] > 0), base = Math.max(r.entra, r.sai + r.guarda, 1);
    const semRenda = !r.entra && (r.sai || rp.entra);
    const ant = somaMes(ym, -1), acA = M.acumulado(ym), acB = M.acumulado(ant), dHoje = atual ? +hj.slice(8) : acA.length, temLinha = r.avulsos > 0 && acA[Math.max(0, dHoje - 1)] > 0;
    const heroi = semRenda ? `<section class="card destaque hero-f"><div class="rot">Gastos em ${mesTxt(ym)}</div><b class="valor-g">${reais(r.sai)}</b><p class="mut">${r.sai ? 'Nenhuma entrada marcada neste mês.' : 'Nada lançado neste mês ainda.'}</p></section>
      ${rp.entra ? `<button class="card linha-link" data-mes="1">${ico('planejar')}<div><b>Em ${mesTxt(prox)} deve sobrar ${reais(rp.sobra)}</b><small>Entram ${reais(rp.entra)}, saem ${reais(rp.sai)}${rp.guarda ? `, guarda ${reais(rp.guarda)}` : ''}</small></div>${ico('seta')}</button>` : ''}`
      : `<section class="card destaque hero-f"><div class="rot">${ym < ymHoje() ? 'Sobrou' : 'Sobra prevista'} em ${mesTxt(ym)}</div><b class="valor-g ${r.sobra < 0 ? 'neg' : ''}">${reais(r.sobra)}</b>
        <p class="mut">${r.sobra < 0 ? `Os gastos passaram do que entra em ${reais(-r.sobra)}.` : r.porDia ? (atual ? `Dá ${reais(r.porDia)} por dia até o dia ${M.ultimoDia(ym)}.` : `Dá ${reais(r.porDia)} por dia no mês.`) : ''}</p>
        <div class="partes" role="img" aria-label="${esc(partes.map(p => `${p[1]}: ${reais(p[2])}`).join(', '))}">${partes.map(p => `<i style="flex:${p[2] / base};background:${CORES_SEG[p[0]]}" data-dica="${esc(p[1])}\n${reais(p[2])}"></i>`).join('')}</div>
        <div class="partes-l">${partes.map(p => `<span><i style="--c:${CORES_SEG[p[0]]}"></i>${p[1]}<b class="num">${reais(p[2])}</b></span>`).join('')}</div></section>`;
    main.innerHTML = `<div class="pag">${topoMes('Finanças')}<div class="duas"><div class="meia">${heroi}
      <div class="grade2"><a class="card mini-f" href="#/financas/extrato?t=r"><small>${ico('desce', 'pq')} Entra</small><b class="num">${reais(r.entra)}</b><small>${r.recPrev ? `falta cair ${reais(r.recPrev)}` : r.rec ? 'tudo recebido' : 'nada marcado'}</small></a><a class="card mini-f" href="#/financas/extrato?t=d"><small>${ico('sobe', 'pq')} Sai</small><b class="num">${reais(r.sai)}</b><small>${r.gasPrev ? `falta pagar ${reais(r.gasPrev)}` : r.gas ? 'tudo pago' : 'nada marcado'}</small></a></div>
      ${atras.length ? `<section class="card"><div class="cab"><h3>${ico('alerta')} Ficou para trás</h3></div>${atras.slice(-4).reverse().map(linhaConta).join('')}${atras.length > 4 ? `<details class="mais-op"><summary>Mais ${atras.length - 4}</summary>${atras.slice(0, -4).reverse().map(linhaConta).join('')}</details>` : ''}${atras.length > 1 ? `<button class="btn s mini-b" data-a="tudo">${ico('check')} Já foi tudo resolvido</button>` : ''}</section>` : ''}
      <section class="card"><div class="cab"><h3>Contas do mês</h3><span class="mut peq">${cs.length ? `${pagas} de ${cs.length}${falta ? ` · faltam ${reais(falta)}` : ''}` : ''}</span></div>
        ${cs.map(linhaConta).join('')}${faturas.map(({ c, f }) => `<div class="cta ${f.st === 'paga' ? 'ok' : ''} ${f.st}"><button class="tf-c" data-fatura="${c.id}" aria-label="Pagar a fatura ${esc(c.n)}" aria-pressed="${f.st === 'paga'}">${ico('check')}</button><a class="cta-t" href="#/financas/conta/${c.id}">${bolha('cartao', c.cor || '#737b8a', 'p')}<span><b>Fatura ${esc(c.n)}</b><small>${f.st === 'paga' ? 'paga' : `${f.st === 'aberta' ? `fecha ${dm(f.fecha)}, ` : ''}${f.st === 'atrasada' ? 'venceu' : 'vence'} ${dm(f.vence)}`} · os gastos já contaram</small></span><b class="num">${reais(f.falta || f.total)}</b></a></div>`).join('')}
        ${cs.length + faturas.length ? '' : '<p class="mut peq">Cadastre salário, internet, academia e parcelas uma vez: elas aparecem aqui todo mês.</p>'}
        <button class="btn s mini-b" data-a="fixo">${ico('mais')} Conta fixa ou parcela</button></section>
      </div><div class="meia">${temLinha ? `<section class="card"><div class="cab"><h3>Ritmo de gastos</h3></div>${acB.at(-1) ? `<p class="mut peq">${reais(Math.abs(acA[dHoje - 1] - acB[Math.min(acB.length, dHoje) - 1]))} ${acA[dHoje - 1] > acB[Math.min(acB.length, dHoje) - 1] ? 'a mais' : 'a menos'} que em ${mesTxt(ant)} até o mesmo dia.</p>` : ''}${linhas({ cabeca: 'Dia', rotulos: Array.from({ length: Math.max(acA.length, acB.at(-1) ? acB.length : 0) }, (_, i) => ({ t: String(i + 1), dica: `Até o dia ${i + 1}` })), series: [{ n: Maiu(mesTxt(ym)), cor: '#17a97d', v: acA.map((v, i) => i < dHoje ? v : null), area: true }, ...(acB.at(-1) ? [{ n: Maiu(mesTxt(ant)), cor: '#737b8a', v: acB, traco: true }] : [])], fmt: (v, eixo) => eixo ? reaisCurto(v) : reais(v) })}</section>` : ''}
      ${cats.length ? `<section class="card"><div class="cab"><h3>Para onde vai</h3><a class="lnk" href="#/financas/analise">Análise ${ico('seta')}</a></div>${cats.slice(0, 5).map(c => linhaCat(c, maxC, r.sai)).join('')}</section>` : ''}
      <section class="card"><div class="cab"><h3>Contas e cartões</h3><button class="lnk" data-a="conta">${ico('mais')} Conta</button></div>
        ${contas.length && M.saldoInformado() ? `<div class="lin-num"><b class="grande">${reais(M.saldoTotal())}</b><span>hoje</span></div>${atual ? `<p class="mut peq">Previsto no fim do mês: ${reais(M.saldoPrevisto())}</p>` : ''}` : ''}
        ${contas.map(c => `<a class="item" href="#/financas/conta/${c.id}">${bolha(TIPOS_CONTA[c.tipo].ic, c.cor || '#338ced', 'p')}<span class="item-t"><b>${esc(c.n)}</b><small>${c.tipo === 'cartao' ? descFatura(M.fatura(c, M.faturaDaVez(c))) : TIPOS_CONTA[c.tipo].n}</small></span><b class="num">${c.tipo === 'cartao' ? reais(M.fatura(c, M.faturaDaVez(c)).falta) : c.semSaldo ? '<span class="lnk">informar saldo</span>' : reais(M.saldoConta(c.id))}</b></a>`).join('') || '<p class="mut peq">Opcional: informe quanto tem na conta para ver o saldo previsto do mês.</p>'}</section>
      ${metas.length ? `<section class="card"><div class="cab"><h3>Metas</h3><a class="lnk" href="#/financas/planejar?v=metas">Ver ${ico('seta')}</a></div>${metas.slice(0, 3).map(m => { const x = M.infoMeta(m); return `<a class="mt-l" href="#/financas/planejar?v=metas"><span>${ico(m.ic || 'cofre', 'pq')}${esc(m.n)}</span><small class="num">${reais(x.saldo)}${m.alvo ? ` de ${reais(m.alvo)}` : ''}</small><div class="barra"><i style="width:${((x.pct ?? (x.saldo ? 1 : 0)) * 100).toFixed(0)}%;background:${m.cor}"></i></div></a>`; }).join('')}</section>` : ''}</div></div></div>`;
  };
  desenhar();
  aoAtualizar(() => temFinancas() ? desenhar() : false);
  main.onclick = async e => {
    if (await toqueTopo(e, desenhar)) return;
    const acha = k => [...M.contasDoMes(mesAtual()), ...M.atrasadas()].find(i => i.chave === k);
    const p = e.target.closest('[data-pagar]'), c = e.target.closest('[data-conta]'), ft = e.target.closest('[data-fatura]'), a = e.target.closest('[data-a]')?.dataset.a;
    if (p) { alternarPaga(acha(p.dataset.pagar), desenhar); return; }
    if (c) { folhaConta(acha(c.dataset.conta), desenhar); return; }
    if (ft) { pagarFatura(contaDe(ft.dataset.fatura), mesAtual(), desenhar); return; }
    if (a === 'fixo') editarFixo(null, desenhar);
    if (a === 'conta') editarConta(null, desenhar);
    if (a === 'tudo') {
      const ls = []; for (const i of M.atrasadas()) ls.push(await pagar(i, { data: i.data }));
      avisarMenus(); desenhar();
      toastAcao(`${ls.length} contas marcadas no dia em que venceram.`, 'Desfazer', async () => { for (const l of ls) await apagarLanc(l.id); avisarMenus(); desenhar(); });
    }
  };
}
const descFatura = f => `fatura ${f.st}, ${f.st === 'atrasada' ? 'venceu' : 'vence'} ${dm(f.vence)}`;
/** Barra de categoria (do maior para o menor). */
export const linhaCat = (c, max, total) => `<a class="mt-l" href="#/financas/extrato?cat=${c.id}"><span>${ico(c.cat.ic, 'pq')}${esc(c.cat.n)}</span><small class="num">${reais(c.v)}${total ? ` · ${Math.round(c.v / total * 100)}%` : ''}</small><div class="barra"><i style="width:${(c.v / max * 100).toFixed(1)}%;background:${c.cat.cor}"></i></div></a>`;

function vazia(main) {
  main.innerHTML = `<div class="pag"><header class="topo"><h1>Finanças</h1></header>
    <div class="card destaque"><div class="rot">${ico('carteira')} Comece por aqui</div><h2>Quanto sobra no mês?</h2><p class="mut">Cadastre o que entra e o que sai todo mês. O app calcula a sobra, avisa o que vence e mostra os próximos 12 meses.</p>
      <a class="btn p" href="#/plano">${ico('subir')} Usar um plano pronto</a></div>
    <button class="btn s" data-a="r">${ico('cedula')} Cadastrar meu salário</button><button class="btn s" data-a="d">${ico('trocar')} Cadastrar uma conta fixa ou parcela</button><button class="btn s" data-a="l">${ico('mais')} Lançar um gasto</button>
    <div class="card dica">${ico('cadeado')}<p>Seus números ficam só neste aparelho. Nada vai para a internet e o app não pede senha de banco.</p></div></div>`;
  const vai = () => telaFinancas(main);
  main.onclick = e => { const a = e.target.closest('[data-a]')?.dataset.a; if (a === 'r') editarFixo({ t: 'r', d: 'Salário', cat: 'salario' }, vai, true); if (a === 'd') editarFixo(null, vai); if (a === 'l') abrirLancar({ depois: vai }); };
}

// ======================= LANÇAR =======================
export function abrirLancar({ lanc = null, t = 'd', conta = null, para = null, cat = null, depois = () => {} } = {}) {
  const l = lanc ? { ...lanc } : { t, v: 0, data: iso(), d: '', cat, conta: conta || F.cfg.contaPadrao || M.contasSaldo()[0]?.id || null, para, ok: true };
  const novo = !lanc; let todas = false, tocouCat = !!l.cat, dataLivre = false, mais = false, parcelas = 1, todoMes = false;
  const f = folha('', { classe: 'alta' }), corpo = document.createElement('div');
  f.el.append(corpo);
  ligarValor(corpo);
  const usoCat = {}; for (const x of F.lancs) if (x.cat) usoCat[x.cat] = (usoCat[x.cat] || 0) + 1;
  const v = s => $(s, corpo);
  const ler = () => { if (!v('#lnV')) return; l.v = lerValor(corpo, 'lnV'); l.d = v('#lnD')?.value.trim() ?? l.d; if (v('#lnData')) l.data = v('#lnData').value || l.data; if (v('#lnN')) l.nota = v('#lnN').value.trim(); if (v('#lnOk')) l.ok = !v('#lnOk').checked; if (v('#lnP')) parcelas = Math.max(1, Math.min(72, Math.round(+v('#lnP').value) || 1)); if (v('#lnM')) todoMes = v('#lnM').checked; };
  const pinta = () => {
    const hj = iso(), cts = l.t === 'd' || l.t === 'r' ? F.contas.filter(c => !c.arq && (l.t === 'd' || c.tipo !== 'cartao')) : M.contasSaldo(), cats = F.cats.filter(c => c.t === l.t && !c.arq).sort((a, b) => (usoCat[b.id] || 0) - (usoCat[a.id] || 0)), freq = novo && !l.v ? M.frequentes(l.t) : [];
    const vis = todas ? cats : cats.slice(0, 8), metas = F.metas.filter(m => !m.arq), cart = ehCartao(l.conta), ehFixo = !!l.fixo;
    if (l.cat && !vis.some(c => c.id === l.cat)) { const c = cats.find(x => x.id === l.cat); if (c) vis.splice(vis.length - 1, 1, c); }
    const tipos = [['d', 'Gasto'], ['r', 'Receita'], ...(M.contasSaldo().length > 1 ? [['x', 'Transferir']] : []), ...(metas.length ? [['g', 'Guardar']] : [])];
    corpo.innerHTML = `${ehFixo ? `<h3 class="ft">${esc(nomeItem(l))}</h3>` : l.t === 'u' ? '<h3 class="ft">Resgatar da meta</h3>' : seg('t', tipos, l.t)}
      ${campoValor('lnV', l.v)}
      ${freq.length ? `<div class="chips rolar" id="lnF">${freq.map(x => `<button type="button" class="chip" data-freq="${x.id}">${ico(iconeItem(x), 'pq')} ${esc(x.d)} <b>${reais(x.v)}</b></button>`).join('')}</div>` : ''}
      ${l.t === 'd' || l.t === 'r' ? `<label class="campo"><span>Descrição</span><input id="lnD" maxlength="60" value="${esc(l.d || '')}" placeholder="${l.t === 'd' ? 'Ex.: almoço' : 'Ex.: hora extra'}" autocomplete="off"></label>
        <div class="cats" data-seg="cat" role="group" aria-label="Categoria">${vis.map(c => `<button type="button" data-v="${c.id}" class="${l.cat === c.id ? 'on' : ''}" style="--c:${c.cor}" aria-pressed="${l.cat === c.id}"><span>${ico(c.ic)}</span><small>${esc(c.n)}</small></button>`).join('')}</div>${cats.length > vis.length ? `<button type="button" class="lnk centro-l" data-todas>Todas as categorias</button>` : ''}` : ''}
      ${l.t === 'x' ? `<div class="campo"><span>De</span>${fichas('conta', cts.map(c => [c.id, c.n]), l.conta)}</div><div class="campo"><span>Para</span>${fichas('para', cts.map(c => [c.id, c.n]), l.para)}</div>` : ''}
      ${l.t === 'g' || l.t === 'u' ? `<div class="campo"><span>${l.t === 'g' ? 'Guardar em' : 'Resgatar de'}</span>${fichas('para', metas.map(m => [m.id, m.n, m.cor]), l.para || metas[0]?.id)}</div>` : ''}
      <div class="campo"><span>Dia</span><div class="chips" data-seg="dia"><button type="button" data-v="${hj}" class="chip ${l.data === hj && !dataLivre ? 'on' : ''}">Hoje</button><button type="button" data-v="${somaDias(hj, -1)}" class="chip ${l.data === somaDias(hj, -1) && !dataLivre ? 'on' : ''}">Ontem</button><button type="button" data-v="outra" class="chip ${dataLivre || (l.data !== hj && l.data !== somaDias(hj, -1)) ? 'on' : ''}">${ico('calendario', 'pq')} ${dataLivre || (l.data !== hj && l.data !== somaDias(hj, -1)) ? dm(l.data) : 'Outro'}</button></div>${dataLivre || (l.data !== hj && l.data !== somaDias(hj, -1)) ? `<input type="date" id="lnData" value="${l.data}" aria-label="Data">` : ''}</div>
      ${l.t !== 'x' && cts.length > 1 ? `<div class="campo"><span>${l.t === 'r' ? 'Cai em' : 'Sai de'}</span>${fichas('conta', cts.map(c => [c.id, c.n, c.cor]), l.conta)}</div>` : ''}
      <details class="mais-op" ${mais ? 'open' : ''}><summary>Mais opções</summary>
        ${novo && l.t === 'd' ? `<label class="campo"><span>Parcelar em quantas vezes</span><input id="lnP" inputmode="numeric" value="${parcelas}"></label>` : ''}
        ${novo && (l.t === 'd' || l.t === 'r') ? `<label class="tog"><input type="checkbox" id="lnM" ${todoMes ? 'checked' : ''}><span>Repetir todo mês</span></label>` : ''}
        ${!cart && !ehFixo ? `<label class="tog"><input type="checkbox" id="lnOk" ${l.ok === false ? 'checked' : ''}><span>Ainda não ${l.t === 'r' ? 'recebi' : 'paguei'}</span></label>` : ''}
        <label class="campo"><span>Anotação</span><input id="lnN" maxlength="140" value="${esc(l.nota || '')}"></label></details>
      <div class="pe-fixo ${novo ? '' : 'lin2'}">${novo ? '' : `<button class="btn perigo-s" data-x="apagar">${ico('lixo')} Apagar</button>`}<button class="btn p" data-x="ok">${ico('check')} Salvar</button></div>`;
    corpo.querySelector('details').ontoggle = e => { mais = e.target.open; };
  };
  pinta();
  if (novo) setTimeout(() => v('#lnV')?.focus(), 300);
  corpo.addEventListener('input', e => {
    if (e.target.id !== 'lnD' || tocouCat) return;
    const g = M.adivinharCat(e.target.value, l.t);
    if (g && g !== l.cat) { l.cat = g; const b = corpo.querySelector(`.cats [data-v="${g}"]`); if (b) corpo.querySelectorAll('.cats [data-v]').forEach(x => x.classList.toggle('on', x === b)); else { ler(); const p = e.target.selectionStart; pinta(); const i = v('#lnD'); i.focus(); i.setSelectionRange(p, p); } }
  });
  corpo.addEventListener('click', async e => {
    const fq = e.target.closest('[data-freq]');
    if (fq) { const x = F.lancs.find(y => y.id === fq.dataset.freq); Object.assign(l, { v: x.v, d: x.d, cat: x.cat, conta: contaDe(x.conta) ? x.conta : l.conta }); tocouCat = true; pinta(); return; }
    if (e.target.closest('[data-todas]')) { ler(); todas = true; pinta(); return; }
    const s = tocarSeg(e, corpo);
    if (s) {
      ler();
      if (s.nome === 't') { l.t = s.v; l.cat = null; tocouCat = false; l.para = s.v === 'g' ? F.metas.find(m => !m.arq)?.id : null; if (s.v !== 'd' && ehCartao(l.conta)) l.conta = F.cfg.contaPadrao; pinta(); }
      if (s.nome === 'cat') { l.cat = s.v; tocouCat = true; }
      if (s.nome === 'conta') { l.conta = s.v; pinta(); }
      if (s.nome === 'para') l.para = s.v;
      if (s.nome === 'dia') { if (s.v === 'outra') { dataLivre = true; pinta(); const d = v('#lnData'); try { d.showPicker(); } catch (x) { d.focus(); } } else { dataLivre = false; l.data = s.v; pinta(); } }
      return;
    }
    const x = e.target.closest('[data-x]')?.dataset.x;
    if (x === 'apagar') { const c = { ...lanc }; await apagarLanc(lanc.id); avisarMenus(); f.fechar(() => { depois(); toastAcao('Lançamento apagado.', 'Desfazer', async () => { await salvarLanc(c); depois(); }); }); return; }
    if (x !== 'ok') return;
    ler();
    if (!l.v) { toast('Digite o valor.'); v('#lnV').focus(); return; }
    if ((l.t === 'x' && (!l.para || l.para === l.conta))) { toast('Escolha duas contas diferentes.'); return; }
    if ((l.t === 'g' || l.t === 'u') && !l.para) l.para = F.metas.find(m => !m.arq)?.id;
    if (l.t === 'd' || l.t === 'r') l.cat ||= l.t === 'd' ? 'outros' : 'outrasr';
    if (!l.conta || !contaDe(l.conta)) l.conta = (await garantirConta()).id;
    if (ehCartao(l.conta)) l.ok = true;
    let msg = { d: 'Gasto', r: 'Receita', x: 'Transferência', g: 'Valor', u: 'Resgate' }[l.t] + ({ d: ' lançado', r: ' lançada', x: ' lançada', g: ' guardado', u: ' lançado' }[l.t]) + `: ${reais(l.v)}.`, desfaz;
    if (novo && (parcelas > 1 || todoMes)) {
      const ym = ymDe(l.data), dia = +l.data.slice(8), parte = Math.floor(l.v / parcelas), resto = l.v - parte * parcelas;
      const fx = await salvarFixo({ t: l.t, v: todoMes ? l.v : parte, d: l.d || catDe(l.cat)?.n, cat: l.cat, conta: l.conta, dia, de: ym, ...(todoMes ? {} : { n: parcelas, exc: resto ? { [ym]: { v: parte + resto } } : undefined }) });
      // a primeira já saiu hoje (no cartão, quem cuida é a fatura)
      let l1 = null;
      if (!ehCartao(l.conta) && l.ok !== false && l.data <= iso()) l1 = await pagar({ ...M.ocorrencia(fx, ym), t: fx.t, d: fx.d, cat: fx.cat, conta: fx.conta, fx, ym }, { data: l.data });
      msg = todoMes ? 'Agora repete todo mês.' : `${parcelas}x de ${reais(parte)}.`;
      desfaz = async () => { const { apagarFixo } = await import('./fin-estado.js'); if (l1) await apagarLanc(l1.id); await apagarFixo(fx.id); };
    } else { const s = await salvarLanc(l); desfaz = async () => { if (lanc) await salvarLanc(lanc); else await apagarLanc(s.id); }; }
    avisarMenus();
    const lim = l.t === 'd' && M.limites(ymDe(l.data)).find(y => y.cat.id === l.cat);
    if (lim && lim.pct >= 0.8) msg += lim.resta >= 0 ? ` ${lim.cat.n}: restam ${reais(lim.resta)} do limite.` : ` ${lim.cat.n} passou ${reais(-lim.resta)} do limite.`;
    f.fechar(() => { depois(); toastAcao(msg, 'Desfazer', async () => { await desfaz(); avisarMenus(); depois(); }); });
  });
}

// ======================= EXTRATO =======================
export function telaExtrato(main) {
  const p = parametros(); let q = '', filtro = p.get('t') || 'tudo', cat = p.get('cat'), aberta = false;
  const norm = s => String(s || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
  const lista = () => M.itensDoMes(mesAtual()).filter(i => (filtro === 'tudo' || i.t === filtro || (filtro === 'g' && i.t === 'u')) && (!cat || (i.cat || 'outros') === cat) && (!q || norm(`${nomeItem(i)} ${catDe(i.cat)?.n} ${contaDe(i.conta)?.n} ${i.nota}`).includes(norm(q))));
  const corpo = () => {
    const l = lista(), hj = iso(), prev = l.filter(i => !i.ok || i.previsto), feitos = l.filter(i => i.ok && !i.previsto), dias = {};
    for (const i of feitos) (dias[i.data] ||= []).push(i);
    const liq = xs => xs.reduce((a, i) => a + (i.t === 'r' ? i.v : i.t === 'd' ? -i.v : 0), 0), tr = i => `<button class="item" data-item="${i.chave}">${bolha(iconeItem(i), corItem(i), 'p')}<span class="item-t"><b>${esc(nomeItem(i))}</b><small>${esc([i.t === 'x' ? `${contaDe(i.conta)?.n || '?'} para ${contaDe(i.para)?.n || '?'}` : catDe(i.cat)?.n !== nomeItem(i) ? catDe(i.cat)?.n : '', parcTxt(i.parc), i.t !== 'x' && i.conta !== F.cfg.contaPadrao ? contaDe(i.conta)?.n : '', i.nota].filter(Boolean).join(' · '))}</small></span><b class="num ${i.t === 'r' || i.t === 'u' ? 'pos' : i.t === 'x' ? 'mut' : ''}">${reais(i.t === 'r' || i.t === 'u' ? i.v : i.t === 'x' ? i.v : -i.v, { sinal: i.t !== 'x' })}</b></button>`;
    return `${prev.length ? `<details class="card prev" ${aberta || !feitos.length ? 'open' : ''}><summary><b>Previsto</b><span class="mut peq">${prev.length} ${prev.length === 1 ? 'item' : 'itens'} · ${reais(liq(prev), { sinal: true })}</span></summary>${prev.map(tr).join('')}</details>` : ''}
      ${Object.entries(dias).map(([d, xs]) => `<section class="card dia-x"><div class="cab"><h3>${d === hj ? 'Hoje' : d === somaDias(hj, -1) ? 'Ontem' : Maiu(SEMANA[deIso(d).getDay()])}, ${dm(d)}</h3><span class="mut peq num">${liq(xs) ? reais(liq(xs), { sinal: true }) : ''}</span></div>${xs.map(tr).join('')}</section>`).join('')}
      ${l.length ? '' : `<div class="card vazio-card">${ico('extrato')}<b>${q || cat || filtro !== 'tudo' ? 'Nada com esse filtro' : 'Nada lançado neste mês'}</b>${q || cat || filtro !== 'tudo' ? '<button class="btn s mini-b" data-a="limpar">Limpar filtros</button>' : `<button class="btn p" data-a="lancar">${ico('mais')} Lançar</button>`}</div>`}`;
  };
  const desenhar = () => {
    const r = M.resumoMes(mesAtual());
    main.innerHTML = `<div class="pag">${topoMes('Extrato')}
      <div class="busca">${ico('busca')}<input id="exQ" type="search" placeholder="Buscar" value="${esc(q)}" aria-label="Buscar no extrato"></div>
      ${fichas('t', [['tudo', 'Tudo'], ['d', 'Gastos'], ['r', 'Receitas'], ...(r.guarda ? [['g', 'Guardado']] : []), ...(F.contas.length > 1 ? [['x', 'Transferências']] : [])], filtro, 'rolar')}
      ${cat ? `<div class="chips"><button class="chip on" data-a="semcat">${ico(catDe(cat)?.ic || 'pontos', 'pq')} ${esc(catDe(cat)?.n || 'Categoria')} ${ico('x', 'pq')}</button></div>` : ''}
      <div id="exL">${corpo()}</div>
      ${F.lancs.length ? `<button class="btn s" data-a="csv">${ico('baixar')} Baixar planilha (CSV)</button>` : ''}</div>`;
  };
  desenhar();
  aoAtualizar(desenhar);
  main.oninput = e => { if (e.target.id === 'exQ') { q = e.target.value; $('#exL', main).innerHTML = corpo(); } };
  main.onclick = async e => {
    if (await toqueTopo(e, desenhar)) return;
    const s = tocarSeg(e, main);
    if (s) { filtro = s.v; $('#exL', main).innerHTML = corpo(); return; }
    const it = e.target.closest('[data-item]'), a = e.target.closest('[data-a]')?.dataset.a;
    if (it) { aberta = !!$('.prev[open]', main); const i = lista().find(x => x.chave === it.dataset.item); if (i.lanc && !i.fixo) abrirLancar({ lanc: i.lanc, depois: desenhar }); else folhaConta({ ...i, ym: i.ym || ymDe(i.data), fx: i.fx || F.fixos.find(x => x.id === i.fixo) }, desenhar); return; }
    if (a === 'semcat') { cat = null; desenhar(); }
    if (a === 'limpar') { q = ''; cat = null; filtro = 'tudo'; desenhar(); }
    if (a === 'lancar') abrirLancar({ depois: desenhar });
    if (a === 'csv') {
      const o = await escolher('Baixar planilha', [{ id: 'mes', n: `Só ${mesTxt(mesAtual())}`, ic: 'calendario' }, { id: 'tudo', n: 'Todos os lançamentos', ic: 'lista' }], { detalhe: 'Abre no Excel e no Google Planilhas.' });
      if (o) { const ls = F.lancs.filter(l => o === 'tudo' || (l.ym || ymDe(l.data)) === mesAtual()).sort((x, y) => x.data.localeCompare(y.data)); baixar(`financas-${o === 'tudo' ? 'tudo' : mesAtual()}.csv`, M.csv(ls), 'text/csv;charset=utf-8'); toast('Planilha salva em Downloads.'); }
    }
  };
}

// ======================= CONTA E CARTÃO =======================
async function pagarFatura(c, ym, depois) {
  const f = M.fatura(c, ym);
  if (f.st === 'paga') { const l = F.lancs.filter(x => x.t === 'x' && x.para === c.id && x.fat === ym).at(-1); if (l && await confirmar('Desfazer o pagamento desta fatura?', { ok: 'Desfazer' })) { await apagarLanc(l.id); depois(); } return; }
  if (!f.falta) return;
  const de = await garantirConta();
  if (!await confirmar(`Pagar ${reais(f.falta)} da fatura ${c.n}?`, { ok: 'Paguei', detalhe: `Sai de ${de.n}. Os gastos já contaram no dia de cada compra, então isso não conta de novo.` })) return;
  const l = await salvarLanc({ t: 'x', v: f.falta, data: iso(), d: `Fatura ${c.n}`, conta: de.id, para: c.id, ok: true, fat: ym });
  depois();
  toastAcao('Fatura paga.', 'Desfazer', async () => { await apagarLanc(l.id); depois(); });
}
export function telaConta(main, id) {
  const c0 = contaDe(id);
  if (!c0) { ir('#/financas', true); return; }
  let ym = c0.tipo === 'cartao' ? M.faturaDaVez(c0) : null;
  const desenhar = () => {
    const c = contaDe(id), cart = c.tipo === 'cartao', f = cart && M.fatura(c, ym), usado = cart ? M.usadoNoCartao(c) : 0;
    const itens = cart ? [...f.itens].sort((a, b) => b.data.localeCompare(a.data)) : F.lancs.filter(l => l.conta === id || l.para === id).sort((a, b) => b.data.localeCompare(a.data) || b.criado - a.criado).slice(0, 80);
    const st = { aberta: 'aberta', fechada: 'fechada', paga: 'paga', atrasada: 'atrasada' };
    main.innerHTML = `<div class="pag"><header class="topo"><button class="ib" data-a="voltar" aria-label="Voltar">${ico('voltar')}</button><h1 class="h-ex">${esc(c.n)}</h1><button class="ib" data-a="editar" aria-label="Editar">${ico('lapis')}</button></header>
      ${cart ? `<div class="card destaque hero-f"><div class="cab"><button class="ib s" data-fat="-1" aria-label="Fatura anterior">${ico('voltar')}</button><div class="rot">Fatura de ${mesTxt(ym)} · ${st[f.st]}</div><button class="ib s" data-fat="1" aria-label="Próxima fatura">${ico('seta')}</button></div><b class="valor-g">${reais(f.total)}</b><p class="mut">Compras de ${dm(f.ini)} a ${dm(f.fim)}. Fecha ${dm(f.fecha)}, vence ${dm(f.vence)}.</p>
          ${f.total > 0 ? `<button class="btn ${f.st === 'paga' ? 's' : 'p'}" data-a="pagar">${ico(f.st === 'paga' ? 'trocar' : 'check')} ${f.st === 'paga' ? 'Desfazer pagamento' : `Pagar ${reais(f.falta)}`}</button>` : ''}</div>
        ${c.limite ? `<div class="card"><div class="cab"><h3>Limite</h3><span class="num">${reais(Math.max(0, c.limite - usado))} livres</span></div><div class="barra"><i style="width:${Math.min(100, usado / c.limite * 100).toFixed(0)}%"></i></div><p class="mut peq">${reais(usado)} usados de ${reais(c.limite)}, com as parcelas que faltam.</p></div>` : ''}`
      : `<div class="card destaque hero-f"><div class="rot">Saldo hoje</div><b class="valor-g ${M.saldoConta(id) < 0 && !c.semSaldo ? 'neg' : ''}">${c.semSaldo ? 'não informado' : reais(M.saldoConta(id))}</b><button class="btn s" data-a="ajustar">${ico('lapis')} ${c.semSaldo ? 'Informar quanto tenho' : 'Corrigir o saldo'}</button></div>`}
      <div class="lin2"><button class="btn p" data-a="gasto">${ico('mais')} Gasto</button>${cart ? `<button class="btn s" data-a="editar">${ico('ajustes')} Ajustar cartão</button>` : `<button class="btn s" data-a="receita">${ico('mais')} Receita</button>`}</div>
      <div class="card">${itens.length ? itens.map(i => `<button class="item" data-l="${i.lanc?.id || i.id || ''}">${bolha(iconeItem(i), corItem(i), 'p')}<span class="item-t"><b>${esc(nomeItem(i))}</b><small>${dm(i.data)}${parcTxt(i.parc) ? ' · ' + parcTxt(i.parc) : ''}</small></span><b class="num">${reais((i.t === 'r' || i.t === 'u' || (i.t === 'x' && i.para === id) ? 1 : -1) * i.v, { sinal: true })}</b></button>`).join('') : `<p class="mut peq">${cart ? 'Nenhuma compra nesta fatura.' : 'Nenhum lançamento nesta conta.'}</p>`}</div></div>`;
  };
  desenhar();
  aoAtualizar(() => contaDe(id) ? desenhar() : false);
  main.onclick = async e => {
    const c = contaDe(id), ft = e.target.closest('[data-fat]'), l = e.target.closest('[data-l]'), a = e.target.closest('[data-a]')?.dataset.a;
    if (ft) { ym = somaMes(ym, +ft.dataset.fat); desenhar(); return; }
    if (l) { const x = F.lancs.find(y => y.id === l.dataset.l); if (x) abrirLancar({ lanc: x, depois: desenhar }); else toast('É uma parcela prevista: edite em Planejar, Fixas.'); return; }
    if (a === 'voltar') { if (history.length > 1) history.back(); else ir('#/financas', true); }
    if (a === 'editar') editarConta(c, () => { if (contaDe(id)) desenhar(); else ir('#/financas', true); });
    if (a === 'pagar') pagarFatura(c, ym, desenhar);
    if (a === 'gasto' || a === 'receita') abrirLancar({ t: a === 'gasto' ? 'd' : 'r', conta: id, depois: desenhar });
    if (a === 'ajustar') ajustarSaldo(c, desenhar);
  };
}
export function ajustarSaldo(c, depois) {
  const f = folha(`<h3 class="ft">Quanto tem em ${esc(c.n)} agora?</h3>${campoValor('sdV', c.semSaldo ? 0 : Math.max(0, M.saldoConta(c.id)), 'Saldo de hoje')}<label class="tog"><input type="checkbox" id="sdN" ${!c.semSaldo && M.saldoConta(c.id) < 0 ? 'checked' : ''}><span>Está no vermelho (negativo)</span></label><button class="btn p" id="sdOk">${ico('check')} Salvar</button>`);
  ligarValor(f.el);
  setTimeout(() => $('#sdV', f.el).focus(), 280);
  $('#sdOk', f.el).onclick = async () => { const v = lerValor(f.el, 'sdV') * ($('#sdN', f.el).checked ? -1 : 1); await salvarConta({ ...c, ini: (c.ini || 0) + v - M.saldoConta(c.id), semSaldo: false }); f.fechar(depois); };
}
export function editarConta(o, depois) {
  const c = o ? { ...o } : { n: '', tipo: 'corrente', cor: CORES[F.contas.length % CORES.length], ini: 0, fecha: 1, vence: 10, limite: 0 };
  const f = folha('', { classe: 'alta' }), corpo = document.createElement('div');
  f.el.append(corpo); ligarValor(corpo);
  const v = s => $(s, corpo);
  const ler = () => { c.n = v('#ctN').value.trim(); c.cor = valorSeg(corpo, 'cor') || c.cor; if (c.tipo === 'cartao') { c.fecha = Math.max(1, Math.min(31, +v('#ctF').value || 1)); c.vence = Math.max(1, Math.min(31, +v('#ctV').value || 10)); c.limite = lerValor(corpo, 'ctL'); } else if (!o && v('#ctS')) { c.ini = lerValor(corpo, 'ctS'); c.semSaldo = v('#ctS').value === ''; } };
  const pinta = () => {
    corpo.innerHTML = `<h3 class="ft">${o ? 'Editar' : 'Nova conta ou cartão'}</h3>${o ? '' : fichas('tipo', Object.entries(TIPOS_CONTA).map(([k, x]) => [k, x.n, null, x.ic]), c.tipo)}
      <label class="campo"><span>Nome</span><input id="ctN" maxlength="30" value="${esc(c.n)}" placeholder="Ex.: ${{ corrente: 'Banco', dinheiro: 'Carteira', poupanca: 'Poupança', vale: 'Vale-refeição', cartao: 'Cartão do banco' }[c.tipo]}"></label>
      ${c.tipo === 'cartao' ? `<div class="lin2"><label class="campo"><span>Dia que fecha</span><input id="ctF" inputmode="numeric" value="${c.fecha}"></label><label class="campo"><span>Dia que vence</span><input id="ctV" inputmode="numeric" value="${c.vence}"></label></div>${campoValor('ctL', c.limite, 'Limite (opcional)')}` : o ? '' : campoValor('ctS', 0, 'Quanto tem hoje (opcional)')}
      <div class="campo"><span>Cor</span>${campoCores(CORES, c.cor)}</div>
      <div class="pe-fixo lin2">${o ? `<button class="btn perigo-s" data-x="apagar">${ico('lixo')} Apagar</button>` : '<button class="btn s" data-fechar>Cancelar</button>'}<button class="btn p" data-x="ok">Salvar</button></div>`;
  };
  pinta();
  corpo.addEventListener('click', async e => {
    const s = tocarSeg(e, corpo);
    if (s?.nome === 'tipo') { ler(); c.tipo = s.v; pinta(); return; }
    const x = e.target.closest('[data-x]')?.dataset.x;
    if (x === 'ok') { ler(); if (!c.n) c.n = TIPOS_CONTA[c.tipo].n; await salvarConta(c); f.fechar(depois); }
    if (x === 'apagar') f.fechar(async () => {
      const n = F.lancs.filter(l => l.conta === o.id || l.para === o.id).length;
      if (!await confirmar(`Apagar "${o.n}"?`, { ok: 'Apagar', perigo: true, detalhe: n ? `Os ${n} lançamentos dela continuam no extrato, mas sem conta.` : '' })) return;
      await apagarConta(o.id); depois();
    });
  });
}
