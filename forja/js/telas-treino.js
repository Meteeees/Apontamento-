/* Telas de treino: início, gerador, treino em andamento, resumo, histórico, biblioteca e exercício. */
import { S, idx, salvarAtivo, salvarTreino, apagarTreino, salvarRotina, apagarRotina, alternarFav, uid, salvarExercicio, salvarPerfil } from './estado.js';
import { agora, meu } from './sincronia.js';
import { EX, EXERCICIOS, MUSCULOS, EQUIP, DIAS, PROGRAMAS, respiracao } from './exercicios.js';
import * as C from './calc.js';
import { $, esc, ico, toast, folha, ir, confirmar, mapaCorpo, grafLinha, fmtKg, fmtData, fmtDataCurta, fmtDur, fmtRelogio, quandoFoi, corRec, parametros, aoAtualizar } from './ui.js';

const nomeEx = id => EX[id]?.n || 'Exercício removido';
const musc = ex => ex ? ex.m.map(m => MUSCULOS[m]?.n || m).join(', ') : '';
const faixa = a => a.min === a.max ? `${a.min}` : `${a.min}–${a.max}`;
const serieTxt = (s, ex) => {
  const kg = C.num(s.kg) || 0, r = C.num(s.reps);
  if (ex?.t) return `${kg ? fmtKg(kg) + ' kg · ' : ''}${r} s`;
  return kg ? `${fmtKg(kg)}×${r}` : `${r} reps`;
};
const textoAlvo = (ex, a) => `${a.series} × ${faixa(a)}${ex?.t ? ' s' : ''}`;

// ======================= início do Treino =======================
export function telaTreino(main) {
  const hist = [...S.treinos].reverse();
  const porMes = {};
  for (const t of hist) { const d = new Date(t.inicio), k = d.toLocaleDateString('pt-BR', { month: 'long', year: 'numeric' }); (porMes[k] ||= []).push(t); }
  main.innerHTML = `<div class="pag">
    <header class="topo"><h1>Treino</h1><a class="ib" href="#/exercicios" aria-label="Biblioteca de exercícios">${ico('livro')}</a></header>
    ${S.ativo ? `<a class="card destaque linha-link" href="#/treino/ativo">${ico('fogo')}<div><b>${esc(S.ativo.nome)}</b><small>Em andamento há ${fmtDur(agora() - S.ativo.inicio)}</small></div>${ico('seta')}</a>` : ''}
    <div class="grade2">
      <a class="card acao" href="#/treino/gerar">${ico('raio')}<b>Montar treino</b><small>Inteligente, sem repetir exercícios</small></a>
      <button class="card acao" data-a="livre">${ico('mais')}<b>Treino livre</b><small>Escolha os exercícios na hora</small></button>
    </div>
    <div class="card">
      <div class="cab"><h3>Rotinas salvas</h3><button class="lnk" data-a="nova-rotina">${ico('mais')} Nova</button></div>
      ${S.rotinas.length ? S.rotinas.map(r => `<div class="item">
          <div class="item-t"><b>${esc(r.nome)}</b><small>${r.exs.length} exercícios · ${esc([...new Set(r.exs.flatMap(x => EX[x.exId]?.m || []))].slice(0, 4).map(m => MUSCULOS[m].n).join(', '))}</small></div>
          <button class="ib s" data-a="rotina-menu" data-id="${r.id}" aria-label="Opções">${ico('pontos')}</button>
          <button class="btn p mini-b" data-a="rotina" data-id="${r.id}">${ico('play')}</button></div>`).join('')
        : '<p class="mut peq">Monte um treino e salve como rotina para repetir depois.</p>'}
    </div>
    <a class="card linha-link" href="#/exercicios">${ico('livro')}<div><b>Biblioteca de exercícios</b><small>Técnica, erros comuns e respiração de ${EXERCICIOS.length} exercícios</small></div>${ico('seta')}</a>
    <div class="card"><h3>Histórico</h3>
      ${hist.length ? Object.entries(porMes).map(([mes, ts]) => `<div class="mes">${esc(mes)}</div>` + ts.map(t => `<a class="item" href="#/treino/h/${t.id}">
          <div class="data-q"><b>${new Date(t.inicio).getDate()}</b><small>${fmtData(t.inicio).split(',')[0]}</small></div>
          <div class="item-t"><b>${esc(t.nome)}</b><small>${fmtDur((t.fim || t.inicio) - t.inicio)} · ${C.nSeries(t)} séries · ${C.fmtN(C.volume(t), 0)} kg${t.prs?.length ? ` · ${ico('trofeu', 'pq')} ${t.prs.length}` : ''}</small></div>${ico('seta')}</a>`).join('')).join('')
        : '<p class="mut peq">Seus treinos aparecem aqui.</p>'}
    </div>
  </div>`;
  main.onclick = async e => {
    const b = e.target.closest('[data-a]');
    if (!b) return;
    const a = b.dataset.a, r = S.rotinas.find(x => x.id === b.dataset.id);
    if (a === 'livre') iniciarTreino({ nome: 'Treino livre', exs: [] });
    if (a === 'rotina' && r) { r.usado = Date.now(); salvarRotina(r); iniciarTreino({ nome: r.nome, rotinaId: r.id, diaId: r.diaId, exs: r.exs }); }
    if (a === 'rotina-menu' && r) menuRotina(r, () => telaTreino(main));
    if (a === 'nova-rotina') escolherExercicios({ titulo: 'Exercícios da rotina', multi: true, aoEscolher: ids => pedirTexto('Nome da rotina', 'Ex.: Treino A — Peito', async nome => {
      await salvarRotina({ id: uid(), nome: nome || 'Rotina', criado: Date.now(), exs: ids.map(id => ({ exId: id, alvo: C.alvoPadrao(EX[id], S.perfil.objetivo) })) });
      toast('Rotina salva.'); telaTreino(main);
    }) });
  };
}

function menuRotina(r, depois) {
  const f = folha(`<h3 class="ft">${esc(r.nome)}</h3>
    <div class="lista-ex">${r.exs.map(x => `<div class="item"><div class="item-t"><b>${esc(nomeEx(x.exId))}</b><small>${textoAlvo(EX[x.exId], x.alvo)}</small></div></div>`).join('')}</div>
    <button class="btn s" data-a="renomear">${ico('lapis')} Renomear</button>
    <button class="btn perigo-s" data-a="apagar">${ico('lixo')} Apagar rotina</button>`);
  f.el.onclick = async e => {
    const a = e.target.closest('[data-a]')?.dataset.a;
    if (a === 'renomear') { f.fechar(); setTimeout(() => pedirTexto('Novo nome', r.nome, async nome => { if (nome) { r.nome = nome; await salvarRotina(r); depois(); } }, r.nome), 300); }
    if (a === 'apagar') { f.fechar(); setTimeout(async () => { if (await confirmar(`Apagar a rotina "${r.nome}"?`, { ok: 'Apagar', perigo: true })) { await apagarRotina(r.id); depois(); } }, 300); }
  };
}

export function pedirTexto(titulo, ph, aoOk, valor = '') {
  const f = folha(`<h3 class="ft">${esc(titulo)}</h3><label class="campo"><input id="pTxt" placeholder="${esc(ph)}" value="${esc(valor)}" maxlength="60"></label>
    <div class="lin2"><button class="btn s" data-fechar>Cancelar</button><button class="btn p" id="pOk">Salvar</button></div>`);
  const inp = f.el.querySelector('#pTxt');
  setTimeout(() => inp.focus(), 280);
  const ok = () => { const v = inp.value.trim(); f.fechar(); aoOk(v); };
  f.el.querySelector('#pOk').onclick = ok;
  inp.onkeydown = e => { if (e.key === 'Enter') ok(); };
}

