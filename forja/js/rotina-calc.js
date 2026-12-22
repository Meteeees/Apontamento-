/*
 * Contas da Rotina: o que acontece em cada dia, hábitos, corrente (perdoa uma falha),
 * força do hábito, estudo por matéria e sono.
 */
import { S } from './estado.js';
import { R, lembrar, diaR, matDe, CATS } from './rotina-estado.js';
import { iso, deIso, somaDias, numDia, clamp } from './calc.js';

export const dow = data => deIso(data).getDay();
export const agoraMin = (d = new Date()) => d.getHours() * 60 + d.getMinutes();
export const segunda = data => somaDias(data, -((dow(data) + 6) % 7));
export const semanaDe = data => { const s = segunda(data); return Array.from({ length: 7 }, (_, i) => somaDias(s, i)); };

// ---------- horas ----------
/** 1015 → "16h55"; 480 → "8h" */
export const hm = m => { m = ((Math.round(m) % 1440) + 1440) % 1440; const r = m % 60; return `${Math.floor(m / 60)}h${r ? String(r).padStart(2, '0') : ''}`; };
/** Minutos ↔ valor de <input type="time"> */
export const hmInput = m => { m = ((Math.round(m) % 1440) + 1440) % 1440; return `${String(Math.floor(m / 60)).padStart(2, '0')}:${String(m % 60).padStart(2, '0')}`; };
export const deHm = s => { const p = /^(\d{1,2}):(\d{2})/.exec(s || ''); return p ? +p[1] * 60 + +p[2] : null; };
/** 90 → "1h30"; 30 → "30 min" */
export const durTxt = m => { m = Math.max(0, Math.round(m)); const h = Math.floor(m / 60), r = m % 60; return h ? `${h}h${r ? String(r).padStart(2, '0') : ''}` : `${r} min`; };

// ---------- blocos ----------
export const modoDe = data => diaR(data).modo || R.cfg.modoSemana?.[dow(data)] || 'normal';

/** Blocos que acontecem na data, em ordem de horário (os sem horário vêm primeiro). */
export function blocosDoDia(data, modo = modoDe(data)) {
  return lembrar(`b|${data}|${modo}`, () => {
    const d = dow(data), out = [];
    for (const b of R.blocos) {
      if (data < b.de || (b.ate && data > b.ate)) continue;
      if (b.dias?.length ? !b.dias.includes(d) : data !== b.de) continue;
      if (b.modos ? !b.modos.includes(modo) : modo === 'folga' && ['estudo', 'treino', 'trabalho'].includes(b.cat)) continue;
      const ex = b.exc?.[data];
      if (ex === 0) continue;
      out.push(ex ? { ...b, ...ex, mudou: true } : b);
    }
    return out.sort((x, y) => (x.ini ?? -1) - (y.ini ?? -1) || x.dur - y.dur);
  });
}

export const repete = b => !!b.dias?.length;
/** Trabalho e sono só ocupam o horário: não pedem ✓ (a não ser que estejam ligados a um hábito). */
export const passivo = b => !b.hab && (b.cat === 'trabalho' || b.cat === 'sono');

export const materiaDoBloco = b => b.cat !== 'estudo' ? null : b.mat === 'fraca' ? (matFraca()?.id || null) : (matDe(b.mat) ? b.mat : null);
export const corBloco = b => b.cor || matDe(materiaDoBloco(b))?.cor || CATS[b.cat]?.cor || CATS.outro.cor;
export const iconeBloco = b => b.ic || matDe(materiaDoBloco(b))?.ic || CATS[b.cat]?.ic || 'bandeira';

export function blocoFeito(b, data) {
  const h = b.hab && R.habitos.find(x => x.id === b.hab);
  if (h && h.auto !== 'estudo') return feitoHab(h, data);
  return !!diaR(data).b?.[b.id];
}

/** Situação do bloco agora: passou, agora ou vem. */
export function fase(b, data, min = agoraMin(), hoje = iso()) {
  if (data !== hoje) return data < hoje ? 'passou' : 'vem';
  if (b.ini == null) return 'solto';
  if (min >= b.ini + Math.max(b.dur, 1)) return 'passou';
  return min >= b.ini ? 'agora' : 'vem';
}

/** Pares que se sobrepõem no dia (para avisar). */
export function conflitos(bs) {
  const x = bs.filter(b => b.ini != null && b.dur > 0), out = new Set();
  for (let i = 0; i < x.length; i++) for (let j = i + 1; j < x.length && x[j].ini < x[i].ini + x[i].dur; j++) { out.add(x[i].id); out.add(x[j].id); }
  return out;
}

