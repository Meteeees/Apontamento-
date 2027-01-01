/* Mirante: a tela da câmera e o fio que liga tudo. */
import { $, el, ic, folha, aviso, entrar, voltar, abertas, clique, bip } from './ui.js';
import { pref, gravar, vibra } from './pref.js';
import { Camera } from './camera.js';
import { Sensores } from './sensores.js';
import { Olho } from './olho.js';
import { Visor } from './visor.js';
import { fotografar, acabar, juntar, limparSe } from './captura.js';
import { estadoPasta, fotosNovas, foiLa } from './pasta.js';
import { abrirCinquenta } from './tela-cinquenta.js';
import { CORPOS, CORPO, LENTES, LENTE, desenhoCorpo, desenhoLente, desenhoFilme } from './objetos.js';
import { FILMES, FILME } from './filmes.js';
import { DICAS, miudo } from './fotografo.js';
import { NOMES_LUZ } from './cena.js';
import { guardar, listar, coisa, firmar } from './banco.js';
import { miniatura, matrizDe, provas } from './laboratorio.js';
import { paraJpeg } from './camera.js';
import { abrirFoto, salvarFotos } from './tela-foto.js';
import { abrirRolo } from './tela-rolo.js';
import { abrirAjustes } from './tela-ajustes.js';
import { abrirAjuda, Guia } from './guia.js';

export const cam = new Camera($('#video')), sens = new Sensores(), olho = new Olho();
const caixa = $('#visor'), dica = $('#dica'), botao = $('#b-foto'), volta = $('.volta', botao);
let visor, ocupado = false, contando = null, revelando = 0, filaRev = Promise.resolve(), meia = null, critica = 0, armado = true, tDisparo = 0, frontal = false, pausada = null, trava = null, uwOferta = 0;

export const app = { cam, sens, olho, get visor() { return visor; }, disparar, importar, retomar, pausar, atualizarRolo, ligar, dizer, desenharPecas, get revelando() { return filaRev; } };

// ---------- montagem ----------
function montar() {
  $('#b-ajustes').innerHTML = ic('ajustes'); $('#b-trocar').innerHTML = ic('trocar', 28); $('#b-ajuda').innerHTML = ic('angulo', 28);
  const m = [], p = (v, r) => { const a = (-52 + 1.04 * v) * Math.PI / 180; return `${(75 + r * Math.sin(a)).toFixed(1)} ${(76 - r * Math.cos(a)).toFixed(1)}`; }; // mostrador creme, como o de um fotômetro
  for (let i = 0; i <= 100; i += 10) m.push(`<path d="M${p(i, 54)}L${p(i, i % 50 ? 60 : 63)}" stroke="#1d1428" stroke-width="${i % 50 ? 1.5 : 2.5}"/>`);
  $('#mostrador').innerHTML = `<svg viewBox="0 0 150 46" preserveAspectRatio="xMidYMid slice" aria-hidden="true"><path d="M${p(80, 57)}A57 57 0 0 1 ${p(100, 57)}" fill="none" stroke="#c08d2a" stroke-width="8"/>${m.join('')}<path d="M${p(0, 51)}A51 51 0 0 1 ${p(100, 51)}" fill="none" stroke="#1d1428" stroke-width="1.5"/><g class="agulha"><path d="M75 76V18" stroke="#5c3d7c" stroke-width="2.5" stroke-linecap="round"/></g></svg>`;
  $('.agulha').style.transform = 'rotate(-52deg)';
  $('#b-ajustes').onclick = () => { pausar(); abrirAjustes(app); }; $('#b-ajuda').onclick = () => abrirAjuda(app); $('#b-trocar').onclick = trocar; $('#b-flash').onclick = mudarFlash; $('#b-rolo').onclick = verRolo; $('#mm').onclick = () => { if (visor.zoom) { visor.zoom = null; visor.zerar(true); etiquetas(); } else abrirLentes(); };
  botao.onclick = () => disparar(); desenharFlash(); desenharPecas(); dizer('camera', 'Ligue a câmera para começar');
  addEventListener('keydown', e => { if (!abertas() && ['Enter', ' ', 'AudioVolumeUp', 'AudioVolumeDown'].includes(e.key) && !e.repeat && (e.target === document.body || e.target === botao)) { e.preventDefault(); disparar(); } });
  gestos($('#guias')); atualizarRolo(); telaDeitada();
}

