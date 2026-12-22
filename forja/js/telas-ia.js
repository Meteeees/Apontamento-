/* Telas do Corretor de IA: escolha do exercício, sessão (câmera ao vivo ou vídeo) e relatório. */
import { S, salvarAnalise, apagarAnalise, uid, salvarAtivo } from './estado.js';
import { EX, EXERCICIOS } from './exercicios.js';
import * as IA from './ia.js';
import { $, esc, ico, toast, folha, ir, confirmar, anel, grafLinha, fmtData, parametros } from './ui.js';
import { fmtN } from './calc.js';

let pendente = null, ultimaConfig = null;
const corNota = n => (n >= 85 ? 'var(--ok)' : n >= 65 ? 'var(--warn)' : 'var(--bad)');

export function telaIA(main) {
  const ex = parametros().get('ex');
  const lista = Object.values(IA.ANALISES);
  main.innerHTML = `<div class="pag">
    <header class="topo"><h1>Corretor de IA</h1><span></span></header>
    <div class="card destaque ia-hero">${ico('ia')}<div><b>Filme a série e eu corrijo</b><p>Conto as repetições, meço os ângulos das articulações e falo o que ajustar. Tudo roda no seu celular: o vídeo não é enviado para lugar nenhum.</p></div></div>
    <h2 class="rot">Escolha o exercício</h2>
    <div class="card lista-ia">${lista.map(a => {
      const nv = EXERCICIOS.filter(e => e.ia === a.id).length;
      return `<button class="item" data-aid="${a.id}"><span class="ia-ic">${ico(a.vista === 'frente' ? 'corpo' : 'camera')}</span><div class="item-t"><b>${esc(a.nome)}</b><small>Filmar ${a.vista === 'frente' ? 'de frente' : 'de lado'}${nv > 1 ? ` · ${nv} variações` : ''}</small></div>${ico('seta')}</button>`;
    }).join('')}</div>
    ${S.analises.length ? `<h2 class="rot">Análises recentes</h2><div class="card">${S.analises.slice(0, 8).map(itemAnalise).join('')}</div>` : ''}
    <p class="mut peq centro">A IA estima as articulações pela imagem. Use as correções como guia; na dúvida, procure um profissional.</p>
  </div>`;
  main.onclick = e => { const b = e.target.closest('[data-aid]'); if (b) abrir(b.dataset.aid); };
  if (ex && EX[ex]?.ia && IA.ANALISES[EX[ex].ia]) {
    history.replaceState(history.state, '', '#/ia');
    setTimeout(() => abrir(EX[ex].ia, ex), 60);
  }
}

export const itemAnalise = a => `<a class="item" href="#/ia/r/${a.id}"><span class="nota-ia" style="--c:${corNota(a.nota)}">${a.nota}</span><div class="item-t"><b>${esc(a.nome)}</b><small>${fmtData(a.data, true)} · ${a.iso ? `${a.reps} s` : `${a.reps} rep.`} · ${a.modo === 'video' ? 'vídeo' : 'ao vivo'}</small></div>${ico('seta')}</a>`;