// ---------- estudo ----------
const sessoesPorDia = () => lembrar('sess', () => { const o = {}; for (const s of R.sessoes) (o[s.data] ||= []).push(s); return o; });
export const sessoesDe = data => sessoesPorDia()[data] || [];

/**
 * Estudo do dia. "min" é o tempo de verdade (cronômetro; bloco marcado sem cronômetro vale o tempo dele).
 * "credito" é quanto do plano foi cumprido: bloco marcado conta inteiro, mesmo com pausas.
 */
export function estudoDia(data) {
  return lembrar(`e|${data}`, () => {
    const bs = blocosDoDia(data).filter(b => b.cat === 'estudo'), ss = sessoesDe(data);
    const o = { plano: 0, min: 0, credito: 0, q: 0, c: 0, porMat: {}, planoMat: {}, sessoes: ss.length };
    const soma = (alvo, m, v) => { alvo[m || 'mista'] = (alvo[m || 'mista'] || 0) + v; };
    const noBloco = {};
    for (const s of ss) {
      o.min += s.min; o.q += s.q || 0; o.c += s.c || 0;
      soma(o.porMat, matDe(s.mat) ? s.mat : null, s.min);
      if (bs.some(b => b.id === s.bloco)) noBloco[s.bloco] = (noBloco[s.bloco] || 0) + s.min; else o.credito += s.min;
    }
    for (const b of bs) {
      const m = materiaDoBloco(b), feito = blocoFeito(b, data), ms = noBloco[b.id] || 0;
      o.plano += b.dur; soma(o.planoMat, m, b.dur);
      if (feito && !ms) { o.min += b.dur; soma(o.porMat, m, b.dur); }
      o.credito += feito ? Math.max(b.dur, ms) : ms; // o que passou do bloco compensa os outros
    }
    return o;
  });
}

/** Acertos e tempo por matéria nos últimos n dias. */
export function desempenho(n = 60) {
  return lembrar(`d|${n}`, () => {
    const ini = somaDias(iso(), -n), o = {};
    for (const m of R.materias) o[m.id] = { min: 0, q: 0, c: 0 };
    for (const s of R.sessoes) if (s.data >= ini && o[s.mat]) { o[s.mat].min += s.min; o[s.mat].q += s.q || 0; o[s.mat].c += s.c || 0; }
    for (const k in o) o[k].pct = o[k].q ? o[k].c / o[k].q : null;
    return o;
  });
}

/** Matéria mais fraca: mais erro, com o peso dela na prova (precisa de pelo menos 10 questões em duas matérias). */
export function matFraca() {
  return lembrar('fraca', () => {
    const d = desempenho(), xs = R.materias.filter(m => d[m.id].q >= 10), falta = m => (1 - d[m.id].pct) * (m.peso || 1);
    return xs.length >= 2 ? xs.reduce((a, m) => falta(m) > falta(a) ? m : a) : null;
  });
}

// ---------- sono ----------
export const horasSono = data => { const s = diaR(data).sono; return s && s.d != null && s.a != null ? ((s.a - s.d + 1440) % 1440) / 60 : null; };
export function sonoMedia(n = 7, ate = iso()) {
  const v = [];
  for (let i = 0; i < n; i++) { const h = horasSono(somaDias(ate, -i)); if (h != null) v.push(h); }
  return v.length ? v.reduce((a, b) => a + b, 0) / v.length : null;
}
/** Bloco que sai primeiro quando o sono cai: o marcado com "corte" ou o último estudo do dia (se houver dois). */
export function blocoParaCortar(data) {
  const bs = blocosDoDia(data).filter(b => b.cat === 'estudo' && b.ini != null && !blocoFeito(b, data) && fase(b, data) === 'vem');
  const todos = blocosDoDia(data).filter(b => b.cat === 'estudo');
  return bs.findLast(b => b.corte) || (todos.length > 1 ? bs.at(-1) : null) || null;
}

// ---------- hábitos ----------
export const treinosDe = data => lembrar('treinos', () => { const o = {}; for (const t of S.treinos) (o[iso(new Date(t.inicio))] ||= []).push(t); return o; })[data] || [];