// ---------- câmera ligada, pausada e com erro ----------
function capa(...f) { const c = $('#capa'); c.hidden = !f.length; c.replaceChildren(...f); c.classList.toggle('centro', f.length === 1); }
function apresentar() {
  const i = (n, t) => el('li', {}, el('span', { html: ic(n) }), el('span', {}, t));
  capa(el('h1', {}, 'Mirante'), el('ul', {}, i('angulo', 'Mostra onde ficar, a que altura e para onde virar.'), i('sol', 'Percebe a cena e a luz e escolhe lente, filme e jeito de captar.'), i('pessoa', 'As fotos ficam só no seu celular.')),
    el('button.principal', { onclick: () => { gravar({ visto: true }); ligar(); } }, 'Ligar a câmera'), el('small', {}, 'Na primeira vez ele baixa 52 MB para reconhecer as cenas. Depois funciona sem internet.'));
}
const ERROS = {
  NotAllowedError: ['A câmera está bloqueada', 'Abra as informações do app ou o cadeado ao lado do endereço, toque em Permissões e libere a câmera. Depois toque em Tentar de novo.'],
  NotFoundError: ['Não achei câmera neste aparelho', 'Você ainda pode revelar fotos da galeria.'],
  NotReadableError: ['Outro app está usando a câmera', 'Feche o outro app e toque em Tentar de novo.'],
  NotSupportedError: ['Este navegador não abre a câmera', 'Abra o Mirante no Chrome.']
};
function erroCamera(e) {
  const [t, x] = ERROS[e?.name === 'SecurityError' ? 'NotAllowedError' : e?.name] || ['A câmera não ligou', `Feche outros apps que usem a câmera e tente de novo. (${e?.message || e})`];
  capa(el('h2', {}, t), el('p', {}, x), el('button.principal', { onclick: () => ligar() }, 'Tentar de novo'), el('button.botao', { onclick: () => escolherArquivo() }, 'Usar fotos da galeria')); dizer('camera', t);
}
/** Liga (ou religa) a câmera. */
async function ligar(uw = pref.lente === '13') {
  capa(el('p', {}, 'Ligando a câmera')); pausada = null;
  try {
    if (!await cam.abrir({ frontal, uw: uw && !frontal })) return; sens.frontal = frontal; sens.ligar();
    if (!visor) { visor = new Visor({ video: $('#video'), tela: $('#tela'), guias: $('#guias'), cam, sens, olho, pref }); visor.aoVer = ver; visor.aoGirar = girar; visor.aoErrar = () => capa(el('h2', {}, 'Seu navegador não tem WebGL 2'), el('p', {}, 'Atualize o Chrome e o Android System WebView e abra de novo.')); }
    cam.trilha.addEventListener('ended', () => { if (!document.hidden && !pausada) erroCamera({ name: 'NotReadableError' }); }); $('#b-trocar').style.visibility = cam.temFrontal ? '' : 'hidden'; $('#b-trocar').setAttribute('aria-label', frontal ? 'Trocar para a câmera de trás' : 'Trocar para a câmera da frente');
    visor.zoom = null; visor.zerar(); visor.comecar(); capa(); etiquetas(); carregarOlho(); acordado(); if (!meia) dizer('foco', 'Aponte para o que você quer fotografar'); const t = matchMedia('(orientation: landscape) and (max-height: 540px)').matches; if (t) telaDeitada();
  } catch (e) { console.warn('Mirante, câmera:', e); erroCamera(e); }
}
let olhoPedido = false;
function carregarOlho() { if (olhoPedido) return; olhoPedido = true; olho.aoMudar = progresso; olho.iniciar(); progresso(); }
function progresso() {
  $('.barra', dica)?.remove(); if (olho.erro && !olho.modelos.size) { dizer('info', 'O reconhecimento não carregou', 'A câmera funciona, mas sem as dicas. Confira a internet.', ['Tentar', () => { olho.erro = null; olho.iniciar(); dizer('foco', 'Carregando de novo'); }]); return; }
  if (!olho.pronto) { const v = Math.round(olho.progresso * 100); if (!olho.modelos.size && !ocupado && !critica) dizer('espera', `Aprendendo a olhar: ${v}%`, 'Dá para fotografar enquanto isso.'); dica.append(el('i.barra', { style: `width:${v}%` })); }
}
async function acordado() { try { trava = await navigator.wakeLock?.request('screen'); } catch { /* sem trava, a tela apaga no tempo dela */ } }
let tFechar = 0;
/** Outra tela por cima: o visor para na hora; a câmera desliga se demorar. */
function pausar() { visor?.parar(); clearTimeout(tFechar); tFechar = setTimeout(() => { if (visor && !visor.vivo) { pausada = 'tela'; cam.fechar(); } }, 40000); trava?.release?.().catch(() => {}); trava = null; }
function retomar() { clearTimeout(tFechar); if (abertas() && $('.tela')) return; atualizarRolo(); if (!visor) return; if (cam.aberta) { visor.zerar(true); visor.comecar(); acordado(); } else if (!$('#capa').hidden && !pausada) return; else ligar(cam.uw); }
document.addEventListener('visibilitychange', () => { if (document.hidden) { if (cam.aberta) { visor?.parar(); cam.fechar(); pausada = 'fora'; cancelarConta(); } } else voltou(); });
/** De volta ao Mirante: se a pessoa foi fotografar na câmera do celular, busca as fotos antes de ligar o visor. */
async function voltou() {
  const la = foiLa(); if (la && !$('.tela') && await daCamera()) return; if (pausada && !$('.tela')) ligar(cam.uw); if (!la) daCamera();
}
async function trocar() { if (ocupado) return; frontal = !frontal; cancelarConta(); await ligar(!frontal && pref.lente === '13'); }

