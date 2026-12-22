/* Rotina › Mensagens: a tela cheia que pergunta se a pessoa está no caminho, e os ajustes (quando chegam, assuntos e frases próprias). */
import { iso } from './calc.js';
import { $, esc, ico, toast, toastAcao, folha, ir, seg, tocarSeg, parametros, aoAtualizar } from './ui.js';
import { R, salvarCfg } from './rotina-estado.js';
import * as K from './rotina-calc.js';
import { M, msg, carregarMensagens, responder, fraseDaHora, verOutra, toquesDoDia, salvarMsg, ligarMensagens, comoChega, mandarAgora, podeAvisar } from './avisos.js';

const { hm, hmInput, deHm } = K;

/** Cartão da tela Hoje: uma frase por hora. */
export function cartaoFrase(risco) {
  const f = fraseDaHora();
  return `<a class="card frase ${risco ? 'risco' : ''}" href="#/rotina/msg?c=1"><b>${esc(f.titulo)}</b>${f.corpo ? `<span>${esc(f.corpo)}</span>` : ''}</a>
    ${R.cfg.msg.on || R.cfg.msg.visto ? '' : `<a class="btn s" href="#/rotina/mensagens">${ico('sino')} Receber mensagens assim no celular</a>`}`;
}

// ---------------- tela cheia ----------------
const proximo = () => { const hj = iso(), bs = K.blocosDoDia(hj).filter(b => (b.cat === 'estudo' || b.cat === 'treino') && !K.blocoFeito(b, hj)); return ['agora', 'vem', 'solto'].map(f => bs.find(b => K.fase(b, hj) === f)).find(Boolean) || null; };

export function telaMensagem(main) {
  const p = parametros();
  let viva = true, f = null, fase = p.get('r') === '0' ? 'volta' : 'pergunta';
  const sorte = g => M.escolher({}, { vistas: msg.vistas, grupos: { [g]: 1 } });
  main.innerHTML = '<section class="tc"></section>';
  aoAtualizar(() => {}); // a frase não troca enquanto a pessoa lê

  const desenhar = () => {
    const b = proximo(), ult = msg.resp.slice(-5), pesado = fase === 'volta' && ult.length === 5 && ult.filter(x => !x.r).length >= 4;
    const quando = b && (K.fase(b, iso()) === 'agora' ? `Agora: ${b.t}, até ${hm(b.ini + b.dur)}.` : b.ini != null ? `A seguir: ${b.t}, às ${hm(b.ini)}.` : `Hoje: ${b.t}.`);
    const botoes = fase === 'pergunta' ? `<button class="sim" data-r="1">Estou no caminho</button><button class="nao" data-r="0">Me perdi</button><button class="tc-o" data-a="outra">Outra</button>`
      : R.foco ? '<a class="sim" href="#/rotina/foco">Voltar ao foco</a>'
      : fase === 'volta' ? `${b?.cat === 'treino' && K.fase(b, iso()) === 'agora' ? '<a class="sim" href="#/hoje">Ir para o treino</a>' : `<a class="sim" href="#/rotina/foco?min=10${b?.cat === 'estudo' ? `&b=${b.id}` : ''}">Começar dez minutos agora</a>`}<a class="tc-o" href="${pesado ? '#/rotina/semana' : '#/rotina'}">${pesado ? 'Ajustar a semana' : 'Ver o dia'}</a>`
      : '<a class="sim" href="#/rotina">Fechar</a>';
    main.innerHTML = `<section class="tc ${fase}"><button class="ib s" data-a="fechar" aria-label="Fechar">${ico('x')}</button>
      <div class="tc-c" aria-live="polite"><h1>${esc(f.titulo)}</h1>${f.corpo ? `<p>${esc(f.corpo)}</p>` : ''}
        ${fase === 'volta' && quando ? `<p class="tc-b">${esc(quando)}</p>` : ''}${pesado ? '<p class="tc-b">Já são quatro respostas assim nas últimas cinco. Talvez o plano esteja pesado demais: cortar um bloco também é seguir em frente.</p>' : ''}</div>
      <div class="tc-p">${botoes}</div></section>`;
  };
  (async () => {
    await carregarMensagens().catch(() => {});
    if (!viva) return;
    f = fase === 'volta' ? sorte('volta') : p.has('c') ? fraseDaHora() : msg.ultima?.titulo && msg.ultima.tipo !== 'b' && Date.now() - msg.ultima.em < 12 * 36e5 ? msg.ultima : await verOutra();
    if (viva) desenhar();
  })();

  main.onclick = async e => {
    const r = e.target.closest('[data-r]'), a = e.target.closest('[data-a]')?.dataset.a, l = e.target.closest('a[href]');
    if (l) { e.preventDefault(); ir(l.getAttribute('href'), true); return; }
    if (r && fase === 'pergunta') { const sim = r.dataset.r === '1'; fase = sim ? 'segue' : 'volta'; await responder(+sim, f.id); f = sorte(sim ? 'seguir' : 'volta'); desenhar(); }
    if (a === 'outra') { f = await verOutra(); desenhar(); }
    if (a === 'fechar') ir('#/rotina', true);
  };
  return () => { viva = false; };
}

