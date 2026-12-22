/* Dados das três áreas: backup, restauração, apagar e importar um plano pronto (arquivo, link ou texto colado). */
import * as DB from './db.js';
import { iso, deIso } from './calc.js';
import { $, esc, ico, toast, folha, ir, confirmar, bolha, parametros, fichas, seg, tocarSeg, valorSeg, avisarMenus, aoAtualizar } from './ui.js';
import { S, carregar } from './estado.js';
import { R, carregarRotina, salvarCfg, salvarMaterias, salvarHabitos, apagarBloco, passarMarcas, temRotina } from './rotina-estado.js';
import { F, carregarFinancas, salvarConta, salvarCenarios, garantirConta, temFinancas } from './fin-estado.js';
import { saldoConta, reais, previsao, somaMes, ymHoje, mesTxt } from './fin-calc.js';
import { DIAS_CURTO, durTxt } from './rotina-calc.js';
import { retomarFoco } from './telas-foco.js';
import { baixar } from './agenda.js';
import { ligarMensagens, pedirPermissao } from './avisos.js';
import { campoValor, ligarValor, lerValor } from './telas-financas.js';
import { limparBackup, limparPlano, remendar } from './limpeza.js';
import { sinc } from './sincronia.js';
import { linkSinc } from './telas-sincronia.js';

const NOMES = { treino: ['Treino', 'treinos, dieta, peso e análises da IA'], rotina: ['Rotina', 'hábitos, blocos, estudo e sono'], financas: ['Finanças', 'contas, lançamentos e metas'] };
const ICS = { treino: 'treino', rotina: 'habitos', financas: 'carteira' };
const recarregar = async () => { await Promise.all([carregar(), carregarRotina(), carregarFinancas()]); retomarFoco(); avisarMenus(); };

const qt = (n, um1, varios) => `${n} ${n === 1 ? um1 : varios}`;