// ---------- o que o olho viu ----------
export function dizer(icone, texto, porque = '', acao) {
  const b = $('.barra', dica); dica.classList.remove('pronto'); dica.replaceChildren(el('span.seta', { html: `<span class="gira">${ic(icone, 30)}</span>` }), el('p', {}, texto, porque ? el('small', {}, porque) : ''), acao ? el('button.elo', { onclick: acao[1] }, acao[0]) : ''); if (b) dica.append(b);
}
let ultTexto = '', ultPeca = '';
function ver(v, rec) {
  const n = v.nota; $('.agulha').style.transform = `rotate(${(-52 + 1.04 * n).toFixed(1)}deg)`; $('#nota').textContent = n; $('#nota').classList.toggle('boa', n >= 80); $('#mostrador').setAttribute('aria-valuenow', n); botao.classList.toggle('pronto', visor.pronto);
  etiquetas(); const k = [rec.filme, visor.lente.id, pref.corpo].join(); if (k !== ultPeca) { ultPeca = k; desenharPecas(); }
  if (guia.ativo) { guia.ver(v); return; } if (ocupado || contando || performance.now() < critica) return;
  let t, i, p = '', a; const d = v.dica;
  if (visor.pronto) { t = 'Pronto. Pode disparar'; i = 'certo'; p = d?.ganho > 0.05 ? 'Dá para melhorar: ' + miudo(d.texto) + '.' : v.cena.luz.dourada ? 'Luz dourada: aproveite.' : ''; }
  else if (d && !v.cena.fraca) { t = d.texto; i = d.seta; if (d.porque) a = ['Por quê', () => porQue(d.id)]; if (d.id === 'afasta' && !cam.uw && !cam.frontal && cam.temUw && !visor.zoom) { uwOferta ||= performance.now(); if (performance.now() - uwOferta > 2200) a = ['Usar a 13', () => usarLente('13')]; } else uwOferta = 0; }
  else if (v.cena.fraca) { t = DICAS.procura[0]; i = 'foco'; } else if (n >= 62) { t = 'Bom quadro. Segure firme'; i = 'firme'; } else if (visor.zoom) { t = 'Quadro fraco: solte o zoom'; i = 'info'; a = ['Soltar', () => { visor.zoom = null; visor.zerar(true); etiquetas(); }]; } else { t = 'Nada forte aqui: procure outro ângulo'; i = 'angulo'; a = ['Achar', () => guia.varrer()]; }
  if (meia && !visor.pronto) p = 'Segunda foto do par.'; const k2 = t + p + (a?.[0] || ''); if (k2 !== ultTexto) { ultTexto = k2; dizer(i, t, p, a); dica.classList.toggle('pronto', visor.pronto); }
  const L = $('#dica-lado'); L.textContent = t; autoDisparo(v);
}
function porQue(id) { const d = DICAS[id]; folha(d[0], el('p', {}, d[2])); }
function etiquetas() {
  const v = visor.visao, c = $('#cena'), m = $('#mm'); m.hidden = false; const mm = visor.mm + ' mm'; if (m.textContent !== mm + (visor.zoom ? ' Auto' : '')) m.replaceChildren(mm, visor.zoom ? el('small', {}, ' Auto') : ''); m.classList.toggle('manual', !!visor.zoom); m.setAttribute('aria-label', visor.zoom ? `${mm}, zoom na mão. Toque para voltar ao automático` : `${mm}. Toque para escolher a lente`);
  c.hidden = !v || v.cena.fraca; if (v) { const l = v.cena.luz.dourada ? 'luz dourada' : NOMES_LUZ[v.cena.luz.tipo], t = v.cena.nome + (l ? ', ' + l : ''); if (c.textContent !== t) c.textContent = t; }
}
function girar(k) {
  const g = k === 1 ? -90 : k === 3 ? 90 : k === 2 ? 180 : 0; document.documentElement.style.setProperty('--giro', g + 'deg'); const L = $('#dica-lado'); L.hidden = k % 2 === 0; L.style.cssText = k === 1 ? 'right:0;transform:translate(calc(50% - 34px),-50%) rotate(-90deg)' : 'left:0;transform:translate(calc(-50% + 34px),-50%) rotate(90deg)'; $('#cena').style.visibility = $('#mm').style.visibility = k % 2 ? 'hidden' : '';
}
function autoDisparo(v) { const t = performance.now(); if (v.nota < 72 || t - tDisparo > 6000) armado = true; if (pref.dispara && armado && visor.pronto && visor.tFirme && t - visor.tFirme > 700 && sens.giro < 6 && t - tDisparo > 2500 && !abertas()) { armado = false; disparar({ direto: true }); } }

