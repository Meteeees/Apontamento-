/* Rotina › Evolução: calendário do X, estudo por semana, acertos, sono e revisão da semana. E os ajustes da Rotina. */
import { iso, somaDias, deIso, fmtN, num, clamp } from './calc.js';
import { $, esc, ico, toast, folha, seg, tocarSeg, marcaX, parametros, aoAtualizar } from './ui.js';
import { linkSinc } from './telas-sincronia.js';
import { R, MODOS, matDe, salvarCfg, salvarRevisao } from './rotina-estado.js';
import * as K from './rotina-calc.js';
import { barrasEmp, linhas } from './graficos.js';
import { cartaoProva, editarProva, editarMateria } from './telas-foco.js';
import { exportarAgenda } from './agenda.js';
import { ligarAvisos, atualizarAvisos } from './avisos.js';
import { cartaoRespostas } from './telas-mensagens.js';

const { durTxt } = K;
const horasG = (h, eixo) => eixo ? fmtN(h, 1) + (h ? 'h' : '') : durTxt(h * 60); // o gráfico recebe horas
const dm = d => `${+d.slice(8)}/${+d.slice(5, 7)}`;

export function telaEvolucao(main) {
  let mes = iso().slice(0, 7);
  const desenhar = () => {
    const hj = iso(), c = K.correnteDias(), [a, m] = mes.split('-').map(Number), ult = new Date(a, m, 0).getDate(), vazios = (new Date(a, m - 1, 1).getDay() + 6) % 7;
    const dias = Array.from({ length: ult }, (_, i) => `${mes}-${String(i + 1).padStart(2, '0')}`), av = dias.map(d => K.avaliarDia(d)), xs = av.filter(x => x.estado === 'x').length, valem = av.filter(x => ['x', 'falha'].includes(x.estado)).length;
    const seg0 = K.segunda(hj), s = K.resumoSemana(seg0), semanas = Array.from({ length: 8 }, (_, i) => somaDias(seg0, (i - 7) * 7)), rs = semanas.map(K.resumoSemana);
    const mats = [...R.materias.map(x => ({ id: x.id, n: x.n, cor: x.cor })), { id: 'mista', n: 'Mista', cor: '#9887ef' }].filter(x => rs.some(r => r.porMat[x.id]));
    const ini = R.cfg.inicio || hj, temEstudo = rs.some(r => r.min), d60 = K.desempenho(60), comQ = R.materias.filter(x => d60[x.id].q).sort((x, y) => d60[x.id].pct - d60[y.id].pct);
    const noites = Array.from({ length: 14 }, (_, i) => somaDias(hj, i - 13)), sono = noites.map(K.horasSono), nSono = sono.filter(x => x != null).length;
    const prova = R.cfg.prova, semRev = revisaoPendente();
    main.innerHTML = `<div class="pag"><header class="topo"><h1>Evolução</h1><a class="ib" href="#/rotina/ajustes" aria-label="Ajustes da rotina">${ico('ajustes')}</a></header><div class="duas"><div class="meia">
      ${semRev ? `<button class="card destaque linha-link" data-a="rev" data-s="${semRev}">${ico('bandeira')}<div><b>Hora da revisão da semana</b><small>O que funcionou e o que travou, em 2 minutos</small></div>${ico('seta')}</button>` : ''}
      <div class="grade3 numeros"><div class="card mini"><b>${c.n}</b><small>${c.n === 1 ? 'dia' : 'dias'} na corrente</small></div><div class="card mini"><b>${c.melhor}</b><small>melhor corrente</small></div><div class="card mini"><b>${durTxt(s.min)}</b><small>estudo na semana</small></div></div>
      <div class="card"><div class="cab"><button class="ib s" data-a="mes" data-n="-1" ${mes <= ini.slice(0, 7) ? 'disabled' : ''} aria-label="Mês anterior">${ico('voltar')}</button><h3>${new Date(a, m - 1, 1).toLocaleDateString('pt-BR', { month: 'long', year: 'numeric' })}</h3><button class="ib s" data-a="mes" data-n="1" aria-label="Próximo mês">${ico('seta')}</button></div>
        <div class="cal-x">${['S', 'T', 'Q', 'Q', 'S', 'S', 'D'].map(x => `<small>${x}</small>`).join('')}${'<span></span>'.repeat(vazios)}${dias.map((d, i) => { const e = av[i].estado; return `<a href="#/rotina?d=${d}" class="e-${e} ${d === hj ? 'hj' : ''}" aria-label="dia ${i + 1}${{ x: ', cumprido', falha: ', sem X', folga: ', folga' }[e] || ''}"><b>${i + 1}</b>${e === 'x' ? marcaX() : e === 'folga' ? ico('cafe') : ''}</a>`; }).join('')}</div>
        <p class="mut peq centro">${valem || xs ? `${xs} X em ${valem} ${valem === 1 ? 'dia' : 'dias'} que contaram neste mês${c.perdoadas ? `. Falhas perdoadas na corrente: ${c.perdoadas}` : ''}.` : 'O X aparece quando os hábitos essenciais do dia são cumpridos.'}</p></div>
      </div><div class="meia"><div class="card"><div class="cab"><h3>Estudo por semana</h3></div>${temEstudo ? barrasEmp({ cabeca: 'Semana de', rotulos: semanas.map(d => ({ t: dm(d), dica: `Semana de ${dm(d)}` })), series: mats.map(x => ({ n: x.n, cor: x.cor, v: rs.map(r => (r.porMat[x.id] || 0) / 60) })), alvos: rs.map((r, i) => semanas[i] >= K.segunda(ini) ? r.plano / 60 : 0), fmt: horasG, atual: 7 }) : `<p class="mut peq">Registre o estudo no Foco para ver as horas de cada semana por matéria.</p>${s.plano ? `<p class="mut peq">Plano desta semana: ${durTxt(s.plano)}.</p>` : ''}`}</div>
      ${comQ.length ? `<div class="card"><div class="cab"><h3>Acertos por matéria</h3><span class="mut peq">60 dias</span></div>${comQ.map(x => { const d = d60[x.id]; return `<div class="mt-l"><span><i style="--c:${x.cor}"></i>${esc(x.n)}</span><small class="num">${Math.round(d.pct * 100)}% de ${d.q}</small><div class="barra"><i style="width:${(d.pct * 100).toFixed(0)}%;background:${x.cor}"></i></div></div>`; }).join('')}<p class="mut peq">Da mais fraca para a mais forte.</p></div>` : ''}
      ${nSono ? `<div class="card"><div class="cab"><h3>Sono</h3><span class="mut peq">média de 7 dias: ${K.sonoMedia(7) == null ? '–' : durTxt(K.sonoMedia(7) * 60)}</span></div>${linhas({ cabeca: 'Noite', rotulos: noites.map(d => ({ t: dm(d), dica: `${K.DIAS_CURTO[K.dow(d)]}, ${dm(d)}` })), series: [{ n: 'Sono', cor: '#338ced', v: sono, pontos: true, liga: true }], fmt: (v, eixo) => eixo ? `${fmtN(v, 0)}h` : durTxt(v * 60), min: Math.max(0, Math.floor(Math.min(6, ...sono.filter(x => x != null))) - 1), ref: R.cfg.sonoMeta ? { n: `meta ${fmtN(R.cfg.sonoMeta, 1)}h`, v: R.cfg.sonoMeta } : null })}</div>` : ''}
      ${cartaoRespostas()}
      ${prova ? cartaoProva(prova) : ''}
      <div class="card"><div class="cab"><h3>Revisões da semana</h3><button class="lnk" data-a="rev" data-s="${semRev || seg0}">${ico('mais')} Fazer</button></div>
        ${Object.values(R.revisoes).filter(r => r.em).sort((x, y) => x.id < y.id ? 1 : -1).slice(0, 12).map(r => `<button class="item" data-a="rev" data-s="${r.id}"><span class="item-t"><b>${dm(r.id)} a ${dm(somaDias(r.id, 6))}</b><small>${esc([r.bom && 'Funcionou: ' + r.bom, r.travou && 'Travou: ' + r.travou, r.ajuste && 'Mudança: ' + r.ajuste].filter(Boolean).join(' · ') || 'Sem anotações')}</small></span>${ico('seta')}</button>`).join('') || '<p class="mut peq">No domingo, dois minutos para ver o que funcionou e o que travou.</p>'}</div></div></div></div>`;
  };
  desenhar();
  aoAtualizar(desenhar);
  main.onclick = e => {
    const b = e.target.closest('[data-a]');
    if (!b) return;
    if (b.dataset.a === 'mes') { const [a, m] = mes.split('-').map(Number); mes = iso(new Date(a, m - 1 + +b.dataset.n, 1, 12)).slice(0, 7); desenhar(); }
    if (b.dataset.a === 'rev') revisar(b.dataset.s, desenhar);
    if (b.dataset.a === 'prova') editarProva(desenhar);
  };
  if (parametros().get('rev')) { history.replaceState(null, '', '#/rotina/evolucao'); setTimeout(() => revisar(revisaoPendente(true), desenhar), 60); }
}