// ======================= DADOS =======================
export function telaDados(main) {
  const nome = () => `forja-backup-${iso()}`;
  let ultimo = null, garantido = null;
  const desenhar = () => {
    const n = { treino: `${qt(S.treinos.length, 'treino', 'treinos')}, ${qt(Object.keys(S.dias).length, 'dia', 'dias')} de dieta e peso`, rotina: `${qt(R.habitos.length, 'hábito', 'hábitos')}, ${qt(R.blocos.length, 'bloco', 'blocos')}, ${qt(R.sessoes.length, 'sessão', 'sessões')} de estudo`, financas: `${qt(F.lancs.length, 'lançamento', 'lançamentos')}, ${qt(F.fixos.length, 'conta fixa', 'contas fixas')}` };
    const dias = ultimo ? Math.floor((Date.now() - ultimo) / 864e5) : null;
    main.innerHTML = `<div class="pag"><header class="topo"><button class="ib" data-a="voltar" aria-label="Voltar">${ico('voltar')}</button><h1>Dados e backup</h1><span></span></header>
      <div class="card">${Object.keys(NOMES).map(a => `<div class="item">${ico(ICS[a])}<span class="item-t"><b>${NOMES[a][0]}</b><small>${n[a]}</small></span></div>`).join('')}</div>
      <div class="card"><h3>${ico('baixar')} Guardar uma cópia</h3><p class="mut peq">${sinc.ligada ? 'A sincronia leva tudo para os outros aparelhos, mas não volta no tempo. A cópia serve para isso.' : 'Tudo fica só neste aparelho. Se trocar de celular ou limpar o navegador, a cópia salva você.'}${dias != null ? ` Última cópia: ${dias === 0 ? 'hoje' : dias === 1 ? 'ontem' : `há ${dias} dias`}.` : ' Você ainda não fez nenhuma.'}</p>
        <button class="btn p" data-a="exp">${ico('baixar')} Salvar em Downloads</button>${navigator.share ? `<button class="btn s mt" data-a="env">${ico('compartilhar')} Enviar para outro lugar</button>` : ''}
        ${garantido === false ? `<button class="btn s mt" data-a="fixar">${ico('cadeado')} Pedir ao navegador para não apagar</button>` : ''}</div>
      <div class="card"><h3>${ico('subir')} Restaurar</h3><p class="mut peq">Escolha um arquivo de backup. Só são trocadas as áreas que existem nele.</p><label class="btn s">${ico('subir')} Escolher arquivo<input type="file" id="ddF" accept="application/json,.json,.txt,text/plain" hidden></label></div>
      ${linkSinc()}<a class="card linha-link" href="#/plano">${ico('lista')}<div><b>Usar um plano pronto</b><small>De um link, arquivo ou texto colado</small></div>${ico('seta')}</a>
      <div class="card"><h3>${ico('lixo')} Apagar</h3><p class="mut peq">Escolha o que apagar. Isso não pode ser desfeito.</p><div class="chips" id="ddA">${Object.keys(NOMES).map(a => `<button type="button" class="chip" data-area="${a}" aria-pressed="false">${ico(ICS[a], 'pq')} ${NOMES[a][0]}</button>`).join('')}</div><button class="btn perigo-s mt" data-a="apagar">${ico('lixo')} Apagar as áreas marcadas</button></div>
      <p class="mut peq centro">Forja ${esc(window.FORJA_VERSAO || '')}</p></div>`;
  };
  desenhar();
  aoAtualizar(desenhar);
  Promise.all([DB.kvLer('app_backup'), navigator.storage?.persisted?.() ?? null]).then(([u, p]) => { ultimo = u || null; garantido = p; if (location.hash.startsWith('#/dados')) desenhar(); }).catch(() => {});
  const feito = async () => { ultimo = Date.now(); await DB.kvSalvar('app_backup', ultimo); desenhar(); };
  main.onchange = async e => { if (e.target.id !== 'ddF') return; const f = e.target.files[0]; e.target.value = ''; if (f) await restaurar(await f.text()); };
  main.onclick = async e => {
    const c = e.target.closest('.chip[data-area]'); // o body também tem data-area (cor da área)
    if (c) { c.classList.toggle('on'); c.setAttribute('aria-pressed', c.classList.contains('on')); return; }
    const a = e.target.closest('[data-a]')?.dataset.a;
    if (a === 'voltar') { if (history.length > 1) history.back(); else ir('#/hoje', true); }
    if (a === 'exp') { baixar(nome() + '.json', JSON.stringify(await DB.exportar()), 'application/json'); toast('Backup salvo em Downloads.'); await feito(); }
    if (a === 'env') {
      const txt = JSON.stringify(await DB.exportar()), op = [new File([txt], nome() + '.json', { type: 'application/json' }), new File([txt], nome() + '.txt', { type: 'text/plain' })].find(f => navigator.canShare?.({ files: [f] }));
      if (!op) { toast('Este aparelho não envia arquivos por aqui. Use Salvar em Downloads.', 4000); return; }
      try { await navigator.share({ files: [op], title: 'Backup do Forja' }); await feito(); } catch (x) { if (x.name !== 'AbortError') toast('Não consegui enviar. Use Salvar em Downloads.', 4000); }
    }
    if (a === 'fixar') { garantido = await navigator.storage.persist().catch(() => false); toast(garantido ? 'Pronto: o navegador não apaga mais os dados sozinho.' : 'O navegador não liberou. Instalar o app na tela inicial costuma resolver.', 4200); desenhar(); }
    if (a === 'apagar') {
      const as = [...main.querySelectorAll('#ddA .on')].map(x => x.dataset.area);
      if (!as.length) { toast('Marque pelo menos uma área.'); return; }
      if (!await confirmar(`Apagar ${as.map(x => NOMES[x][0]).join(', ')}?`, { ok: 'Apagar', perigo: true, detalhe: `Some de vez: ${as.map(x => NOMES[x][1]).join('; ')}.${sinc.ligada ? ' Some também dos outros aparelhos. Para apagar só daqui, saia da sincronia antes.' : ''}` })) return;
      await DB.apagarAreas(as); await recarregar(); toast('Apagado.'); desenhar();
    }
  };
  async function restaurar(txt) {
    let d;
    try { d = JSON.parse(txt); } catch (e) { toast('Não consegui ler esse arquivo.', 4000); return; }
    if (d?.app === 'forja-plano') { recebido = d; ir('#/plano'); return; }
    const as = DB.areasDoBackup(d);
    if (d?.app !== 'forja' || !as.length) { toast('Este arquivo não é um backup do Forja.', 4000); return; }
    const quando = d.exportadoEm ? ` de ${new Date(d.exportadoEm).toLocaleDateString('pt-BR')}` : '';
    if (!await confirmar(`Restaurar o backup${quando}?`, { ok: 'Restaurar', perigo: true, detalhe: `Os dados atuais de ${as.map(x => NOMES[x][0]).join(', ')} são trocados pelos do arquivo.${as.length < 3 ? ' As outras áreas ficam como estão.' : ''}${sinc.ligada ? ' A troca vale para todos os aparelhos em sincronia.' : ''}` })) return;
    try { await DB.importar(limparBackup(d)); await recarregar(); toast('Backup restaurado.'); desenhar(); } catch (e) { toast(e.message || 'Não consegui restaurar.', 4000); }
  }
}

