/*
 * Contas do Forja: força (1RM, recordes, progressão), recuperação muscular,
 * gerador de treino sem repetição e metas de dieta, peso e gordura.
 */
import { EX, EXERCICIOS, MUSCULOS, DIAS, PROGRAMAS } from './exercicios.js';

export const DIA = 864e5;
const pad = n => String(n).padStart(2, '0');
export const iso = (d = new Date()) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
export const deIso = s => { const [a, m, d] = s.split('-').map(Number); return new Date(a, m - 1, d, 12); };
export const somaDias = (s, n) => { const d = deIso(s); d.setDate(d.getDate() + n); return iso(d); };
export const numDia = s => Math.round(deIso(s).getTime() / DIA);
export const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
export const num = v => (v == null || v === '') ? NaN : parseFloat(String(v).replace(',', '.'));
export const fmtN = (n, d = 1) => Number.isFinite(n) ? n.toLocaleString('pt-BR', { maximumFractionDigits: d }) : '–';
const arred = (v, passo) => Math.round(Math.round(v / passo) * passo * 100) / 100;

/** Junta os exercícios criados pela pessoa à biblioteca. */
export function registrarCustom(lista = []) {
  for (const e of lista) {
    if (!EX[e.id]) EXERCICIOS.push(e);
    else Object.assign(EX[e.id], e);
    EX[e.id] = EXERCICIOS.find(x => x.id === e.id);
  }
}

// ---------------- força ----------------
/** 1RM estimado (Epley). Acima de 15 repetições a estimativa perde sentido, então limita. */
export const e1rm = (kg, reps) => (kg > 0 && reps > 0) ? (reps === 1 ? kg : kg * (1 + Math.min(reps, 15) / 30)) : 0;
export const validas = e => (e.series || []).filter(s => s.ok && s.tipo !== 'a' && num(s.reps) > 0);
export const volumeEx = e => validas(e).reduce((a, s) => a + (num(s.kg) || 0) * num(s.reps), 0);
export const volume = t => t.exs.reduce((a, e) => a + volumeEx(e), 0);
export const nSeries = t => t.exs.reduce((a, e) => a + validas(e).length, 0);

/** Por exercício: sessões (mais recente primeiro) com as séries válidas e os melhores números. */
export function indice(treinos) {
  const idx = {};
  for (const t of treinos) {
    for (const e of t.exs) {
      const ss = validas(e);
      if (!ss.length) continue;
      let melhor = null, best = 0, kgMax = 0, repsMax = 0, vol = 0;
      for (const s of ss) {
        const kg = num(s.kg) || 0, r = num(s.reps), v = e1rm(kg, r);
        vol += kg * r;
        repsMax = Math.max(repsMax, r);
        kgMax = Math.max(kgMax, kg);
        if (!melhor || v > best || (v === best && r > num(melhor.reps))) { best = v; melhor = s; }
      }
      (idx[e.exId] ||= []).push({ t: t.inicio, tid: t.id, ss, melhor, e1rm: best, kgMax, repsMax, vol });
    }
  }
  for (const k in idx) idx[k].sort((a, b) => b.t - a.t);
  return idx;
}

export function recordes(sessoes = []) {
  const r = { e1rm: 0, kg: 0, reps: 0, vol: 0, t: {} };
  for (const s of sessoes) {
    if (s.e1rm > r.e1rm) { r.e1rm = s.e1rm; r.t.e1rm = s.t; }
    if (s.kgMax > r.kg) { r.kg = s.kgMax; r.t.kg = s.t; }
    if (s.repsMax > r.reps) { r.reps = s.repsMax; r.t.reps = s.t; }
    if (s.vol > r.vol) { r.vol = s.vol; r.t.vol = s.t; }
  }
  return r;
}

/** A série bate algum recorde do histórico? (Na primeira vez no exercício não conta.) */
export function recordeDaSerie(ex, sessoes, kg, reps) {
  if (!sessoes?.length || !(reps > 0)) return null;
  const r = recordes(sessoes);
  if (ex.t || !(kg > 0)) return reps > r.reps ? (ex.t ? 'tempo' : 'reps') : null;
  if (kg > r.kg) return 'carga';
  if (e1rm(kg, reps) > r.e1rm + 0.05) return '1rm';
  return null;
}