// ---------- peças ----------
const PECAS = {}; // os botões ficam; só o miolo troca, para não perder um toque no meio da troca
function peca(id, nome, valor, des, auto, abre) { const b = PECAS[id] ||= $('#pecas').appendChild(el('button.peca', { id, onclick: abre })); b.setAttribute('aria-label', `${nome}: ${valor}${auto ? ', automático' : ''}`); b.replaceChildren(el('small', {}, nome, auto ? el('em', {}, 'Auto') : ''), el('span', { html: des }), el('b', {}, valor)); }
function desenharPecas() {
  const c = CORPO[pref.corpo] || CORPO.mirante, l = visor ? visor.lente : LENTE.auto, f = FILME[visor ? visor.rec.filme : pref.filme] || FILME.caju, auto = pref.lente === 'auto';
  peca('p-corpo', 'Câmera', c.nome, desenhoCorpo(c.id), false, abrirCorpos); peca('p-lente', 'Lente', auto && !visor ? 'Automática' : (auto ? l : LENTE[pref.lente]).nome, desenhoLente(auto ? l : LENTE[pref.lente]), auto, abrirLentes); peca('p-filme', 'Filme', f.nome, desenhoFilme(f), pref.filme === 'auto', abrirFilmes);
}
function mudou() { ultPeca = ultTexto = ''; if (visor) { visor.refazer(); visor.zerar(true); etiquetas(); } desenharPecas(); }
const opcao = (des, nome, extra, frase, on, f) => el('button.opcao', { 'aria-pressed': String(on), onclick: f }, el('span.des', { html: des }), el('span', {}, el('b', {}, nome, extra ? el('span', {}, ' ' + extra) : ''), el('small', {}, frase)));
function abrirCorpos() {
  folha('Câmera', [el('div.opcoes', {}, el('button.opcao', { onclick: async () => { await voltar(); abrirCinquenta(app); } }, el('span.des', { html: ic('camera', 44) }), el('span', {}, el('b', {}, 'Foto de 50 MP'), el('small', {}, 'Você fotografa na câmera da Samsung e o Mirante revela aqui.')))),
    el('h3', {}, 'Câmeras do Mirante'), el('div.opcoes', {}, CORPOS.map(c => opcao(desenhoCorpo(c.id), c.nome, c.rotulo, c.frase, pref.corpo === c.id, async () => { await voltar(); meia = null; gravar({ corpo: c.id }); mudou(); if (c.modo === 'dupla') { critica = 0; dizer('quadro', 'Duas fotos lado a lado', 'Dispare a primeira.'); } })))], { alta: true });
}
async function usarLente(id) { const u = LENTE[id]?.uw, era = cam.uw; if (visor) visor.zoom = null; gravar({ lente: id }); if (!!u !== !!era && !frontal && cam.aberta) await ligar(!!u); mudou(); }
function abrirLentes() { folha('Lente', el('div.opcoes', {}, LENTES.filter(l => !l.uw || (cam.temUw && !frontal)).map(l => opcao(desenhoLente(l), l.nome, l.id === 'auto' && visor ? `agora ${visor.mm} mm` : '', l.frase, pref.lente === l.id, async () => { await voltar(); usarLente(l.id); }))), { alta: true }); }
async function abrirFilmes() {
  const por = id => async () => { await voltar(); gravar({ filme: id }); mudou(); }, rec = visor?.rec, bom = rec?.filmes || ['caju', 'domingo', 'cinema', 'carvao'], alvos = {};
  const cartao = f => el('button.filme', { 'aria-pressed': String(pref.filme === f.id), onclick: por(f.id), 'aria-label': `${f.nome}. ${f.frase}` }, (alvos[f.id] ||= []).push ? (() => { const p = el('span.prova', { html: desenhoFilme(f) }); alvos[f.id].push(p); return p; })() : '', el('b', {}, f.nome.replace(' ' + f.iso, '')), el('small', {}, f.iso ? 'ISO ' + f.iso : f.grupo)), grupos = [...new Set(FILMES.map(f => f.grupo))];
  folha('Filme', [el('div.opcoes', {}, opcao(desenhoFilme(FILME[bom[0]]), 'Automático', '', 'Escolhe pelo que está no visor', pref.filme === 'auto', por('auto'))), el('h3', {}, visor?.visao && !visor.visao.cena.fraca ? 'Combinam com ' + visor.visao.cena.nome.toLowerCase() : 'Bons para começar'), el('div.filmes', {}, bom.slice(0, 3).map(i => cartao(FILME[i]))), ...grupos.flatMap(g => [el('h3', {}, g), el('div.filmes', {}, FILMES.filter(f => f.grupo === g).map(cartao))])], { alta: true });
  if (!cam.aberta || !visor?.vivo) return; try { // cada filme aplicado no que a câmera está vendo agora
    const v = $('#video'), k = 420 / v.videoWidth, b = await cam.quadro(420, Math.round(v.videoHeight * k)), q = visor.recorte, qk = visor.quarto, f = { id: 'amostra', ow: b.width, oh: b.height, rot: ((frontal ? -qk : qk) + 4) % 4, espelho: frontal, q, tanV: 0.64, tanH: 0.48, semente: 0.3, aj: visor.aj, fx: rec.fx, corpo: 'mirante' };
    await provas(f, [...new Set([...bom, ...FILMES.map(f => f.id)])], 150, (id, c) => alvos[id]?.forEach((p, i) => p.replaceChildren(i ? (() => { const d = c.cloneNode(); d.getContext('2d').drawImage(c, 0, 0); return d; })() : c)), b); b.close();
  } catch (e) { console.warn('Mirante, provas:', e); }
}
const FLASH = { auto: ['flash_auto', 'Flash automático'], sim: ['flash', 'Flash ligado'], nao: ['flash_nao', 'Flash desligado'] };
function desenharFlash() { const b = $('#b-flash'), [i, t] = FLASH[pref.flash]; b.innerHTML = ic(i, 28); b.dataset.ligado = pref.flash; b.setAttribute('aria-label', t + '. Toque para mudar'); }
function mudarFlash() { gravar({ flash: { auto: 'sim', sim: 'nao', nao: 'auto' }[pref.flash] }); desenharFlash(); critica = performance.now() + 1500; ultTexto = ''; dizer(FLASH[pref.flash][0], FLASH[pref.flash][1], pref.flash === 'auto' ? 'Só acende na Digital 2003. No escuro, o app soma vários cliques.' : pref.flash === 'sim' ? 'Luz dura e direta em toda foto.' : ''); }