// ======================= começar treino =======================
const novaSerie = () => ({ kg: '', reps: '', tipo: 'n', ok: false });
function exAtivo(x) {
  const ex = EX[x.exId];
  const alvo = x.alvo || C.alvoPadrao(ex, S.perfil.objetivo);
  return { exId: x.exId, alvo, desc: alvo.desc, nota: '', series: Array.from({ length: alvo.series }, novaSerie) };
}

export async function iniciarTreino({ nome, exs = [], diaId, rotinaId }) {
  if (S.ativo) {
    const temSeries = S.ativo.exs.some(e => e.series.some(s => s.ok));
    if (temSeries && !await confirmar('Já existe um treino em andamento.', { ok: 'Descartar e começar outro', perigo: true, detalhe: 'O treino atual será perdido. Para guardá-lo, toque em Cancelar e finalize-o antes.' })) { ir('#/treino/ativo'); return; }
  }
  pararDescanso();
  S.ativo = { id: uid(), inicio: agora(), nome, diaId: diaId || null, rotinaId: rotinaId || null, exs: exs.map(exAtivo) };
  salvarAtivo(true);
  ir('#/treino/ativo');
  if (!exs.length) setTimeout(() => escolherExercicios({ titulo: 'Adicionar exercícios', multi: true, aoEscolher: ids => { S.ativo.exs.push(...ids.map(id => exAtivo({ exId: id }))); salvarAtivo(); redesenharAtivo?.(); } }), 350);
}

// ======================= gerador =======================
const G = { plano: null, vistos: {} };

export function telaGerar(main) {
  const p = S.perfil, rec = C.recuperacao(S.treinos);
  const prm = parametros();
  if (!G.cfg) G.cfg = { programa: p.programa, duracao: p.duracao, objetivo: p.objetivo, equip: [...p.equip] };
  if (G.nTreinos !== S.treinos.length) { G.nTreinos = S.treinos.length; G.cfg.diaId = null; G.plano = null; }
  const sug = C.sugerirDia(G.cfg.programa, S.treinos, rec);
  if (prm.get('dia') && DIAS[prm.get('dia')]) G.cfg.diaId = prm.get('dia');
  if (!G.cfg.diaId || !PROGRAMAS[G.cfg.programa].dias.includes(G.cfg.diaId)) G.cfg.diaId = sug.id;
  const gerar = () => {
    G.vistos = {};
    G.plano = C.gerar({ ...G.cfg, fav: S.fav, treinos: S.treinos, idx: idx(), rec });
  };
  if (!G.plano || G.plano.diaId !== G.cfg.diaId) gerar();

  const desenhar = () => {
    const dias = PROGRAMAS[G.cfg.programa].dias;
    const pl = G.plano;
    const min = pl.exs.reduce((a, x) => a + x.alvo.series * (x.alvo.desc + 45), 0) / 60;
    main.innerHTML = `<div class="pag">
      <header class="topo"><a class="ib" href="#/treino" aria-label="Voltar">${ico('voltar')}</a><h1>Montar treino</h1><span></span></header>
      <div class="card">
        <div class="campo"><span>Divisão</span><div class="chips" id="gProg">${Object.entries(PROGRAMAS).map(([k, v]) => `<button class="chip ${k === G.cfg.programa ? 'on' : ''}" data-prog="${k}">${esc(v.n)}</button>`).join('')}</div></div>
        <div class="campo"><span>Treino de hoje</span><div class="dias-g">${dias.map((d, i) => `<button class="dia-g ${d === G.cfg.diaId ? 'on' : ''}" data-dia="${d}">
            <b>${dias.length > 1 ? String.fromCharCode(65 + i) : '★'}</b><span>${esc(DIAS[d].n)}</span><small style="color:${corRec(sug.recs[d])}">${sug.recs[d]}% recuperado${d === sug.id ? ' · sugerido' : ''}</small></button>`).join('')}</div></div>
        <div class="lin2">
          <label class="campo"><span>Duração</span><select id="gDur">${[30, 45, 60, 75, 90].map(n => `<option value="${n}" ${n === G.cfg.duracao ? 'selected' : ''}>${n} min</option>`).join('')}</select></label>
          <label class="campo"><span>Foco</span><select id="gObj">${[['hipertrofia', 'Hipertrofia'], ['forca', 'Força'], ['resistencia', 'Resistência'], ['emagrecer', 'Emagrecimento']].map(([k, n]) => `<option value="${k}" ${k === G.cfg.objetivo ? 'selected' : ''}>${n}</option>`).join('')}</select></label>
        </div>
        <div class="campo"><span>Equipamentos</span><div class="chips" id="gEq">${Object.entries(EQUIP).map(([k, n]) => `<button class="chip ${G.cfg.equip.includes(k) ? 'on' : ''}" data-eq="${k}">${esc(n)}</button>`).join('')}</div></div>
      </div>
      <div class="card">
        <div class="cab"><div><h3>${esc(pl.nome)}</h3><small class="mut">${pl.exs.length} exercícios · cerca de ${Math.round(min / 5) * 5} min</small></div><button class="ib s" data-a="regerar" aria-label="Gerar outro">${ico('trocar')}</button></div>
        <p class="peq ${pl.repetidos ? 'aviso-txt' : 'ok-txt'}">${pl.repetidos ? `${ico('alerta')} ${pl.repetidos} exercício(s) repetido(s) do último treino desses músculos: não havia outra opção com seus equipamentos.` : `${ico('ok')} Nenhum exercício repetido do último treino desses músculos.`}</p>
        ${pl.avisos.map(a => `<p class="peq aviso-txt">${ico('info')} ${esc(a)}</p>`).join('')}
        <div class="plano">${pl.exs.map((x, i) => {
          const ex = EX[x.exId];
          return `<div class="pl-item">
            <span class="pl-n">${i + 1}</span>
            <a class="pl-t" href="#/ex/${ex.id}"><b>${esc(ex.n)}</b><small>${esc(MUSCULOS[x.m].n)} · ${textoAlvo(ex, x.alvo)}${x.sug && !ex.t ? ` · ${x.sug.kg ? fmtKg(x.sug.kg) + ' kg' : 'peso do corpo'}` : ''}</small>
              <span class="mini-chips">${x.motivo.map(m => `<i class="${m === 'fixo' ? 'fixo' : m.startsWith('novo') ? 'novo' : ''}">${esc(m)}</i>`).join('')}</span></a>
            <button class="ib s" data-a="trocar" data-i="${i}" aria-label="Trocar exercício">${ico('trocar')}</button>
            <button class="ib s" data-a="tirar" data-i="${i}" aria-label="Remover">${ico('x')}</button></div>`;
        }).join('')}</div>
        <button class="btn s" data-a="add">${ico('mais')} Adicionar exercício</button>
      </div>
      <div class="lin2"><button class="btn s" data-a="rotina">${ico('copiar')} Salvar como rotina</button><button class="btn p" data-a="comecar">${ico('play')} Começar</button></div>
      <p class="mut peq centro">Dica: marque exercícios com ${ico('estrela', 'pq')} na biblioteca para eles ficarem fixos nos treinos gerados.</p>
    </div>`;
  };

  main.onclick = e => {
    const b = e.target.closest('[data-prog],[data-dia],[data-eq],[data-a]');
    if (!b) return;
    if (b.dataset.prog) { G.cfg.programa = b.dataset.prog; G.cfg.diaId = C.sugerirDia(G.cfg.programa, S.treinos, rec).id; salvarPerfil({ programa: G.cfg.programa }); gerar(); return telaGerar(main); }
    if (b.dataset.dia) { G.cfg.diaId = b.dataset.dia; gerar(); return desenhar(); }
    if (b.dataset.eq) {
      const k = b.dataset.eq, eq = G.cfg.equip;
      if (eq.includes(k)) { if (eq.length > 1) eq.splice(eq.indexOf(k), 1); } else eq.push(k);
      gerar(); return desenhar();
    }
    const a = b.dataset.a, i = +b.dataset.i;
    if (a === 'regerar') { gerar(); desenhar(); toast('Novo treino montado.'); }
    if (a === 'tirar') { G.plano.exs.splice(i, 1); desenhar(); }
    if (a === 'trocar') trocarNoPlano(i, desenhar);
    if (a === 'add') escolherExercicios({ titulo: 'Adicionar ao treino', multi: true, aoEscolher: ids => { G.plano.exs.push(...ids.map(id => C.montarItem(id, { objetivo: G.cfg.objetivo, duracao: G.cfg.duracao, idx: idx(), motivo: ['escolhido'] }))); desenhar(); } });
    if (a === 'comecar') {
      if (!G.plano.exs.length) return toast('Adicione pelo menos um exercício.');
      const pl = G.plano;
      G.plano = null;
      iniciarTreino({ nome: pl.nome, diaId: pl.diaId, exs: pl.exs });
    }
    if (a === 'rotina') pedirTexto('Nome da rotina', G.plano.nome, async nome => {
      await salvarRotina({ id: uid(), nome: nome || G.plano.nome, criado: Date.now(), diaId: G.plano.diaId, exs: G.plano.exs.map(x => ({ exId: x.exId, alvo: x.alvo })) });
      toast('Rotina salva em Treino.');
    }, G.plano.nome);
  };
  main.onchange = e => {
    if (e.target.id === 'gDur') { G.cfg.duracao = +e.target.value; gerar(); desenhar(); }
    if (e.target.id === 'gObj') { G.cfg.objetivo = e.target.value; gerar(); desenhar(); }
  };
  desenhar();
}