/** Semana que está esperando revisão: a atual no fim de semana, ou a passada até quarta. */
function revisaoPendente(sempre) {
  const hj = iso(), s = K.segunda(hj), ant = somaDias(s, -7), d = K.dow(hj), usou = x => R.cfg.inicio && somaDias(x, 6) >= R.cfg.inicio;
  if (d === 0 && usou(s) && !R.revisoes[s]?.em) return s;
  if (d >= 1 && d <= 3 && usou(ant) && !R.revisoes[ant]?.em) return ant;
  return sempre ? s : null;
}

function revisar(seg0, depois) {
  const r = K.resumoSemana(seg0), v = R.revisoes[seg0] || {}, piores = r.habitos.filter(x => x.feitos < x.total).sort((a, b) => a.feitos / a.total - b.feitos / b.total).slice(0, 3), melhores = r.habitos.filter(x => x.feitos >= x.total).slice(0, 4);
  const f = folha(`<h3 class="ft">Semana de ${dm(seg0)} a ${dm(somaDias(seg0, 6))}</h3>
    <div class="grade3 numeros"><div class="card mini"><b>${r.x}</b><small>de ${r.valem} com X</small></div><div class="card mini"><b>${durTxt(r.min)}</b><small>${r.planoAteHoje ? `de ${durTxt(r.planoAteHoje)}` : 'de estudo'}</small></div><div class="card mini"><b>${r.q ? Math.round(r.c / r.q * 100) + '%' : r.sono ? durTxt(r.sono * 60) : r.treinos}</b><small>${r.q ? `de ${r.q} questões` : r.sono ? 'de sono' : 'treinos'}</small></div></div>
    ${melhores.length ? `<p class="peq">${ico('check', 'pq')} <span class="mut">Em dia: ${esc(melhores.map(x => x.h.nome).join(', '))}.</span></p>` : ''}
    ${piores.length ? `<p class="peq">${ico('alerta', 'pq')} <span class="mut">Ficou para trás: ${esc(piores.map(x => `${x.h.nome} (${x.feitos} de ${x.total})`).join(', '))}.</span></p>` : ''}
    <label class="campo"><span>O que funcionou?</span><textarea id="rvB" rows="2" maxlength="400">${esc(v.bom || '')}</textarea></label>
    <label class="campo"><span>O que travou?</span><textarea id="rvT" rows="2" maxlength="400">${esc(v.travou || '')}</textarea></label>
    <label class="campo"><span>Uma mudança para a próxima semana</span><textarea id="rvA" rows="2" maxlength="400">${esc(v.ajuste || '')}</textarea></label>
    <button class="btn p" id="rvOk">${ico('check')} Salvar revisão</button>`, { classe: 'alta' });
  $('#rvOk', f.el).onclick = async () => { const t = i => $(i, f.el).value.trim(); await salvarRevisao({ id: seg0, bom: t('#rvB'), travou: t('#rvT'), ajuste: t('#rvA'), em: v.em || Date.now() }); f.fechar(() => { toast('Revisão salva.'); depois(); }); };
}