/** Séries, faixa de repetições e descanso (s) conforme o objetivo. */
export function alvoPadrao(ex, objetivo = 'hipertrofia') {
  if (ex.t) return { series: 3, min: 30, max: 60, desc: 60 };
  const c = !!ex.c;
  switch (objetivo) {
    case 'forca': return c ? { series: 4, min: 4, max: 6, desc: 180 } : { series: 3, min: 8, max: 10, desc: 90 };
    case 'resistencia': return c ? { series: 3, min: 12, max: 15, desc: 60 } : { series: 3, min: 15, max: 20, desc: 45 };
    case 'emagrecer': return c ? { series: 3, min: 8, max: 12, desc: 90 } : { series: 3, min: 12, max: 15, desc: 60 };
    default: return c ? { series: 3, min: 6, max: 10, desc: 120 } : { series: 3, min: 10, max: 15, desc: 75 };
  }
}

/**
 * Progressão dupla: bateu o topo da faixa em todas as séries com a carga mais alta → sobe a carga;
 * senão mantém a carga e busca +1 repetição.
 */
export function sugestao(ex, sessoes, alvo) {
  if (!sessoes?.length) return null;
  const u = sessoes[0];
  const reps = u.ss.map(s => num(s.reps));
  if (ex.t) { const m = Math.max(...reps); return { kg: u.kgMax || 0, reps: m + 5, txt: `Tente ${m + 5} s (5 s a mais que da última vez)` }; }
  if (!u.kgMax) { const m = Math.max(...reps); return { kg: 0, reps: m + 1, txt: `Tente ${m + 1} repetições (1 a mais que da última vez)` }; }
  const top = u.kgMax;
  const nasTop = u.ss.filter(s => (num(s.kg) || 0) === top).map(s => num(s.reps));
  const minTop = Math.min(...nasTop);
  const passo = ex.inc || 2.5;
  if (minTop >= alvo.max) {
    const kg = arred(top + passo, passo);
    return { kg, reps: alvo.min, sobe: true, txt: `Você fez ${alvo.max} ou mais com ${fmtN(top, 2)} kg: suba para ${fmtN(kg, 2)} kg` };
  }
  if (minTop < alvo.min - 2) return { kg: top, reps: alvo.min, txt: `Mantenha ${fmtN(top, 2)} kg e busque ${alvo.min} repetições` };
  const r = clamp(minTop + 1, alvo.min, alvo.max);
  return { kg: top, reps: r, txt: `Mesma carga (${fmtN(top, 2)} kg), busque ${r} repetições` };
}

/** Aquecimento para chegar na carga de trabalho sem cansar. */
export function aquecimento(kg, ex, barra = 20) {
  if (!(kg > 0)) return [];
  const passo = ex.inc || 2.5, min = ex.eq === 'barra' ? barra : 0;
  const r = v => Math.max(min, arred(v, passo));
  const out = [];
  if (ex.eq === 'barra' && kg > barra * 1.5) out.push({ kg: barra, reps: 10 });
  for (const [p, reps] of [[0.45, 8], [0.65, 5], [0.85, 2]]) {
    const v = r(kg * p);
    if (v < kg && v > (out.at(-1)?.kg || 0)) out.push({ kg: v, reps });
  }
  return out;
}

/** Anilhas de cada lado da barra (guloso, do maior para o menor). */
export function anilhas(total, barra, disp) {
  let lado = (total - barra) / 2;
  if (!(lado >= 0)) return null;
  const out = [];
  for (const a of [...disp].sort((x, y) => y - x)) while (lado >= a - 1e-9) { out.push(a); lado -= a; }
  return { lado: out, sobra: Math.round(lado * 200) / 100 };
}

// ---------------- recuperação ----------------
const tau = m => MUSCULOS[m]?.g ? 30 : 22; // horas