function trocarNoPlano(i, depois) {
  const x = G.plano.exs[i];
  const vistos = (G.vistos[i] ||= new Set([x.exId]));
  const outros = new Set(G.plano.exs.filter((_, j) => j !== i).map(y => y.exId));
  const fams = new Set(G.plano.exs.filter((_, j) => j !== i).map(y => EX[y.exId].pd));
  const hist = [];
  const base = { m: x.m, k: 1, equip: G.cfg.equip, fav: S.fav, idx: idx(), hist, fams, aleatorio: 0 };
  let c = C.candidatos({ ...base, excluir: new Set([...outros, ...vistos]) })[0];
  if (!c) { vistos.clear(); vistos.add(x.exId); c = C.candidatos({ ...base, excluir: new Set([...outros, x.exId]) })[0]; }
  if (!c) return toast('Não há outro exercício para esse músculo com seus equipamentos.');
  vistos.add(c.e.id);
  G.plano.exs[i] = C.montarItem(c.e.id, { objetivo: G.cfg.objetivo, duracao: G.cfg.duracao, idx: idx(), m: x.m, motivo: c.motivo });
  depois();
}

// ======================= treino em andamento =======================
let redesenharAtivo = null;
const TIPOS = ['n', 'a', 'd', 'f'];
const TIPO_NOME = { n: 'Normal', a: 'Aquecimento', d: 'Drop-set', f: 'Até a falha' };

function rotulos(series) { let n = 0; return series.map(s => s.tipo === 'a' ? 'A' : String(++n) + (s.tipo === 'd' ? 'D' : s.tipo === 'f' ? 'F' : '')); }

/** Valores sugeridos (aparecem apagados) de cada série: progressão ou o que você fez da última vez. */
function sugeridos(e) {
  const ex = EX[e.exId], ses = idx()[e.exId], ult = ses?.[0], sug = C.sugestao(ex, ses, e.alvo);
  let k = 0;
  return e.series.map(s => {
    if (s.tipo === 'a') return { kg: '', reps: '', ant: null };
    const ant = ult ? (ult.ss[k] || ult.ss.at(-1)) : null;
    k++;
    if (sug) return { kg: sug.kg || '', reps: sug.reps, ant };
    if (ant) return { kg: C.num(ant.kg) || '', reps: C.num(ant.reps), ant };
    return { kg: '', reps: Math.round((e.alvo.min + e.alvo.max) / 2), ant: null };
  });
}

function cardEx(e, i) {
  const ex = EX[e.exId] || { n: 'Exercício', m: [], s: [] };
  const ses = idx()[e.exId], ult = ses?.[0], sug = C.sugestao(ex, ses, e.alvo);
  const sg = sugeridos(e), rot = rotulos(e.series);
  const semPeso = ex.eq === 'corpo';
  return `<div class="card ex-card" data-i="${i}">
    <div class="ex-cab"><button class="ex-nome" data-a="tecnica"><b>${esc(ex.n)}</b><small>${esc(musc(ex))}</small></button>
      <button class="ib s" data-a="menu" aria-label="Opções do exercício">${ico('pontos')}</button></div>
    ${e.nota ? `<p class="nota">${ico('lapis', 'pq')} ${esc(e.nota)}</p>` : ''}
    <div class="ex-info"><span>${ico('tempo', 'pq')} ${textoAlvo(ex, e.alvo)} · descanso ${fmtRelogio(e.desc)}</span>
      ${sug ? `<span class="sug ${sug.sobe ? 'sobe' : ''}">${ico(sug.sobe ? 'subir' : 'raio', 'pq')} ${esc(sug.txt)}</span>` : (ult ? '' : '<span class="mut">Primeira vez: escolha uma carga que deixe 1–2 repetições sobrando.</span>')}
      ${ult ? `<span class="mut">Última vez (${quandoFoi(ult.t)}): ${ult.ss.map(s => serieTxt(s, ex)).join(', ')}</span>` : ''}</div>
    <div class="series">
      <div class="s-cab"><span>Série</span><span>Anterior</span><span>${semPeso ? '+kg' : 'kg'}</span><span>${ex.t ? 'Seg' : 'Reps'}</span><span></span></div>
      ${e.series.map((s, j) => `<div class="serie ${s.ok ? 'ok' : ''} t-${s.tipo}" data-j="${j}">
        <button class="s-num" data-a="tipo" aria-label="Tipo da série: ${TIPO_NOME[s.tipo]}">${rot[j]}</button>
        <span class="s-ant">${sg[j].ant ? serieTxt(sg[j].ant, ex) : '—'}</span>
        <input class="s-in" data-c="kg" inputmode="decimal" enterkeyhint="next" autocomplete="off" placeholder="${sg[j].kg === '' ? (semPeso ? '0' : '') : fmtKg(sg[j].kg)}" value="${esc(s.kg)}" aria-label="Carga em kg">
        <input class="s-in" data-c="reps" inputmode="numeric" enterkeyhint="done" autocomplete="off" placeholder="${sg[j].reps}" value="${esc(s.reps)}" aria-label="${ex.t ? 'Segundos' : 'Repetições'}">
        <button class="s-ok" data-a="ok" aria-label="${s.ok ? 'Desmarcar série' : 'Concluir série'}">${s.pr ? ico('trofeu') : ico('check')}</button></div>`).join('')}
    </div>
    <div class="ex-pe"><button class="btn s mini-b" data-a="+serie">${ico('mais')} Série</button><button class="btn s mini-b" data-a="-serie">${ico('menos')} Série</button>
      ${ex.ia ? `<a class="btn s mini-b" href="#/ia?ex=${ex.id}">${ico('ia')} IA</a>` : ''}</div>
  </div>`;
}

let tRelogio = null, wakeLock = null;
async function manterTela() {
  if (!S.perfil.telaLigada || wakeLock || document.visibilityState !== 'visible') return;
  try { wakeLock = await navigator.wakeLock?.request('screen'); wakeLock?.addEventListener('release', () => { wakeLock = null; }); } catch (e) { /* sem suporte */ }
}