// ---------------- ajustes ----------------
export function telaAjustesRotina(main) {
  const desenhar = () => {
    const c = R.cfg, dias = [1, 2, 3, 4, 5, 6, 0];
    main.innerHTML = `<div class="pag"><header class="topo"><a class="ib" href="#/rotina" aria-label="Voltar">${ico('voltar')}</a><h1>Ajustes da rotina</h1><span></span></header>
      <div class="card"><h3>${ico('fogo')} Corrente</h3><p class="mut peq">Quantos dias seguidos sem X a corrente aguenta antes de zerar.</p>${seg('tol', [[0, 'Nenhum'], [1, '1 dia'], [2, '2 dias']], c.tolerancia)}
        <label class="campo"><span>Contar a partir de</span><input type="date" id="ajI" value="${c.inicio || ''}"></label></div>
      <div class="card"><h3>${ico('calendario')} Tipo de cada dia da semana</h3><p class="mut peq">Por exemplo, o dia de descanso da academia. Dá para trocar só um dia na tela Hoje.</p>
        ${dias.map(d => `<label class="lin-sel"><span>${K.DIAS_NOME[d]}</span><select data-modo="${d}">${MODOS.map(m => `<option value="${m.id}" ${(c.modoSemana?.[d] || 'normal') === m.id ? 'selected' : ''}>${m.n}</option>`).join('')}</select></label>`).join('')}</div>
      <div class="card"><h3>${ico('lua')} Sono</h3><label class="campo"><span>Meta de horas (0 desliga)</span><input id="ajS" inputmode="decimal" value="${fmtN(c.sonoMeta, 1)}"></label><p class="mut peq">Se a noite ficar abaixo da meta, o app sugere cortar um bloco de estudo, não o sono.</p></div>
      <div class="card"><h3>${ico('foco')} Foco</h3><div class="lin2"><label class="campo"><span>Pomodoro (min)</span><input id="ajF" inputmode="numeric" value="${c.foco}"></label><label class="campo"><span>Pausa (min)</span><input id="ajP" inputmode="numeric" value="${c.pausa}"></label></div>
        <label class="tog"><input type="checkbox" id="ajT" ${c.telaLigada ? 'checked' : ''}><span>Manter a tela ligada no foco</span></label><label class="tog"><input type="checkbox" id="ajM" ${c.som ? 'checked' : ''}><span>Som no fim de cada bloco</span></label></div>
      <a class="card linha-link" href="#/rotina/mensagens">${ico('bandeira')}<div><b>Mensagens que cobram</b><small>${c.msg.on ? 'Ligadas' : 'Frases sérias para você não sair do caminho'}</small></div>${ico('seta')}</a>
      <div class="card"><h3>${ico('sino')} Lembretes</h3><label class="tog"><input type="checkbox" id="ajA" ${c.avisos ? 'checked' : ''}><span>Avisar antes de cada bloco</span></label><label class="campo"><span>Quantos minutos antes</span><input id="ajN" inputmode="numeric" value="${c.antes}"></label>
        <p class="mut peq">O aviso do app só toca com o Forja aberto ou em segundo plano recente. Para tocar sempre, mande os blocos para a agenda do celular.</p><button class="btn s" data-a="ics">${ico('calendario')} Mandar para a agenda</button></div>
      <div class="card"><div class="cab"><h3>${ico('capelo')} Matérias e prova</h3><button class="lnk" data-a="mat">${ico('mais')} Matéria</button></div>
        ${R.materias.map(m => `<button class="item" data-mat="${m.id}">${ico(m.ic)}<span class="item-t"><b>${esc(m.n)}</b><small>peso ${fmtN(m.peso || 1, 1)}</small></span>${ico('seta')}</button>`).join('')}
        <button class="item" data-a="prova">${ico('bandeira')}<span class="item-t"><b>${esc(c.prova?.nome || 'Prova')}</b><small>${c.prova?.data ? deIso(c.prova.data).toLocaleDateString('pt-BR') : 'sem data'}</small></span>${ico('seta')}</button></div>
      <a class="card linha-link" href="#/plano">${ico('subir')}<div><b>Usar um plano pronto</b><small>Importa blocos, hábitos e contas de um arquivo ou link</small></div>${ico('seta')}</a>
      ${linkSinc()}<a class="card linha-link" href="#/dados">${ico('cofre')}<div><b>Dados e backup</b><small>Guardar uma cópia, restaurar ou apagar</small></div>${ico('seta')}</a></div>`;
  };
  desenhar();
  aoAtualizar(desenhar);
  const n = (id, a, b, p) => { const v = Math.round((num($(id, main).value) || 0) * 10) / 10; return clamp(Number.isFinite(v) ? v : p, a, b); };
  main.onchange = async e => {
    const t = e.target;
    if (t.dataset.modo) { const m = { ...R.cfg.modoSemana }; if (t.value === 'normal') delete m[t.dataset.modo]; else m[t.dataset.modo] = t.value; await salvarCfg({ modoSemana: m }); }
    if (t.id === 'ajI') await salvarCfg({ inicio: t.value || iso() });
    if (t.id === 'ajS') await salvarCfg({ sonoMeta: n('#ajS', 0, 14, 7) });
    if (t.id === 'ajF' || t.id === 'ajP') await salvarCfg({ foco: Math.round(n('#ajF', 5, 180, 50)), pausa: Math.round(n('#ajP', 1, 60, 10)) });
    if (t.id === 'ajT') await salvarCfg({ telaLigada: t.checked });
    if (t.id === 'ajM') await salvarCfg({ som: t.checked });
    if (t.id === 'ajN') { await salvarCfg({ antes: Math.round(n('#ajN', 0, 120, 5)) }); atualizarAvisos(); }
    if (t.id === 'ajA') t.checked = await ligarAvisos(t.checked);
    if (t.id !== 'ajA') toast('Salvo.', 1200);
  };
  main.onclick = async e => {
    const s = tocarSeg(e, main);
    if (s) { await salvarCfg({ tolerancia: +s.v }); toast('Salvo.', 1200); return; }
    const m = e.target.closest('[data-mat]'), a = e.target.closest('[data-a]')?.dataset.a;
    if (m) editarMateria(matDe(m.dataset.mat), desenhar);
    if (a === 'mat') editarMateria(null, desenhar);
    if (a === 'prova') editarProva(desenhar);
    if (a === 'ics') exportarAgenda();
  };
}
