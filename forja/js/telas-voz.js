/*
 * Voz: o painel que ouve, mostra o que fez e responde. É o mesmo no Forja (a folha do microfone) e no Opa Forja (a tela inteira).
 * Quem transforma fala em texto é o navegador; no Chrome do Android, o som passa pelo Google. O texto é entendido aqui (voz.js),
 * e o que ele pede é gravado só no aparelho (voz-acoes.js).
 */
import * as DB from './db.js';
import { esc, ico, folha, ir } from './ui.js';
import { fazer, desfazer, escolheu, anotar, recomecar, falaDe, entende, exemplos } from './voz-acoes.js';
import { limpar, plano } from './voz.js';

const Ouvido = globalThis.SpeechRecognition || globalThis.webkitSpeechRecognition;
/** sabe: já leu por onde o som passa. resp: responder falando. seguir: ouvir de novo depois da resposta. Fica só neste aparelho. */
const CFG = { sabe: false, resp: true, seguir: true };
const espera = ms => new Promise(ok => setTimeout(ok, ms));

const ERROS = {
  'not-allowed': ['O microfone está bloqueado.', 'Para liberar: Configurações do Android, Apps, Chrome, Permissões, Microfone. Depois, no Chrome, toque no ícone ao lado do endereço deste site e permita o microfone.'],
  'service-not-allowed': ['A fala não está disponível aqui.', 'O reconhecimento de voz do Google está desligado neste aparelho. Dá para escrever, ou usar o microfone do teclado.'],
  network: ['Sem internet para ouvir.', 'Transformar fala em texto precisa de internet. O resto funciona sem ela: escreva aqui embaixo.'],
  'audio-capture': ['Não consegui usar o microfone.', 'Outro app pode estar usando. Feche-o e tente de novo.'],
  'language-not-supported': ['Falta o português no reconhecimento de voz.', 'Baixe "Português (Brasil)" nas configurações de digitação por voz do Google.'],
  sem: ['Este navegador não transforma fala em texto.', 'Abra no Chrome, ou escreva aqui embaixo: funciona igual.']
};

// ---------------- responder falando ----------------
let vozPt = null;
const acharVoz = () => { const vs = speechSynthesis.getVoices(); vozPt = vs.find(v => /pt[-_]BR/i.test(v.lang)) || vs.find(v => /^pt/i.test(v.lang)) || null; };
const temFala = 'speechSynthesis' in globalThis;
if (temFala) { acharVoz(); speechSynthesis.addEventListener?.('voiceschanged', acharVoz); }
const calar = () => { if (temFala) speechSynthesis.cancel(); };
/** Fala e espera acabar. Se o navegador não deixar (aberto sem nenhum toque) ou a voz não avisar o fim, segue em frente. */
const dizer = txt => new Promise(ok => {
  if (!temFala || !txt) { ok(); return; }
  const u = new SpeechSynthesisUtterance(txt); let falou = false;
  const fim = () => { clearTimeout(a); clearTimeout(b); ok(); }, a = setTimeout(() => { if (!falou) { calar(); fim(); } }, 2500), b = setTimeout(fim, 3500 + txt.length * 95);
  u.lang = 'pt-BR'; u.rate = 1.1; if (vozPt) u.voice = vozPt;
  u.onstart = () => { falou = true; }; u.onend = u.onerror = fim;
  calar(); speechSynthesis.speak(u);
});

/** Junta os trechos do reconhecimento. Em alguns celulares cada trecho repete o anterior ("coloca", "coloca um gasto"). */
export function juntarTrechos(l) {
  let r = '';
  for (const t of l.map(x => x.trim()).filter(Boolean)) { const a = plano(r), b = plano(t); r = !r || b.startsWith(a) ? t : a.endsWith(b) ? r : `${r} ${t}`; }
  return r;
}

