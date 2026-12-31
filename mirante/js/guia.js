/* Ajuda do fotógrafo: varre o lugar e marca os melhores ângulos, leva a pessoa de volta até eles, e fotografa quem está sozinho falando onde ficar. */
import { $, el, ic, folha, chave, escolha, entrar, voltar, aviso, bip } from './ui.js';
import { pref, gravar, vibra } from './pref.js';
import { volta, luzDourada } from './sensores.js';
import { GENTE } from './receitas.js';
import { IDEIAS } from './ideias.js';

const EM_VOLTA = new Set(['retrato', 'corpo', 'grupo', 'pet', 'comida', 'detalhe', 'objeto', 'veiculo']); // aqui quem anda é o fotógrafo
const MOTIVO = { angulo: 'Melhor altura e inclinação', quadro: 'Composição mais forte', luz: 'Luz mais bonita', fundo: 'Fundo mais limpo', momento: 'Mais firme e nítida' };
const hora = d => d.toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' });

export function abrirAjuda(app) {
  const v = app.visor?.visao, t = v && !v.cena.fraca ? v.cena.tipo : null, liga = app.cam.aberta, g = app.guia;
  const op = (i, n, f, faz) => el('button.opcao', { disabled: !liga, onclick: async () => { await voltar(); faz(); } }, el('span.des', { html: ic(i, 40) }), el('span', {}, el('b', {}, n), el('small', {}, f))), luz = el('div.luz-hoje');
  const mostraLuz = () => { const l = pref.lugar, h = luzDourada(new Date(), l?.lat, l?.lon), agora = new Date(), dentro = h.find(([a, b]) => agora >= a && agora <= b), prox = h.find(([a]) => a > agora); luz.replaceChildren(el('span', { html: ic('sol', 32) }), el('span', {}, el('b', {}, dentro ? `Luz dourada agora, até ${hora(dentro[1])}` : prox ? `Próxima luz dourada: ${hora(prox[0])} a ${hora(prox[1])}` : 'A luz dourada de hoje já passou'), l ? '' : el('button.elo', { style: 'padding:0;display:block', onclick: () => navigator.geolocation?.getCurrentPosition(p => { gravar({ lugar: { lat: +p.coords.latitude.toFixed(1), lon: +p.coords.longitude.toFixed(1) } }); app.visor?.sol(); mostraLuz(); }, () => aviso('Sem a localização, a hora é aproximada.'), { maximumAge: 864e5, timeout: 15000 }) }, 'Acertar pela localização'))); };
  mostraLuz(); folha('Ajuda do fotógrafo', [el('div.opcoes', {}, op('angulo', 'Achar o melhor ângulo', t && EM_VOLTA.has(t) ? 'Ande em volta do assunto. Eu marco os três melhores pontos.' : 'Gire devagar. Eu marco os três melhores pontos.', () => g.varrer()), op('pessoa', 'Me fotografe', 'Apoie o celular. Eu falo onde ficar e disparo três vezes.', () => g.sozinho())),
    chave('Disparar na hora certa', 'Dispara sozinho quando a nota passa de 80 e a mão está firme.', pref.dispara, x => gravar({ dispara: x })), el('h3', {}, 'Cronômetro'), escolha('Cronômetro', [[0, 'Sem'], [3, '3 segundos'], [10, '10 segundos']], pref.relogio, x => gravar({ relogio: x })),
    el('h3', {}, t ? `Ideias para ${v.cena.nome.toLowerCase()}` : 'Ideias para começar'), el('ul.ideias', {}, (IDEIAS[t] || IDEIAS.objeto).map(x => el('li', {}, x))), el('h3', {}, 'Luz de hoje'), luz], { alta: true });
}

