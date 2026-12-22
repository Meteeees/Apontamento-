/*
 * O contador de foco, sem tela: começar, pausar e quanto tempo já correu. Quem desenha e avisa é o telas-foco.js; a voz usa as mesmas funções.
 *
 * R.foco = { id (vira o id da sessão), desde, modo, mat, tipo, bloco, alvo (min), feitos (ms de foco já fechados), seg: { ini, acum }, pausado, fase, ciclos, avisou,
 *   ap: aparelho em que a pessoa mexeu por último, apos: id do contador anterior }
 * O tempo sai da hora do relógio, então continua certo com o app fechado, com a tela apagada ou visto de outro aparelho.
 * Só o aparelho "ap" toca e grava as trocas de fase. Os outros calculam a mesma coisa e mostram; se o "ap" não der sinal
 * (tela apagada, app fechado), toca o que estiver aberto.
 */
import { R, salvarFoco, salvarCfg } from './rotina-estado.js';
import * as K from './rotina-calc.js';
import { iso } from './calc.js';
import { uid } from './estado.js';
import { agora } from './sincronia.js';

export const naFase = (f, t = agora()) => f.seg.acum + (f.pausado ? 0 : Math.max(0, t - f.seg.ini));
/** O contador como ele está agora: passa as fases do pomodoro que já terminaram. */
export function focoAgora(f, t = agora()) {
  if (!f || f.pausado || f.modo !== 'pomo') return f;
  let x = f, fim = f.seg.ini + R.cfg.foco * 6e4 - f.seg.acum;
  if (f.fase === 'foco') { if (t < fim) return f; x = { ...f, feitos: f.feitos + R.cfg.foco * 6e4, ciclos: (f.ciclos || 0) + 1, fase: 'pausa', seg: { ini: fim, acum: 0 } }; }
  fim = x.seg.ini + R.cfg.pausa * 6e4 - x.seg.acum;
  return t < fim ? x : { ...x, fase: 'foco', pausado: true, seg: { ini: fim, acum: 0 } };
}
export const tempoFoco = (f, t = agora()) => { const x = focoAgora(f, t); return x.feitos + (x.fase === 'foco' ? naFase(x, t) : 0); };

export async function comecarFoco({ mat, tipo, bloco, alvo, modo, lembra = true }) {
  const t = agora();
  await salvarFoco({ id: 's-' + uid(), apos: R.focoFim, desde: t, modo, mat: mat || null, tipo, bloco: bloco || null, alvo: alvo || 0, feitos: 0, seg: { ini: t, acum: 0 }, pausado: false, fase: 'foco', ciclos: 0 });
  if (lembra && R.cfg.modoFoco !== modo) await salvarCfg({ modoFoco: modo });
}
/** Pausa, ou continua se já estava pausado. */
export async function pausarFoco() {
  const x = focoAgora(R.foco), t = agora();
  await salvarFoco(x.pausado ? { ...x, seg: { ...x.seg, ini: t }, pausado: false } : { ...x, seg: { ini: t, acum: naFase(x, t) }, pausado: true });
}

/** Bloco de estudo de agora (ou o próximo do dia) para já vir escolhido. id: um que a pessoa pediu. */
export function blocoDeEstudo(id = null) {
  const hj = iso(), bs = K.blocosDoDia(hj).filter(b => b.cat === 'estudo' && !K.blocoFeito(b, hj));
  return K.blocosDoDia(hj).find(b => b.id === id) || bs.find(b => K.fase(b, hj) === 'agora') || bs.find(b => K.fase(b, hj) === 'solto') || bs.find(b => K.fase(b, hj) === 'vem' && b.ini - K.agoraMin() <= 90) || null;
}