// ---------------- respostas ----------------
export function resumoRespostas(dias = 30) {
  const l = msg.resp.filter(x => x.t >= Date.now() - dias * 864e5), sim = l.filter(x => x.r).length, h = Array(12).fill(0);
  for (const x of l) if (!x.r) h[Math.floor(new Date(x.t).getHours() / 2)]++;
  const pior = h.indexOf(Math.max(...h));
  return { n: l.length, sim, nao: l.length - sim, pior: l.length - sim >= 4 && h[pior] >= 2 ? pior * 2 : null };
}
export function cartaoRespostas() {
  const r = resumoRespostas();
  if (!r.n) return '';
  return `<div class="card"><div class="cab"><h3>No caminho ou não</h3><span class="mut peq">30 dias</span></div>
    <div class="nc" role="img" aria-label="${r.sim} respostas no caminho e ${r.nao} de quem se perdeu">${r.sim ? `<i style="flex:${r.sim};background:var(--acc)"></i>` : ''}${r.nao ? `<i style="flex:${r.nao};background:#5b6270"></i>` : ''}</div>
    <div class="leg"><span><i style="--c:var(--acc)"></i>No caminho: ${r.sim}</span><span><i style="--c:#5b6270"></i>Me perdi: ${r.nao}</span></div>
    ${r.pior != null ? `<p class="mut peq">Você se perde mais entre ${r.pior}h e ${r.pior + 2}h.</p>` : ''}</div>`;
}