function abrir(aid, exId) {
  const A = IA.ANALISES[aid], vars = EXERCICIOS.filter(e => e.ia === aid), ap = IA.aprendido(S.analises, aid);
  exId = exId && EX[exId] ? exId : vars[0]?.id;
  const f = folha(`<h3 class="ft">${esc(A.nome)}</h3>
    ${vars.length > 1 ? `<label class="campo"><span>Exercício</span><select id="iaEx">${vars.map(e => `<option value="${e.id}" ${e.id === exId ? 'selected' : ''}>${esc(e.n)}</option>`).join('')}</select></label>` : ''}
    <div class="cam-dica">${ico('camera')}<div><b>${A.vista === 'frente' ? 'Filme de frente' : 'Filme de lado'}</b><p>${esc(A.dica)}</p></div></div>
    <ul class="dicas peq"><li>Corpo inteiro na tela e celular parado (apoie em algo).</li><li>Boa luz, sem janela atrás de você.</li><li>Roupa que deixe ver joelhos e cotovelos ajuda.</li></ul>
    <div class="modos">
      <button class="modo" data-m="vivo">${ico('camera')}<b>Ao vivo</b><small>Conta e corrige falando</small></button>
      <button class="modo" data-m="gravar">${ico('gravar')}<b>Gravar</b><small>Filma e analisa</small></button>
      <button class="modo" data-m="video">${ico('video')}<b>Enviar vídeo</b><small>Da galeria</small></button>
    </div>
    <label class="tog"><input type="checkbox" id="iaFront"><span>Câmera frontal no ao vivo (para você se ver)</span></label>
    ${ap.n ? `<div class="ia-ap">${ico('ia', 'pq')}<span>Ajustada para você com ${ap.n} ${ap.n === 1 ? 'repetição corrigida' : 'repetições corrigidas'}.</span><button class="lnk" data-m="zerar">Zerar</button></div>` : ''}
    <input type="file" accept="video/*" capture="environment" id="iaGrav" hidden><input type="file" accept="video/*" id="iaArq" hidden>`);
  const el = f.el, exSel = () => el.querySelector('#iaEx')?.value || exId;
  el.addEventListener('click', e => {
    const b = e.target.closest('[data-m]');
    if (!b) return;
    if (b.dataset.m === 'zerar') return zerarAjustes(aid, b);
    if (b.dataset.m === 'vivo') {
      IA.desbloquearVoz();
      pendente = { aid, exId: exSel(), modo: 'vivo', frontal: el.querySelector('#iaFront').checked };
      ir('#/ia/sessao');
    } else el.querySelector(b.dataset.m === 'gravar' ? '#iaGrav' : '#iaArq').click();
  });
  el.addEventListener('change', e => {
    if (e.target.type !== 'file') return;
    const arq = e.target.files?.[0];
    if (!arq) return;
    pendente = { aid, exId: exSel(), modo: 'video', arquivo: arq };
    ir('#/ia/sessao');
  });
}