export class Guia {
  constructor(app) { this.app = app; app.guia = this; this.ativo = false; }
  painel(...f) { this.no.replaceChildren(...f); }
  abrir(fase) { this.ativo = true; this.fase = fase; this.no = el('section.guia', { 'aria-live': 'polite' }); $('#camera').append(this.no); const h = $('#dica').offsetHeight + $('#pecas').offsetHeight + $('.controles').offsetHeight; this.no.style.minHeight = h + 'px'; entrar(() => this.sair()); }
  sair() { this.ativo = false; this.fase = null; this.no?.remove(); clearInterval(this.tique); const v = this.app.visor; if (v) { v.fantasma = null; v.semAlvo = false; v.guardaMini = false; } try { speechSynthesis.cancel(); } catch { /* sem voz */ } }
  ver(v) { if (this.fase === 'varrer') this.anotar(v); else if (this.fase === 'sozinho') this.guiar(v); }

  // ---------- varrer o lugar ----------
  varrer() {
    const a = this.app, v = a.visor; this.abrir('varrer'); this.celulas = new Map(); this.t0 = performance.now(); this.yaw0 = null; this.giro = 0; this.ultYaw = null; v.guardaMini = true; v.semAlvo = true; const anda = this.anda = EM_VOLTA.has(v.visao?.cena?.tipo) && !v.visao.cena.fraca;
    this.mapa = el('canvas.mapa'); this.frase = el('p', {}, 'Vá devagar, uns 10 segundos por volta.'); this.painel(el('h2', {}, anda ? 'Ande em volta, sempre apontando para o assunto' : 'Gire devagar, sem sair do lugar'), this.frase, this.mapa, el('div.linha-botoes', {}, el('button.botao', { onclick: () => voltar() }, 'Cancelar'), el('button.principal', { onclick: () => this.escolher() }, 'Terminar')));
  }
  anotar(v) {
    const s = this.app.sens, t = performance.now(), tem = s.temYaw && v.yaw != null; if (tem) { if (this.yaw0 == null) this.yaw0 = this.ultYaw = v.yaw; this.giro += volta(v.yaw - this.ultYaw); this.ultYaw = v.yaw; }
    const x = tem ? this.giro : (t - this.t0) / 1000 * 12, k = Math.round(x / 5) + ':' + Math.round((v.pitch || 0) / 10), nota = v.bruta ?? v.nota, c = this.celulas.get(k); if (!v.cena.fraca && (!c || nota > c.nota)) this.celulas.set(k, { x, yaw: v.yaw, pitch: v.pitch, nota, partes: v.partes, cena: v.cena, img: nota > 45 ? this.app.visor.retrato(200) : c?.img }); this.x = x;
    if (tem && s.giro > 55) this.frase.textContent = 'Mais devagar, para eu conseguir ver.'; else if (t - this.t0 > 3000) this.frase.textContent = `${this.celulas.size} ângulos vistos. Tente também mais alto e mais baixo.`; this.pintarMapa(); if (t - this.t0 > 45000 || (Math.abs(this.giro) > 345 && !this.anda)) this.escolher();
  }
  pintarMapa() {
    const c = this.mapa, d = Math.min(2, devicePixelRatio || 1), W = c.width = c.clientWidth * d, H = c.height = c.clientHeight * d, g = c.getContext('2d'), P = [...this.celulas.values()], xs = P.map(p => p.x).concat(this.x || 0), a = Math.min(...xs) - 12, b = Math.max(...xs) + 12, lar = Math.max(100, b - a), i0 = (a + b - lar) / 2, X = x => (x - i0) / lar * W;
    for (const p of P.sort((p, q) => p.nota - q.nota)) { const n = Math.max(0, Math.min(1, (p.nota - 35) / 50)), w = Math.max(3, 5 / lar * W + 1); g.fillStyle = n > 0.85 ? '#e3b75b' : n > 0.55 ? '#cda8de' : n > 0.25 ? '#7f6c96' : '#4b3b5e'; const h = H * (0.25 + 0.75 * n); g.fillRect(X(p.x) - w / 2, H - h, w, h); }
    g.fillStyle = '#f4ecdd'; g.fillRect(X(this.x || 0) - d, 0, 2 * d, H);
  }
  /** Os três melhores pontos, longe um do outro. */
  escolher() {
    const P = [...this.celulas.values()].filter(p => p.img).sort((a, b) => b.nota - a.nota), L = []; for (const p of P) { if (L.length < 3 && L.every(q => Math.abs(q.x - p.x) > 14 || Math.abs(q.pitch - p.pitch) > 16)) L.push(p); }
    if (!L.length) { this.painel(el('h2', {}, 'Ainda não achei um bom ângulo'), el('p', {}, 'Gire mais, mude a altura ou procure mais luz.'), el('div.linha-botoes', {}, el('button.botao', { onclick: () => voltar() }, 'Fechar'), el('button.principal', { onclick: async () => { await voltar(); this.varrer(); } }, 'Tentar de novo'))); this.fase = 'fim'; return; }
    const todos = [...this.celulas.values()], med = {}; for (const k in MOTIVO) { const n = todos.map(p => p.partes[k]).filter(x => x != null); med[k] = n.reduce((a, b) => a + b, 0) / (n.length || 1); }
    this.fase = 'lista'; this.app.visor.guardaMini = false; vibra(20); this.painel(el('h2', {}, L.length > 1 ? `Os ${L.length} melhores ângulos` : 'O melhor ângulo'), el('p', {}, 'Toque em um e eu levo você até lá.'), el('div.lugares', {}, L.map(p => { const k = Object.keys(MOTIVO).filter(k => p.partes[k] != null).sort((a, b) => (p.partes[b] - med[b]) - (p.partes[a] - med[a]))[0]; return el('button', { onclick: () => this.levar(p) }, p.img, el('b', {}, `Nota ${p.nota}`), el('small', {}, p.cena.luz.dourada ? 'Luz dourada' : MOTIVO[k])); })), el('div.linha-botoes', {}, el('button.botao', { onclick: () => voltar() }, 'Fechar'), el('button.botao', { onclick: async () => { await voltar(); this.varrer(); } }, 'Varrer de novo')));
  }
  /** Leva de volta: seta, graus que faltam e a imagem do lugar por cima do visor. */
  levar(p) {
    const s = this.app.sens, v = this.app.visor; this.fase = 'levar'; v.fantasma = p.img; const seta = el('span'), t = el('h2'), q = el('p'); let ult = '', chegou = 0; this.painel(el('div', { style: 'display:grid;grid-template-columns:56px 1fr;gap:12px;align-items:center;min-height:96px' }, seta, el('div', {}, t, q)), el('button.botao.cheio', { onclick: () => voltar() }, 'Parar'));
    const poe = (i, a, b) => { if (ult === i + a) return; ult = i + a; seta.innerHTML = ic(i, 52); seta.style.color = 'var(--ouro)'; t.textContent = a; q.textContent = b; }; clearInterval(this.tique); this.tique = setInterval(async () => {
      if (!s.temYaw || p.yaw == null) { poe('angulo', 'Procure esta vista', 'Encaixe a cena na imagem apagada do visor.'); return; } const dy = volta(p.yaw - s.yaw), dp = p.pitch - s.pitch, g = Math.abs(Math.round(dy / 5) * 5);
      if (Math.abs(dy) < 5 && Math.abs(dp) < 6) { if (++chegou > 3) { clearInterval(this.tique); vibra([20, 60, 20]); await voltar(); this.app.dizer('certo', 'Chegou. É este o ângulo', 'Ajuste pelo círculo e dispare.'); } return; } chegou = 0;
      if (Math.abs(dy) >= 5) { const dir = dy > 0; if (this.anda) poe(dir ? 'esq' : 'dir', `Ande em volta para a ${dir ? 'esquerda' : 'direita'}`, `Faltam uns ${g} graus. Continue apontando para o assunto.`); else poe(dir ? 'dir' : 'esq', `Vire para a ${dir ? 'direita' : 'esquerda'}`, `Faltam ${g} graus.`); } else poe(dp > 0 ? 'cima' : 'baixo', dp > 0 ? 'Aponte mais para cima' : 'Aponte mais para baixo', 'Quase lá.');
    }, 120);
  }