/** Valor do hábito no dia: o que foi marcado ou o que o próprio app já sabe (treino, estudo, água, peso, sono, revisão). */
export function valorHab(h, data) {
  const man = diaR(data).h?.[h.id];
  if (man < 0) return man;
  let a = 0;
  if (h.auto === 'treino') a = treinosDe(data).length ? 1 : 0;
  else if (h.auto === 'estudo') a = estudoDia(data).credito;
  else if (h.auto === 'agua') a = S.dias[data]?.agua || 0;
  else if (h.auto === 'peso') a = S.dias[data]?.peso ? 1 : 0;
  else if (h.auto === 'sono') a = horasSono(data) || 0;
  else if (h.auto === 'revisao') a = R.revisoes[segunda(data)]?.em ? 1 : 0;
  else if (h.auto === 'redacao') a = sessoesDe(data).some(s => s.tipo === 'redacao') ? 1 : 0;
  else if (h.auto === 'questoes') a = sessoesDe(data)[0]?.tipo === 'questoes' ? 1 : 0;
  return Math.max(man || 0, a);
}

const seguePlano = h => h.auto === 'estudo' && !(h.meta > 0);
export function metaHab(h, data, modo = modoDe(data)) {
  if (modo === 'pauleira' && h.min > 0) return h.min;
  if (seguePlano(h)) return estudoDia(data).plano || h.min || 30;
  return h.meta > 0 ? h.meta : 1;
}

export function agendado(h, data, modo = modoDe(data)) {
  if (h.arq || data < h.de || (h.ate && data > h.ate) || modo === 'folga') return false;
  if (h.freq.tipo === 'dias' && !h.freq.dias.includes(dow(data))) return false;
  if (h.modos && !h.modos.includes(modo)) return false;
  if (seguePlano(h) && !estudoDia(data).plano) return false;
  return true;
}

export function fracHab(h, data) {
  const v = valorHab(h, data);
  return v > 0 ? clamp(v / metaHab(h, data), 0, 1) : 0;
}
/** No estudo pelo plano, 80% do tempo já vale o dia (as pausas entram na conta do bloco). */
export const feitoHab = (h, data) => fracHab(h, data) >= (seguePlano(h) && modoDe(data) !== 'pauleira' ? 0.8 : 1);

/** Hábito "n vezes a cada p dias": situação do período que contém a data. */
export function periodoHab(h, data) {
  const { n, p, ref } = h.freq;
  const base = p === 7 ? segunda(h.de) : (ref || h.de);
  const k = Math.floor((numDia(data) - numDia(base)) / p), ini = somaDias(base, k * p), fim = somaDias(ini, p - 1);
  let feitos = 0, antes = 0;
  for (let d = ini; d <= fim; d = somaDias(d, 1)) if (d >= h.de && feitoHab(h, d)) { feitos++; if (d < data) antes++; }
  return { k, n, p, ini, fim, feitos, faltam: Math.max(0, n - antes), restam: numDia(fim) - numDia(data) + 1 };
}

export function statusHab(h, data) {
  return lembrar(`h|${h.id}|${data}`, () => {
    const v = valorHab(h, data), pulo = !!diaR(data).p?.[h.id], ag = !pulo && agendado(h, data);
    const per = h.freq.tipo === 'periodo' && ag ? periodoHab(h, data) : null;
    return {
      v, meta: metaHab(h, data), frac: fracHab(h, data), feito: feitoHab(h, data), falhou: v < 0, pulo, ag, per,
      // "x vezes por semana" só vira obrigação quando os dias que restam são a conta certa
      obrig: ag && (!per || (per.faltam > 0 && per.faltam >= per.restam))
    };
  });
}

/** Hábitos que aparecem no dia, com a situação de cada um. */
export const habitosDoDia = data => lembrar(`hd|${data}`, () => R.habitos.filter(h => !h.arq).map(h => ({ h, s: statusHab(h, data) })).filter(x => x.s.ag || x.s.feito || x.s.pulo));

// ---------- o X do dia ----------
/**
 * O dia ganha X quando todos os hábitos essenciais dele foram feitos (sem essenciais, valem todos).
 * Estados: x, falha, aberto (hoje, ainda dá), folga, livre (nada pedido), fora (antes de começar) e futuro.
 */
export function avaliarDia(data) {
  return lembrar(`a|${data}`, () => {
    const hj = iso(), modo = modoDe(data), itens = habitosDoDia(data);
    const contam = itens.filter(x => x.s.obrig || x.s.feito);
    let pct = contam.length ? contam.reduce((a, x) => a + (x.s.feito ? 1 : x.s.frac), 0) / contam.length : 0;
    let base = itens.filter(x => x.h.ess && x.s.obrig).map(x => x.s.feito);
    // um essencial "x vezes por semana" feito no dia também conta
    if (!base.length) base = contam.filter(x => !itens.some(y => y.h.ess) || x.h.ess).map(x => x.s.feito);
    if (!R.habitos.some(h => !h.arq)) {
      const bs = blocosDoDia(data).filter(b => !passivo(b));
      base = bs.map(b => blocoFeito(b, data));
      pct = base.length ? base.filter(Boolean).length / base.length : 0;
    }
    const x = base.length > 0 && base.every(Boolean);
    const estado = data > hj ? 'futuro' : !R.cfg.inicio || data < R.cfg.inicio ? 'fora' : x ? 'x' : modo === 'folga' ? 'folga' : !base.length ? 'livre' : data === hj ? 'aberto' : 'falha';
    return { modo, pct, x, estado, feitos: contam.filter(i => i.s.feito).length, total: contam.length };
  });
}