// ======================= sessão =======================
export function telaSessao(main) {
  const p = pendente;
  pendente = null;
  if (!p) { setTimeout(() => ir('#/ia', true)); return; }
  ultimaConfig = { ...p };
  const A = IA.ANALISES[p.aid], ex = EX[p.exId], vivo = p.modo === 'vivo';
  let acabou = false, stream = null, frontal = !!p.frontal, trava = null, urlVideo = null, cancelar = false;
  const ses = new IA.Sessao(p.aid, { voz: vivo && S.perfil.voz, respiracao: vivo && S.perfil.respiracao, tol: IA.aprendido(S.analises, p.aid).tol });
  main.innerHTML = `<div class="sessao">
    <div class="palco"><video playsinline muted></video><canvas></canvas></div>
    <div class="s-topo"><button class="ib vidro" data-a="sair" aria-label="Sair">${ico('x')}</button>
      <div class="s-tit"><b>${esc(ex?.n || A.nome)}</b><small id="sEst">Preparando…</small></div>
      ${vivo ? `<button class="ib vidro" data-a="voz" aria-label="Voz">${ico(ses.voz ? 'som' : 'mudo')}</button><button class="ib vidro" data-a="cam" aria-label="Trocar câmera">${ico('girar')}</button>` : '<span></span>'}</div>
    <div class="s-cont" hidden><b id="sN">0</b><small>${A.iso ? 'segundos' : 'repetições'}</small></div>
    <div class="s-msg" id="sMsg" hidden></div>
    <div class="s-carga" id="sCarga"><p id="sCargaT">Carregando a IA…</p><div class="barra"><i id="sCargaB" style="width:0"></i></div><small id="sCargaS">Na primeira vez são uns 20 MB; depois funciona sem internet.</small></div>
    <div class="s-pe" id="sPe" hidden><button class="btn p" data-a="fim">${ico('check')} ${vivo ? 'Terminei a série' : 'Parar'}</button></div>
  </div>`;
  const raiz = main.querySelector('.sessao'), video = raiz.querySelector('video'), canvas = raiz.querySelector('canvas'), ctx = canvas.getContext('2d');
  const est = $('#sEst'), nEl = $('#sN'), msgEl = $('#sMsg'), carga = $('#sCarga');
  const mostrarCarga = (txt, pct, sub) => {
    carga.hidden = false; $('#sCargaT').textContent = txt;
    if (pct != null) $('#sCargaB').style.width = Math.round(pct * 100) + '%';
    if (sub != null) $('#sCargaS').textContent = sub;
  };
  const erro = (txt, podeTentar) => {
    carga.hidden = false;
    carga.innerHTML = `<p>${esc(txt)}</p><div class="lin2">${podeTentar ? `<button class="btn p" data-a="tentar">${ico('girar')} Tentar de novo</button>` : ''}<button class="btn s" data-a="sair">Voltar</button></div>`;
  };

  let ultMsgT = -1, ultN = -1;
  const atualizar = info => {
    if (info.n !== ultN) { ultN = info.n; nEl.textContent = info.n; nEl.parentElement.classList.remove('pulo'); void nEl.offsetWidth; nEl.parentElement.classList.add('pulo'); }
    est.textContent = info.estado || (A.iso ? 'Segure a posição' : `${A.rot}: ${fin(info.valor) ? Math.round(info.valor) + '°' : '–'}`);
    const u = info.ultima;
    if (u && u.t !== ultMsgT) {
      ultMsgT = u.t;
      msgEl.hidden = false;
      msgEl.className = 's-msg ' + (u.ruim ? 'ruim' : 'boa');
      msgEl.innerHTML = `${u.nota != null ? `<b>${u.nota}</b>` : ''}<span>${esc(u.msg)}</span>`;
    }
  };

  // ----- ao vivo -----
  const ligarCamera = async () => {
    stream?.getTracks().forEach(t => t.stop());
    if (!navigator.mediaDevices?.getUserMedia) throw Object.assign(new Error('sem câmera'), { name: 'Inseguro' });
    stream = await navigator.mediaDevices.getUserMedia({ audio: false, video: { facingMode: frontal ? 'user' : 'environment', width: { ideal: 1280 }, height: { ideal: 720 } } });
    video.srcObject = stream;
    video.classList.toggle('espelho', frontal);
    await video.play().catch(() => {});
    await new Promise(ok => (video.videoWidth ? ok() : video.addEventListener('loadedmetadata', ok, { once: true })));
  };
  const loopVivo = () => {
    const rel = IA.relogio(), t0 = performance.now();
    let ultT = -1;
    const passo = () => {
      if (acabou) return;
      if (video.readyState >= 2 && video.currentTime !== ultT && video.videoWidth) {
        ultT = video.currentTime;
        if (canvas.width !== video.videoWidth || canvas.height !== video.videoHeight) { canvas.width = video.videoWidth; canvas.height = video.videoHeight; }
        const ms = performance.now() - t0;
        let info;
        try { info = ses.quadro(IA.detectar(video, rel(ms)), ms / 1000, video.videoWidth, video.videoHeight); }
        catch (e) { console.error(e); info = null; }
        if (info) {
          IA.desenhar(ctx, info.pts, { espelhar: frontal, A, lado: info.lado, valor: info.valor, ruim: !!info.ultima?.ruim && info.t - info.ultima.t < 1.2 });
          atualizar(info);
        }
      }
      if (video.requestVideoFrameCallback) video.requestVideoFrameCallback(passo); else requestAnimationFrame(passo);
    };
    passo();
  };
  const msgCamera = e => ({
    NotAllowedError: 'Sem permissão para a câmera. Libere o acesso nas configurações do navegador (ícone de cadeado na barra de endereço) e tente de novo.',
    NotFoundError: 'Não encontrei nenhuma câmera neste aparelho.',
    NotReadableError: 'A câmera está sendo usada por outro app. Feche-o e tente de novo.',
    OverconstrainedError: 'Esta câmera não está disponível. Tente a outra.',
    Inseguro: 'A câmera só funciona com o app aberto pelo endereço seguro (https).'
  }[e?.name] || 'Não consegui abrir a câmera.');

  const iniciarVivo = async () => {
    try {
      await IA.carregarModelo(S.perfil.precisao, x => mostrarCarga('Carregando a IA…', x));
    } catch (e) { console.error(e); return erro('Não consegui carregar a IA. Na primeira vez é preciso internet para baixar (uns 20 MB).', true); }
    if (acabou) return;
    mostrarCarga('Abrindo a câmera…', 1, '');
    try { await ligarCamera(); } catch (e) { console.error(e); return erro(msgCamera(e), e?.name !== 'NotFoundError'); }
    if (acabou) { stream?.getTracks().forEach(t => t.stop()); return; }
    carga.hidden = true;
    raiz.querySelector('.s-cont').hidden = false;
    $('#sPe').hidden = false;
    try { trava = await navigator.wakeLock?.request('screen'); } catch { /* sem trava de tela */ }
    loopVivo();
  };

  // ----- vídeo -----
  let quadros = null;
  const iniciarVideo = async () => {
    urlVideo = URL.createObjectURL(p.arquivo);
    video.src = urlVideo;
    try {
      await new Promise((ok, falha) => { video.onloadeddata = ok; video.onerror = () => falha(new Error('formato')); });
    } catch { return erro('Não consegui abrir este vídeo. Tente gravar de novo ou converter para MP4.', false); }
    canvas.width = video.videoWidth; canvas.height = video.videoHeight;
    try {
      await IA.carregarModelo(S.perfil.precisao, x => mostrarCarga('Carregando a IA…', x));
    } catch (e) { console.error(e); return erro('Não consegui carregar a IA. Na primeira vez é preciso internet para baixar (uns 20 MB).', true); }
    if (acabou) return;
    mostrarCarga('Analisando o vídeo…', 0, 'Pode levar alguns segundos. Deixe o app aberto.');
    raiz.querySelector('.s-cont').hidden = false;
    $('#sPe').hidden = false;
    let ultDesenho = 0;
    try {
      quadros = await IA.analisarVideo(video, ses, {
        cancelado: () => acabou || cancelar,
        aoProgresso: (x, info) => {
          $('#sCargaB').style.width = Math.round(x * 100) + '%';
          const agora = performance.now();
          if (agora - ultDesenho > 100) {
            ultDesenho = agora;
            IA.desenhar(ctx, info.pts, { A, lado: info.lado, valor: info.valor });
            atualizar(info);
          }
        }
      });
    } catch (e) {
      console.error(e);
      return erro(e.message === 'duracao' ? 'Não consegui ler a duração deste vídeo. Tente outro arquivo.' : 'Deu erro ao analisar o vídeo.', false);
    }
    if (acabou) return;
    terminar();
  };

  // ----- fim -----
  const terminar = async () => {
    if (acabou) return;
    acabou = true;
    stream?.getTracks().forEach(t => t.stop());
    stream = null;
    trava?.release?.().catch(() => {});
    IA.calarVoz();
    const r = ses.relatorio();
    let salvo = null;
    if (r.reps > 0) {
      salvo = { id: uid(), data: Date.now(), exId: p.exId, modo: p.modo, ...r, nome: ex?.n || A.nome };
      await salvarAnalise(salvo);
    }
    if (vivo && S.perfil.voz && r.reps > 0 && !r.iso) IA.falar(`${r.reps} repetições. Nota ${r.nota}.`);
    mostrarRelatorio(r, salvo);
  };

  const mostrarRelatorio = (r, salvo) => {
    const temReplay = !vivo && quadros?.length;
    const noTreino = !r.iso && r.reps > 0 && S.ativo?.exs?.some(e => e.exId === p.exId);
    main.innerHTML = `<div class="pag rel-pag">
      <header class="topo"><button class="ib" data-a="sair" aria-label="Voltar">${ico('voltar')}</button><h1>${esc(ex?.n || A.nome)}</h1><span></span></header>
      ${temReplay ? '<div class="replay"></div>' : ''}
      ${r.reps > 0 ? `<div id="relC">${htmlRelatorio(salvo || r)}</div>` : `<div class="card vazio-card">${ico('alerta')}<p>Não consegui contar nenhuma repetição.</p><p class="mut peq">${esc(A.dica)} Confira se o corpo todo aparece e se o movimento foi completo.</p></div>`}
      ${noTreino ? `<button class="btn s" data-a="anotar">${ico('lapis')} Anotar ${r.reps} repetições no treino</button>` : ''}
      <div class="lin2"><button class="btn s" data-a="nova">${ico('girar')} Nova série</button><button class="btn p" data-a="concluir">${ico('check')} Concluir</button></div>
      ${salvo ? '<p class="mut peq centro">Guardei só os números desta análise (em Progresso › IA). O vídeo não foi salvo.</p>' : ''}
    </div>`;
    if (temReplay) montarReplay(main.querySelector('.replay'));
    main.onclick = async e => {
      const rb = e.target.closest('[data-rep]');
      if (rb && salvo) return corrigirRep(salvo, +rb.dataset.rep, () => { main.querySelector('#relC').innerHTML = htmlRelatorio(salvo); });
      const b = e.target.closest('[data-a]');
      if (!b) return;
      const a = b.dataset.a;
      if (a === 'sair' || a === 'concluir') ir(S.ativo && a === 'concluir' ? '#/treino/ativo' : '#/ia', true);
      if (a === 'nova') {
        if (ultimaConfig.modo === 'vivo') { pendente = { ...ultimaConfig }; IA.desbloquearVoz(); ir('#/ia/sessao?n=' + Date.now(), true); }
        else { ir('#/ia', true); setTimeout(() => abrir(ultimaConfig.aid, ultimaConfig.exId), 80); }
      }
      if (a === 'anotar') {
        const exA = S.ativo?.exs.find(x => x.exId === p.exId);
        const s = exA?.series.find(x => !x.ok && x.tipo !== 'a') || exA?.series.find(x => !x.ok);
        if (!s) return toast('Todas as séries desse exercício já estão marcadas.');
        s.reps = String(r.reps);
        salvarAtivo();
        b.disabled = true;
        toast(`Anotado: ${r.reps} repetições na série ${exA.series.indexOf(s) + 1}. Falta a carga.`);
      }
    };
  };

  const montarReplay = caixa => {
    caixa.append(video, canvas);
    video.classList.remove('espelho');
    video.controls = false; video.loop = true; video.playbackRate = 1;
    caixa.insertAdjacentHTML('beforeend', `<div class="rp-ctl"><button class="ib vidro" data-r="play" aria-label="Tocar">${ico('play')}</button><button class="chip vidro" data-r="vel">1×</button><b class="rp-n"></b></div>`);
    const nB = caixa.querySelector('.rp-n');
    let anim = null;
    const desenharAgora = () => {
      const q = IA.quadroEm(quadros, video.currentTime);
      if (q) { IA.desenhar(ctx, q.pts, { A, lado: q.lado, valor: q.valor, ruim: q.ruim }); nB.textContent = `${q.n} ${A.iso ? 's' : 'rep.'}`; }
    };
    const rodar = () => { desenharAgora(); if (!video.paused) anim = requestAnimationFrame(rodar); };
    caixa.onclick = e => {
      const b = e.target.closest('[data-r]');
      if (b?.dataset.r === 'vel') { video.playbackRate = video.playbackRate === 1 ? 0.5 : video.playbackRate === 0.5 ? 0.25 : 1; b.textContent = (video.playbackRate === 1 ? '1' : video.playbackRate === 0.5 ? '0,5' : '0,25') + '×'; return; }
      if (video.paused) video.play().catch(() => {}); else video.pause();
    };
    video.onplay = () => { caixa.querySelector('[data-r="play"]').innerHTML = ico('pausa'); cancelAnimationFrame(anim); rodar(); };
    video.onpause = () => { caixa.querySelector('[data-r="play"]').innerHTML = ico('play'); };
    video.onseeked = desenharAgora;
    video.currentTime = 0;
  };

  raiz.addEventListener('click', e => {
    const b = e.target.closest('[data-a]');
    if (!b) return;
    const a = b.dataset.a;
    if (a === 'sair') {
      if (vivo && ses.n > 0 && !acabou) return terminar();
      acabou = true;
      ir('#/ia', true);
    }
    if (a === 'fim') { if (!vivo) cancelar = true; terminar(); }
    if (a === 'voz') { ses.voz = !ses.voz; b.innerHTML = ico(ses.voz ? 'som' : 'mudo'); if (!ses.voz) IA.calarVoz(); }
    if (a === 'cam') { frontal = !frontal; ligarCamera().catch(e => { toast(msgCamera(e)); frontal = !frontal; ligarCamera().catch(() => {}); }); }
    if (a === 'tentar') { pendente = p; ir('#/ia/sessao?n=' + Date.now(), true); }
  });

  if (vivo) iniciarVivo(); else iniciarVideo();

  return () => {
    acabou = true;
    stream?.getTracks().forEach(t => t.stop());
    trava?.release?.().catch(() => {});
    IA.calarVoz();
    video.pause();
    if (urlVideo) setTimeout(() => URL.revokeObjectURL(urlVideo), 1000);
  };
}
const fin = Number.isFinite;