// ---------- toque no visor ----------
function gestos(alvo) {
  const P = new Map(); let ini = null; const pos = e => { const r = alvo.getBoundingClientRect(); return [e.clientX - r.left, e.clientY - r.top]; }, dist = () => { const [a, b] = [...P.values()]; return Math.hypot(a[0] - b[0], a[1] - b[1]); };
  alvo.addEventListener('pointerdown', e => { if (!visor?.vivo) return; alvo.setPointerCapture?.(e.pointerId); P.set(e.pointerId, pos(e)); if (P.size === 1) { const [x, y] = pos(e); ini = { x, y, ev: pref.ev, t: performance.now(), modo: null }; } else if (P.size === 2) ini = { d: dist(), z: visor.zoom || visor.recorte.escala || 1, modo: 'zoom' }; });
  alvo.addEventListener('pointermove', e => {
    if (!P.has(e.pointerId) || !ini) return; P.set(e.pointerId, pos(e)); if (ini.modo === 'zoom') { if (P.size === 2) { visor.zoom = Math.max(1, Math.min(4, ini.z * dist() / ini.d)); if (visor.visao) visor.visao.corpo = null; etiquetas(); } return; }
    const [x, y] = pos(e), dy = ini.y - y; if (!ini.modo && Math.abs(dy) > 14 && Math.abs(dy) > Math.abs(x - ini.x) * 1.3) { ini.modo = 'ev'; if (!visor.foco) visor.foco = { x: ini.x, y: ini.y }; }
    if (ini.modo === 'ev') { pref.ev = Math.max(-2, Math.min(2, ini.ev + dy / 90)); if (Math.abs(pref.ev) < 0.12) pref.ev = 0; visor.foco.t = performance.now(); expor(); }
  });
  const solta = e => { if (!P.delete(e.pointerId) || !ini) return; if (!ini.modo && performance.now() - ini.t < 450 && !P.size) { visor.foco = { x: ini.x, y: ini.y, t: performance.now() }; const p = visor.toque(ini.x, ini.y); cam.focar(p.x, p.y); if (pref.ev) { pref.ev = 0; expor(); } vibra(6); } if (!P.size) ini = null; }; alvo.addEventListener('pointerup', solta); alvo.addEventListener('pointercancel', solta);
}
let evT = 0; function expor() { clearTimeout(evT); evT = setTimeout(async () => { const r = await cam.ev(pref.ev); visor.sobra = pref.ev - r; }, 60); } // o que o aparelho não clareia, a revelação clareia