// ---------------- ajustes ----------------
export function telaMensagens(main) {
  let chega = '', grupo = 'rumo';
  const instalado = matchMedia('(display-mode: standalone)').matches;
  const como = { push: 'Chegam na hora certa, mesmo com o app fechado.', sync: 'Com o Forja aberto, vêm na hora certa. Com ele fechado, o Android solta uma ou duas por dia, na hora que ele escolher.', app: `Por enquanto só com o Forja aberto ou em segundo plano recente.${instalado ? '' : ' Instale o Forja na tela inicial para receber também com ele fechado.'}`, nao: 'As notificações deste app estão bloqueadas no celular. Libere em Configurações, Apps, Forja, Notificações.' };
  const desenhar = () => {
    const c = R.cfg.msg, hj = iso(), faltam = c.on ? toquesDoDia(hj).filter(t => t.k === 'm' && t.m > K.agoraMin()).length : 0;
    const tog = (k, n, d) => `<label class="tog"><input type="checkbox" data-c="${k}" ${c[k] ? 'checked' : ''}><span>${n}${d ? `<small>${d}</small>` : ''}</span></label>`;
    const nomes = { ...M.ASSUNTOS, ...M.MOMENTOS };
    main.innerHTML = `<div class="pag"><header class="topo"><a class="ib" href="#/rotina/ajustes" aria-label="Voltar">${ico('voltar')}</a><h1>Mensagens</h1><span></span></header>
      <div class="card frase fixa"><b>Você pediu para não esquecer.</b><span>São ${M.todas.length} frases. Nenhuma passa a mão na cabeça.</span></div>
      <div class="card"><label class="tog"><input type="checkbox" id="mOn" ${c.on ? 'checked' : ''}><span><b>Mensagens no celular</b></span></label>
        ${c.on ? `<p class="mut peq">${como[chega] || ''}${faltam ? ` Hoje ainda ${faltam === 1 ? 'vem 1' : `vêm ${faltam}`}.` : ''}</p><button class="btn s" data-a="agora">${ico('sino')} Mandar uma agora</button>` : '<p class="mut peq">Notificações curtas e diretas ao longo do dia. Dá para responder nelas mesmas.</p>'}</div>
      <div class="card"><h3>${ico('bandeira')} O que você quer</h3><label class="campo"><span>Complete: eu quero…</span><input id="mN" maxlength="80" value="${esc(c.norte)}" placeholder="passar no concurso" autocapitalize="off"></label><p class="mut peq">Entra nas frases: "Ainda quer ${esc(M.arrumarNorte(c.norte) || 'passar no concurso')}?"</p></div>
      <div class="card"><h3>${ico('tempo')} Quando</h3>${tog('acordar', 'Ao acordar')}${tog('dormir', 'Perto da hora de dormir')}${tog('cobra', 'Quando um bloco não começar', 'Dez minutos depois da hora do estudo ou do treino.')}
        <div class="campo"><span>De surpresa, por dia</span>${seg('n', [[0, 'Nenhuma'], [2, '2'], [4, '4'], [6, '6'], [10, '10']], c.n)}</div>
        <div class="campo"><span>Em horas certas</span><div class="chips">${[...c.horas].sort((a, b) => a - b).map(h => `<button type="button" class="chip on" data-hora="${h}" aria-label="Tirar ${hm(h)}">${hm(h)} ${ico('x', 'pq')}</button>`).join('')}<button type="button" class="chip" data-a="hora">${ico('mais', 'pq')} Hora</button></div></div>
        <div class="lin2"><label class="campo"><span>Nada antes das</span><input type="time" id="mDe" value="${hmInput(c.de)}"></label><label class="campo"><span>Nada depois das</span><input type="time" id="mAte" value="${hmInput(c.ate)}"></label></div>
        <p class="mut peq">Nos dias com hora de acordar e de dormir no plano, valem as do plano. As surpresas não caem em cima do estudo nem do treino.</p></div>
      <div class="card"><h3>${ico('lista')} Assuntos</h3><div class="chips" id="mS">${Object.entries(M.ASSUNTOS).map(([k, n]) => `<button type="button" class="chip ${c.sem.includes(k) ? '' : 'on'}" data-s="${k}" aria-pressed="${!c.sem.includes(k)}">${n}</button>`).join('')}</div></div>
      <div class="card"><div class="cab"><h3>${ico('lapis')} As tuas</h3><button class="lnk" data-a="nova">${ico('mais')} Escrever</button></div>${c.minhas.map(m => `<button class="item" data-minha="${m.id}"><span class="item-t"><b>${esc(m.t)}</b>${m.d ? `<small>${esc(m.d)}</small>` : ''}</span>${ico('lapis')}</button>`).join('') || '<p class="mut peq">Uma frase escrita por você pesa mais do que qualquer uma daqui.</p>'}</div>
      ${cartaoRespostas()}
      <details class="mais-op" id="mT"><summary>Ver todas as frases</summary><div class="chips rolar">${Object.entries(nomes).map(([k, n]) => `<button type="button" class="chip ${k === grupo ? 'on' : ''}" data-g="${k}">${n}</button>`).join('')}</div><div id="mL"></div></details></div>`;
    lista();
  };
  const lista = () => { const oc = new Set(R.cfg.msg.ocultas); $('#mL', main).innerHTML = M.todas.filter(m => m.g === grupo).map(m => { const [t, d] = m.s.replace(/\{semdata\}/g, '').split('|'), fora = oc.has(m.id); return `<div class="fr-l ${fora ? 'fora' : ''}"><span><b>${esc(t)}</b>${d ? `<small>${esc(d)}</small>` : ''}</span><button class="ib s" data-olho="${m.id}" aria-label="${fora ? 'Voltar a usar' : 'Não mostrar mais'}">${ico(fora ? 'semolho' : 'olho')}</button></div>`; }).join(''); };
  const ver = async () => { chega = await comoChega(); if ($('#mOn', main)) { const y = scrollY, ab = $('#mT', main).open; desenhar(); $('#mT', main).open = ab; scrollTo(0, y); } };
  desenhar(); ver();
  aoAtualizar(() => { ver(); });
  if (!R.cfg.msg.visto) salvarCfg({ msg: { ...R.cfg.msg, visto: true } });

  const n = async (el, k) => { const v = deHm(el.value); if (v != null) await salvarMsg({ [k]: v }); };
  main.onchange = async e => {
    const t = e.target;
    if (t.id === 'mOn') { t.checked = await ligarMensagens(t.checked); await ver(); if (R.cfg.msg.on) toast('Ligado. Eu vou cobrar.', 2600); return; }
    if (t.id === 'mN') { await salvarMsg({ norte: t.value.trim() }); await ver(); return; }
    if (t.id === 'mDe') await n(t, 'de');
    if (t.id === 'mAte') await n(t, 'ate');
    if (t.dataset.c) await salvarMsg({ [t.dataset.c]: t.checked });
    ver();
  };
  main.onclick = async e => {
    const s = tocarSeg(e, main);
    if (s) { await salvarMsg({ n: +s.v }); ver(); return; }
    const q = x => e.target.closest(`[data-${x}]`), c = R.cfg.msg, a = q('a')?.dataset.a;
    if (q('s')) { const k = q('s').dataset.s; await salvarMsg({ sem: c.sem.includes(k) ? c.sem.filter(x => x !== k) : [...c.sem, k] }); ver(); }
    if (q('g')) { grupo = q('g').dataset.g; main.querySelectorAll('[data-g]').forEach(b => b.classList.toggle('on', b.dataset.g === grupo)); lista(); }
    if (q('olho')) { const k = q('olho').dataset.olho; await salvarMsg({ ocultas: c.ocultas.includes(k) ? c.ocultas.filter(x => x !== k) : [...c.ocultas, k] }); lista(); }
    if (q('hora')) { await salvarMsg({ horas: c.horas.filter(x => x !== +q('hora').dataset.hora) }); ver(); }
    if (a === 'hora') { const f = folha('<h3 class="ft">Mensagem em hora certa</h3><label class="campo"><span>Todo dia, às</span><input type="time" id="hH" value="12:00"></label><button class="btn p" id="hOk">Adicionar</button>'); $('#hOk', f.el).onclick = async () => { const v = deHm($('#hH', f.el).value); if (v != null) await salvarMsg({ horas: [...new Set([...R.cfg.msg.horas, v])].slice(0, 12) }); f.fechar(ver); }; }
    if (a === 'agora') { if (!(await mandarAgora())) toast(podeAvisar() ? 'Não consegui mostrar agora. Abra o Forja de novo e tente outra vez.' : como.nao, 4200); }
    if (a === 'nova') escrever(null, ver);
    if (q('minha')) escrever(c.minhas.find(m => m.id === q('minha').dataset.minha), ver);
  };
}