  // ---------- me fotografe ----------
  falar(t, forca) {
    const a = performance.now(); if (!forca && (this.falando || (t === this.ultFala && a - this.tFala < 6000) || a - this.tFala < 2600)) return false; this.ultFala = t; this.tFala = a; if (this.texto) this.texto.textContent = t;
    try { const u = new SpeechSynthesisUtterance(t), vz = speechSynthesis.getVoices().find(x => /pt.BR/i.test(x.lang)); if (vz) u.voice = vz; u.lang = 'pt-BR'; u.volume = 1; this.falando = true; const fim = () => { this.falando = false; }; u.onend = u.onerror = fim; clearTimeout(this.tFim); this.tFim = setTimeout(fim, 5000); if (forca) speechSynthesis.cancel(); speechSynthesis.speak(u); } catch { bip(660, 0.15, 0.3); } return true;
  }
  sozinho() { this.abrir('sozinho'); this.feitas = 0; this.bom = 0; this.tFala = -1e9; this.falando = false; this.semGente = 0; this.disse = {}; this.texto = el('h2', {}, 'Apoie o celular na altura do peito e vá para a frente dele'); this.painel(this.texto, el('p', {}, 'Aumente o volume: eu falo onde ficar. Disparo três fotos.'), el('div.linha-botoes', {}, el('button.botao', { onclick: () => voltar() }, 'Parar'))); this.falar('Apoie o celular e vá para a frente dele. Eu digo onde ficar.', true); this.tInicio = performance.now(); }
  /** Uma instrução por vez, do ponto de vista de quem está sendo fotografado. */
  async guiar(v) {
    const t = performance.now(); if (this.clicando || t - this.tInicio < 4500) return; let o = ordem(v, this.app.cam.frontal); if (o === 'luz' && this.disse.luz) o = 'ok'; if (o !== 'ok') { this.bom = 0; if (this.falar(FALAS[o]) && o === 'luz') this.disse.luz = true; return; }
    this.bom ||= t; if (t - this.bom < 900 || this.falando) return; this.clicando = true; const viva = () => this.fase === 'sozinho';
    try { this.falar(this.feitas ? POSES[(this.feitas - 1) % POSES.length] : 'Perfeito. Fique aí e olhe para a lente.', true); await dorme(2300); for (const n of ['Três', 'Dois', 'Um']) { if (!viva()) return; this.falar(n, true); if (pref.som) bip(n === 'Um' ? 1320 : 880); await dorme(850); } if (!viva()) return; const r = await this.app.disparar({ direto: true }); if (r) this.feitas++; if (this.feitas >= 3) { this.falar('Pronto, três fotos. Pode vir ver.', true); await dorme(2600); if (viva()) await voltar(); aviso('Três fotos no rolo'); } }
    finally { this.clicando = false; this.bom = 0; }
  }
}
const dorme = ms => new Promise(o => setTimeout(o, ms));
const POSES = ['Boa. Agora vire um pouco de lado e olhe para longe.', 'Mais uma. Dê um passo e sorria.'];
const FALAS = { ninguem: 'Ainda não vejo você. Fique na frente do celular.', direita: 'Um passo para a sua direita.', esquerda: 'Um passo para a sua esquerda.', tras: 'Um passo para trás.', perto: 'Chegue mais perto, dois passos.', luz: 'A luz está atrás de você. Se der, troque de lado com o celular.', cabeca: 'Sua cabeça está cortada. Um passo para trás.' };
/** O que pedir para a pessoa. De frente para a câmera traseira, a direita dela é a esquerda da foto; no espelho da câmera da frente, é o contrário. */
export function ordem(v, frontal) {
  const b = v.sujeito?.box; if (!GENTE.has(v.cena.tipo) || !b || v.cena.fraca) return 'ninguem'; const r = v.rostos[0], cx = b.x + b.w / 2, topo = r ? r.box.y - r.box.h * 0.35 : b.y;
  if (topo < 0.005 && b.h > 0.6) return 'cabeca'; if (b.h > 0.97 && b.y < 0.02) return 'tras'; if (cx < 0.24) return frontal ? 'direita' : 'esquerda'; if (cx > 0.76) return frontal ? 'esquerda' : 'direita'; if (b.h < 0.3) return 'perto'; if (v.cena.luz.tipo === 'contraluz' && !v.cena.luz.dourada) return 'luz'; return 'ok';
}