export function telaAtivo(main) {
  if (!S.ativo) {
    main.innerHTML = `<div class="pag"><header class="topo"><a class="ib" href="#/treino" aria-label="Voltar">${ico('voltar')}</a><h1>Treino</h1><span></span></header>
      <div class="card vazio-card">${ico('treino')}<h3>Nenhum treino em andamento</h3><a class="btn p" href="#/treino/gerar">${ico('raio')} Montar treino</a></div></div>`;
    return;
  }
  const A = S.ativo;
  const desenhar = () => {
    main.innerHTML = `<div class="pag ativo">
      <header class="topo"><a class="ib" href="#/treino" aria-label="Voltar">${ico('voltar')}</a>
        <button class="titulo-btn" data-a="renomear"><b>${esc(A.nome)}</b><small id="relogio">${fmtRelogio((agora() - A.inicio) / 1000)}</small></button>
        <button class="btn p mini-b" data-a="finalizar">${ico('check')} Finalizar</button></header>
      <div id="exs">${A.exs.map(cardEx).join('') || '<div class="card vazio-card"><p class="mut">Adicione exercícios para começar.</p></div>'}</div>
      <button class="btn s" data-a="add">${ico('mais')} Adicionar exercício</button>
      <button class="btn perigo-s" data-a="descartar">${ico('lixo')} Descartar treino</button>
    </div>`;
  };
  redesenharAtivo = desenhar;
  const redesenharCard = i => {
    const el = main.querySelector(`.ex-card[data-i="${i}"]`);
    if (el) el.outerHTML = cardEx(A.exs[i], i);
  };
  desenhar();
  clearInterval(tRelogio);
  tRelogio = setInterval(() => { const r = $('#relogio'); if (r && S.ativo) r.textContent = fmtRelogio((agora() - S.ativo.inicio) / 1000); }, 1000);
  manterTela();
  const vis = () => { if (document.visibilityState === 'visible') manterTela(); };
  document.addEventListener('visibilitychange', vis);

  main.oninput = e => {
    const inp = e.target.closest('.s-in');
    if (!inp) return;
    const i = +inp.closest('.ex-card').dataset.i, j = +inp.closest('.serie').dataset.j;
    A.exs[i].series[j][inp.dataset.c] = inp.value.replace(/[^\d.,]/g, '');
    salvarAtivo();
  };
  main.onkeydown = e => {
    if (e.key !== 'Enter' || !e.target.classList.contains('s-in')) return;
    e.preventDefault();
    const linha = e.target.closest('.serie');
    if (e.target.dataset.c === 'kg') linha.querySelector('[data-c="reps"]').focus();
    else linha.querySelector('[data-a="ok"]').click();
  };
  main.onclick = async e => {
    const b = e.target.closest('[data-a]');
    if (!b) return;
    const a = b.dataset.a, card = b.closest('.ex-card'), i = card ? +card.dataset.i : -1, ex = i >= 0 ? A.exs[i] : null;
    const j = b.closest('.serie') ? +b.closest('.serie').dataset.j : -1;
    if (a === 'ok') {
      const s = ex.series[j], def = EX[ex.exId];
      if (s.ok) { s.ok = false; delete s.pr; }
      else {
        const sg = sugeridos(ex)[j];
        if (s.kg === '' && sg.kg !== '') s.kg = String(sg.kg).replace('.', ',');
        if (s.reps === '' && sg.reps !== '') s.reps = String(sg.reps);
        const reps = C.num(s.reps);
        if (!(reps > 0)) { toast(def?.t ? 'Informe os segundos.' : 'Informe as repetições.'); card.querySelectorAll('.serie')[j].querySelector('[data-c="reps"]').focus(); return; }
        s.ok = true;
        if (s.tipo !== 'a' && def) {
          const pr = C.recordeDaSerie(def, idx()[ex.exId], C.num(s.kg) || 0, reps);
          if (pr) { s.pr = pr; toast(`Novo recorde de ${pr === 'carga' ? 'carga' : pr === '1rm' ? 'força' : pr === 'tempo' ? 'tempo' : 'repetições'}: ${serieTxt(s, def)} no ${def.n}!`, 3600); }
        }
        navigator.vibrate?.(25);
        comecarDescanso(ex.desc || 90, def?.n || '');
      }
      salvarAtivo();
      redesenharCard(i);
    }
    if (a === 'tipo') { const s = ex.series[j]; s.tipo = TIPOS[(TIPOS.indexOf(s.tipo) + 1) % TIPOS.length]; toast(`Série: ${TIPO_NOME[s.tipo]}`, 1400); salvarAtivo(); redesenharCard(i); }
    if (a === '+serie') { const ult = ex.series.at(-1); ex.series.push({ ...novaSerie(), tipo: ult?.tipo === 'a' ? 'n' : (ult?.tipo || 'n') }); salvarAtivo(); redesenharCard(i); }
    if (a === '-serie') { if (ex.series.length > 1) { ex.series.pop(); salvarAtivo(); redesenharCard(i); } }
    if (a === 'tecnica') abrirTecnica(ex.exId);
    if (a === 'menu') menuExAtivo(i, desenhar);
    if (a === 'add') escolherExercicios({ titulo: 'Adicionar exercícios', multi: true, aoEscolher: ids => { A.exs.push(...ids.map(id => exAtivo({ exId: id }))); salvarAtivo(); desenhar(); } });
    if (a === 'renomear') pedirTexto('Nome do treino', A.nome, v => { if (v) { A.nome = v; salvarAtivo(); desenhar(); } }, A.nome);
    if (a === 'descartar') { if (await confirmar('Descartar este treino?', { ok: 'Descartar', perigo: true, detalhe: 'Nada dele será salvo.' })) { S.ativo = null; salvarAtivo(true); pararDescanso(); ir('#/treino', true); } }
    if (a === 'finalizar') finalizar();
  };
  return () => { clearInterval(tRelogio); redesenharAtivo = null; document.removeEventListener('visibilitychange', vis); wakeLock?.release?.().catch(() => {}); wakeLock = null; };
}