// ======================= correções ("A IA errou?") =======================
/** Folha para marcar o que realmente aconteceu numa repetição. Guarda a correção e refaz nota e erros da análise. */
function corrigirRep(a, i, depois) {
  const A = IA.ANALISES[a.analiseId], x = a.porRep?.[i];
  if (!A || !x) return;
  const regras = A.regras.filter(r => !x.c || r.id in x.c); // só as que valiam para a posição da câmera naquela repetição
  const msg = id => A.regras.find(r => r.id === id)?.msg || id;
  const viu = x.iaProbs || x.probs;
  const f = folha(`<h3 class="ft">Repetição ${i + 1}: o que aconteceu?</h3>
    <p class="mut peq">A IA ${viu.length ? `marcou: <b>${viu.map(id => esc(msg(id))).join(', ')}</b>` : 'não viu erro nesta repetição'}. Marque só o que aconteceu de verdade.</p>
    <div class="lista-fb">${regras.map(r => `<label class="tog"><input type="checkbox" value="${r.id}" ${(x.fb ? x.fb[r.id] : x.probs.includes(r.id)) ? 'checked' : ''}><span>${esc(r.msg)}</span></label>`).join('')}</div>
    <button class="btn p" id="fbOk">${ico('check')} Salvar correção</button>
    <p class="mut peq centro">Com as suas correções a IA ajusta os limites dela só para você, aqui no celular.</p>`);
  f.el.querySelector('#fbOk').onclick = async () => {
    const fb = {};
    f.el.querySelectorAll('.lista-fb input').forEach(c => { fb[c.value] = c.checked ? 1 : 0; });
    x.iaProbs ??= [...x.probs];
    x.fb = fb;
    x.probs = regras.filter(r => fb[r.id]).sort((p, q) => q.peso - p.peso).map(r => r.id);
    x.nota = Math.max(30, 100 - x.probs.reduce((s, id) => s + (A.regras.find(r => r.id === id)?.peso || 0) * 12, 0));
    const cont = {};
    for (const r of a.porRep) for (const id of r.probs) cont[id] = (cont[id] || 0) + 1;
    a.problemas = A.regras.filter(r => cont[r.id]).map(r => ({ id: r.id, msg: r.msg, dica: r.dica, n: cont[r.id], peso: r.peso })).sort((p, q) => q.n * q.peso - p.n * p.peso);
    a.nota = Math.round(a.porRep.reduce((s, r) => s + r.nota, 0) / a.porRep.length);
    await salvarAnalise(a);
    f.fechar();
    depois?.();
    toast('Correção salva. A IA usa isso nas próximas análises.');
  };
}