/** % de recuperação de cada músculo (100 = descansado), pelo volume dos últimos 7 dias. */
export function recuperacao(treinos, agora = Date.now()) {
  const f = {};
  for (const m in MUSCULOS) f[m] = 0;
  for (const t of treinos) {
    const h = (agora - (t.fim || t.inicio)) / 36e5;
    if (h < 0 || h > 168) continue;
    for (const e of t.exs) {
      const ex = EX[e.exId];
      const n = ex ? validas(e).length : 0;
      if (!n) continue;
      for (const m of ex.m) if (m in f) f[m] += n * 9 * Math.exp(-h / tau(m));
      for (const m of ex.s) if (m in f) f[m] += n * 4 * Math.exp(-h / tau(m));
    }
  }
  const r = {};
  for (const m in f) r[m] = Math.round(100 - clamp(f[m], 0, 100));
  return r;
}

/** Séries por músculo nos últimos 7 dias (secundário conta meia série). */
export function seriesSemana(treinos, agora = Date.now()) {
  const out = {};
  for (const m in MUSCULOS) out[m] = 0;
  for (const t of treinos) {
    if (agora - t.inicio > 7 * DIA) continue;
    for (const e of t.exs) {
      const ex = EX[e.exId];
      const n = ex ? validas(e).length : 0;
      if (!n) continue;
      for (const m of ex.m) out[m] += n;
      for (const m of ex.s) out[m] += n / 2;
    }
  }
  return out;
}

// ---------------- gerador ----------------
/** Últimos treinos (até 3) em que o músculo foi o principal de algum exercício. */
function historicoMusculo(treinos, m) {
  const out = [];
  for (let i = treinos.length - 1; i >= 0 && out.length < 3; i--) {
    const exs = treinos[i].exs.filter(e => EX[e.exId]?.m.includes(m) && validas(e).length);
    if (exs.length) out.push({ ids: new Set(exs.map(e => e.exId)), fams: new Set(exs.map(e => EX[e.exId].pd)) });
  }
  return out;
}

export function inferirDia(t, dias) {
  const cont = {};
  for (const e of t.exs) {
    const ex = EX[e.exId], n = ex ? validas(e).length : 0;
    if (n) for (const m of ex.m) cont[m] = (cont[m] || 0) + n;
  }
  let best = null, bs = 0;
  for (const d of dias) {
    const s = DIAS[d].m.reduce((a, m, i) => a + (cont[m] || 0) * (i < 2 ? 1.5 : 1), 0);
    if (s > bs) { bs = s; best = d; }
  }
  return best;
}

const recDia = (d, rec) => {
  const mm = DIAS[d].m.slice(0, 3), w = m => MUSCULOS[m].g ? 2 : 1;
  return Math.round(mm.reduce((a, m) => a + (rec[m] ?? 100) * w(m), 0) / mm.reduce((a, m) => a + w(m), 0));
};

/** Qual dia do programa fazer hoje: o próximo da sequência, desde que os músculos estejam recuperados. */
export function sugerirDia(programa, treinos, rec) {
  const dias = (PROGRAMAS[programa] || PROGRAMAS.abc).dias;
  let ultimo = null;
  for (let i = treinos.length - 1; i >= 0 && !ultimo; i--) {
    const t = treinos[i];
    ultimo = (t.diaId && dias.includes(t.diaId)) ? t.diaId : inferirDia(t, dias);
  }
  const prox = dias[(dias.indexOf(ultimo) + 1) % dias.length];
  let best = null, bs = -1e9;
  for (const d of dias) {
    const r = recDia(d, rec);
    const s = r + (d === prox ? 15 : 0) - (d === ultimo && dias.length > 1 ? 40 : 0);
    if (s > bs) { bs = s; best = { id: d, rec: r }; }
  }
  return { ...best, ultimo, prox, recs: Object.fromEntries(dias.map(d => [d, recDia(d, rec)])) };
}

const DUR = { 30: 4, 45: 5, 60: 6, 75: 7, 90: 8 };

/** Candidatos de um músculo, do melhor para o pior, com o motivo da escolha. */
// parte do músculo (ombro) ou plano do movimento (costas) de cada família: evita dois iguais no mesmo dia
const REG = { 'face-pull': 'post', 'crucifixo-inv': 'post', 'elev-lateral': 'lat', 'remada-alta': 'lat', 'elev-frontal': 'ant', desenvolvimento: 'ant', puxada: 'vert', remada: 'horiz', 'remada-uni': 'horiz' };