function menuExAtivo(i, depois) {
  const A = S.ativo, e = A.exs[i], ex = EX[e.exId];
  const kgRef = C.num(e.series.find(s => s.tipo !== 'a' && s.kg)?.kg) || sugeridos(e).find(s => s.kg !== '')?.kg || 0;
  const f = folha(`<h3 class="ft">${esc(ex.n)}</h3>
    <div class="menu">
      <button data-a="tecnica">${ico('livro')} Técnica e erros comuns</button>
      <button data-a="trocar">${ico('trocar')} Trocar por outro exercício</button>
      ${ex.eq !== 'corpo' && !ex.t ? `<button data-a="aquec">${ico('fogo')} Calcular aquecimento</button>` : ''}
      ${ex.eq === 'barra' ? `<button data-a="anilhas">${ico('anilha')} Calculadora de anilhas</button>` : ''}
      <button data-a="desc">${ico('tempo')} Descanso: ${fmtRelogio(e.desc)}</button>
      <button data-a="nota">${ico('lapis')} ${e.nota ? 'Editar nota' : 'Adicionar nota'}</button>
      ${i > 0 ? `<button data-a="subir">${ico('subir')} Mover para cima</button>` : ''}
      ${i < A.exs.length - 1 ? `<button data-a="descer">${ico('baixar')} Mover para baixo</button>` : ''}
      <button data-a="tirar" class="perigo-t">${ico('lixo')} Remover do treino</button>
    </div>`);
  f.el.onclick = async ev => {
    const a = ev.target.closest('[data-a]')?.dataset.a;
    if (!a) return;
    if (a === 'tecnica') { f.fechar(); setTimeout(() => abrirTecnica(e.exId), 300); return; }
    if (a === 'trocar') {
      f.fechar();
      setTimeout(() => escolherExercicios({ titulo: `Trocar ${ex.n}`, filtro: ex.m[0], aoEscolher: ([id]) => {
        if (!id) return;
        const feitas = e.series.some(s => s.ok);
        A.exs[i] = { ...exAtivo({ exId: id }), series: feitas ? e.series.map(s => ({ ...s, ok: false, pr: undefined })) : exAtivo({ exId: id }).series };
        salvarAtivo(); depois();
      } }), 300);
      return;
    }
    if (a === 'aquec') { f.fechar(); setTimeout(() => folhaAquecimento(i, kgRef, depois), 300); return; }
    if (a === 'anilhas') { f.fechar(); setTimeout(() => folhaAnilhas(kgRef), 300); return; }
    if (a === 'desc') { f.fechar(); setTimeout(() => escolherDescanso(e.desc, v => { e.desc = v; salvarAtivo(); depois(); }), 300); return; }
    if (a === 'nota') { f.fechar(); setTimeout(() => pedirTexto('Nota do exercício', 'Ex.: banco na posição 4', v => { e.nota = v; salvarAtivo(); depois(); }, e.nota), 300); return; }
    if (a === 'subir' || a === 'descer') { const k = a === 'subir' ? i - 1 : i + 1; [A.exs[i], A.exs[k]] = [A.exs[k], A.exs[i]]; }
    if (a === 'tirar') {
      if (e.series.some(s => s.ok) && !await confirmar(`Remover ${ex.n}?`, { ok: 'Remover', perigo: true, detalhe: 'As séries feitas nele serão perdidas.' })) return;
      A.exs.splice(i, 1);
    }
    salvarAtivo(); f.fechar(); depois();
  };
}

function escolherDescanso(atual, aoOk) {
  const ops = [30, 45, 60, 75, 90, 120, 150, 180, 240, 300];
  const f = folha(`<h3 class="ft">Tempo de descanso</h3><div class="chips grande">${ops.map(s => `<button class="chip ${s === atual ? 'on' : ''}" data-s="${s}">${fmtRelogio(s)}</button>`).join('')}</div>
    <p class="mut peq">Exercícios pesados: 2–3 min. Isolados: 1–1,5 min.</p>`);
  f.el.onclick = e => { const b = e.target.closest('[data-s]'); if (b) { aoOk(+b.dataset.s); f.fechar(); } };
}

function folhaAquecimento(i, kg, depois) {
  const e = S.ativo.exs[i], ex = EX[e.exId];
  const desenhar = v => {
    const sets = C.aquecimento(v, ex, S.perfil.barra);
    return sets.length ? `<div class="aquec">${sets.map(s => `<div><b>${fmtKg(s.kg)} kg</b><span>× ${s.reps}</span></div>`).join('')}</div>` : '<p class="mut">Informe a carga de trabalho.</p>';
  };
  const f = folha(`<h3 class="ft">Aquecimento</h3><p class="mut peq">Séries leves e progressivas até a carga de trabalho, sem cansar.</p>
    <label class="campo"><span>Carga de trabalho (kg)</span><input id="aqKg" inputmode="decimal" value="${kg ? fmtKg(kg) : ''}"></label>
    <div id="aqLista">${desenhar(kg)}</div>
    <button class="btn p" id="aqAdd">${ico('mais')} Adicionar ao treino</button>`);
  const inp = f.el.querySelector('#aqKg');
  inp.oninput = () => { f.el.querySelector('#aqLista').innerHTML = desenhar(C.num(inp.value)); };
  f.el.querySelector('#aqAdd').onclick = () => {
    const sets = C.aquecimento(C.num(inp.value), ex, S.perfil.barra);
    if (!sets.length) return toast('Informe a carga de trabalho.');
    e.series = e.series.filter(s => s.tipo !== 'a' || s.ok);
    e.series.unshift(...sets.map(s => ({ kg: fmtKg(s.kg), reps: String(s.reps), tipo: 'a', ok: false })));
    salvarAtivo(); f.fechar(); depois();
  };
}

const COR_ANILHA = { 25: '#e5484d', 20: '#3e63dd', 15: '#ffc53d', 10: '#30a46c', 5: '#f0f0f0', 2.5: '#8e4ec6', 2: '#8b8d98', 1.25: '#d6409f', 1: '#62636b' };
export function folhaAnilhas(kg) {
  const p = S.perfil;
  const desenhar = (total, barra) => {
    const r = C.anilhas(total, barra, p.anilhas);
    if (!r) return '<p class="mut">A carga precisa ser maior que a barra.</p>';
    if (!r.lado.length) return '<p class="mut">Só a barra.</p>';
    return `<div class="anilhas">${r.lado.map(a => `<i style="--h:${36 + Math.min(a, 25) * 3.2}px;background:${COR_ANILHA[a] || '#8b8d98'}">${C.fmtN(a, 2)}</i>`).join('')}<span class="barra-v"></span></div>
      <p class="centro"><b>Cada lado:</b> ${r.lado.map(a => C.fmtN(a, 2)).join(' + ')} kg</p>
      ${r.sobra ? `<p class="aviso-txt centro peq">Faltam ${C.fmtN(r.sobra, 2)} kg para fechar com as anilhas cadastradas.</p>` : ''}`;
  };
  const f = folha(`<h3 class="ft">Calculadora de anilhas</h3>
    <div class="lin2"><label class="campo"><span>Carga total (kg)</span><input id="anKg" inputmode="decimal" value="${kg ? fmtKg(kg) : ''}"></label>
    <label class="campo"><span>Barra (kg)</span><input id="anBarra" inputmode="decimal" value="${fmtKg(p.barra)}"></label></div>
    <div id="anRes">${desenhar(kg, p.barra)}</div><p class="mut peq">As anilhas disponíveis ficam em Ajustes.</p>`);
  f.el.oninput = () => { f.el.querySelector('#anRes').innerHTML = desenhar(C.num(f.el.querySelector('#anKg').value), C.num(f.el.querySelector('#anBarra').value) || 0); };
}

async function finalizar() {
  const A = S.ativo;
  const feitas = A.exs.reduce((n, e) => n + e.series.filter(s => s.ok).length, 0);
  if (!feitas) {
    if (await confirmar('Nenhuma série foi marcada como feita.', { ok: 'Descartar treino', perigo: true, detalhe: 'Toque no ✓ de cada série concluída para ela ser registrada.' })) { S.ativo = null; salvarAtivo(true); pararDescanso(); ir('#/treino', true); }
    return;
  }
  const pendentes = A.exs.reduce((n, e) => n + e.series.filter(s => !s.ok && (s.kg !== '' || s.reps !== '')).length, 0);
  if (pendentes && !await confirmar(`Há ${pendentes} série(s) preenchida(s) sem ✓.`, { ok: 'Finalizar assim mesmo', detalhe: 'Só as séries marcadas com ✓ entram no histórico.' })) return;
  const prs = [];
  const exs = A.exs.map(e => ({ ...e, series: e.series.filter(s => s.ok) })).filter(e => e.series.length);
  for (const e of exs) {
    const ex = EX[e.exId], ses = idx()[e.exId];
    if (!ex || !ses?.length) continue;
    const rec = C.recordes(ses);
    let melhor = null;
    for (const s of e.series) {
      if (s.tipo === 'a') continue;
      const kg = C.num(s.kg) || 0, r = C.num(s.reps), v = C.e1rm(kg, r);
      if ((kg > rec.kg && !ex.t) || v > rec.e1rm + 0.05 || (!(kg > 0) && r > rec.reps)) if (!melhor || v > melhor.v || r > melhor.r) melhor = { v, kg, r };
    }
    if (melhor) prs.push({ exId: e.exId, kg: melhor.kg, reps: melhor.r });
  }
  const t = { id: A.id, inicio: A.inicio, fim: agora(), nome: A.nome, diaId: A.diaId || C.inferirDia({ exs }, Object.keys(DIAS)), rotinaId: A.rotinaId, exs, prs };
  await salvarTreino(t);
  S.ativo = null;
  salvarAtivo(true);
  pararDescanso();
  ir('#/treino/resumo/' + t.id, true);
}