async function zerarAjustes(aid, b) {
  if (!await confirmar('Zerar o que a IA aprendeu com as suas correções neste exercício?', { ok: 'Zerar', perigo: true, detalhe: 'As análises continuam salvas; só deixam de ajustar os limites.' })) return;
  for (const a of S.analises.filter(x => x.analiseId === aid && x.porRep?.some(r => r.fb))) {
    for (const r of a.porRep) delete r.fb;
    await salvarAnalise(a);
  }
  b.closest('.ia-ap')?.remove();
  toast('Pronto: a IA voltou aos limites padrão neste exercício.');
}

// ======================= relatório =======================
export function htmlRelatorio(r) {
  const fases = r.fases || ['ida', 'volta'];
  const media = k => r.porRep.length ? r.porRep.reduce((s, x) => s + x[k], 0) / r.porRep.length : 0;
  return `<div class="card rel-topo">
      ${anel(r.nota / 100, { tam: 118, esp: 11, cor: corNota(r.nota), html: `<b>${r.nota}</b><small>nota</small>` })}
      <div class="rel-nums">
        <div><b>${r.reps}</b><small>${r.iso ? 'segundos' : 'repetições'}</small></div>
        ${r.iso ? '' : `<div><b>${r.tst ?? 0} s</b><small>sob tensão</small></div>`}
        ${r.parciais ? `<div><b>${r.parciais}</b><small>incompletas</small></div>` : ''}
        <div><b>${r.vista === 'frente' ? 'Frente' : r.vista === 'lado' ? 'Lado' : 'Diagonal'}</b><small>câmera</small></div>
      </div></div>
    <div class="card"><h3>O que corrigir</h3>
      ${r.problemas.length ? `<div class="erros">${r.problemas.map(x => `<div class="erro"><div class="er">${ico('alerta')}<b>${esc(x.msg)}</b><span class="mut peq">${r.iso ? `${x.n} s` : `${x.n} de ${r.reps}`}</span></div><div class="co">${ico('ok')}<span>${esc(x.dica)}</span></div></div>`).join('')}</div>`
        : `<p class="ok-txt">${ico('ok')} Nenhum erro detectado. Boa execução!</p>`}
      ${r.vista === 'diag' ? '<p class="mut peq">A câmera estava na diagonal: algumas verificações só funcionam bem de lado ou de frente.</p>' : ''}</div>
    ${!r.iso && r.porRep.length ? `<div class="card"><h3>Repetição por repetição</h3>
      <div class="reps-g">${r.porRep.map((x, i) => `<${r.id ? `button data-rep="${i}" aria-label="Corrigir a repetição ${i + 1}"` : 'div'} class="${x.iaProbs ? 'fb' : ''}"><i style="height:${x.nota}%;background:${corNota(x.nota)}"></i><small>${i + 1}</small></${r.id ? 'button' : 'div'}>`).join('')}</div>
      <p class="mut peq">Altura da barra = nota da repetição. Ritmo médio: ${fmtN(media('tIda'), 1)} s ${esc(fases[0])} e ${fmtN(media('tVolta'), 1)} s ${esc(fases[1])}.</p>
      ${r.id ? `<p class="ia-fb-dica">${ico('lapis', 'pq')} <span><b>A IA errou?</b> Toque na repetição e marque o que aconteceu de verdade. Ela ajusta os limites dela para você.${r.porRep.some(x => x.iaProbs) ? ' Números em laranja: repetições que você já corrigiu.' : ''}</span></p>` : ''}</div>` : ''}
    ${r.serie?.length > 5 ? `<div class="card"><h3>${r.iso ? 'Alinhamento do quadril' : `Ângulo do ${esc(r.rot.toLowerCase())}`} na série</h3>
      ${grafLinha({ pontos: r.serie.map(([t, v]) => ({ x: t, y: v })), fmtX: v => fmtN(v, 0) + ' s', fmtY: v => fmtN(v, 0) + (r.iso ? '' : '°') })}
      <p class="mut peq">${r.iso ? 'Perto de zero = corpo reto. Acima = quadril caindo; abaixo = quadril alto.' : 'Cada onda é uma repetição: quanto mais iguais, mais consistente a série.'}</p></div>` : ''}
    <p class="mut peq">A IA estima as articulações pela imagem. Ângulo de câmera ruim, roupas largas ou pouca luz podem gerar avisos errados.</p>`;
}