/** Percorre os estados do mais novo para o mais velho e conta a corrente, perdoando "tol" falhas seguidas. */
function contarCorrente(estados, tol) {
  let n = 0, seguidas = 0, perdoadas = 0;
  for (const e of estados) {
    if (e === 'x') { n++; perdoadas += seguidas; seguidas = 0; }
    else if (e === 'falha' && ++seguidas > tol) break;
  }
  return { n, perdoadas };
}
function maiorCorrente(estados, tol) {
  let melhor = 0, n = 0, seguidas = 0;
  for (const e of estados) {
    if (e === 'x') { n++; seguidas = 0; melhor = Math.max(melhor, n); }
    else if (e === 'falha' && ++seguidas > tol) n = 0;
  }
  return melhor;
}
/** A última vez que contava foi falha e hoje ainda está aberto: não dá para falhar a segunda. */
const emRisco = estados => estados[0] === 'aberto' && estados.slice(1).find(e => e === 'x' || e === 'falha') === 'falha';

export function correnteDias() {
  return lembrar('corr', () => {
    const est = [];
    if (R.cfg.inicio) for (let d = iso(); d >= R.cfg.inicio && est.length < 1500; d = somaDias(d, -1)) est.push(avaliarDia(d).estado);
    const c = contarCorrente(est, R.cfg.tolerancia);
    return { ...c, melhor: maiorCorrente(est, R.cfg.tolerancia), risco: c.n > 0 && emRisco(est), total: est.filter(e => e === 'x').length };
  });
}

function estadosHab(h) {
  const hj = iso(), out = [];
  if (h.freq.tipo === 'periodo') {
    const { k } = periodoHab(h, hj), p = h.freq.p;
    for (let i = 0; i <= k && i < 520; i++) {
      const per = periodoHab(h, somaDias(hj, -i * p));
      const folga = i > 0 && !Array.from({ length: p }, (_, j) => somaDias(per.ini, j)).some(d => d >= h.de && agendado(h, d));
      out.push(per.feitos >= per.n ? 'x' : i === 0 ? 'aberto' : folga ? 'livre' : 'falha');
    }
    return out;
  }
  for (let d = hj; d >= h.de && out.length < 1500; d = somaDias(d, -1)) {
    const s = statusHab(h, d);
    out.push(s.feito ? 'x' : !s.ag ? 'livre' : d === hj && !s.falhou ? 'aberto' : 'falha');
  }
  return out;
}

export function correnteHab(h) {
  return lembrar(`ch|${h.id}`, () => {
    const est = estadosHab(h), t = R.cfg.tolerancia;
    const conta = est.filter(e => e === 'x' || e === 'falha').slice(0, h.freq.tipo === 'periodo' ? 12 : 30);
    const un = h.freq.tipo !== 'periodo' ? ['dia', 'dias'] : h.freq.p === 7 ? ['semana', 'semanas'] : ['vez', 'vezes'];
    const c = contarCorrente(est, t);
    return { ...c, melhor: maiorCorrente(est, t), risco: c.n > 0 && emRisco(est), un, taxa: conta.length ? conta.filter(e => e === 'x').length / conta.length : null, total: est.filter(e => e === 'x').length };
  });
}

/**
 * Força do hábito (0 a 1), como no Loop Habit Tracker: média que dá mais peso ao que é recente.
 * Sobe a cada vez feita e cai pouco em uma falha isolada.
 */
export function forcaHab(h) {
  return lembrar(`f|${h.id}`, () => {
    const per = h.freq.tipo === 'periodo';
    const f = per ? h.freq.n / h.freq.p : h.freq.dias.length / 7;
    const m = Math.pow(0.5, 1 / (13 * Math.sqrt(Math.max(f, 0.02))));
    const vals = [];
    if (per) {
      const hj = iso(), { k } = periodoHab(h, hj);
      for (let i = Math.min(k, 260); i >= 0; i--) { const p = periodoHab(h, somaDias(hj, -i * h.freq.p)); if (i || p.feitos >= p.n) vals.push(Math.min(1, p.feitos / p.n)); }
      return vals.reduce((s, v) => s * m ** h.freq.n + v * (1 - m ** h.freq.n), 0);
    }
    for (let d = h.de, n = 0; d <= iso() && n < 1500; d = somaDias(d, 1), n++) {
      const s = statusHab(h, d);
      if (s.feito || (s.ag && (d < iso() || s.falhou))) vals.push(s.feito ? 1 : s.frac);
    }
    return vals.reduce((s, v) => s * m + v * (1 - m), 0);
  });
}