// ======================= resumo e treino feito =======================
export function telaResumo(main, id) {
  const t = S.treinos.find(x => x.id === id);
  if (!t) return ir('#/treino', true);
  const vol = C.volume(t);
  const ant = [...S.treinos].reverse().find(x => x.id !== t.id && x.inicio < t.inicio && x.diaId && x.diaId === t.diaId);
  const dv = ant ? (vol / Math.max(1, C.volume(ant)) - 1) * 100 : null;
  const cores = {};
  for (const e of t.exs) { const ex = EX[e.exId]; if (!ex) continue; ex.s.forEach(m => { cores[m] ||= 'var(--acc-2)'; }); ex.m.forEach(m => { cores[m] = 'var(--acc)'; }); }
  main.innerHTML = `<div class="pag">
    <div class="parabens"><div class="logo">${ico('trofeu')}</div><h1>Treino concluído!</h1><p class="mut">${esc(t.nome)} · ${fmtData(t.inicio)}</p></div>
    <div class="grade3 numeros">
      <div class="card mini"><small>Duração</small><b>${fmtDur(t.fim - t.inicio)}</b></div>
      <div class="card mini"><small>Volume</small><b>${C.fmtN(vol, 0)} kg</b></div>
      <div class="card mini"><small>Séries</small><b>${C.nSeries(t)}</b></div>
    </div>
    ${dv != null ? `<p class="centro ${dv >= 0 ? 'ok-txt' : 'mut'}">${dv >= 0 ? ico('subir', 'pq') : ''} ${dv >= 0 ? '+' : ''}${C.fmtN(dv, 0)}% de volume em relação ao último ${esc(DIAS[t.diaId]?.n || 'treino igual')}</p>` : ''}
    ${t.prs?.length ? `<div class="card"><h3>${ico('trofeu')} Recordes</h3>${t.prs.map(r => `<div class="item"><div class="item-t"><b>${esc(nomeEx(r.exId))}</b><small>${r.kg ? fmtKg(r.kg) + ' kg × ' + r.reps : r.reps + (EX[r.exId]?.t ? ' s' : ' repetições')}${r.kg ? ` · 1RM estimado ${fmtKg(Math.round(C.e1rm(r.kg, r.reps) * 2) / 2)} kg` : ''}</small></div></div>`).join('')}</div>` : ''}
    <div class="card"><h3>Músculos trabalhados</h3><div class="mapa">${mapaCorpo(cores)}</div>
      <div class="legenda"><span><i style="background:var(--acc)"></i>principal</span><span><i style="background:var(--acc-2)"></i>auxiliar</span></div></div>
    <div class="lin2"><button class="btn s" data-a="rotina">${ico('copiar')} Salvar como rotina</button><a class="btn p" href="#/hoje">${ico('check')} Concluir</a></div>
  </div>`;
  main.onclick = e => {
    if (e.target.closest('[data-a="rotina"]')) salvarComoRotina(t);
  };
}

function salvarComoRotina(t) {
  pedirTexto('Nome da rotina', t.nome, async nome => {
    await salvarRotina({ id: uid(), nome: nome || t.nome, criado: Date.now(), diaId: t.diaId, exs: t.exs.map(e => ({ exId: e.exId, alvo: { ...(e.alvo || C.alvoPadrao(EX[e.exId] || {}, S.perfil.objetivo)), series: e.series.filter(s => s.tipo !== 'a').length || 3 } })) });
    toast('Rotina salva em Treino.');
  }, t.nome);
}

export function telaTreinoFeito(main, id) {
  const t = S.treinos.find(x => x.id === id);
  if (!t) return ir('#/treino', true);
  main.innerHTML = `<div class="pag">
    <header class="topo"><a class="ib" href="#/treino" aria-label="Voltar">${ico('voltar')}</a><h1>${esc(t.nome)}</h1><button class="ib" data-a="menu" aria-label="Opções">${ico('pontos')}</button></header>
    <p class="mut">${fmtData(t.inicio, true)} · ${new Date(t.inicio).toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' })} · ${fmtDur(t.fim - t.inicio)} · ${C.fmtN(C.volume(t), 0)} kg</p>
    ${t.exs.map(e => {
      const ex = EX[e.exId]; let n = 0;
      const pr = t.prs?.find(r => r.exId === e.exId);
      return `<div class="card"><a class="cab" href="#/ex/${e.exId}"><h3>${esc(nomeEx(e.exId))}</h3>${pr ? ico('trofeu', 'ouro') : ico('seta')}</a>
        ${e.series.map(s => `<div class="lin-serie"><span class="s-num ${s.tipo !== 'n' ? 't-' + s.tipo : ''}">${s.tipo === 'a' ? 'A' : ++n}</span><span>${serieTxt(s, ex)}</span><span class="mut">${s.tipo === 'a' ? 'aquecimento' : s.tipo === 'd' ? 'drop-set' : s.tipo === 'f' ? 'até a falha' : ''}</span></div>`).join('')}
        ${e.nota ? `<p class="nota">${esc(e.nota)}</p>` : ''}</div>`;
    }).join('')}
    <div class="lin2"><button class="btn s" data-a="rotina">${ico('copiar')} Salvar como rotina</button><button class="btn p" data-a="repetir">${ico('play')} Repetir treino</button></div>
  </div>`;
  main.onclick = async e => {
    const a = e.target.closest('[data-a]')?.dataset.a;
    if (a === 'repetir') iniciarTreino({ nome: t.nome, diaId: t.diaId, exs: t.exs.map(x => ({ exId: x.exId, alvo: { ...(x.alvo || C.alvoPadrao(EX[x.exId], S.perfil.objetivo)), series: x.series.filter(s => s.tipo !== 'a').length || 3 } })) });
    if (a === 'rotina') salvarComoRotina(t);
    if (a === 'menu' && await confirmar('Apagar este treino do histórico?', { ok: 'Apagar', perigo: true })) { await apagarTreino(t.id); toast('Treino apagado.'); ir('#/treino', true); }
  };
}

// ======================= descanso (cronômetro global) =======================
let tDesc = null, audio = null;
function bip() {
  try {
    audio ||= new (window.AudioContext || window.webkitAudioContext)();
    const t0 = audio.currentTime;
    for (const k of [0, 0.22]) {
      const o = audio.createOscillator(), g = audio.createGain();
      o.frequency.value = 880; o.connect(g); g.connect(audio.destination);
      g.gain.setValueAtTime(0.0001, t0 + k); g.gain.exponentialRampToValueAtTime(0.35, t0 + k + 0.02); g.gain.exponentialRampToValueAtTime(0.0001, t0 + k + 0.18);
      o.start(t0 + k); o.stop(t0 + k + 0.2);
    }
  } catch (e) { /* sem áudio */ }
}

export function comecarDescanso(seg, nome) {
  if (!S.ativo) return;
  try { audio ||= new (window.AudioContext || window.webkitAudioContext)(); audio.resume?.(); } catch (e) { /* sem áudio */ }
  S.ativo.descanso = { fim: agora() + seg * 1000, total: seg, nome };
  salvarAtivo();
  iniciarDescanso();
}
export function pararDescanso() {
  clearInterval(tDesc); tDesc = null;
  if (S.ativo?.descanso) { delete S.ativo.descanso; salvarAtivo(); }
  $('#descanso')?.classList.remove('on');
}