// ---------- disparo ----------
function contar(s) { return new Promise(o => { const c = $('#conta'); let n = s; const para = r => { clearInterval(i); c.replaceChildren(); contando = null; ultTexto = ''; o(r); }, passo = () => { if (n <= 0) return para(true); c.replaceChildren(el('span', {}, String(n))); if (pref.som) bip(n === 1 ? 1320 : 880); n--; }, i = setInterval(passo, 1000); contando = () => para(false); dizer('relogio', 'Contando', 'Toque no botão para cancelar.'); passo(); }); }
export function cancelarConta() { contando?.(); }
export async function disparar({ direto = false } = {}) {
  if (contando) { cancelarConta(); return null; } if (ocupado || !cam.aberta || !visor?.vivo) return null; if (revelando > 2) { aviso('Revelando as anteriores. Espere um instante.'); return null; }
  if (pref.relogio && !direto && !await contar(pref.relogio)) return null; ocupado = true; tDisparo = performance.now(); botao.classList.add('tirando'); critica = 0; ultTexto = '';
  const v = visor.visao, rec = visor.rec, corpo = CORPO[pref.corpo] || CORPO.mirante, zoom = visor.zoom, flash = pref.flash === 'sim' || (pref.flash === 'auto' && !!corpo.flash), luzTela = flash && frontal, q = visor.recorte, passo = p => { volta.style.strokeDashoffset = 100 - 100 * p; };
  visor.mudo = true; if (rec.modo === 'pilha') { dizer('firme', 'Segure firme', 'Somando cliques para captar mais luz.'); visor.congelado = true; } else if (rec.modo === 'quatro') dizer('espera', 'Quatro cliques seguidos', 'Mexa-se entre eles.');
  let luz; if (luzTela) { luz = el('div', { style: 'position:fixed;inset:0;z-index:80;background:#fff6e6' }); document.body.append(luz); await new Promise(o => setTimeout(o, 420)); }
  try {
    const r = await fotografar({ cam, sens, rec, visao: v, olho, pref, q, flash: flash && !frontal, passo, aoEscuro: () => dizer('firme', 'Segure bem firme', 'Está muito escuro: cada clique dura mais. Se puder, apoie o celular.'), aoCaptar: () => { if (rec.modo === 'pilha') dizer('espera', 'Pronto, pode soltar', 'Juntando a foto cheia com os quadros.'); if (pref.som) clique(); vibra(24); caixa.classList.remove('pisca'); void caixa.offsetWidth; caixa.classList.add('pisca'); } });
    Object.assign(r.f, { razao: visor.razao, evCapta: +(cam.evAgora || 0).toFixed(1) }); const op = { escMin: zoom || rec.esc[0], escMax: zoom || rec.esc[1], fixo: !pref.enquadra || !!zoom, sol: visor.solAgora };
    if (corpo.modo === 'dupla') return await dupla(r, corpo); return { f: r.f, fim: revelar(r, op) };
  } catch (e) { console.error('Mirante, disparo:', e); critica = performance.now() + 4000; dizer('info', 'A foto não saiu', 'Tente de novo. Se repetir, feche e abra o app.'); return null; }
  finally { luz?.remove(); ocupado = false; visor.mudo = visor.congelado = false; botao.classList.remove('tirando'); setTimeout(() => passo(0), 250); }
}
async function dupla(r) {
  if (!meia) { meia = r; critica = performance.now() + 2600; dizer('quadro', 'Agora a segunda foto', 'Chegue perto de um detalhe ou mostre o outro lado.'); return { f: r.f, fim: Promise.resolve() }; }
  const a = meia; meia = null; const c = await juntar(a, r, matrizDe); a.bitmap.close(); r.bitmap.close(); const blob = await paraJpeg(c, 0.94), bitmap = await createImageBitmap(c), f = { ...a.f, id: r.f.id, quando: r.f.quando, ow: c.width, oh: c.height, rot: 0, espelho: false, giro: 0, queda: 0, q: { x: 0, y: 0, w: 1, h: 1 }, pronta: true, razao: c.width / c.height }; return { f, fim: revelar({ f, blob, bitmap }, {}) };
}
/** Guarda o original na hora e revela com calma, uma por vez. */
function revelar({ f, blob, bitmap }, op) {
  revelando++; $('#b-rolo').classList.add('revelando');
  const p = filaRev.then(async () => {
    try {
      await guardar(f, blob); try { const l = await limparSe(f, bitmap); if (l) { bitmap.close(); bitmap = l.bitmap; await guardar(f, l.blob); } } catch (e) { console.warn('Mirante, limpeza:', e); f.capta = { ...f.capta, falha: e.message }; }
      await acabar(f, bitmap, olho.modelos.size ? olho : null, { pref, op }); bitmap.close(); f.mini = await miniatura(f); await guardar(f); atualizarRolo(f); contarNota(f); if (pref.salva) salvarFotos([f], { quieto: true });
    } catch (e) { console.error('Mirante, revelação:', e); aviso(e?.name === 'QuotaExceededError' ? 'O celular está sem espaço. Apague fotos do rolo ou de outros apps.' : 'A revelação falhou, mas a foto está no rolo.'); atualizarRolo(); }
    finally { if (!--revelando) $('#b-rolo').classList.remove('revelando'); } return f;
  }); filaRev = p.catch(() => {}); return p;
}
function contarNota(f) { if (guia.ativo || !f.critica || f.nota == null || $('.tela')) return; const c = f.critica, bom = f.capta?.trocou === 'olhos' ? 'Escolhi o quadro de olhos abertos' : c.bom || 'Foto no rolo'; critica = performance.now() + 4500; ultTexto = ''; dizer('nota', `Nota ${f.nota}. ${bom}`, c.dica ? 'Na próxima: ' + miudo(c.dica) + '.' : '', ['Ver', () => verFoto(f)]); }

