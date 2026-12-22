/* Forja: abertura, as três áreas (Treino, Rotina e Finanças), rotas, tela Hoje do treino, perfil/ajustes e boas-vindas. */
import * as DB from './db.js';
import { S, carregar, lerTreino, gravandoAtivo, salvarPerfil, diaDe, salvarDia, idx, tend, PERFIL_PADRAO } from './estado.js';
import { EX, MUSCULOS, PROGRAMAS, DIAS, EQUIP } from './exercicios.js';
import * as C from './calc.js';
import { $, esc, ico, toast, toastAcao, ir, anel, barra, mapaCorpo, corRec, fmtKg, fmtData, fmtDur, temFolha, fecharFolhas, aoAtualizar, refazerTela } from './ui.js';
import * as T from './telas-treino.js';
import * as D from './telas-dieta.js';
import * as IA from './telas-ia.js';
import { R, carregarRotina, lerRotina, esquecer } from './rotina-estado.js';
import { carregarFinancas, lerFinancas, esquecerF } from './fin-estado.js';
import { contasDoMes, faturasAPagar, ymHoje } from './fin-calc.js';
import { telaRotina } from './telas-rotina.js';
import { telaHabitos, telaHabito } from './telas-habitos.js';
import { telaSemana } from './telas-semana.js';
import { telaFoco, retomarFoco, focoTrocado } from './telas-foco.js';
import { telaEvolucao, telaAjustesRotina } from './telas-evolucao.js';
import { telaFinancas, telaExtrato, telaConta, abrirLancar } from './telas-financas.js';
import { telaPlanejar, telaAnalise, telaAjustesFin } from './telas-fin-plano.js';
import { telaDados, telaPlano } from './dados.js';
import { armarAvisos, atualizarAvisos, carregarMensagens, lerMensagens } from './avisos.js';
import { telaMensagem, telaMensagens } from './telas-mensagens.js';
import { telaSincronia, linkSinc } from './telas-sincronia.js';
import { abrirVoz } from './telas-voz.js';
import { agora, iniciar, ligarTela, reler, sincronizar, sinc } from './sincronia.js';

const main = $('#main');
let limpar = null;

// ---------------- áreas ----------------
/** As três abas de cima. Cada uma tem a sua cor (body[data-area]) e as suas abas de baixo: [id, nome, endereço, ícone]. */
const AREAS = {
  treino: { n: 'Treino', ic: 'treino', ini: '#/hoje', abas: [['hoje', 'Hoje', '#/hoje'], ['treino', 'Treino', '#/treino'], ['ia', 'IA', '#/ia'], ['dieta', 'Dieta', '#/dieta'], ['progresso', 'Progresso', '#/progresso']] },
  rotina: { n: 'Rotina', ic: 'habitos', ini: '#/rotina', abas: [['rotina', 'Hoje', '#/rotina', 'sol'], ['habitos', 'Hábitos', '#/rotina/habitos', 'habitos'], ['semana', 'Semana', '#/rotina/semana', 'semana'], ['foco', 'Foco', '#/rotina/foco', 'foco'], ['evolucao', 'Evolução', '#/rotina/evolucao', 'progresso']] },
  financas: { n: 'Finanças', ic: 'carteira', ini: '#/financas', abas: [['financas', 'Resumo', '#/financas', 'resumo'], ['extrato', 'Extrato', '#/financas/extrato', 'extrato'], ['lancar', 'Lançar', '', 'mais'], ['planejar', 'Planejar', '#/financas/planejar', 'planejar'], ['analise', 'Análise', '#/financas/analise', 'analise']] }
};