export function iniciarDescanso() {
  const el = $('#descanso');
  clearInterval(tDesc);
  if (!S.ativo?.descanso) { el?.classList.remove('on'); return; }
  const tick = () => {
    const d = S.ativo?.descanso;
    if (!d) { pararDescanso(); return; }
    const falta = (d.fim - agora()) / 1000;
    if (falta <= 0) {
      if (!meu(S.ativo)) { clearInterval(tDesc); tDesc = null; el.classList.remove('on'); return; } // quem toca é o aparelho em que as séries estão sendo marcadas
      pararDescanso();
      navigator.vibrate?.([300, 120, 300]);
      bip();
      toast('Descanso acabou. Bora para a próxima série!', 3500);
      if (S.perfil.notif && document.visibilityState !== 'visible' && globalThis.Notification?.permission === 'granted') {
        navigator.serviceWorker?.ready.then(r => r.showNotification('Descanso acabou', { body: 'Bora para a próxima série!', tag: 'descanso', icon: 'icones/icone-192.png', vibrate: [300, 120, 300] })).catch(() => {});
      }
      return;
    }
    el.classList.add('on');
    el.querySelector('b').textContent = fmtRelogio(falta);
    el.querySelector('small').textContent = d.nome || 'Descanso';
    el.querySelector('i').style.width = (100 * (1 - falta / d.total)).toFixed(1) + '%';
  };
  tick();
  tDesc = setInterval(tick, 250);
}
document.addEventListener('click', e => {
  const b = e.target.closest('#descanso [data-d]');
  if (!b || !S.ativo?.descanso) return;
  const d = S.ativo.descanso, v = b.dataset.d;
  if (v === 'pular') return pararDescanso();
  if (v === 'ir') return ir('#/treino/ativo');
  d.fim += +v * 1000; d.total = Math.max(d.total + +v, 1);
  salvarAtivo();
  iniciarDescanso();
});

// ======================= escolher exercícios =======================
export function escolherExercicios({ titulo, multi = false, filtro = '', aoEscolher }) {
  const sel = new Set();
  let busca = '', grupo = filtro;
  const norm = s => s.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
  const ordem = e => (S.fav.has(e.id) ? 0 : 1e13) + (idx()[e.id] ? 1e12 - idx()[e.id][0].t / 1e3 : 5e12);
  const f = folha(`<h3 class="ft">${esc(titulo)}</h3>
    <label class="busca">${ico('busca')}<input id="eqBusca" placeholder="Buscar exercício" autocomplete="off"></label>
    <div class="chips rolar" id="eqGrupos"><button class="chip ${!grupo ? 'on' : ''}" data-g="">Todos</button>${Object.entries(MUSCULOS).map(([k, v]) => `<button class="chip ${grupo === k ? 'on' : ''}" data-g="${k}">${esc(v.n)}</button>`).join('')}</div>
    <div id="eqLista" class="lista-ex"></div>
    ${multi ? '<div class="pe-fixo"><button class="btn p" id="eqOk" disabled>Adicionar</button></div>' : ''}`, { classe: 'alta' });
  const lista = f.el.querySelector('#eqLista');
  const desenhar = () => {
    const q = norm(busca).split(/\s+/).filter(Boolean);
    const itens = EXERCICIOS.filter(e => (!grupo || e.m.includes(grupo)) && q.every(w => norm(e.n + ' ' + musc(e) + ' ' + EQUIP[e.eq]).includes(w))).sort((a, b) => ordem(a) - ordem(b) || a.n.localeCompare(b.n));
    lista.innerHTML = itens.map(e => `<button class="item ${sel.has(e.id) ? 'sel' : ''}" data-id="${e.id}">
      <div class="item-t"><b>${S.fav.has(e.id) ? ico('estrela', 'pq ouro') + ' ' : ''}${esc(e.n)}</b><small>${esc(musc(e))} · ${esc(EQUIP[e.eq])}${idx()[e.id] ? ' · ' + quandoFoi(idx()[e.id][0].t) : ''}</small></div>
      ${multi ? `<span class="caixa">${sel.has(e.id) ? ico('check') : ''}</span>` : ico('seta')}</button>`).join('') || '<p class="mut centro">Nada encontrado.</p>';
    const ok = f.el.querySelector('#eqOk');
    if (ok) { ok.disabled = !sel.size; ok.textContent = sel.size ? `Adicionar (${sel.size})` : 'Adicionar'; }
  };
  f.el.querySelector('#eqBusca').oninput = e => { busca = e.target.value; desenhar(); };
  f.el.querySelector('#eqGrupos').onclick = e => {
    const b = e.target.closest('[data-g]');
    if (!b) return;
    grupo = b.dataset.g;
    f.el.querySelectorAll('#eqGrupos .chip').forEach(c => c.classList.toggle('on', c === b));
    desenhar();
  };
  lista.onclick = e => {
    const b = e.target.closest('[data-id]');
    if (!b) return;
    if (!multi) { f.fechar(); aoEscolher([b.dataset.id]); return; }
    if (sel.has(b.dataset.id)) sel.delete(b.dataset.id); else sel.add(b.dataset.id);
    desenhar();
  };
  f.el.querySelector('#eqOk')?.addEventListener('click', () => { const ids = [...sel]; f.fechar(); aoEscolher(ids); });
  desenhar();
}

// ======================= biblioteca e exercício =======================
export function telaBiblioteca(main) {
  let busca = '', grupo = '';
  const norm = s => s.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
  main.innerHTML = `<div class="pag">
    <header class="topo"><a class="ib" href="#/treino" aria-label="Voltar">${ico('voltar')}</a><h1>Exercícios</h1><button class="ib" data-a="novo" aria-label="Criar exercício">${ico('mais')}</button></header>
    <label class="busca">${ico('busca')}<input id="bBusca" placeholder="Buscar por nome, músculo ou equipamento" autocomplete="off"></label>
    <div class="chips rolar" id="bGrupos"><button class="chip on" data-g="">Todos</button>${Object.entries(MUSCULOS).map(([k, v]) => `<button class="chip" data-g="${k}">${esc(v.n)}</button>`).join('')}</div>
    <div id="bLista" class="card lista-ex"></div></div>`;
  const desenhar = () => {
    const q = norm(busca).split(/\s+/).filter(Boolean);
    const itens = EXERCICIOS.filter(e => (!grupo || e.m.includes(grupo)) && q.every(w => norm(e.n + ' ' + musc(e) + ' ' + EQUIP[e.eq]).includes(w)));
    $('#bLista').innerHTML = itens.map(e => `<a class="item" href="#/ex/${e.id}"><div class="item-t"><b>${S.fav.has(e.id) ? ico('estrela', 'pq ouro') + ' ' : ''}${esc(e.n)}</b><small>${esc(musc(e))} · ${esc(EQUIP[e.eq])}</small></div>${e.ia ? '<span class="tag-ia">IA</span>' : ''}${ico('seta')}</a>`).join('') || '<p class="mut centro">Nada encontrado.</p>';
  };
  $('#bBusca').oninput = e => { busca = e.target.value; desenhar(); };
  main.onclick = e => {
    const g = e.target.closest('[data-g]');
    if (g) { grupo = g.dataset.g; main.querySelectorAll('#bGrupos .chip').forEach(c => c.classList.toggle('on', c === g)); desenhar(); }
    if (e.target.closest('[data-a="novo"]')) criarExercicio(id => ir('#/ex/' + id));
  };
  desenhar();
  aoAtualizar(desenhar);
}