// ---------- rolo, importar e telas ----------
let urlMini = null;
async function atualizarRolo(f) {
  const b = $('#b-rolo'); try { const l = await listar(), n = l.length; $('#contador b').textContent = String(n).padStart(3, '0'); $('#contador').setAttribute('aria-label', n === 1 ? '1 foto no rolo' : `${n} fotos no rolo`); f ||= l.sort((a, c) => c.id - a.id).find(x => x.mini); if (!f?.mini) { b.innerHTML = ic('rolo', 26); return; } const u = URL.createObjectURL(f.mini), im = el('img', { src: u, alt: '' }); await im.decode().catch(() => {}); b.replaceChildren(im); if (urlMini) URL.revokeObjectURL(urlMini); urlMini = u; }
  catch (e) { console.warn('Mirante, rolo:', e); b.innerHTML = ic('rolo', 26); }
}
async function verRolo() { await Promise.race([filaRev, new Promise(o => setTimeout(o, 50))]); pausar(); abrirRolo(app); }
function verFoto(f) { pausar(); abrirFoto(app, f); }
export function escolherArquivo({ capture, cheia } = {}) { const i = el('input', { type: 'file', accept: 'image/*', multiple: !capture, style: 'display:none' }); if (capture) i.setAttribute('capture', 'environment'); i.onchange = () => { const l = [...i.files]; i.remove(); if (l.length) importar(l, { cheia: cheia || !!capture }); }; document.body.append(i); i.click(); }
app.escolherArquivo = escolherArquivo; app.samsung = samsung; app.daCamera = daCamera;
function samsung() { visor?.parar(); cam.fechar(); pausada = 'samsung'; escolherArquivo({ capture: true }); }
let buscando = false;
/** Traz da pasta da câmera as fotos novas. Sozinho só quando a pessoa foi lá a partir daqui; fora disso, pergunta uma vez. Devolve true se começou a revelar. */
async function daCamera({ toque = false, avisa = false } = {}) {
  if (buscando) return false; buscando = true; let r = null;
  try {
    const e = await estadoPasta(); if (e === 'sem' || e === 'denied' && !toque) return false; const vai = toque || foiLa();
    if (e !== 'granted' && !toque) { if (vai) aviso('Trazer as fotos da câmera?', { acao: ['Trazer', () => daCamera({ toque: true, avisa: true })], ms: 15000 }); return false; }
    r = await fotosNovas({ toque }); if (!r?.arqs.length) { if (avisa) aviso(r ? 'Nenhuma foto nova na câmera' : 'Sem permissão para ler a pasta'); return false; }
    if (!vai) { if (r.ultima !== pref.vista) { gravar({ vista: r.ultima }); const n = r.arqs.length; aviso(n > 1 ? `${n} fotos novas na câmera` : 'Uma foto nova na câmera', { acao: ['Trazer', () => daCamera({ toque: true, avisa: true })] }); } return false; }
    gravar({ ultima: r.ultima, fora: 0 });
  } catch (e) { console.warn('Mirante, pasta da câmera:', e); return false; } finally { buscando = false; }
  if ($('.folha-fundo')) await voltar(); if (!$('.tela')) { visor?.parar(); cam.fechar(); pausada = 'tela'; capa(el('p', {}, r.arqs.length > 1 ? 'Abrindo as fotos' : 'Abrindo a foto')); } importar(r.arqs, { cheia: true }); return true;
}
/** Fotos de fora: guarda, entende a cena e revela como se fosse do app. cheia: veio para ser a de 50 MP. */
export async function importar(arqs, { cheia = false } = {}) {
  carregarOlho(); let ult = null, n = 0, falhou = false; const t = Date.now();
  for (const [i, a] of arqs.slice(0, 20).entries()) {
    if (arqs.length > 1 || !olho.modelos.size) aviso(arqs.length > 1 ? `Revelando ${i + 1} de ${Math.min(arqs.length, 20)}` : 'Revelando', { ms: 60000 });
    try {
      const bitmap = await createImageBitmap(a), c = CORPO[pref.corpo] || CORPO.mirante, corpo = c.modo ? CORPO.mirante : c, deit = bitmap.width > bitmap.height * 1.05, k = Math.min(bitmap.width, bitmap.height) / Math.max(bitmap.width, bitmap.height);
      const f = { id: t + i, quando: a.lastModified || t, ow: bitmap.width, oh: bitmap.height, rot: 0, espelho: false, tanV: deit ? 0.641 * k : 0.641, tanH: deit ? 0.641 : 0.641 * k, giro: 0, queda: 0, corpo: corpo.id, razao: deit && corpo.razao < 1 ? 1 / corpo.razao : corpo.razao, lente: LENTE[pref.lente]?.uw ? 'auto' : pref.lente, escala: 1, forca: 1, filme: 'caju', filmes: [], fx: {}, fundo: 0, base: {}, data: !!corpo.data, vaza: corpo.vaza ? +(corpo.vaza * (0.4 + 0.6 * Math.random())).toFixed(2) : 0, semente: Math.random(), modo: 'importada', origem: 'galeria', n: 1, capta: {}, sens: null, q: { x: 0, y: 0, w: 1, h: 1 } };
      await guardar(f, a); await Promise.race([olho.modelos.size >= 4 ? null : new Promise(o => { const j = setInterval(() => { if (olho.pronto || olho.erro) { clearInterval(j); o(); } }, 200); }), new Promise(o => setTimeout(o, 45000))]);
      await acabar(f, bitmap, olho.modelos.size ? olho : null, { pref: { ...pref, corpo: corpo.id }, importada: true }); bitmap.close(); f.mini = await miniatura(f); await guardar(f); ult = f; n++;
    } catch (e) { console.warn('Mirante, importar:', e); const heic = /hei[cf]/i.test(a.type + a.name); aviso(heic ? 'Esta foto está em HEIC, que o Chrome não abre. Na câmera da Samsung, desligue as fotos de alta eficiência.' : `Não consegui abrir ${a.name || 'a foto'}. Use JPEG, PNG ou WebP.`, { ms: 7000 }); falhou = true; }
  }
  if (!falhou) $('#aviso').hidden = true; atualizarRolo(ult); const mp = ult ? Math.round(ult.ow * ult.oh / 1e6) : 0; if (ult) { if (n > 1) aviso(`${n} fotos reveladas`); else if (mp >= 40) aviso(`Foto de ${mp} MP, revelada inteira`); else if (cheia && ult.cena?.luz?.tipo !== 'noite') aviso(`Chegou com ${mp} MP. Para 50, toque em 12M na câmera da Samsung.`, { ms: 6000 }); if (!$('.tela') || n === 1) verFoto(ult); document.dispatchEvent(new CustomEvent('rolo')); } else if (pausada === 'samsung' || pausada === 'tela' && !$('.tela')) ligar();
}