export function candidatos({ m, k = 0, equip, fav, idx, hist, excluir = new Set(), fams = new Set(), regs = new Set(), dia = [], aleatorio = 0.8, agora = Date.now() }) {
  const out = [];
  for (const e of EXERCICIOS) {
    if (!e.m.includes(m) || excluir.has(e.id) || fams.has(e.pd)) continue;
    if (equip && !equip.includes(e.eq)) continue;
    let s = Math.random() * aleatorio;
    const motivo = [];
    const ses = idx[e.id];
    if (!ses) { s += 1.2; motivo.push('novo para você'); }
    else {
      const dias = (agora - ses[0].t) / DIA;
      s += Math.min(3, dias / 7);
      motivo.push(dias < 1.5 ? 'feito ontem' : `feito há ${Math.round(dias)} dias`);
    }
    const fixo = fav?.has(e.id);
    if (fixo) { s += 1.5; motivo.unshift('fixo'); }
    else if (hist[0]?.ids.has(e.id)) s -= 5;
    else if (hist[1]?.ids.has(e.id)) s -= 2;
    if (!fixo && hist[0]?.fams.has(e.pd)) s -= 1.5;
    if (k === 0 && MUSCULOS[m].g) s += e.c ? (e.eq === 'corpo' && equip?.some(q => q !== 'corpo') ? 1 : 2.5) : -1;
    else if (k > 0 && !e.c) s += MUSCULOS[m].g && k === 1 ? 0 : 0.8; // músculo grande: 2º exercício ainda pode ser composto
    if (e.m[0] !== m) s -= 0.6;
    const r = REG[e.pd];
    if (r && regs.has(m + r)) s -= 2;
    if (r && m === 'ombros') {
      if (dia.includes('peito')) s += r === 'lat' ? 0.8 : r === 'ant' ? -0.8 : 0; // supinos já pegam a parte da frente
      else if (dia.includes('dorsais') && r === 'post') s += 0.8;
    }
    out.push({ e, s, motivo });
  }
  return out.sort((a, b) => b.s - a.s);
}

/**
 * Monta o treino do dia: reparte os exercícios entre os músculos (menos para quem ainda não recuperou)
 * e escolhe os que você não fez nas últimas sessões daquele músculo, sem repetir a mesma família.
 */
export function gerar({ diaId, duracao = 60, objetivo = 'hipertrofia', equip, fav = new Set(), treinos = [], idx = {}, rec = {} }) {
  const dia = DIAS[diaId];
  const N = DUR[duracao] || clamp(Math.round(duracao / 11), 3, 9);
  const avisos = [];
  const ms = dia.m.map((m, i) => { const x = !!dia.x?.includes(m); return { m, i, x, w: ((MUSCULOS[m].g ? 2 : 1) + (i === 0 ? 1 : 0)) * (x ? 0.4 : 1), rec: rec[m] ?? 100, n: 0 }; });
  for (const x of ms) {
    if (x.rec < 60) {
      x.w *= x.rec < 35 ? 0.3 : 0.6;
      avisos.push(`${MUSCULOS[x.m].n} ainda está ${x.rec}% recuperado: coloquei menos volume nele.`);
    }
  }
  const tem = m => EXERCICIOS.some(e => e.m.includes(m) && (!equip || equip.includes(e.eq)));
  const ativos = ms.filter(x => tem(x.m));
  let resta = N;
  const principais = ativos.filter(x => !x.x).length;
  for (const x of [...ativos].sort((a, b) => b.w - a.w || a.i - b.i)) {
    if (resta <= 0) break;
    if (x.x || (x.w < 0.7 && resta < principais)) continue;
    x.n = 1; resta--;
  }
  const teto = x => x.x ? 1 : MUSCULOS[x.m].g ? 3 : 2;
  while (resta > 0) {
    let melhor = null, sc = -1;
    for (const x of ativos) {
      if ((!x.n && !x.x) || x.n >= teto(x)) continue;
      const s = x.w / (x.n + 1);
      if (s > sc) { sc = s; melhor = x; }
    }
    if (!melhor) break;
    melhor.n++; resta--;
  }

  const escolhidos = [], usados = new Set(), fams = new Set(), regs = new Set();
  let repetidos = 0;
  for (const x of ativos) {
    const hist = historicoMusculo(treinos, x.m);
    for (let k = 0; k < x.n; k++) {
      const c = candidatos({ m: x.m, k, equip, fav, idx, hist, excluir: usados, fams, regs, dia: dia.m })[0];
      if (!c) break;
      usados.add(c.e.id); fams.add(c.e.pd);
      if (REG[c.e.pd]) regs.add(x.m + REG[c.e.pd]);
      if (hist[0]?.ids.has(c.e.id)) repetidos++;
      escolhidos.push({ exId: c.e.id, m: x.m, k, motivo: c.motivo });
    }
  }
  const ordem = it => ((it.m === 'abdomen' || it.m === 'panturrilhas') ? 2 : EX[it.exId].c ? 0 : 1) * 100 + dia.m.indexOf(it.m) * 10 + it.k;
  escolhidos.sort((a, b) => ordem(a) - ordem(b));
  return {
    diaId, nome: dia.n, avisos, repetidos,
    exs: escolhidos.map(it => montarItem(it.exId, { objetivo, duracao, idx, m: it.m, motivo: it.motivo }))
  };
}