// ---------------- rotas ----------------
/** [endereço, tela, área]. Sem área: a tela é das três e fica com a cor da área em que a pessoa estava. */
const ROTAS = [
  [/^#\/hoje$/, () => telaHoje(), 'treino'],
  [/^#\/treino$/, () => T.telaTreino(main), 'treino'],
  [/^#\/treino\/gerar$/, () => T.telaGerar(main), 'treino'],
  [/^#\/treino\/ativo$/, () => T.telaAtivo(main), 'treino'],
  [/^#\/treino\/h\/([\w-]+)$/, m => T.telaTreinoFeito(main, m[1]), 'treino'],
  [/^#\/treino\/resumo\/([\w-]+)$/, m => T.telaResumo(main, m[1]), 'treino'],
  [/^#\/exercicios$/, () => T.telaBiblioteca(main), 'treino'],
  [/^#\/ex\/([\w-]+)$/, m => T.telaExercicio(main, m[1]), 'treino'],
  [/^#\/ia$/, () => IA.telaIA(main), 'treino'],
  [/^#\/ia\/sessao$/, () => IA.telaSessao(main), 'treino'],
  [/^#\/ia\/r\/([\w-]+)$/, m => IA.telaRelatorioSalvo(main, m[1]), 'treino'],
  [/^#\/dieta$/, () => D.telaDieta(main), 'treino'],
  [/^#\/progresso$/, () => D.telaProgresso(main), 'treino'],
  [/^#\/ajustes$/, () => telaAjustes(), 'treino'],
  [/^#\/boas-vindas$/, () => telaBoasVindas(), 'treino'],
  [/^#\/rotina$/, () => telaRotina(main), 'rotina'],
  [/^#\/rotina\/habitos$/, () => telaHabitos(main), 'rotina'],
  [/^#\/rotina\/h\/([\w-]+)$/, m => telaHabito(main, m[1]), 'rotina'],
  [/^#\/rotina\/semana$/, () => telaSemana(main), 'rotina'],
  [/^#\/rotina\/foco$/, () => telaFoco(main), 'rotina'],
  [/^#\/rotina\/evolucao$/, () => telaEvolucao(main), 'rotina'],
  [/^#\/rotina\/ajustes$/, () => telaAjustesRotina(main), 'rotina'],
  [/^#\/rotina\/mensagens$/, () => telaMensagens(main), 'rotina'],
  [/^#\/rotina\/msg$/, () => telaMensagem(main), 'rotina'],
  [/^#\/financas$/, () => telaFinancas(main), 'financas'],
  [/^#\/financas\/extrato$/, () => telaExtrato(main), 'financas'],
  [/^#\/financas\/conta\/([\w-]+)$/, m => telaConta(main, m[1]), 'financas'],
  [/^#\/financas\/planejar$/, () => telaPlanejar(main), 'financas'],
  [/^#\/financas\/analise$/, () => telaAnalise(main), 'financas'],
  [/^#\/financas\/ajustes$/, () => telaAjustesFin(main), 'financas'],
  [/^#\/dados$/, () => telaDados(main)],
  [/^#\/plano$/, () => telaPlano(main)],
  [/^#\/sincronia$/, () => telaSincronia(main)]
];
/** Aba de baixo que fica acesa em cada endereço. */
const abaDe = h => h.startsWith('#/treino') || h.startsWith('#/ex') ? 'treino' : h.startsWith('#/ia') ? 'ia' : h.startsWith('#/rotina/h/') ? 'habitos' : h.startsWith('#/financas/conta') ? 'financas' : /^#\/(rotina|financas)\/(?!ajustes|mens|msg)/.test(h) ? h.split('/')[2] : h.split('/')[1];

let diaDaTela = '';
function rota() {
  let h = (location.hash || '#/hoje').split('?')[0];
  if (h === '#/voz') { // atalho "Falar" do ícone: a tela de sempre, já com o microfone aberto por cima
    const a = document.body.dataset.area || 'treino';
    history.replaceState(null, '', AREAS[a === 'treino' && !S.perfil ? 'rotina' : a].ini);
    rota(); falarComForja(); return;
  }
  let r = ROTAS.find(([re]) => re.test(h));
  if (!r) { r = ROTAS[0]; h = '#/hoje'; }
  // só o Treino precisa do perfil: Rotina e Finanças abrem direto
  if (r[2] === 'treino' && !S.perfil && h !== '#/boas-vindas') { location.replace('#/boas-vindas'); return; }
  if (temFolha()) fecharFolhas();
  try { limpar?.(); } catch (e) { console.warn(e); }
  limpar = null;
  main.onclick = main.onchange = main.oninput = main.onkeydown = main.onpointerdown = main.onpointermove = main.onpointerup = main.onpointercancel = main.oncontextmenu = main.onsubmit = null;
  esquecer(); esquecerF(); aoAtualizar(null);
  diaDaTela = C.iso();
  const antes = document.body.dataset.area, area = r[2] || antes || 'treino';
  if (area !== antes) { document.body.dataset.area = area; DB.kvSalvar('app_area', area).catch(() => {}); }
  document.body.dataset.menu = abaDe(h); // nome diferente do data-aba das telas: senão um toque no vazio troca a aba delas
  document.body.classList.toggle('sem-nav', h === '#/boas-vindas' || h === '#/ia/sessao' || h === '#/rotina/msg');
  document.body.classList.toggle('sem-areas', h === '#/ia/sessao' || h === '#/rotina/msg');
  document.body.classList.toggle('areas-soltas', h === '#/treino/ativo');
  window.scrollTo(0, 0);
  try { limpar = r[1](h.match(r[0])) || null; }
  catch (e) { console.error(e); main.innerHTML = `<div class="pag"><div class="card"><h3>Algo deu errado nesta tela.</h3><p class="mut">${esc(e.message)}</p><a class="btn s" href="${AREAS[area].ini}">Voltar ao início</a></div></div>`; }
  menus();
}
/** Desenha as abas de cima e de baixo (com um ponto no que está em andamento ou vencendo). */
export function menus() {
  const area = document.body.dataset.area || 'treino', aba = document.body.dataset.menu;
  const pontos = { treino: !!S.ativo, rotina: !!R.foco, financas: contasDoMes(ymHoje()).some(c => c.t === 'd' && (c.st === 'atrasada' || c.st === 'hoje') && !c.semDia) || faturasAPagar(C.iso()).length > 0 };
  $('#areas').innerHTML = `<div>${Object.entries(AREAS).map(([id, a]) => `<a href="${a.ini}" class="${id === area ? 'on' : ''}" ${id === area ? 'aria-current="page"' : ''}>${ico(a.ic)}<span>${a.n}</span>${pontos[id] && id !== area ? '<b class="ponto"></b>' : ''}</a>`).join('')}<button type="button" class="mic" data-voz aria-label="Falar com o Forja">${ico('mic')}</button></div>`;
  $('#nav').innerHTML = AREAS[area].abas.map(([id, n, href, ic]) => id === 'lancar' ? `<button type="button" class="nav-mais" data-lancar><i>${ico(ic)}</i><span>${n}</span></button>`
    : `<a href="${href}" data-aba="${id}" class="${aba === id ? 'on' : ''}" ${aba === id ? 'aria-current="page"' : ''}>${ico(ic || id)}<span>${n}</span>${(id === 'treino' && S.ativo) || (id === 'foco' && R.foco) ? '<b class="ponto"></b>' : ''}</a>`).join('');
}
addEventListener('hashchange', rota);
addEventListener('fj-menus', menus);
for (const barraNav of [$('#areas'), $('#nav')]) barraNav.addEventListener('click', e => {
  if (e.target.closest('[data-lancar]')) { abrirLancar({ depois: rota }); return; }
  if (e.target.closest('[data-voz]')) { falarComForja(); return; }
  const a = e.target.closest('a[href]');
  if (!a) return;
  e.preventDefault();
  if (a.getAttribute('href') === location.hash) rota(); else ir(a.getAttribute('href'), true);
});
export const rerender = () => rota();
/** O microfone, por cima de qualquer tela. Ao fechar, a tela de baixo mostra o que mudou (menos onde há algo aberto pela metade). */
const falarComForja = () => abrirVoz({ depois: () => {
  if (PRESAS.test(location.hash) || location.hash.startsWith('#/treino/ativo')) return;
  const y = scrollY;
  esquecer(); esquecerF();
  if (!refazerTela()) rota();
  scrollTo(0, y); menus();
} });
// com o teclado aberto a tela encolhe: as folhas sobem junto e as barras de baixo saem do caminho
let altura = innerHeight, largura = innerWidth;
addEventListener('resize', () => {
  if (innerWidth !== largura) { largura = innerWidth; altura = innerHeight; }
  altura = Math.max(altura, innerHeight);
  document.body.classList.toggle('teclado', innerHeight < altura - 140 && /^(INPUT|TEXTAREA)$/.test(document.activeElement?.tagName));
});
// o dia virou com o app aberto em segundo plano: redesenha
document.addEventListener('visibilitychange', () => { if (!document.hidden && diaDaTela && diaDaTela !== C.iso() && !S.ativo && !temFolha()) rota(); });

// o Opa Forja pode ter gravado enquanto este app dormia em segundo plano, sem ouvir o aviso da outra janela: compara o carimbo dele
let carimbo = null;
const olharCarimbo = async (primeira = false) => { const x = await DB.kvLer('app_opa').catch(() => null) || 0; if (!primeira && x !== carimbo) reler(); carimbo = x; };
document.addEventListener('visibilitychange', () => { if (!document.hidden && carimbo !== null) olharCarimbo(); });

// ---------------- sincronia ----------------
/*
 * O que chega de outro aparelho só entra na tela quando ninguém está no meio de algo: folha aberta, dedo na tela, lista rolando,
 * texto sendo escrito ou uma tela que só grava no fim. Enquanto isso, espera; assim nada pula debaixo do dedo.
 */
const PRESAS = /^#\/(boas-vindas|ajustes|plano|treino\/gerar|ia\/sessao)(\?|$)/;
let dedo = false, mexeu = 0, escreveu = 0;
for (const [ev, v] of [['pointerdown', true], ['pointerup', false], ['pointercancel', false]]) addEventListener(ev, () => { dedo = v; mexeu = Date.now(); }, { capture: true, passive: true });
addEventListener('scroll', () => { mexeu = Date.now(); }, { capture: true, passive: true });
for (const ev of ['focusin', 'input', 'keydown']) addEventListener(ev, () => { escreveu = Date.now(); }, { capture: true, passive: true });
const escrevendo = () => { const a = document.activeElement; return (/^(TEXTAREA|SELECT)$/.test(a?.tagName) || (a?.tagName === 'INPUT' && !/^(checkbox|radio|button)$/.test(a.type))) && Date.now() - escreveu < 12e4; };
const ocupada = () => temFolha() || dedo || Date.now() - mexeu < 450 || gravandoAtivo() || escrevendo() || PRESAS.test(location.hash);

/** Dados novos no banco (chaves "loja|id"; "*" é tudo): troca a memória de uma vez e redesenha onde a pessoa está. */
async function chegou(chaves) {
  const toca = re => chaves.some(k => k === '*' || re.test(k)), foco = R.foco, ativo = S.ativo, tr = toca(/^(kv\|)?(?!kv|[rfs]_|app_)/), ro = toca(/^(kv\|)?r_/), fi = toca(/^(kv\|)?f_/);
  const ler = [tr && lerTreino, ro && lerRotina, ro && lerMensagens, fi && lerFinancas].filter(Boolean);
  for (;;) { // se algo for gravado aqui durante a leitura, lê de novo
    const g = DB.gravacoes, l = await Promise.all(ler.map(f => f()));
    if (g === DB.gravacoes) { l.forEach(f => f()); break; }
  }
  DB.trocaFeita();
  if (ro) { await focoTrocado(foco); retomarFoco(); atualizarAvisos(); }
  if (S.ativo !== ativo) T.iniciarDescanso();
  const area = document.body.dataset.area, aqui = location.hash.split('?')[0], y = scrollY;
  // a Rotina também mostra treino e contas; o treino aberto só muda se ele mesmo mudou
  if (aqui === '#/treino/ativo' ? S.ativo !== ativo : chaves.includes('*') || area === 'rotina' || /^#\/(dados|sincronia)$/.test(aqui) || (area === 'treino' ? tr : fi)) {
    esquecer(); esquecerF();
    if (!refazerTela()) rota();
    scrollTo(0, y);
  }
  menus();
}
ligarTela({ ocupada, mudou: chegou, pressa: () => !!(R.foco && !R.foco.pausado) || !!S.ativo });
addEventListener('fj-sinc-fim', () => { toast('A sincronia foi encerrada em outro aparelho. Os seus dados continuam aqui.', 5000); if (location.hash.startsWith('#/sincronia')) rota(); });

// ---------------- Hoje ----------------
const DICAS = [
  'Progressão é o que faz crescer: tente 1 repetição ou um pouco de carga a mais que da última vez.',
  'Descanse 2–3 min nos exercícios pesados e 1–1,5 min nos isolados.',
  'Proteína espalhada em 3–5 refeições ajuda a bater a meta sem esforço.',
  'Dormir 7–9 horas faz tanta diferença quanto o treino.',
  'Pese-se de manhã, depois do banheiro e antes de comer: o app calcula a tendência e ignora o vaivém de água.',
  'Desça devagar (2–3 s): a fase excêntrica também constrói músculo.',
  'Na dúvida da técnica, grave a série de lado e mande para o Corretor de IA.',
  'Chegar perto da falha (1–2 repetições sobrando) é o ponto ideal para a maioria das séries.',
  'Beba água ao longo do dia; a urina clara é um bom sinal de hidratação.',
  'Trocar exercícios de tempos em tempos evita platô e sobrecarga sempre no mesmo ponto.'
];

function telaHoje() {
  const p = S.perfil, hoje = C.iso(), d = diaDe(hoje), tt = C.totais(d);
  const tnd = tend(), ult = tnd.at(-1), ritmo = C.ritmo(tnd);
  const med = C.gastoMedido(S.dias);
  const m = C.metas(p, ult?.t, med.ok ? med.gasto : null);
  const rec = C.recuperacao(S.treinos);
  const sug = C.sugerirDia(p.programa, S.treinos, rec);
  const feitoHoje = S.treinos.filter(t => C.iso(new Date(t.inicio)) === hoje);
  const h = new Date().getHours();
  const saud = h < 5 ? 'Boa noite' : h < 12 ? 'Bom dia' : h < 18 ? 'Boa tarde' : 'Boa noite';
  const seq = C.sequencia(S.treinos);
  const semana = semanaAtual();
  const pct = v => Math.min(1, v);

  let cardTreino;
  if (S.ativo) {
    cardTreino = `<div class="card destaque"><div class="rot">${ico('fogo')} Treino em andamento</div><h2>${esc(S.ativo.nome || 'Treino')}</h2>
      <p class="mut">Começou ${fmtDur(agora() - S.ativo.inicio)} atrás · ${S.ativo.exs.length} exercícios</p>
      <a class="btn p" href="#/treino/ativo">${ico('play')} Continuar treino</a></div>`;
  } else {
    const f = feitoHoje.at(-1);
    cardTreino = `<div class="card destaque"><div class="rot">${ico('raio')} Treino de hoje</div>
      ${f ? `<p class="ok-txt">${ico('ok')} Você já treinou hoje: ${esc(f.nome)} (${fmtDur(f.fim - f.inicio)}).</p>` : ''}
      <h2>${esc(DIAS[sug.id].n)}</h2>
      <p class="mut">Músculos ${sug.rec}% recuperados${sug.ultimo ? ` · último treino: ${esc(DIAS[sug.ultimo].n)}` : ''}</p>
      <div class="lin2"><a class="btn p" href="#/treino/gerar?dia=${sug.id}">${ico('raio')} Montar treino</a><button class="btn s" data-a="livre">${ico('mais')} Treino livre</button></div></div>`;
  }

  main.innerHTML = `<div class="pag">
    <header class="topo"><div><div class="mut peq">${esc(fmtData(Date.now()))}</div><h1>${saud}${p.nome ? ', ' + esc(p.nome.split(' ')[0]) : ''}</h1></div>
      <a class="ib" href="#/ajustes" aria-label="Perfil e ajustes">${ico('ajustes')}</a></header>
    <button class="btn s so-instalar" data-a="instalar">${ico('baixar')} Instalar o Forja na tela inicial</button>
    <div class="duas"><div class="meia">${cardTreino}
    <div class="card">
      <div class="cab"><h3>Recuperação muscular</h3><a class="lnk" href="#/treino/gerar">Gerar treino ${ico('seta')}</a></div>
      <div class="mapa">${mapaCorpo(Object.fromEntries(Object.entries(rec).map(([k, v]) => [k, v >= 98 ? 'var(--corpo2)' : corRec(v)])))}</div>
      <div class="legenda"><span><i style="background:${corRec(20)}"></i>cansado</span><span><i style="background:${corRec(65)}"></i>recuperando</span><span><i style="background:${corRec(92)}"></i>quase pronto</span><span><i style="background:var(--corpo2)"></i>descansado</span></div>
      ${recBaixos(rec)}
    </div></div><div class="meia">
    <div class="grade2">
      <a class="card mini" href="#/dieta">
        <div class="rot">${ico('fogo')} Calorias</div>
        ${anel(tt.k / m.kcal, { tam: 96, esp: 10, html: `<b>${Math.round(tt.k)}</b><small>de ${m.kcal}</small>` })}
        <div class="peq mut centro">${tt.k <= m.kcal ? `faltam ${Math.round(m.kcal - tt.k)} kcal` : `${Math.round(tt.k - m.kcal)} kcal acima`}</div>
      </a>
      <div class="card mini">
        <div class="rot">${ico('agua')} Água</div>
        ${anel(d.agua / m.agua, { tam: 96, esp: 10, cor: 'var(--agua)', html: `<b>${C.fmtN(d.agua / 1000, 1)}</b><small>de ${C.fmtN(m.agua / 1000, 1)} L</small>` })}
        <div class="lin2 apertado"><button class="btn s mini-b" data-a="agua" data-ml="250">+250</button><button class="btn s mini-b" data-a="agua" data-ml="500">+500</button></div>
      </div>
    </div>
    <a class="card" href="#/dieta">
      <div class="cab"><h3>Proteína</h3><span class="num">${Math.round(tt.p)} / ${m.prot} g</span></div>${barra(pct(tt.p / m.prot), 'var(--prot)')}
      <div class="lin3 peq mut"><span>Carbo ${Math.round(tt.c)}/${m.carb} g</span><span>Gordura ${Math.round(tt.f)}/${m.gord} g</span></div>
    </a>
    <div class="card">
      <div class="cab"><h3>Peso</h3><a class="lnk" href="#/progresso">Ver gráfico ${ico('seta')}</a></div>
      ${ult ? `<div class="lin-num"><b class="grande">${fmtKg(ult.t)}</b><span>kg (tendência)</span></div>
        <p class="mut peq">${d.peso ? `Hoje: ${fmtKg(d.peso)} kg` : 'Ainda não se pesou hoje'}${ritmo != null ? ` · ${ritmo > 0 ? '+' : ''}${C.fmtN(ritmo, 2)} kg/semana` : ''}</p>`
        : '<p class="mut">Registre seu peso para ver a tendência.</p>'}
      ${d.peso ? '' : `<button class="btn s" data-a="peso">${ico('balanca')} Registrar peso de hoje</button>`}
    </div>
    <div class="card">
      <div class="cab"><h3>Esta semana</h3><span class="mut peq">${seq ? `${ico('fogo')} ${seq} semana${seq > 1 ? 's' : ''} seguidas` : ''}</span></div>
      <div class="semana">${semana.map(x => `<div class="${x.feito ? 'on' : ''} ${x.hoje ? 'hj' : ''}"><small>${x.n}</small><i>${x.feito ? ico('check') : ''}</i></div>`).join('')}</div>
      <p class="mut peq">${semana.filter(x => x.feito).length} de ${p.diasSemana} treinos planejados</p>
    </div>
    <div class="card dica">${ico('info')}<p>${esc(DICAS[Math.floor(Date.now() / 864e5) % DICAS.length])}</p></div></div></div>
  </div>`;

  main.onclick = async e => {
    const b = e.target.closest('[data-a]');
    if (!b) return;
    if (b.dataset.a === 'livre') T.iniciarTreino({ nome: 'Treino livre', exs: [] });
    if (b.dataset.a === 'agua') { const dd = diaDe(hoje); dd.agua = (dd.agua || 0) + +b.dataset.ml; await salvarDia(dd); toast(`+${b.dataset.ml} ml de água`); telaHoje(); }
    if (b.dataset.a === 'peso') D.pedirPeso(() => telaHoje());
    if (b.dataset.a === 'instalar') instalar();
  };
}

function recBaixos(rec) {
  const baixos = Object.entries(rec).filter(([, v]) => v < 70).sort((a, b) => a[1] - b[1]);
  if (!baixos.length) return '<p class="mut peq">Tudo recuperado: dá para treinar qualquer grupo.</p>';
  return `<div class="chips">${baixos.map(([m, v]) => `<span class="chip" style="--c:${corRec(v)}">${esc(MUSCULOS[m].n)} ${v}%</span>`).join('')}</div>`;
}

function semanaAtual() {
  const d0 = new Date(); d0.setHours(0, 0, 0, 0);
  const seg = new Date(d0); seg.setDate(d0.getDate() - ((d0.getDay() + 6) % 7));
  const feitos = new Set(S.treinos.map(t => C.iso(new Date(t.inicio))));
  return ['S', 'T', 'Q', 'Q', 'S', 'S', 'D'].map((n, i) => {
    const d = new Date(seg); d.setDate(seg.getDate() + i);
    return { n, feito: feitos.has(C.iso(d)), hoje: C.iso(d) === C.iso(d0) };
  });
}

// ---------------- formulário de perfil (boas-vindas e ajustes) ----------------
const opc = (lista, v) => lista.map(([k, n]) => `<option value="${k}" ${String(v) === String(k) ? 'selected' : ''}>${esc(n)}</option>`).join('');
const ATIV = [['sed', 'Sedentário (pouco movimento)'], ['leve', 'Leve (treina 1–3x/semana)'], ['mod', 'Moderado (treina 3–5x/semana)'], ['alto', 'Alto (treina 6–7x ou trabalho físico)'], ['atleta', 'Muito alto (2 treinos/dia)']];
const OBJP = [['perder', 'Perder gordura'], ['manter', 'Manter o peso'], ['ganhar', 'Ganhar massa']];
const OBJT = [['hipertrofia', 'Hipertrofia (6–15 reps)'], ['forca', 'Força (4–6 reps)'], ['resistencia', 'Resistência (12–20 reps)'], ['emagrecer', 'Emagrecimento (descanso curto)']];

function camposPerfil(p, completo) {
  return `
  <label class="campo"><span>Seu nome (opcional)</span><input id="fNome" autocomplete="given-name" value="${esc(p.nome)}"></label>
  <div class="lin2">
    <label class="campo"><span>Sexo (para as contas)</span><select id="fSexo">${opc([['m', 'Masculino'], ['f', 'Feminino']], p.sexo)}</select></label>
    <label class="campo"><span>Ano de nascimento</span><input id="fNasc" inputmode="numeric" maxlength="4" value="${esc(p.nasc)}"></label>
  </div>
  <div class="lin2">
    <label class="campo"><span>Altura (cm)</span><input id="fAlt" inputmode="numeric" value="${esc(p.altura)}"></label>
    <label class="campo"><span>Peso (kg)</span><input id="fPeso" inputmode="decimal" value="${esc(C.fmtN(tend().at(-1)?.kg || p.peso, 1))}"></label>
  </div>
  <label class="campo"><span>Objetivo com o peso</span><select id="fObjP">${opc(OBJP, p.objetivoPeso)}</select></label>
  ${completo ? `<label class="campo"><span>Meta de peso (kg, opcional)</span><input id="fMeta" inputmode="decimal" value="${esc(p.metaPeso ? C.fmtN(p.metaPeso, 1) : '')}"></label>` : ''}
  <label class="campo"><span>Nível de atividade</span><select id="fAtiv">${opc(ATIV, p.atividade)}</select></label>
  <label class="campo"><span>Foco do treino</span><select id="fObjT">${opc(OBJT, p.objetivo)}</select></label>
  <label class="campo"><span>Divisão de treino</span><select id="fProg">${opc(Object.entries(PROGRAMAS).map(([k, v]) => [k, `${v.n} — ${v.d}`]), p.programa)}</select></label>
  <div class="lin2">
    <label class="campo"><span>Treinos por semana</span><select id="fDias">${opc([2, 3, 4, 5, 6, 7].map(n => [n, n + 'x']), p.diasSemana)}</select></label>
    <label class="campo"><span>Duração do treino</span><select id="fDur">${opc([30, 45, 60, 75, 90].map(n => [n, n + ' min']), p.duracao)}</select></label>
  </div>
  <div class="campo"><span>Equipamentos que você tem</span><div class="chips sel" id="fEq">${Object.entries(EQUIP).map(([k, n]) => `<button type="button" class="chip ${p.equip.includes(k) ? 'on' : ''}" data-eq="${k}">${esc(n)}</button>`).join('')}</div></div>`;
}

function lerPerfil(raiz) {
  const v = id => raiz.querySelector('#' + id)?.value?.trim();
  const n = id => C.num(v(id));
  const out = {
    nome: v('fNome') || '', sexo: v('fSexo'), nasc: Math.round(n('fNasc')) || 1995, altura: Math.round(n('fAlt')) || 175,
    peso: n('fPeso') || 75, objetivoPeso: v('fObjP'), atividade: v('fAtiv'), objetivo: v('fObjT'), programa: v('fProg'),
    diasSemana: +v('fDias') || 4, duracao: +v('fDur') || 60,
    equip: [...raiz.querySelectorAll('#fEq .on')].map(b => b.dataset.eq)
  };
  if (raiz.querySelector('#fMeta')) out.metaPeso = n('fMeta') || null;
  if (!out.equip.length) out.equip = ['corpo'];
  if (out.nasc < 1920 || out.nasc > new Date().getFullYear() - 10) out.nasc = 1995;
  if (out.altura < 120 || out.altura > 230) out.altura = 175;
  if (out.peso < 30 || out.peso > 300) out.peso = 75;
  return out;
}

function telaBoasVindas() {
  const p = { ...PERFIL_PADRAO, ...(S.perfil || {}) };
  main.innerHTML = `<div class="pag boas">
    <div class="hero"><div class="logo">${ico('treino')}</div><h1>Forja</h1>
      <p>Treino com carga e progressão, gerador sem repetir exercícios, dieta, água, peso e um corretor de IA que analisa seus ângulos pela câmera.</p></div>
    <div class="card"><h3>Vamos ajustar para você</h3><p class="mut peq">Isso calcula suas metas de calorias, proteína e água. Dá para mudar depois em Ajustes.</p>
      ${camposPerfil(p, false)}
      <button class="btn p" id="bOk">${ico('check')} Começar</button>
      <p class="mut peq centro">Seus dados ficam só neste aparelho.</p></div>
    ${sinc.tem ? `<a class="card linha-link" href="#/sincronia">${ico('sinc')}<div><b>Já uso o Forja em outro aparelho</b><small>Trazer tudo de lá e manter os dois iguais</small></div>${ico('seta')}</a>` : ''}
  </div>`;
  ligarChips(main);
  $('#bOk').onclick = async () => {
    const dados = lerPerfil(main);
    await salvarPerfil({ ...dados, criado: Date.now() });
    const hoje = diaDe();
    if (!hoje.peso) { hoje.peso = dados.peso; await salvarDia(hoje); }
    pedirArmazenamento();
    location.replace('#/hoje');
  };
}

function ligarChips(raiz) {
  raiz.querySelectorAll('.chips.sel').forEach(c => c.addEventListener('click', e => {
    const b = e.target.closest('.chip');
    if (b) b.classList.toggle('on');
  }));
}

function telaAjustes() {
  const p = S.perfil, ult = tend().at(-1);
  const med = C.gastoMedido(S.dias);
  const m = C.metas(p, ult?.t, med.ok ? med.gasto : null);
  main.innerHTML = `<div class="pag">
    <header class="topo"><a class="ib" href="#/hoje" aria-label="Voltar">${ico('voltar')}</a><h1>Perfil e ajustes</h1><span></span></header>
    <button class="btn p so-instalar" id="bInstalar">${ico('baixar')} Instalar o Forja na tela inicial</button>
    ${/iPhone|iPad|iPod/.test(navigator.userAgent) && !navigator.standalone ? `<div class="card dica">${ico('info')}<p>No iPhone: toque em Compartilhar e depois em “Adicionar à Tela de Início” para usar o Forja como app.</p></div>` : ''}
    <div class="card"><h3>Você</h3>${camposPerfil(p, true)}</div>
    <div class="card"><h3>Metas do dia</h3>
      <p class="mut peq">Calculadas pela fórmula de Mifflin-St Jeor: metabolismo basal ${m.tmb} kcal, gasto ${m.formula} kcal.${med.ok ? ` Gasto medido pelos seus registros: ${med.gasto} kcal.` : ''}</p>
      ${med.ok ? `<label class="tog"><input type="checkbox" id="fMed" ${p.usarMedido ? 'checked' : ''}><span>Usar o gasto medido (mais preciso)</span></label>` : ''}
      <div class="lin3">
        <label class="campo"><span>Calorias</span><input id="fMK" inputmode="numeric" placeholder="${m.kcal}" value="${p.mKcal || ''}"></label>
        <label class="campo"><span>Proteína (g)</span><input id="fMP" inputmode="numeric" placeholder="${m.prot}" value="${p.mProt || ''}"></label>
        <label class="campo"><span>Água (ml)</span><input id="fMA" inputmode="numeric" placeholder="${m.agua}" value="${p.mAgua || ''}"></label>
      </div><p class="mut peq">Deixe em branco para usar o valor automático.</p></div>
    <div class="card"><h3>Academia</h3>
      <div class="lin2"><label class="campo"><span>Peso da barra (kg)</span><input id="fBarra" inputmode="decimal" value="${C.fmtN(p.barra, 2)}"></label>
      <label class="campo"><span>Anilhas que existem (kg)</span><input id="fAnil" inputmode="decimal" value="${esc(p.anilhas.map(a => C.fmtN(a, 2)).join('; '))}"></label></div>
      <label class="tog"><input type="checkbox" id="fTela" ${p.telaLigada ? 'checked' : ''}><span>Manter a tela ligada durante o treino</span></label>
      <label class="tog"><input type="checkbox" id="fNotif" ${p.notif ? 'checked' : ''}><span>Avisar o fim do descanso com notificação</span></label></div>
    <div class="card"><h3>Corretor de IA</h3>
      <label class="campo"><span>Precisão</span><select id="fPrec">${opc([['lite', 'Rápida (melhor para ao vivo)'], ['full', 'Alta (mais precisa, mais lenta)']], p.precisao)}</select></label>
      <label class="tog"><input type="checkbox" id="fVoz" ${p.voz ? 'checked' : ''}><span>Correções por voz</span></label>
      <label class="tog"><input type="checkbox" id="fResp" ${p.respiracao ? 'checked' : ''}><span>Guia de respiração por voz (inspira/solta)</span></label></div>
    <button class="btn p" id="bSalvar">${ico('check')} Salvar</button>
    ${linkSinc()}<a class="card linha-link" href="#/dados">${ico('cofre')}<div><b>Dados e backup</b><small>Guardar uma cópia, restaurar ou apagar</small></div>${ico('seta')}</a>
    <div class="card sobre"><h3>Sobre</h3><p class="mut peq">Forja ${esc(window.FORJA_VERSAO || '')}. Detecção de pose: MediaPipe (Google, licença Apache 2.0), roda no aparelho e o vídeo não sai dele. Fonte Archivo (SIL OFL). Valores de alimentos aproximados (TACO/USDA). As orientações não substituem um profissional de educação física ou nutrição.</p></div>
  </div>`;
  ligarChips(main);
  $('#bSalvar').onclick = async () => {
    const dados = lerPerfil(main);
    const num = id => Math.round(C.num($('#' + id).value)) || 0;
    const anil = $('#fAnil').value.split(/[;\s]+/).map(C.num).filter(x => x > 0);
    Object.assign(dados, {
      mKcal: num('fMK'), mProt: num('fMP'), mAgua: num('fMA'), usarMedido: !!$('#fMed')?.checked,
      barra: C.num($('#fBarra').value) || 20, anilhas: anil.length ? anil : PERFIL_PADRAO.anilhas,
      telaLigada: $('#fTela').checked, notif: $('#fNotif').checked,
      precisao: $('#fPrec').value, voz: $('#fVoz').checked, respiracao: $('#fResp').checked
    });
    if (dados.notif && 'Notification' in window && Notification.permission === 'default') {
      try { await Notification.requestPermission(); } catch (e) { /* sem suporte */ }
    }
    if (dados.notif && (!('Notification' in window) || Notification.permission !== 'granted')) {
      dados.notif = false;
      toast('As notificações estão bloqueadas neste aparelho. O aviso fica por vibração e som.', 4200);
    }
    const hoje = diaDe(), pesoAnt = tend().at(-1)?.kg;
    if (dados.peso && Math.abs(dados.peso - (pesoAnt || 0)) > 0.05) { hoje.peso = dados.peso; await salvarDia(hoje); }
    await salvarPerfil(dados);
    toast('Ajustes salvos.');
    ir('#/hoje');
  };
  $('#bInstalar').onclick = () => instalar();
}

function pedirArmazenamento() { navigator.storage?.persist?.().catch(() => {}); }

// ---------------- início ----------------
(async () => {
  try {
    await iniciar(); // antes de tudo: dali em diante cada gravação já é anotada
    await Promise.all([carregar(), carregarRotina(), carregarFinancas(), carregarMensagens()]);
    // abre na última área usada (o ícone do app sempre aponta para o treino)
    const ult = await DB.kvLer('app_area');
    if (AREAS[ult] && ult !== 'treino' && /^(#\/hoje)?$/.test(location.hash)) history.replaceState(null, '', AREAS[ult].ini);
    if (AREAS[ult] && location.hash === '#/voz') document.body.dataset.area = ult;
  } catch (e) {
    main.innerHTML = `<div class="pag"><div class="card"><h3>Não consegui abrir os dados.</h3><p class="mut">${esc(e.message || e)}</p></div></div>`;
    return;
  }
  if (S.perfil) pedirArmazenamento();
  T.iniciarDescanso();
  olharCarimbo(true);
  rota();
  retomarFoco();
  armarAvisos();
  sincronizar({ todas: true });
  window.FORJA_ABRIU = true;
  if ('serviceWorker' in navigator && window.isSecureContext) {
    const tinha = !!navigator.serviceWorker.controller;
    navigator.serviceWorker.register('sw.js').catch(() => {});
    navigator.serviceWorker.addEventListener('controllerchange', () => { if (tinha) toastAcao('Chegou uma versão nova do Forja.', 'Atualizar', () => location.reload(), 9000); });
    navigator.serviceWorker.addEventListener('message', e => { if (typeof e.data?.ir === 'string' && e.data.ir.startsWith('#/')) { if (location.hash === e.data.ir) rota(); else ir(e.data.ir); } }); // toque em uma notificação
  }
})();

let bip = null;
addEventListener('beforeinstallprompt', e => { e.preventDefault(); bip = e; document.body.classList.add('pode-instalar'); });
addEventListener('appinstalled', () => { bip = null; document.body.classList.remove('pode-instalar'); toast('Pronto! Abra o Forja pelo ícone na tela inicial.', 4200); });
export async function instalar() {
  if (!bip) return false;
  bip.prompt();
  try { await bip.userChoice; } catch (e) { /* ignorado */ }
  bip = null;
  document.body.classList.remove('pode-instalar');
  return true;
}