export function telaRelatorioSalvo(main, id) {
  const a = S.analises.find(x => x.id === id);
  if (!a) { main.innerHTML = `<div class="pag"><header class="topo"><a class="ib" href="#/ia">${ico('voltar')}</a><h1>Análise</h1><span></span></header><p class="mut">Essa análise não existe mais.</p></div>`; return; }
  main.innerHTML = `<div class="pag">
    <header class="topo"><a class="ib" href="#/progresso" aria-label="Voltar">${ico('voltar')}</a><h1>${esc(a.nome)}</h1><button class="ib" data-a="apagar" aria-label="Apagar">${ico('lixo')}</button></header>
    <p class="mut peq">${fmtData(a.data, true)} · ${a.modo === 'video' ? 'vídeo enviado' : 'câmera ao vivo'}</p>
    <div id="relC">${htmlRelatorio(a)}</div>
    ${EX[a.exId] ? `<a class="btn p" href="#/ia?ex=${a.exId}">${ico('ia')} Analisar de novo</a>` : ''}
  </div>`;
  main.onclick = async e => {
    const rb = e.target.closest('[data-rep]');
    if (rb) return corrigirRep(a, +rb.dataset.rep, () => { main.querySelector('#relC').innerHTML = htmlRelatorio(a); });
    if (!e.target.closest('[data-a="apagar"]')) return;
    if (!await confirmar('Apagar esta análise?', { ok: 'Apagar', perigo: true })) return;
    await apagarAnalise(id);
    toast('Análise apagada.');
    ir('#/progresso', true);
  };
}