// ---------------- cartões ----------------
const linhas = l => `<ul class="vz-l">${l.map(([a, b]) => `<li><span>${esc(a)}</span><b class="num">${esc(b)}</b></li>`).join('')}</ul>`;
function cartao(c, i, link, fora) {
  const fichas = c.desfeito ? '' : (c.fichas || []).map(f => `<div class="chips rolar" data-f="${f.nome}" role="group" aria-label="${{ cat: 'Categoria', conta: 'Conta', meta: 'Meta' }[f.nome] || ''}">${f.op.map(([id, n, cor]) => `<button type="button" class="chip ${id === f.v ? 'on' : ''}" data-v="${esc(id)}" aria-pressed="${id === f.v}" ${cor ? `style="--c:${cor}"` : ''}>${esc(n)}</button>`).join('')}</div>`).join('');
  return `<article class="vz-k ${c.tipo} ${c.desfeito ? 'desfeito' : ''}" data-i="${i}" style="--c:${c.cor || 'var(--acc)'}">
    <div class="vz-kt"><span class="bolha p">${ico(c.ic)}</span><div><b>${esc(c.t)}</b>${c.s ? `<small>${esc(c.s)}</small>` : ''}</div>${c.desfaz && !c.desfeito ? `<button type="button" class="vz-d" data-a="desfazer">Desfazer</button>` : c.desfeito ? '<em>Desfeito</em>' : ''}</div>
    ${c.l?.length ? linhas(c.l) : ''}${c.pede && !c.desfeito ? `<p>${esc(c.pede)}</p>` : ''}${c.aviso && !c.desfeito ? `<p class="vz-av">${esc(c.aviso)}</p>` : ''}${fichas}
    ${c.anotar ? `<button type="button" class="btn s mini-b" data-a="anotar">${ico('lista')} Anotar como pendência</button>` : ''}
    ${c.ir && !c.desfeito ? `<a class="btn s mini-b" href="${esc(link(c.ir))}" ${fora ? 'target="_blank" rel="noopener"' : ''}>${esc(c.irN || 'Abrir')} ${ico('seta', 'pq')}</a>` : ''}</article>`;
}

/**
 * Monta o painel dentro de el. op: { ja (começa ouvindo), atraso (ms, para não ouvir o assistente do celular falando), link (endereço de uma tela),
 * fora (as telas são de outro app), aoIr (vai para uma tela), aoFechar (a pessoa se despediu), topo (html do cabeçalho), inicio e fim (html antes e depois dos exemplos) }.
 */