function escrever(o, depois) {
  const f = folha(`<h3 class="ft">${o ? 'Editar frase' : 'Escrever uma frase'}</h3><label class="campo"><span>Frase</span><input id="fT" maxlength="60" value="${esc(o?.t || '')}" placeholder="Ex.: Lembra do dia em que você prometeu?"></label>
    <label class="campo"><span>Continuação (opcional)</span><input id="fD" maxlength="140" value="${esc(o?.d || '')}" placeholder="Ex.: Então cumpra."></label>
    <div class="lin2">${o ? `<button class="btn perigo-s" id="fX">${ico('lixo')} Apagar</button>` : '<button class="btn s" data-fechar>Cancelar</button>'}<button class="btn p" id="fOk">Salvar</button></div>`);
  f.el.onclick = async e => {
    const resto = R.cfg.msg.minhas.filter(m => m.id !== o?.id);
    if (e.target.closest('#fOk')) { const t = $('#fT', f.el).value.trim(); if (!t) { $('#fT', f.el).focus(); return; } const novo = { id: o?.id || 'p' + Date.now().toString(36), t, d: $('#fD', f.el).value.trim() }; await salvarMsg({ minhas: [...resto, novo].slice(-60) }); f.fechar(depois); }
    if (e.target.closest('#fX')) { const antes = R.cfg.msg.minhas; await salvarMsg({ minhas: resto }); f.fechar(() => { depois(); toastAcao('Frase apagada.', 'Desfazer', async () => { await salvarMsg({ minhas: antes }); depois(); }); }); }
  };
}