// ======================= PLANO PRONTO =======================
let recebido = null; // plano que chegou por outra tela

/** O plano viaja no pedaço do endereço depois do #, que o navegador não envia para o servidor. */
async function abrirCodigo(d) {
  const b = Uint8Array.from(atob(d.replace(/-/g, '+').replace(/_/g, '/')), c => c.charCodeAt(0));
  if (typeof DecompressionStream === 'undefined') throw new Error('Este navegador é antigo para abrir o link. Use o arquivo do plano.');
  return JSON.parse(await new Response(new Blob([b]).stream().pipeThrough(new DecompressionStream('deflate-raw'))).text());
}
async function lerTexto(t) {
  t = t.trim();
  const m = /[#?&]d=([\w-]+)/.exec(t) || /\/plano\?d=([\w-]+)/.exec(t);
  if (m) return abrirCodigo(m[1]);
  return JSON.parse(t);
}

export function telaPlano(main) {
  const cod = parametros().get('d');
  const erro = m => { entrada(); toast(m, 4500); };
  const abrir = async fn => { try { previa(limparPlano(await fn())); } catch (e) { erro(e instanceof SyntaxError || e.name === 'TypeError' || e.name === 'InvalidCharacterError' ? 'Não consegui ler esse plano. O link pode ter vindo cortado.' : e.message); } };
  if (recebido) { const d = recebido; recebido = null; abrir(() => d); }
  else if (cod) { main.innerHTML = '<div class="pag"><p class="vazio">Abrindo o plano…</p></div>'; history.replaceState(null, '', '#/plano'); abrir(() => abrirCodigo(cod)); }
  else entrada();

  function entrada() {
    main.innerHTML = `<div class="pag"><header class="topo"><button class="ib" data-a="voltar" aria-label="Voltar">${ico('voltar')}</button><h1>Usar um plano</h1><span></span></header>
      <p class="mut">Um plano pronto traz hábitos, blocos de horário, contas fixas e metas de uma vez. Você confere tudo antes.</p>
      <label class="btn p">${ico('subir')} Abrir o arquivo do plano<input type="file" id="plF" accept="application/json,.json,.txt,text/plain" hidden></label>
      <div class="card"><label class="campo"><span>Ou cole o link ou o texto do plano</span><textarea id="plT" rows="4" placeholder="https://…"></textarea></label><button class="btn s" data-a="colar">${ico('copiar')} Abrir o que colei</button></div>
      <div class="card dica">${ico('cadeado')}<p>O plano vai direto para este aparelho. Nada passa por servidor.</p></div></div>`;
    main.onchange = async e => { if (e.target.id !== 'plF') return; const f = e.target.files[0]; e.target.value = ''; if (f) { const t = await f.text(); abrir(() => lerTexto(t)); } };
    main.onclick = e => { const a = e.target.closest('[data-a]')?.dataset.a; if (a === 'voltar') { if (history.length > 1) history.back(); else ir('#/rotina', true); } if (a === 'colar') { const t = $('#plT', main).value; if (!t.trim()) { $('#plT', main).focus(); return; } abrir(() => lerTexto(t)); } };
  }

  function previa(p) {
    const r = p.rotina, f = p.financas, estudo = r.blocos.filter(b => b.cat === 'estudo' && b.dias?.length && (!b.modos || b.modos.includes('normal'))).reduce((a, b) => a + b.dur * b.dias.length, 0);
    const mes = f.fixos.length ? f.fixos.reduce((a, x) => x.t === 'r' && x.de < a ? x.de : a, '9999-12') : null, soma = t => f.fixos.filter(x => x.t === t && x.de <= mes && x.freq !== 'ano').reduce((a, x) => a + x.v, 0), sobra = soma('r') - soma('d') - soma('g');
    const cont = (n, um1, varios) => n ? qt(n, um1, varios) : '';
    const rot = [cont(r.habitos.length, 'hábito', 'hábitos'), cont(r.blocos.length, 'bloco de horário', 'blocos de horário'), cont(r.materias.length, 'matéria', 'matérias'), cont(r.tarefas.length, 'pendência', 'pendências')].filter(Boolean), fin = [cont(f.fixos.length, 'conta fixa', 'contas fixas'), cont(f.metas.length, 'meta', 'metas'), cont(f.cenarios.length, 'cenário', 'cenários')].filter(Boolean);
    const campo = q => ({
      dia: () => `<div class="perg" data-q="${q.id}"><b>${esc(q.q)}</b><div class="lin-q">${q.util ? fichas('u-' + q.id, [['du', '5º dia útil']], '') : ''}<input inputmode="numeric" maxlength="2" id="q-${q.id}" placeholder="dia" aria-label="${esc(q.q)}"></div></div>`,
      sim: () => `<div class="perg"><b>${esc(q.q)}</b>${seg('q-' + q.id, [['sim', 'Sim'], ['nao', 'Não'], ['', 'Não sei']], '')}</div>`,
      saldo: () => `<div class="perg"><b>${esc(q.q)}</b>${campoValor('q-' + q.id, 0, '')}</div>`,
      descanso: () => `<div class="perg"><b>${esc(q.q)}</b>${fichas('q-' + q.id, [...[1, 2, 3, 4, 5, 6, 0].map(d => [d, DIAS_CURTO[d]]), ['', 'Varia']], '')}${q.d ? `<p class="mut peq">${esc(q.d)}</p>` : ''}</div>`
    }[q.tipo]());
    main.innerHTML = `<div class="pag"><header class="topo"><button class="ib" data-a="cancelar" aria-label="Voltar">${ico('voltar')}</button><h1>Seu plano</h1><span></span></header>
      <div class="card destaque"><div class="rot">${ico('lista')} ${p.data ? `Plano de ${deIso(p.data).toLocaleDateString('pt-BR')}` : 'Plano'}</div><h2>${esc(p.nome)}</h2></div>
      ${rot.length ? `<div class="card linha-pl">${bolha('habitos', '#8f8bff')}<div><b>Rotina</b><p class="mut peq">${rot.join(', ')}${estudo ? `. ${durTxt(estudo)} de estudo por semana cheia` : ''}.</p></div></div>` : ''}
      ${fin.length ? `<div class="card linha-pl">${bolha('carteira', '#2fcf8f')}<div><b>Finanças</b><p class="mut peq">${fin.join(', ')}${soma('r') ? `. Entram ${reais(soma('r'))}, saem ${reais(soma('d'))}, sobram ${reais(sobra)} em ${mesTxt(mes)}` : ''}.</p></div></div>` : ''}
      ${p.perguntas.length ? `<div class="card"><h3>Para ficar certinho</h3><p class="mut peq">Tudo opcional: dá para deixar em branco e ajustar depois.</p>${p.perguntas.map(campo).join('')}</div>` : ''}
      ${p.rotina.cfg?.msg && !R.cfg.msg.on && 'Notification' in window && Notification.permission !== 'denied' ? `<div class="card"><label class="tog"><input type="checkbox" id="plMsg" checked><span><b>Mensagens que cobram</b><small>Notificações sérias ao longo do dia para você não sair do caminho.</small></span></label></div>` : ''}
      ${temRotina() || temFinancas() ? `<p class="mut peq">O que você já tem no app continua. Itens deste plano que já foram importados antes são trocados por estes.</p>` : ''}
      <button class="btn p" data-a="usar">${ico('check')} Usar este plano</button><button class="btn s" data-a="cancelar">Agora não</button></div>`;
    ligarValor(main);
    main.oninput = e => { const q = e.target.closest('[data-q]'); if (q) q.querySelector('.chip')?.classList.remove('on'); };
    main.onchange = null;
    main.onclick = async e => {
      const ch = e.target.closest('[data-q] .chip');
      if (ch) { ch.classList.toggle('on'); const i = ch.closest('[data-q]').querySelector('input'); if (ch.classList.contains('on')) i.value = ''; return; }
      if (tocarSeg(e, main)) return;
      const a = e.target.closest('[data-a]')?.dataset.a;
      if (a === 'cancelar') { ir(temRotina() ? '#/rotina' : '#/hoje', true); return; }
      if (a !== 'usar') return;
      e.target.closest('button').disabled = true;
      const avisa = $('#plMsg', main)?.checked && await pedirPermissao(); // o celular só deixa perguntar logo depois do toque
      await aplicar(p, avisa);
    };
  }

  async function aplicar(p, avisa) {
    let saldo = null, descanso = null;
    for (const q of p.perguntas) {
      if (q.tipo === 'dia') { const du = !!main.querySelector(`[data-q="${q.id}"] .chip.on`), n = Math.round(+$('#q-' + q.id, main).value); const alvos = q.alvo || []; if (du) for (const id of alvos) remendar(p, { em: 'financas.fixos', id, p: { du: 5, dia: null } }); else if (n >= 1 && n <= 31) for (const id of alvos) remendar(p, { em: 'financas.fixos', id, p: { dia: n, du: null } }); }
      if (q.tipo === 'sim') { const v = valorSeg(main, 'q-' + q.id); for (const x of (v === 'sim' ? q.sim : v === 'nao' ? q.nao : null) || []) remendar(p, x); }
      if (q.tipo === 'saldo' && $('#q-' + q.id, main).value) saldo = lerValor(main, 'q-' + q.id);
      if (q.tipo === 'descanso') { const v = valorSeg(main, 'q-' + q.id); if (v) descanso = +v; }
    }
    const r = p.rotina, f = p.financas;
    try {
      if (r.materias.length) await salvarMaterias([...R.materias.filter(m => !r.materias.some(x => x.id === m.id)), ...r.materias]);
      if (r.habitos.length) { const base = R.habitos.filter(h => !r.habitos.some(x => x.id === h.id)).length; await salvarHabitos(r.habitos.map((h, i) => ({ ...h, ordem: base + i }))); }
      // blocos deste plano que foram divididos no app voltam a ser um só, sem perder o que já foi marcado
      const doPlano = new Set(r.blocos.map(b => b.id));
      for (const b of [...R.blocos]) if (doPlano.has(b.pai) && !doPlano.has(b.id)) { await passarMarcas(b.id, b.pai); await apagarBloco(b.id); }
      await DB.salvarVarios('r_blocos', r.blocos);
      await DB.salvarVarios('r_tarefas', r.tarefas.map(t => ({ criada: Date.now(), ...t })));
      const cfg = { ...r.cfg }; if (cfg.inicio && R.cfg.inicio && R.cfg.inicio < cfg.inicio) delete cfg.inicio;
      // as mensagens do plano só valem na primeira vez: depois mandam as escolhas da pessoa
      if (cfg.msg) { if (R.cfg.msg.norte) delete cfg.msg; else cfg.msg = { ...R.cfg.msg, ...cfg.msg, on: R.cfg.msg.on }; }
      if (descanso != null) cfg.modoSemana = { ...R.cfg.modoSemana, ...(cfg.modoSemana || {}), [descanso]: 'descanso' };
      await salvarCfg(cfg);
      await DB.salvarVarios('f_contas', f.contas); await DB.salvarVarios('f_fixos', f.fixos); await DB.salvarVarios('f_metas', f.metas);
      if (f.cenarios.length) await salvarCenarios([...F.cenarios.filter(c => !f.cenarios.some(x => x.id === c.id)), ...f.cenarios]);
      await recarregar();
      if (saldo != null) { const c = await garantirConta(); await salvarConta({ ...c, ini: (c.ini || 0) + saldo - saldoConta(c.id), semSaldo: false }); }
      if (avisa) await ligarMensagens(true);
      navigator.storage?.persist?.().catch(() => {});
      toast('Plano pronto. Sua rotina e suas finanças já estão montadas.', 4000);
      ir(r.habitos.length + r.blocos.length ? '#/rotina' : '#/financas', true);
    } catch (e) { console.error(e); toast('Não consegui gravar o plano: ' + (e.message || e), 5000); }
  }
}