/** Resumo de uma semana (segunda a domingo) para a revisão. */
export function resumoSemana(seg) {
  return lembrar(`s|${seg}`, () => {
    const hj = iso(), dias = Array.from({ length: 7 }, (_, i) => somaDias(seg, i));
    const o = { dias, plano: 0, planoAteHoje: 0, min: 0, q: 0, c: 0, porMat: {}, planoMat: {}, x: 0, valem: 0, treinos: 0, sono: null };
    const sonos = [];
    for (const d of dias) {
      const e = estudoDia(d), a = avaliarDia(d);
      o.plano += e.plano; if (d <= hj) o.planoAteHoje += e.plano;
      o.min += e.min; o.q += e.q; o.c += e.c;
      for (const k in e.porMat) o.porMat[k] = (o.porMat[k] || 0) + e.porMat[k];
      for (const k in e.planoMat) o.planoMat[k] = (o.planoMat[k] || 0) + e.planoMat[k];
      if (a.estado === 'x') o.x++;
      if (['x', 'falha', 'aberto'].includes(a.estado)) o.valem++;
      o.treinos += treinosDe(d).length ? 1 : 0;
      const s = horasSono(d); if (s != null) sonos.push(s);
    }
    if (sonos.length) o.sono = sonos.reduce((a, b) => a + b, 0) / sonos.length;
    o.habitos = R.habitos.filter(h => !h.arq).map(h => {
      if (h.freq.tipo === 'periodo' && h.freq.p === 7) { const p = periodoHab(h, seg < h.de ? h.de : seg); return { h, feitos: seg > hj ? 0 : p.feitos, total: p.n }; }
      const ds = dias.filter(d => d <= hj && (statusHab(h, d).ag || statusHab(h, d).feito));
      return { h, feitos: ds.filter(d => statusHab(h, d).feito).length, total: h.freq.tipo === 'periodo' ? 0 : ds.length };
    }).filter(x => x.total > 0);
    return o;
  });
}

// ---------- tarefas ----------
/** Pendências que aparecem na data: atrasadas e do dia; em hoje, também as sem data. Feitas hoje ficam no fim. */
export function tarefasDoDia(data) {
  const hj = iso();
  return R.tarefas.filter(t => {
    if (t.feita) return iso(new Date(t.feita)) === data;
    return t.data ? (t.data === data || (data === hj && t.data < hj)) : data === hj;
  }).sort((a, b) => !!a.feita - !!b.feita || (a.data || '9') .localeCompare(b.data || '9') || a.criada - b.criada);
}

export const DIAS_NOME = ['domingo', 'segunda', 'terça', 'quarta', 'quinta', 'sexta', 'sábado'];
export const DIAS_CURTO = ['dom', 'seg', 'ter', 'qua', 'qui', 'sex', 'sáb'];
/** [1,2,3,4,5] → "seg a sex"; [0,6] → "sáb e dom" */
export function diasTxt(dias) {
  if (!dias?.length) return '';
  if (dias.length === 7) return 'todo dia';
  const o = [...dias].sort((a, b) => (a + 6) % 7 - (b + 6) % 7), pos = o.map(d => (d + 6) % 7);
  if (o.length > 2 && pos.every((p, i) => !i || p === pos[i - 1] + 1)) return `${DIAS_CURTO[o[0]]} a ${DIAS_CURTO[o.at(-1)]}`;
  const dom = [...dias].sort((a, b) => a - b);
  if (dom.length > 2 && dom.every((d, i) => !i || d === dom[i - 1] + 1)) return `${DIAS_CURTO[dom[0]]} a ${DIAS_CURTO[dom.at(-1)]}`;
  const n = o.map(d => DIAS_CURTO[d]);
  return n.length > 1 ? `${n.slice(0, -1).join(', ')} e ${n.at(-1)}` : n[0];
}
export const freqTxt = h => h.freq.tipo === 'dias' ? diasTxt(h.freq.dias) : h.freq.p === 7 ? `${h.freq.n}x por semana` : h.freq.n === 1 ? `a cada ${h.freq.p} dias` : `${h.freq.n}x a cada ${h.freq.p} dias`;