export function painelVoz(el, { ja = false, atraso = 0, link = h => h, fora = false, aoIr = null, aoFechar = null, topo = '', inicio = () => '', fim = () => '' } = {}) {
  let cfg = { ...CFG }, rec = null, vivo = true, itens = [], tenta = 0, usou = Date.now(), vez = 0, apresenta = false;
  recomecar();
  el.innerHTML = `<div class="vz" data-e="parado"><header class="vz-h">${topo}<button type="button" class="ib s" data-a="ajustes" aria-label="Ajustes da voz" aria-expanded="false">${ico('ajustes')}</button>${aoFechar ? `<button type="button" class="ib s" data-fechar aria-label="Fechar">${ico('x')}</button>` : ''}</header>
    <div class="vz-aj" hidden><label class="tog"><input type="checkbox" data-c="resp"><span>Responder falando</span></label><label class="tog"><input type="checkbox" data-c="seguir"><span>Ouvir de novo depois da resposta</span></label><p class="mut peq">Quem transforma a fala em texto é o Chrome, usando o Google. O Forja entende o texto aqui no aparelho e não guarda o som.</p></div>
    <div class="vz-c" tabindex="-1"></div>
    <div class="vz-b"><p class="vz-t" role="status" aria-live="polite"></p><button type="button" class="vz-m" data-a="mic" aria-label="Falar"><i></i><i></i>${ico('mic')}</button>
      <form class="vz-f"><input name="t" enterkeyhint="send" autocomplete="off" maxlength="300" placeholder="Ou escreva aqui" aria-label="Escreva o que você quer fazer"><button class="ib" aria-label="Enviar">${ico('seta')}</button></form></div></div>`;
  const raiz = el.firstElementChild, corpo = raiz.querySelector('.vz-c'), texto = raiz.querySelector('.vz-t'), mic = raiz.querySelector('.vz-m'), campo = raiz.querySelector('.vz-f input');
  const estado = () => raiz.dataset.e;

  function muda(e, t = '') {
    if (!vivo) return;
    raiz.dataset.e = e; mic.setAttribute('aria-label', e === 'ouvindo' ? 'Parar de ouvir' : 'Falar');
    texto.textContent = t || { ligando: 'Um instante…', ouvindo: 'Pode falar', parado: 'Toque e fale' }[e] || '';
  }
  function pinta() {
    if (!vivo) return;
    if (!itens.length) {
      corpo.innerHTML = `${inicio()}<h2>O que você quer fazer?</h2>${exemplos().map(([ic, n, l]) => `<div class="vz-x"><h3>${ico(ic)} ${n}</h3>${l.map(t => `<button type="button" data-ex="${esc(t)}">“${esc(t)}”</button>`).join('')}</div>`).join('')}${fim()}`;
      return;
    }
    corpo.innerHTML = itens.map((x, i) => x.frase ? `<p class="vz-q">“${esc(x.frase)}”</p>` : x.exemplos ? `<div>${exemplos().map(([ic, n, l]) => `<div class="vz-x"><h3>${ico(ic)} ${n}</h3>${l.map(t => `<button type="button" data-ex="${esc(t)}">“${esc(t)}”</button>`).join('')}</div>`).join('')}</div>` : cartao(x, i, link, fora)).join('');
    corpo.querySelectorAll('.chips .on').forEach(b => { b.parentElement.scrollLeft = Math.max(0, b.offsetLeft - b.parentElement.offsetLeft - 14); });
  }
  const aoFim = () => { const ult = corpo.lastElementChild; requestAnimationFrame(() => { corpo.scrollTop = Math.max(0, (corpo.querySelectorAll('.vz-q').length ? [...corpo.querySelectorAll('.vz-q')].at(-1).offsetTop : ult?.offsetTop || 0) - corpo.offsetTop - 8); }); };
  const falha = k => { const [t, d] = ERROS[k] || ['Não consegui ouvir agora.', 'O reconhecimento de voz do celular não respondeu.']; muda('erro', k === 'sem' ? 'Escreva aqui embaixo' : 'Toque para tentar de novo'); itens = itens.filter(x => !x.falha); itens.push({ tipo: 'duvida', ic: 'alerta', t, s: d, falha: true }); pinta(); aoFim(); };

  // ---------- ouvir ----------
  function parar() { const r = rec; rec = null; if (r) { try { r.abort(); } catch (e) { /* já tinha parado */ } } }
  /** auto: ninguém tocou no botão (abriu ouvindo ou é a continuação); se não ouvir nada, só para. */
  function ouvir(auto = false) {
    if (!vivo) return;
    vez++; usou = Date.now(); calar(); parar();
    if (!Ouvido) { falha('sem'); return; }
    if (!cfg.sabe) { apresentar(); return; }
    const r = rec = new Ouvido(), t0 = Date.now(); let trechos = [], alts = [], erro = '';
    r.lang = 'pt-BR'; r.interimResults = true; r.maxAlternatives = 5; r.continuous = false;
    r.onstart = () => { if (rec === r) muda('ouvindo'); };
    r.onresult = e => {
      if (rec !== r) return;
      trechos = [...e.results].map(x => x[0].transcript); const u = e.results[e.results.length - 1];
      alts = u.isFinal && e.results.length === 1 ? [...u].map(x => x.transcript) : [];
      texto.textContent = juntarTrechos(trechos);
    };
    r.onerror = e => { erro = e.error; };
    r.onend = () => { if (rec === r) { rec = null; ouviu(juntarTrechos(trechos), alts, erro, Date.now() - t0, auto); } };
    muda('ligando');
    try { r.start(); } catch (e) { rec = null; falha(''); }
  }
  function ouviu(frase, alts, erro, ms, auto) {
    if (frase && limpar(frase)) { tenta = 0; rodar(entende(frase) ? frase : alts.find(entende) || frase, true); return; }
    // ouviu só o chamado ("opa Forja") ou o microfone ainda estava com o assistente do celular: tenta de novo
    if ((frase || (/^(?:aborted|audio-capture)$/.test(erro) && ms < 2000)) && tenta < 3 && !document.hidden) { tenta++; setTimeout(() => { if (!rec && estado() === 'ligando') ouvir(auto); }, frase ? 50 : 700); muda('ligando'); return; }
    tenta = 0;
    if (!erro || erro === 'no-speech' || erro === 'aborted') muda('parado', auto || erro === 'aborted' ? '' : 'Não ouvi nada. Toque e fale de novo.'); else falha(erro);
  }
  /** Na primeira vez, conta por onde o som passa antes de pedir o microfone. */
  function apresentar() {
    muda('parado', ' '); apresenta = true;
    corpo.innerHTML = `<article class="vz-k info" style="--c:var(--acc)"><div class="vz-kt"><span class="bolha p">${ico('mic')}</span><div><b>Antes de ouvir você</b></div></div>
      <p>Quem transforma a sua fala em texto é o Chrome, usando o Google: o som passa por lá e precisa de internet.</p><p>O Forja recebe só o texto, entende aqui no aparelho e grava como se você tivesse tocado na tela. O som não fica guardado no app.</p>
      <button type="button" class="btn p" data-a="aceitar">${ico('mic')} Entendi, pode ouvir</button></article>`;
  }

  // ---------- fazer ----------
  async function rodar(frase, porVoz) {
    const minha = ++vez; usou = Date.now(); apresenta = false; calar(); parar();
    muda('pensando', frase);
    const r = await fazer(frase).catch(e => { console.warn(e); return { cartoes: [{ tipo: 'duvida', ic: 'alerta', t: 'Não consegui fazer isso agora.', s: 'Tente dizer de outro jeito.' }] }; });
    if (!vivo) return;
    if (estado() === 'pensando') muda('parado', ' ');
    itens = itens.filter(x => !x.falha); itens.push({ frase });
    for (const c of r.cartoes) {
      if (c.mudou) itens = [...itens.filter(x => x !== c.mudou), c.mudou]; // corrigido ou desfeito: o cartão vem para perto da frase, já atualizado
      else if (c.tipo !== 'fim') { itens.push(c); if (c.exemplos) itens.push({ exemplos: true }); }
    }
    pinta(); aoFim();
    const vai = r.cartoes.find(c => c.vai);
    if (vai && aoIr) { aoIr(vai.ir); return; }
    if (minha === vez && porVoz && cfg.resp) { muda('falando', ' '); await dizer(falaDe(r.cartoes)); }
    if (!vivo || minha !== vez) return; // a pessoa já fez outra coisa
    if (r.fim) { muda('parado', r.cartoes[0]?.t); aoFechar?.(); return; }
    if (porVoz && !document.hidden && (r.pergunta || cfg.seguir)) { await espera(250); if (vivo && minha === vez) ouvir(true); } else muda('parado', r.pergunta ? 'Toque para responder' : '');
  }
  const mostrar = c => corpo.querySelector(`[data-i="${itens.indexOf(c)}"]`)?.scrollIntoView({ block: 'nearest' });

  raiz.addEventListener('click', async e => {
    const b = e.target.closest('button'), a = b?.dataset.a, k = e.target.closest('.vz-k'), i = k ? +k.dataset.i : -1, c = itens[i];
    if (!b) return;
    if (a === 'mic') { if (estado() === 'ouvindo') { try { rec?.stop(); } catch (x) { parar(); muda('parado'); } } else { tenta = 0; ouvir(); } return; }
    if (a === 'ajustes') { const p = raiz.querySelector('.vz-aj'); p.hidden = !p.hidden; b.setAttribute('aria-expanded', !p.hidden); return; }
    if (a === 'aceitar') { cfg.sabe = true; apresenta = false; guardar(); pinta(); ouvir(); return; }
    if (b.dataset.ex) { campo.value = b.dataset.ex; campo.focus(); return; } // exemplo não executa: vai para o campo, para a pessoa mudar
    vez++; calar(); parar(); if (/ouvindo|ligando|falando/.test(estado())) muda('parado');
    if (a === 'desfazer' && c) { b.disabled = true; await desfazer(c); pinta(); mostrar(c); return; }
    if (a === 'anotar' && c) { itens[i] = await anotar(c.anotar); pinta(); return; }
    const f = b.closest('[data-f]');
    if (f && c) { const n = await escolheu(c, f.dataset.f, b.dataset.v); if (n !== c) itens[i] = n; pinta(); mostrar(n); }
  });
  raiz.querySelector('.vz-f').addEventListener('submit', e => { e.preventDefault(); const t = campo.value.trim(); if (!t) return; campo.value = ''; campo.blur(); rodar(t, false); });
  campo.addEventListener('focus', () => { vez++; calar(); parar(); if (estado() !== 'pensando') muda('parado', ' '); });
  raiz.querySelector('.vz-aj').addEventListener('change', e => { cfg[e.target.dataset.c] = e.target.checked; if (!cfg.resp) calar(); guardar(); });
  const guardar = () => DB.kvSalvar('app_voz', cfg).catch(() => {});
  const some = () => { if (document.hidden) { vez++; calar(); parar(); muda('parado'); } };
  document.addEventListener('visibilitychange', some);

  muda('parado'); pinta();
  const pronto = DB.kvLer('app_voz').catch(() => null).then(async x => {
    cfg = { ...CFG, ...x }; for (const i of raiz.querySelectorAll('[data-c]')) i.checked = cfg[i.dataset.c];
    if (ja && vivo && !vez) await sozinho();
  });
  /** Ouve sem ninguém ter tocado no botão, depois do atraso; se a pessoa fizer qualquer coisa antes disso, desiste. */
  async function sozinho() {
    const minha = ++vez; tenta = 0;
    if (cfg.sabe && atraso) { muda('ligando'); await espera(atraso); }
    if (vivo && minha === vez && !document.hidden) ouvir(true);
  }
  return {
    pronto, ouvir: sozinho,
    /** Está gravando algo: quem quer trocar os dados da memória espera. */
    trabalhando: () => estado() === 'pensando',
    redesenhar: () => { if (!itens.length && !apresenta) pinta(); },
    /** Começa do zero quando a última conversa já faz tempo. */
    recomecar(ms = 0) { if (Date.now() - usou > ms) { itens = []; recomecar(); pinta(); } },
    fechar() { vivo = false; vez++; calar(); parar(); document.removeEventListener('visibilitychange', some); }
  };
}

let aberto = false;
/** No Forja: a folha do microfone. depois: redesenha a tela de baixo com o que mudou. */
export function abrirVoz({ depois = () => {} } = {}) {
  if (aberto) return;
  aberto = true;
  // no celular, conta do segundo ícone a quem ainda não usou
  let convida = false; const fim = () => convida ? `<a class="card linha-link" href="../opa-forja/" target="_blank" rel="noopener">${ico('mic')}<div><b>Chame por voz</b><small>Instale o Opa Forja, um ícone que abre já ouvindo: “Ok Google, abrir Opa Forja”.</small></div>${ico('seta')}</a>` : '';
  if (/Android/i.test(navigator.userAgent)) DB.kvLer('app_opa').then(x => { if (!x) { convida = true; p?.redesenhar(); } }).catch(() => {});
  let p; const f = folha('<div class="vz-r"></div>', { classe: 'alta voz', aoFechar: () => { aberto = false; p?.fechar(); depois(); } });
  p = painelVoz(f.el.querySelector('.vz-r'), { ja: true, topo: `<h2>Fale com o Forja</h2>`, fim, aoIr: h => ir(h), aoFechar: () => setTimeout(() => f.fechar(), 500) });
}