export function montarItem(exId, { objetivo, duracao = 60, idx = {}, m, motivo = [] }) {
  const ex = EX[exId];
  const alvo = alvoPadrao(ex, objetivo);
  if (ex.c && duracao >= 60 && objetivo !== 'resistencia' && objetivo !== 'emagrecer') alvo.series = 4;
  return { exId, m: m || ex.m[0], alvo, motivo, sug: sugestao(ex, idx[exId], alvo) };
}

// ---------------- dieta e corpo ----------------
export const idade = p => p?.nasc ? new Date().getFullYear() - p.nasc : 30;
export const FATOR = { sed: 1.2, leve: 1.375, mod: 1.55, alto: 1.725, atleta: 1.9 };

/** Metas do dia: Mifflin-St Jeor × atividade, ajustado ao objetivo (ou o gasto medido, se escolhido). */
export function metas(p = {}, peso, gastoMedido) {
  const kg = peso || p.peso || 75, h = p.altura || 175, a = idade(p);
  const tmb = 10 * kg + 6.25 * h - 5 * a + (p.sexo === 'f' ? -161 : 5);
  const formula = tmb * (FATOR[p.atividade] || 1.55);
  const gasto = (p.usarMedido && gastoMedido) ? gastoMedido : formula;
  const obj = p.objetivoPeso || 'manter';
  let kcal = Math.round(gasto * (1 + ({ perder: -0.2, manter: 0, ganhar: 0.1 }[obj] || 0)) / 10) * 10;
  let prot = Math.round(kg * ({ perder: 2.2, manter: 1.8, ganhar: 2.0 }[obj] || 1.8));
  let agua = Math.round(kg * 35 / 100) * 100;
  if (p.mKcal > 0) kcal = p.mKcal;
  if (p.mProt > 0) prot = p.mProt;
  if (p.mAgua > 0) agua = p.mAgua;
  const gord = Math.round(Math.min(Math.max(kg * 0.8, kcal * 0.25 / 9), kcal * 0.35 / 9));
  const carb = Math.max(0, Math.round((kcal - prot * 4 - gord * 9) / 4));
  return { tmb: Math.round(tmb), gasto: Math.round(gasto), formula: Math.round(formula), kcal, prot, carb, gord, agua };
}

export const totais = d => (d?.itens || []).reduce((a, i) => ({ k: a.k + (i.k || 0), p: a.p + (i.p || 0), c: a.c + (i.c || 0), f: a.f + (i.f || 0) }), { k: 0, p: 0, c: 0, f: 0 });

/** Pesagens com a tendência (média móvel exponencial de 10% ao dia: tira o vaivém de água). */
export function tendencia(dias) {
  const pts = Object.values(dias).filter(d => d.peso > 0).sort((a, b) => (a.id < b.id ? -1 : 1));
  const out = [];
  let t = null, ant = null;
  for (const d of pts) {
    const n = numDia(d.id);
    t = t == null ? d.peso : t + (1 - Math.pow(0.9, n - ant)) * (d.peso - t);
    ant = n;
    out.push({ id: d.id, n, kg: d.peso, t });
  }
  return out;
}