// ---------- tela virada (só acontece no navegador, fora do app instalado) ----------
function telaDeitada() {
  const m = matchMedia('(orientation: landscape) and (max-height: 540px)'), d = $('#deitado'), f = () => { d.hidden = !m.matches; if (m.matches) d.replaceChildren(el('h2', {}, 'Deixe a tela em pé'), el('p', {}, 'O Mirante já sabe quando o celular está deitado e tira a foto na horizontal.'), el('button.principal', { onclick: async () => { try { await document.documentElement.requestFullscreen({ navigationUI: 'hide' }); await screen.orientation.lock('portrait'); } catch { aviso('Trave a rotação da tela nos atalhos do Android.'); } } }, 'Travar a tela em pé')); }; m.onchange = f; f();
}

// ---------- começo ----------
export const guia = new Guia(app);
montar(); firmar();
if ('serviceWorker' in navigator && !new URLSearchParams(location.search).has('semsw')) navigator.serviceWorker.register('sw.js').catch(e => console.warn('Mirante, sem modo offline:', e));
(async () => {
  let pode = 'prompt'; try { pode = (await navigator.permissions.query({ name: 'camera' })).state; } catch { /* sem consulta: pergunta */ }
  if (new URLSearchParams(location.search).has('recebida')) { history.replaceState(null, '', './'); try { const l = await coisa('recebidas'); await coisa('recebidas', null); if (l?.length) { capa(el('p', {}, 'Abrindo a foto')); pausada = 'tela'; await importar(l); if ($('.tela')) return; } } catch (e) { console.warn('Mirante, recebida:', e); } }
  if (foiLa() && await estadoPasta() !== 'sem' && !await daCamera()) { capa(el('h2', {}, 'Trazer as fotos da câmera?'), el('p', {}, 'O celular fechou o Mirante enquanto você fotografava.'), el('button.principal', { onclick: () => daCamera({ toque: true, avisa: true }) }, 'Trazer'), el('button.botao', { onclick: () => { gravar({ fora: 0 }); ligar(); } }, 'Ligar a câmera')); return; } if (pausada === 'tela') return;
  if (pref.visto && pode === 'granted') ligar(); else apresentar();
})();
