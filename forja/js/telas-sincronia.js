/* Sincronia: juntar celular, tablet e computador, ver se está tudo em dia e sair. O motor está em sincronia.js. */
import * as DB from './db.js';
import { $, esc, ico, toast, folha, confirmar, escolher, ir, temFolha, aoAtualizar } from './ui.js';
import { sinc, comecar, entrar, sair, encerrar, renomear, nomeDaqui, outros, gerarCodigo, lerCodigo, limparCodigo, sincronizar } from './sincronia.js';
import { R, salvarFoco } from './rotina-estado.js';

const tipoDaqui = () => !matchMedia('(pointer: coarse)').matches ? 'Computador' : Math.min(screen.width, screen.height) >= 600 ? 'Tablet' : 'Celular';
const icone = n => /tablet|ipad/i.test(n) ? 'tablet' : /comput|note|pc\b|desk/i.test(n) ? 'monitor' : 'celular';
const ha = t => { const s = (Date.now() - t) / 1000; return s < 90 ? 'agora há pouco' : s < 3600 ? `há ${Math.round(s / 60)} min` : s < 86400 ? `há ${Math.round(s / 3600)} h` : `há ${Math.round(s / 86400)} ${s < 129600 ? 'dia' : 'dias'}`; };
const FALHA = { rede: 'Não consegui falar com o serviço. Confira a internet e tente de novo.', cheio: 'O serviço está cheio. Saia da sincronia em um aparelho que não usa mais.', fim: 'Essa sincronia já foi encerrada. Comece outra no primeiro aparelho.', vazia: 'O outro aparelho ainda não mandou os dados. Abra o Forja nele e tente de novo.' };
const falha = e => toast(FALHA[e.message] || FALHA.rede, 4500);

/** Situação em uma linha: ícone, frase e se está tudo bem. */
export function situacaoSinc() {
  if (sinc.erro === 'cheio') return ['alerta', FALHA.cheio, false];
  if (sinc.erro) return ['alerta', navigator.onLine === false ? 'Sem internet. O que mudar aqui vai quando ela voltar.' : 'Sem contato com o serviço. Tento de novo sozinho.', false];
  if (!sinc.em) return ['sinc', 'Conferindo…', true];
  return ['ok', 'Tudo em dia', true];
}
/** Atalho para esta tela (vazio enquanto não existe serviço). */
export const linkSinc = () => !sinc.tem ? '' : `<a class="card linha-link" href="#/sincronia">${ico('sinc')}<div><b>Sincronia</b><small>${sinc.ligada ? situacaoSinc()[1] : 'Os mesmos dados no celular, no tablet e no computador'}</small></div>${ico('seta')}</a>`;