function inclinacao(pts, x, y) {
  const n = pts.length;
  if (n < 2) return null;
  const mx = pts.reduce((a, p) => a + x(p), 0) / n, my = pts.reduce((a, p) => a + y(p), 0) / n;
  let num_ = 0, den = 0;
  for (const p of pts) { num_ += (x(p) - mx) * (y(p) - my); den += (x(p) - mx) ** 2; }
  return den ? num_ / den : null;
}

/** kg por semana nas últimas 3 semanas. */
export function ritmo(tend) {
  if (tend.length < 3) return null;
  const fim = tend.at(-1).n, pts = tend.filter(p => p.n >= fim - 21);
  if (pts.length < 3 || pts.at(-1).n - pts[0].n < 7) return null;
  const s = inclinacao(pts, p => p.n, p => p.kg);
  return s == null ? null : s * 7;
}

/**
 * Gasto real estimado (como nos apps de dieta adaptativos): média do que você comeu
 * menos a energia da variação de peso (7700 kcal por kg), nas últimas 4 semanas.
 */
export function gastoMedido(dias, hoje = iso()) {
  const fim = numDia(hoje) - 1, ini = fim - 27;
  const noPeriodo = Object.values(dias).filter(d => { const n = numDia(d.id); return n >= ini && n <= fim; });
  const comidos = noPeriodo.filter(d => totais(d).k >= 800);
  const pesos = Object.values(dias).filter(d => d.peso > 0).map(d => ({ n: numDia(d.id), kg: d.peso })).filter(p => p.n >= ini && p.n <= fim + 1);
  const span = pesos.length ? Math.max(...pesos.map(p => p.n)) - Math.min(...pesos.map(p => p.n)) : 0;
  if (comidos.length < 14 || pesos.length < 6 || span < 14) {
    return { ok: false, faltamDias: Math.max(0, 14 - comidos.length), faltamPesos: Math.max(0, 6 - pesos.length) };
  }
  const media = comidos.reduce((a, d) => a + totais(d).k, 0) / comidos.length;
  const kgDia = inclinacao(pesos, p => p.n, p => p.kg);
  return { ok: true, gasto: Math.round((media - kgDia * 7700) / 10) * 10, media: Math.round(media), kgSemana: kgDia * 7, dias: comidos.length };
}

/** % de gordura pelo método da Marinha dos EUA (medidas em cm). */
export function gorduraMarinha(sexo, altura, cintura, pescoco, quadril) {
  if (!(altura > 0 && cintura > 0 && pescoco > 0)) return null;
  let v;
  if (sexo === 'f') {
    if (!(quadril > 0)) return null;
    v = 495 / (1.29579 - 0.35004 * Math.log10(cintura + quadril - pescoco) + 0.221 * Math.log10(altura)) - 450;
  } else {
    if (cintura <= pescoco) return null;
    v = 495 / (1.0324 - 0.19077 * Math.log10(cintura - pescoco) + 0.15456 * Math.log10(altura)) - 450;
  }
  return Number.isFinite(v) ? clamp(v, 3, 60) : null;
}

/** Semanas seguidas (até a atual) com pelo menos 2 treinos. */
export function sequencia(treinos, agora = new Date()) {
  const seg = d => { const x = new Date(d); x.setHours(0, 0, 0, 0); x.setDate(x.getDate() - ((x.getDay() + 6) % 7)); return x.getTime(); };
  const cont = {};
  for (const t of treinos) cont[seg(t.inicio)] = (cont[seg(t.inicio)] || 0) + 1;
  let s = seg(agora), n = 0;
  if ((cont[s] || 0) < 2) s -= 7 * DIA; // a semana atual ainda está em andamento
  while ((cont[s] || 0) >= 2) { n++; s = seg(s - 3 * DIA); }
  return n;
}

/** Peso e nutrientes de uma quantidade de um alimento. u: uma das medidas dele, ou g/ml. */
export function calcItem(a, q, u) {
  const g = q * ((a.u || []).find(x => x[0] === u)?.[1] || 1), f = g / 100;
  return { g, k: a.k * f, p: a.p * f, c: a.c * f, f: a.f * f };
}