function criarExercicio(depois) {
  const opM = Object.entries(MUSCULOS).map(([k, v]) => `<option value="${k}">${esc(v.n)}</option>`).join('');
  const f = folha(`<h3 class="ft">Criar exercício</h3>
    <label class="campo"><span>Nome</span><input id="cxN" maxlength="60" placeholder="Ex.: Supino no Smith"></label>
    <div class="lin2"><label class="campo"><span>Músculo principal</span><select id="cxM">${opM}</select></label>
    <label class="campo"><span>Equipamento</span><select id="cxE">${Object.entries(EQUIP).map(([k, v]) => `<option value="${k}">${esc(v)}</option>`).join('')}</select></label></div>
    <div class="campo"><span>Músculos auxiliares</span><div class="chips sel" id="cxS">${Object.entries(MUSCULOS).map(([k, v]) => `<button type="button" class="chip" data-m="${k}">${esc(v.n)}</button>`).join('')}</div></div>
    <label class="tog"><input type="checkbox" id="cxC" checked><span>Multiarticular (mexe mais de uma articulação)</span></label>
    <label class="tog"><input type="checkbox" id="cxT"><span>Registrar em segundos (isométrico)</span></label>
    <button class="btn p" id="cxOk">${ico('check')} Criar</button>`);
  f.el.querySelector('#cxS').onclick = e => e.target.closest('.chip')?.classList.toggle('on');
  f.el.querySelector('#cxOk').onclick = async () => {
    const n = f.el.querySelector('#cxN').value.trim();
    if (!n) return toast('Dê um nome ao exercício.');
    const m = f.el.querySelector('#cxM').value, id = 'u-' + uid();
    const e = { id, n, m: [m], s: [...f.el.querySelectorAll('#cxS .on')].map(b => b.dataset.m).filter(x => x !== m), eq: f.el.querySelector('#cxE').value,
      c: f.el.querySelector('#cxC').checked ? 1 : 0, t: f.el.querySelector('#cxT').checked ? 1 : 0, pd: id, ar: 'composto', inc: 2.5, p: [], d: [], e: [], custom: 1 };
    await salvarExercicio(e);
    f.fechar();
    toast('Exercício criado.');
    setTimeout(() => depois(id), 300);
  };
}

/** Folha rápida com a técnica (usada durante o treino). */
export function abrirTecnica(id) {
  const ex = EX[id];
  if (!ex) return;
  folha(`<h3 class="ft">${esc(ex.n)}</h3>${blocoTecnica(ex)}<a class="btn s" href="#/ex/${id}">${ico('progresso')} Histórico e gráficos</a>`, { classe: 'alta' });
}

function blocoTecnica(ex) {
  const cores = {};
  ex.s.forEach(m => { cores[m] = 'var(--acc-2)'; });
  ex.m.forEach(m => { cores[m] = 'var(--acc)'; });
  return `<div class="mapa pequeno">${mapaCorpo(cores)}</div>
    <div class="chips centro-chips">${ex.m.map(m => `<span class="chip on">${esc(MUSCULOS[m].n)}</span>`).join('')}${ex.s.map(m => `<span class="chip">${esc(MUSCULOS[m].n)}</span>`).join('')}<span class="chip neutro">${esc(EQUIP[ex.eq])}</span></div>
    ${ex.p?.length ? `<h4>${ico('lista', 'pq')} Como fazer</h4><ol class="passos">${ex.p.map(x => `<li>${esc(x)}</li>`).join('')}</ol>` : ''}
    ${ex.d?.length ? `<h4>${ico('ok', 'pq')} Dicas de execução</h4><ul class="dicas">${ex.d.map(x => `<li>${esc(x)}</li>`).join('')}</ul>` : ''}
    ${ex.e?.length ? `<h4>${ico('alerta', 'pq')} Erros comuns e como corrigir</h4><div class="erros">${ex.e.map(([er, co]) => `<div class="erro"><p class="er">${ico('x', 'pq')} ${esc(er)}</p><p class="co">${ico('check', 'pq')} ${esc(co)}</p></div>`).join('')}</div>` : ''}
    <h4>${ico('ar', 'pq')} Respiração</h4><p class="resp">${esc(respiracao(ex))}</p>
    ${ex.ia ? `<a class="btn p" href="#/ia?ex=${ex.id}">${ico('ia')} Corrigir minha execução com IA</a>` : ''}`;
}

export function telaExercicio(main, id) {
  const ex = EX[id];
  if (!ex) return ir('#/exercicios', true);
  let ses = idx()[id] || [];
  let aba = parametros().get('aba') || 'tecnica';
  const desenhar = () => {
    const rec = C.recordes(ses);
    const pts = [...ses].reverse();
    const melhores = ses.slice(0, 12);
    main.innerHTML = `<div class="pag">
      <header class="topo"><button class="ib" data-a="voltar" aria-label="Voltar">${ico('voltar')}</button><h1 class="h-ex">${esc(ex.n)}</h1>
        <button class="ib ${S.fav.has(id) ? 'on' : ''}" data-a="fav" aria-label="${S.fav.has(id) ? 'Tirar dos fixos' : 'Marcar como fixo'}">${ico('estrela')}</button></header>
      <div class="seg" id="exAba"><button data-aba="tecnica" class="${aba === 'tecnica' ? 'on' : ''}">Técnica</button><button data-aba="hist" class="${aba === 'hist' ? 'on' : ''}">Histórico${ses.length ? ` (${ses.length})` : ''}</button></div>
      ${aba === 'tecnica' ? `<div class="card">${blocoTecnica(ex)}</div>` : ses.length ? `
        <div class="grade3 numeros">
          ${ex.t ? `<div class="card mini"><small>Maior tempo</small><b>${rec.reps} s</b></div>` : rec.kg ? `<div class="card mini"><small>1RM estimado</small><b>${fmtKg(Math.round(rec.e1rm * 2) / 2)}</b><small>kg</small></div>
          <div class="card mini"><small>Maior carga</small><b>${fmtKg(rec.kg)}</b><small>kg</small></div>` : ''}
          <div class="card mini"><small>Máx. repetições</small><b>${rec.reps}</b></div>
          ${rec.kg ? `<div class="card mini"><small>Melhor volume</small><b>${C.fmtN(rec.vol, 0)}</b><small>kg</small></div>` : ''}
        </div>
        <div class="card"><h3>${rec.kg ? 'Evolução do 1RM estimado' : ex.t ? 'Evolução do tempo' : 'Evolução das repetições'}</h3>
          ${grafLinha({ pontos: pts.map(s => ({ x: s.t, y: rec.kg ? s.e1rm : s.repsMax })), fmtY: v => C.fmtN(v, 0), area: true })}</div>
        <div class="card"><h3>Sessões</h3>${melhores.map(s => `<a class="item" href="#/treino/h/${s.tid}"><div class="item-t"><b>${fmtData(s.t, true)}</b><small>${s.ss.map(x => serieTxt(x, ex)).join(' · ')}</small></div>${s.e1rm ? `<span class="num peq">${fmtKg(Math.round(s.e1rm * 2) / 2)}</span>` : ''}</a>`).join('')}</div>`
        : `<div class="card vazio-card">${ico('progresso')}<p class="mut">Ainda não há registros deste exercício. Ele aparece aqui depois do primeiro treino.</p></div>`}
    </div>`;
  };
  main.onclick = async e => {
    const b = e.target.closest('[data-a],[data-aba]');
    if (!b) return;
    if (b.dataset.aba) { aba = b.dataset.aba; desenhar(); return; }
    if (b.dataset.a === 'voltar') { if (history.length > 1) history.back(); else ir('#/exercicios'); }
    if (b.dataset.a === 'fav') { const on = await alternarFav(id); toast(on ? 'Fixo: ele vai entrar nos treinos gerados sempre que possível.' : 'Não é mais fixo.', 3200); desenhar(); }
  };
  desenhar();
  aoAtualizar(() => { ses = idx()[id] || []; desenhar(); });
}