export function telaSincronia(main) {
  let ocupado = '';
  const topo = `<header class="topo"><button class="ib" data-a="voltar" aria-label="Voltar">${ico('voltar')}</button><h1>Sincronia</h1><span></span></header>`;
  const desenhar = () => {
    const foco = document.activeElement?.id === 'scN' ? $('#scN', main).value : null;
    if (!sinc.tem) main.innerHTML = `<div class="pag">${topo}<div class="card vazio-card">${ico('sinc')}<b>Ainda não disponível</b><p class="mut">Falta ligar o serviço que passa os dados de um aparelho para o outro.</p></div></div>`;
    else if (ocupado) main.innerHTML = `<div class="pag">${topo}<div class="card vazio-card sc-vai">${ico('sinc')}<b>${ocupado}</b><p class="mut">${sinc.trazendo ? `Faltam ${sinc.trazendo} ${sinc.trazendo === 1 ? 'parte' : 'partes'}.` : 'Leva alguns segundos. Deixe o app aberto.'}</p></div></div>`;
    else if (!sinc.ligada) main.innerHTML = `<div class="pag">${topo}
      <div class="card sc-c"><div class="sc-ap">${ico('celular')}<i></i>${ico('tablet')}<i></i>${ico('monitor')}</div>
        <p>Os mesmos dados em todos os seus aparelhos. Deixe o cronômetro correndo no celular e marque o resto no tablet.</p>
        <label class="campo"><span>Nome deste aparelho</span><input id="scN" maxlength="24" value="${esc(tipoDaqui())}" autocomplete="off"></label>
        <button class="btn p" data-a="comecar">${ico('sinc')} Começar por este aparelho</button>
        <button class="btn s" data-a="tenho">Já comecei em outro aparelho</button></div>
      <div class="card dica">${ico('cadeado')}<p>Tudo sai daqui cifrado, com uma chave que só os seus aparelhos têm. O serviço guarda e entrega os pacotes sem conseguir ler. Sem internet o app funciona igual, e o que mudar vai depois.</p></div></div>`;
    else {
      const [ic, txt, bem] = situacaoSinc(), l = outros();
      main.innerHTML = `<div class="pag">${topo}
        <div class="card sc-s ${bem ? '' : 'mal'}">${ico(ic)}<div><b>${esc(txt)}</b>${sinc.em ? `<small>Última conversa com o serviço ${ha(sinc.em)}.</small>` : ''}</div><button class="ib s" data-a="agora" aria-label="Sincronizar agora">${ico('sinc')}</button></div>
        <div class="card"><h3>Aparelhos</h3><div class="item">${ico(icone(nomeDaqui()))}<span class="item-t"><b>${esc(nomeDaqui())}</b><small>este aparelho</small></span><button class="ib s" data-a="nome" aria-label="Mudar o nome deste aparelho">${ico('lapis')}</button></div>
          ${l.map(x => `<div class="item">${ico(icone(x.nome))}<span class="item-t"><b>${esc(x.nome)}</b><small>mandou algo ${ha(x.em)}</small></span></div>`).join('')}
          ${l.length ? '' : '<p class="mut peq">Só este, por enquanto.</p>'}
          <button class="btn ${l.length ? 's' : 'p'} mt" data-a="juntar">${ico('mais')} Juntar outro aparelho</button></div>
        <div class="card dica">${ico('info')}<p>O cronômetro e o treino em andamento aparecem em todos. O aviso toca no aparelho em que você mexeu por último; se a tela dele estiver apagada, toca no que estiver aberto. As notificações são de cada um: ligue onde quiser receber.</p></div>
        <details class="mais-op"><summary>Parar de sincronizar</summary>
          <button class="btn s" data-a="sair">Sair neste aparelho</button><p class="mut peq">Os dados continuam aqui e nos outros. Eles só param de conversar.</p>
          <button class="btn perigo-s" data-a="encerrar">${ico('lixo')} Encerrar em todos e apagar do serviço</button><p class="mut peq">Cada aparelho fica com a cópia que já tem.</p></details></div>`;
    }
    if (foco != null && $('#scN', main)) { $('#scN', main).value = foco; $('#scN', main).focus(); }
  };
  desenhar();
  aoAtualizar(desenhar);
  const muda = () => { const ab = $('details', main)?.open, y = scrollY; desenhar(); if (ab && $('details', main)) $('details', main).open = true; scrollTo(0, y); };
  addEventListener('fj-sinc', muda);
  const t = setInterval(() => { if (!document.hidden && sinc.ligada) muda(); }, 30000);

  const nome = () => $('#scN', main)?.value.trim().slice(0, 24) || tipoDaqui();
  /** Trabalho demorado: a tela mostra o que está acontecendo e não deixa tocar duas vezes. */
  async function fazer(txt, fn) { ocupado = txt; desenhar(); try { await fn(); return true; } catch (e) { console.info(e); falha(e); return false; } finally { ocupado = ''; if (location.hash.startsWith('#/sincronia')) desenhar(); } }

  main.onclick = async e => {
    const a = e.target.closest('[data-a]')?.dataset.a;
    if (a === 'voltar') { if (history.length > 1) history.back(); else ir('#/hoje', true); }
    if (a === 'comecar') {
      const n = nome();
      if (await fazer('Preparando a sincronia…', () => comecar(n))) { if (R.foco) await salvarFoco(R.foco); mostrarCodigo(); } // o contador que já corria fica com este aparelho
    }
    if (a === 'tenho') pedirCodigo(nome());
    if (a === 'agora') { await sincronizar({ todas: true }); toast(sinc.erro ? situacaoSinc()[1] : 'Tudo em dia.', 2400); }
    if (a === 'juntar') mostrarCodigo();
    if (a === 'nome') {
      const f = folha(`<h3 class="ft">Nome deste aparelho</h3><label class="campo"><span>Nome</span><input id="scM" maxlength="24" value="${esc(nomeDaqui())}" autocomplete="off"></label><button class="btn p" id="scOk">Salvar</button>`);
      $('#scOk', f.el).onclick = () => { const v = $('#scM', f.el).value.trim(); if (v) f.fechar(async () => { await renomear(v); muda(); }); };
    }
    if (a === 'sair' && await confirmar('Sair da sincronia neste aparelho?', { ok: 'Sair', detalhe: 'O que mudar aqui deixa de ir para os outros. Para voltar, é só juntar de novo com um código.' })) await fazer('Saindo…', sair);
    if (a === 'encerrar' && await confirmar('Encerrar a sincronia em todos?', { ok: 'Encerrar', perigo: true, detalhe: 'Tudo é apagado do serviço. Nenhum dado some dos aparelhos.' })) await fazer('Encerrando…', encerrar);
  };

  /** Folha com o código de oito letras. Fecha sozinha quando o outro aparelho entra. */
  async function mostrarCodigo() {
    const antes = new Set(outros().map(x => x.v)), f = folha(`<h3 class="ft">Juntar outro aparelho</h3><ol class="passos"><li>Abra o Forja no outro aparelho.</li><li>Se for a primeira vez dele, toque em "Já uso o Forja em outro aparelho". Se não, vá em Ajustes, Sincronia, "Já comecei em outro aparelho".</li><li>Digite este código:</li></ol>
      <div class="sc-cod" id="scC" aria-live="polite">Gerando…</div><p class="mut peq centro">Vale por 15 minutos e só serve uma vez. Não passe para ninguém.</p><button class="btn s" data-fechar>Fechar</button>`, { aoFechar: () => clearInterval(vigia) });
    const vigia = setInterval(async () => {
      if (document.hidden) return;
      await sincronizar({ todas: true });
      const novo = outros().find(x => !antes.has(x.v));
      if (novo && f.el.isConnected) { clearInterval(vigia); f.fechar(() => { toast(`${novo.nome} entrou na sincronia.`, 4000); muda(); }); }
    }, 4000);
    try { const { codigo } = await gerarCodigo(); $('#scC', f.el).innerHTML = `<b>${codigo.slice(0, 4)}</b> <b>${codigo.slice(4)}</b>`; } catch (e) { $('#scC', f.el).textContent = 'Sem conexão. Feche e tente de novo.'; }
  }
  function pedirCodigo(n) {
    const f = folha(`<h3 class="ft">Código do outro aparelho</h3><p class="mut peq">Ele aparece no primeiro aparelho, em Sincronia, "Juntar outro aparelho".</p>
      <input class="sc-dig" id="scD" maxlength="12" autocapitalize="characters" autocomplete="off" spellcheck="false" placeholder="ABCD 2345" aria-label="Código"><p class="erro-t" id="scE" role="alert"></p><button class="btn p" id="scJ">Juntar</button>`);
    const d = $('#scD', f.el);
    setTimeout(() => d.focus(), 250);
    d.oninput = () => { const v = limparCodigo(d.value); if (d.selectionStart === d.value.length) d.value = v.length > 4 ? `${v.slice(0, 4)} ${v.slice(4)}` : v; $('#scE', f.el).textContent = ''; };
    $('#scJ', f.el).onclick = async ev => {
      const cod = limparCodigo(d.value), b = ev.currentTarget, erro = t => { $('#scE', f.el).textContent = t; b.disabled = false; };
      if (cod.length < 8) { erro('São oito letras e números.'); return; }
      b.disabled = true;
      let x;
      try { x = await lerCodigo(cod); } catch (e2) { erro(FALHA.rede); return; }
      if (!x) { erro('Esse código não vale. Confira as letras ou gere outro.'); return; }
      f.fechar(() => juntar(x, n));
    };
  }
  async function juntar(x, n) {
    let trocar = false;
    if (await DB.contar() > 3) {
      const q = await escolher('Este aparelho já tem dados', [{ id: 'soma', n: 'Juntar tudo', ic: 'mais', d: 'O que existe aqui e o que existe no outro aparelho ficam nos dois.' }, { id: 'troca', n: 'Ficar só com o que está no outro', ic: 'trocar', d: 'O que existe só aqui é apagado.' }]);
      if (!q) return;
      trocar = q === 'troca';
      if (trocar && !await confirmar('Apagar o que existe só aqui?', { ok: 'Apagar e trazer do outro', perigo: true, detalhe: `Este aparelho fica igual ao ${x.nome || 'outro'}.` })) return;
    }
    if (!await fazer('Trazendo os dados…', async () => { await entrar(x.segredo, n, { trocar }); x.tira(); })) return;
    toast(`Pronto. Este aparelho e ${x.nome ? `"${x.nome}"` : 'o outro'} andam juntos agora.`, 4500);
    if (!temFolha()) ir('#/rotina', true);
  }
  return () => { removeEventListener('fj-sinc', muda); clearInterval(t); };
}
