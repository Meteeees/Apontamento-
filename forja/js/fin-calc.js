/*
 * Contas de Finanças. Valores em centavos.
 * Contas fixas e parcelas são regras (f_fixos): a ocorrência do mês só vira lançamento quando é paga.
 */
import { F, lembrarF, catDe, contaDe, ehCartao } from './fin-estado.js';
import { iso, deIso, somaDias } from './calc.js';

const pad = n => String(n).padStart(2, '0');
export const MESES = ['janeiro', 'fevereiro', 'março', 'abril', 'maio', 'junho', 'julho', 'agosto', 'setembro', 'outubro', 'novembro', 'dezembro'];
export const ymDe = data => data.slice(0, 7);
export const ymHoje = () => ymDe(iso());
export const somaMes = (ym, n) => { const [a, m] = ym.split('-').map(Number), t = a * 12 + m - 1 + n; return `${Math.floor(t / 12)}-${pad(t % 12 + 1)}`; };
export const difMes = (de, ate) => { const [a, m] = de.split('-').map(Number), [b, n] = ate.split('-').map(Number); return (b - a) * 12 + n - m; };
export const ultimoDia = ym => { const [a, m] = ym.split('-').map(Number); return new Date(a, m, 0).getDate(); };
export const mesTxt = (ym, { curto, ano } = {}) => { const [a, m] = ym.split('-').map(Number), n = curto ? MESES[m - 1].slice(0, 3) : MESES[m - 1]; return ano || a !== new Date().getFullYear() ? `${n}${curto ? '/' + String(a).slice(2) : ' de ' + a}` : n; };

// ---------- dinheiro ----------
const nf = new Intl.NumberFormat('pt-BR', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
const nf0 = new Intl.NumberFormat('pt-BR', { maximumFractionDigits: 0 });
/** 123456 → "R$ 1.234,56" (respeita o olho fechado) */
export const reais = (v, { sinal, forcar, redondo } = {}) => {
  if (F.cfg.oculto && !forcar) return 'R$ ••••';
  const a = Math.abs(v || 0) / 100, s = v < 0 ? '−' : sinal && v > 0 ? '+' : '';
  return `${s}R$\u00a0${(redondo ? nf0 : nf).format(a)}`;
};
export const reaisCurto = v => F.cfg.oculto ? '••' : Math.abs(v) >= 1e6 ? `${(v / 1e5).toLocaleString('pt-BR', { maximumFractionDigits: 1 })} mil` : nf0.format(Math.round(v / 100));
/** Texto digitado → centavos. Aceita "12,50", "1.234,56", "12.5" e "1500". */
export function centavos(s) {
  s = String(s ?? '').replace(/[^\d.,-]/g, '');
  if (!s) return 0;
  const v = s.lastIndexOf(','), p = s.lastIndexOf('.');
  if (v >= 0) s = s.replace(/\./g, '').replace(',', '.');
  else if (p >= 0 && s.length - p - 1 === 3) s = s.replace(/\./g, '');
  return Math.round((parseFloat(s) || 0) * 100);
}

// ---------- dia útil ----------
function pascoa(a) {
  const g = a % 19, c = Math.floor(a / 100), h = (c - Math.floor(c / 4) - Math.floor((8 * c + 13) / 25) + 19 * g + 15) % 30;
  const i = h - Math.floor(h / 28) * (1 - Math.floor(29 / (h + 1)) * Math.floor((21 - g) / 11)), j = (a + Math.floor(a / 4) + i + 2 - c + Math.floor(c / 4)) % 7;
  const l = i - j, m = 3 + Math.floor((l + 40) / 44), d = l + 28 - 31 * Math.floor(m / 4);
  return `${a}-${pad(m)}-${pad(d)}`;
}
/** Feriados nacionais do ano (Consciência Negra desde 2024). */
export const feriados = a => new Set([...['01-01', '04-21', '05-01', '09-07', '10-12', '11-02', '11-15', '11-20', '12-25'].map(d => `${a}-${d}`), somaDias(pascoa(a), -2)]);
/** Data do n-ésimo dia útil do mês (segunda a sexta, sem feriado nacional). */
export function diaUtil(ym, n) {
  const fer = feriados(+ym.slice(0, 4)), ult = ultimoDia(ym);
  let ok = null;
  for (let d = 1, k = 0; d <= ult; d++) {
    const s = `${ym}-${pad(d)}`, w = deIso(s).getDay();
    if (w === 0 || w === 6 || fer.has(s)) continue;
    ok = s;
    if (++k >= n) break;
  }
  return ok;
}

// ---------- contas fixas e parcelas ----------
export const dataDoFixo = (fx, ym) => fx.du ? diaUtil(ym, fx.du) : `${ym}-${pad(Math.min(fx.dia || 31, ultimoDia(ym)))}`;
/** Valor da conta no mês: o último reajuste que já valia ou o valor original. */
export const valorNoMes = (fx, ym) => fx.vs?.findLast(h => h.de <= ym)?.v ?? fx.v;
/** A conta fixa acontece no mês? Devolve valor, data e a parcela; null se não acontece. */
export function ocorrencia(fx, ym) {
  if (ym < fx.de || (fx.ate && ym > fx.ate)) return null;
  let k = difMes(fx.de, ym);
  if (fx.freq === 'ano') { if (k % 12) return null; k /= 12; }
  if (fx.n && k >= fx.n) return null;
  const e = fx.exc?.[ym];
  if (e === 0) return null;
  return { v: e?.v ?? valorNoMes(fx, ym), data: dataDoFixo(fx, ym), parc: fx.n ? { k: k + 1, n: fx.n, faltam: fx.n - k } : null };
}
/** Último mês de uma conta com número de parcelas (ou com data de fim). */
export const fimDoFixo = fx => fx.n ? somaMes(fx.de, (fx.n - 1) * (fx.freq === 'ano' ? 12 : 1)) : fx.ate || null;

/**
 * Tudo do mês em uma lista só: lançamentos de verdade e o que ainda é previsão das contas fixas.
 * No cartão a compra já conta como gasto na data dela (o que se paga depois é a fatura).
 */
export function itensDoMes(ym) {
  return lembrarF(`m|${ym}`, () => {
    const out = [], usados = new Set();
    for (const l of F.lancs) {
      if ((l.ym || ymDe(l.data)) !== ym) continue;
      if (l.fixo) usados.add(l.fixo);
      out.push({ ...l, chave: l.id, lanc: l, ok: l.ok !== false });
    }
    for (const fx of F.fixos) {
      if (usados.has(fx.id)) continue;
      const o = ocorrencia(fx, ym);
      if (o) out.push({ chave: `${fx.id}@${ym}`, t: fx.t, v: o.v, data: o.data, d: fx.d, cat: fx.cat, conta: fx.conta, para: fx.para, fx, ym, parc: o.parc, semDia: !fx.dia && !fx.du, ok: ehCartao(fx.conta), previsto: !ehCartao(fx.conta) || o.data > iso() });
    }
    return out.sort((a, b) => a.data < b.data ? 1 : a.data > b.data ? -1 : (b.criado || 0) - (a.criado || 0));
  });
}
export function itensEntre(de, ate) {
  const out = [];
  // o mês de um lançamento pode ser diferente do da data (conta de um mês paga no outro)
  for (let m = somaMes(ymDe(de), -1); m <= somaMes(ymDe(ate), 1); m = somaMes(m, 1)) for (const i of itensDoMes(m)) if (i.data >= de && i.data <= ate) out.push(i);
  return out;
}

/** Receitas, gastos e o que sobra no mês, separando o que já aconteceu do que falta. */
export function resumoMes(ym) {
  return lembrarF(`r|${ym}`, () => {
    const o = { rec: 0, recPrev: 0, gas: 0, gasPrev: 0, gua: 0, guaPrev: 0, fixas: 0, avulsos: 0 };
    for (const i of itensDoMes(ym)) {
      if (i.t === 'r') o[i.ok ? 'rec' : 'recPrev'] += i.v;
      if (i.t === 'd') { o[i.ok ? 'gas' : 'gasPrev'] += i.v; if (i.fx || i.fixo) o.fixas += i.v; else o.avulsos += i.v; }
      if (i.t === 'g') o[i.ok ? 'gua' : 'guaPrev'] += i.v;
      if (i.t === 'u') o.gua -= i.v;
    }
    o.entra = o.rec + o.recPrev; o.sai = o.gas + o.gasPrev; o.guarda = o.gua + o.guaPrev;
    o.sobra = o.entra - o.sai - o.guarda;
    const hj = iso(), ult = ultimoDia(ym);
    o.dias = ym === ymDe(hj) ? ult - +hj.slice(8) + 1 : ym > ymDe(hj) ? ult : 0;
    o.porDia = o.dias && o.sobra > 0 ? Math.floor(o.sobra / o.dias) : 0;
    return o;
  });
}

/** Contas fixas do mês com a situação de cada uma: paga, atrasada, vence hoje ou a vencer. */
export function contasDoMes(ym) {
  const hj = iso();
  return itensDoMes(ym).filter(i => (i.fx || i.fixo) && !ehCartao(i.conta)).map(i => {
    const fx = i.fx || F.fixos.find(f => f.id === i.fixo) || null;
    const st = i.ok ? 'paga' : i.semDia ? (ym < ymDe(hj) ? 'atrasada' : 'aberta') : i.data < hj ? 'atrasada' : i.data === hj ? 'hoje' : 'aberta';
    return { ...i, fx, st };
  }).sort((a, b) => (a.t === 'r' ? 0 : 1) - (b.t === 'r' ? 0 : 1) || (a.semDia ? 1 : 0) - (b.semDia ? 1 : 0) || a.data.localeCompare(b.data));
}
/** Contas de meses passados que ficaram sem pagar (olha até 6 meses para trás). */
export function atrasadas() {
  const out = [], m0 = ymHoje();
  for (let k = 6; k >= 1; k--) out.push(...contasDoMes(somaMes(m0, -k)).filter(i => i.st === 'atrasada' && i.t !== 'g'));
  return out;
}

// ---------- saldos ----------
export function saldoConta(id) {
  return lembrarF(`s|${id}`, () => {
    let v = contaDe(id)?.ini || 0;
    for (const l of F.lancs) {
      if (l.ok === false) continue;
      if (l.conta === id) v += l.t === 'r' || l.t === 'u' ? l.v : -l.v;
      if (l.t === 'x' && l.para === id) v += l.v;
    }
    return v;
  });
}
export const contasSaldo = () => F.contas.filter(c => c.tipo !== 'cartao' && !c.arq);
export const saldoTotal = () => contasSaldo().reduce((a, c) => a + saldoConta(c.id), 0);
/** O saldo só faz sentido depois que a pessoa informou quanto tem. */
export const saldoInformado = () => contasSaldo().some(c => !c.semSaldo);

// ---------- cartão ----------
/** Fatura que vence no mês: compras do fechamento anterior até a véspera deste fechamento. */
export function fatura(cartao, ym) {
  return lembrarF(`fat|${cartao.id}|${ym}`, () => {
    const dia = (m, d) => `${m}-${pad(Math.min(d, ultimoDia(m)))}`;
    const mFecha = cartao.vence > cartao.fecha ? ym : somaMes(ym, -1);
    const fecha = dia(mFecha, cartao.fecha), ini = dia(somaMes(mFecha, -1), cartao.fecha), fim = somaDias(fecha, -1), vence = dia(ym, cartao.vence);
    const itens = itensEntre(ini, fim).filter(i => i.conta === cartao.id && (i.t === 'd' || i.t === 'r'));
    const total = itens.reduce((a, i) => a + (i.t === 'd' ? i.v : -i.v), 0);
    const pago = F.lancs.filter(l => l.t === 'x' && l.para === cartao.id && l.fat === ym && l.ok !== false).reduce((a, l) => a + l.v, 0);
    const hj = iso(), falta = Math.max(0, total - pago);
    const st = total > 0 && !falta ? 'paga' : hj < fecha ? 'aberta' : hj > vence && falta ? 'atrasada' : 'fechada';
    return { ym, ini, fim, fecha, vence, itens, total, pago, falta, st };
  });
}
/** Mês de vencimento da fatura que está recebendo compras agora. */
export function faturaAtual(cartao, data = iso()) {
  let ym = ymDe(data);
  while (fatura(cartao, ym).fim < data) ym = somaMes(ym, 1);
  return ym;
}
/** Fatura que interessa agora: a que já fechou e ainda não foi paga, ou a que está aberta. */
export function faturaDaVez(cartao) {
  const atual = faturaAtual(cartao);
  for (let k = 3; k >= 1; k--) if (fatura(cartao, somaMes(atual, -k)).falta > 0) return somaMes(atual, -k);
  return atual;
}
/** Faturas com algo a pagar que vencem até a data (inclui as atrasadas dos últimos 3 meses). */
export function faturasAPagar(ate) {
  const out = [];
  for (const c of F.contas.filter(x => x.tipo === 'cartao' && !x.arq)) for (let k = -3; k <= 1; k++) {
    const f = fatura(c, somaMes(ymDe(ate), k));
    if (f.falta > 0 && f.vence <= ate) out.push({ ...f, cartao: c });
  }
  return out.sort((a, b) => a.vence.localeCompare(b.vence));
}
export const usadoNoCartao = c => {
  // tudo o que foi comprado e ainda não foi pago, incluindo parcelas futuras
  const atual = faturaAtual(c); let v = 0;
  for (let k = -3; k <= 12; k++) v += fatura(c, somaMes(atual, k)).falta;
  return v;
};

/** Quanto deve ter na conta no fim do mês se tudo que está previsto acontecer. */
export function saldoPrevisto(ym = ymHoje()) {
  const r = resumoMes(ym), doCartao = itensDoMes(ym).filter(i => !i.ok && i.t === 'd' && ehCartao(i.conta)).reduce((a, i) => a + i.v, 0);
  const atras = atrasadas().reduce((a, i) => a + (i.t === 'r' ? i.v : -i.v), 0);
  const fats = faturasAPagar(`${ym}-${ultimoDia(ym)}`).reduce((a, f) => a + f.falta, 0);
  return saldoTotal() + r.recPrev - (r.gasPrev - doCartao) - r.guaPrev + atras - fats;
}

// ---------- análise ----------
export function porCategoria(ym, t = 'd') {
  return lembrarF(`c|${ym}|${t}`, () => {
    const o = {};
    for (const i of itensDoMes(ym)) if (i.t === t) (o[i.cat || 'outros'] ||= { v: 0, n: 0, feito: 0 }), o[i.cat || 'outros'].v += i.v, o[i.cat || 'outros'].n++, o[i.cat || 'outros'].feito += i.ok ? i.v : 0;
    return Object.entries(o).map(([id, x]) => ({ id, cat: catDe(id) || catDe('outros') || { n: 'Outros', ic: 'pontos', cor: '#737b8a' }, ...x })).sort((a, b) => b.v - a.v);
  });
}
/** Gasto acumulado dia a dia (só o que já foi gasto). */
export function acumulado(ym) {
  const ult = ultimoDia(ym), v = Array(ult).fill(0);
  for (const i of itensDoMes(ym)) if (i.t === 'd' && i.ok && i.data <= iso()) v[Math.min(ult, ymDe(i.data) === ym ? +i.data.slice(8) : i.data > ym ? ult : 1) - 1] += i.v;
  let s = 0;
  return v.map(x => (s += x));
}
/** Média dos gastos que não são conta fixa nos últimos meses completos com lançamentos (até 3). */
export function mediaAvulsos() {
  return lembrarF('media', () => {
    const v = [];
    for (let k = 1; k <= 3; k++) { const r = resumoMes(somaMes(ymHoje(), -k)); if (r.avulsos > 0) v.push(r.avulsos); }
    return v.length ? Math.round(v.reduce((a, b) => a + b, 0) / v.length) : 0;
  });
}

/** Próximos meses só com o que é fixo (mais a média do dia a dia e os cenários ligados). */
export function previsao(de, n, { cenarios = [], media = 0 } = {}) {
  return Array.from({ length: n }, (_, k) => {
    const ym = somaMes(de, k), o = { ym, entra: 0, fixas: 0, guarda: 0, cen: 0, media: ym > ymHoje() ? media : 0, itens: [] };
    for (const fx of F.fixos) {
      const x = ocorrencia(fx, ym);
      if (!x) continue;
      o.itens.push({ fx, v: x.v, parc: x.parc });
      if (fx.t === 'r') o.entra += x.v; else if (fx.t === 'g') o.guarda += x.v; else o.fixas += x.v;
    }
    for (const c of cenarios) if (ym >= c.de && (!c.ate || ym <= c.ate)) o.cen += c.t === 'r' ? -c.v : c.v;
    o.base = o.entra - o.fixas - o.guarda - o.media;
    o.sobra = o.base - o.cen;
    return o;
  });
}

// ---------- metas ----------
export function infoMeta(m) {
  return lembrarF(`meta|${m.id}`, () => {
    let v = m.ini || 0;
    for (const l of F.lancs) if (l.para === m.id && l.ok !== false) v += l.t === 'g' ? l.v : l.t === 'u' ? -l.v : 0;
    const falta = m.alvo ? Math.max(0, m.alvo - v) : null, regra = F.fixos.filter(f => f.t === 'g' && f.para === m.id);
    const o = { saldo: v, falta, pct: m.alvo ? Math.min(1, v / m.alvo) : null, regra: regra[0] || null, mensal: regra.reduce((a, f) => a + valorNoMes(f, ymHoje()), 0), chega: null, precisa: null };
    if (falta > 0 && o.mensal) {
      // simula mês a mês porque o depósito pode começar depois
      let s = falta, ym = ymHoje();
      for (let k = 0; k < 600 && s > 0; k++, ym = somaMes(ym, 1)) for (const f of regra) { const x = ocorrencia(f, ym); if (x && !F.lancs.some(l => l.fixo === f.id && l.ym === ym)) { s -= x.v; if (s <= 0) o.chega = ym; } }
    }
    if (falta > 0 && m.prazo) o.precisa = Math.ceil(falta / Math.max(1, difMes(ymHoje(), m.prazo) + 1));
    return o;
  });
}
export const totalGuardado = () => F.metas.filter(m => !m.arq).reduce((a, m) => a + infoMeta(m).saldo, 0);

// ---------- limites ----------
export function limites(ym) {
  const g = Object.fromEntries(porCategoria(ym).map(x => [x.id, x.v]));
  const hj = iso(), dias = ym === ymDe(hj) ? ultimoDia(ym) - +hj.slice(8) + 1 : 0;
  return F.cats.filter(c => c.t === 'd' && c.lim > 0 && !c.arq).map(c => {
    const v = g[c.id] || 0, resta = c.lim - v;
    return { cat: c, v, lim: c.lim, resta, pct: v / c.lim, porDia: dias && resta > 0 ? Math.floor(resta / dias) : 0 };
  }).sort((a, b) => b.pct - a.pct);
}
/** Quanto do mês já passou (0 a 1): serve para dizer se o gasto está adiantado. */
export const ritmoMes = ym => { const hj = iso(); return ym < ymDe(hj) ? 1 : ym > ymDe(hj) ? 0 : +hj.slice(8) / ultimoDia(ym); };

// ---------- lançar mais rápido ----------
const norm = s => String(s || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().trim();
const PISTAS = [
  ['mercado', 'mercadinho supermercado atacad atacarejo feira hortifruti acougue mercado'], ['comer', 'ifood lanche lanchonete pizza almoc janta jantar jantei restaurante padaria cafe hamburg acai marmita sorvete salgado coxinha espetinho comida alimentacao refeic pastel garrafa'],
  ['transporte', 'uber 99 onibus passagem gasolina combustivel posto estacionamento moto taxi etanol pedagio oficina pneu'], ['contas', 'luz energia agua internet celular recarga gas telefone'], ['casa', 'aluguel condominio movel faxina conserto'],
  ['saude', 'farmacia remedio medico dentista exame consulta'], ['esporte', 'academia whey creatina suplemento jiu jiu-jitsu quimono kimono luta natacao futebol'], ['estudos', 'curso livro apostila inscricao concurso xerox papelaria caneta faculdade'],
  ['lazer', 'cinema jogo bar cerveja festa show praia viagem balada ingresso'], ['presentes', 'presente presentes'], ['compras', 'roupa tenis camisa calca sapato shopee amazon shein livre celular notebook'], ['assinaturas', 'netflix spotify prime disney hbo max youtube icloud google one chatgpt claude'],
  ['pets', 'racao veterinario petshop'], ['salario', 'salario pagamento adiantamento'], ['horaextra', 'hora extra horas'], ['bicos', 'bico freela diaria servico']
];
/** Sugere a categoria pelo que a pessoa já lançou com o mesmo nome ou por palavras conhecidas. */
export function adivinharCat(txt, t = 'd') {
  const n = norm(txt);
  if (n.length < 2) return null;
  const antes = F.lancs.filter(l => l.t === t && l.cat && norm(l.d) === n).at(-1);
  if (antes) return antes.cat;
  const ps = n.split(/\s+/);
  for (const [cat, w] of PISTAS) if (catDe(cat)?.t === t && w.split(' ').some(k => ps.some(p => p === k || (k.length > 4 && p.startsWith(k))))) return cat;
  return null;
}
/** Lançamentos que se repetem, para repetir com um toque. */
export function frequentes(t = 'd', max = 6) {
  const ini = somaDias(iso(), -120), o = {};
  for (const l of F.lancs) {
    if (l.t !== t || l.fixo || l.data < ini || !l.d) continue;
    const k = norm(l.d) + '|' + (l.cat || '');
    if (!o[k]) o[k] = { n: 0 };
    o[k].n++;
    if (!o[k].l || l.data >= o[k].l.data) o[k].l = l;
  }
  return Object.values(o).filter(x => x.n >= 2).sort((a, b) => b.n - a.n).slice(0, max).map(x => x.l);
}

/** Planilha CSV do Excel em português: ponto e vírgula, vírgula decimal e BOM. */
export function csv(lista) {
  const q = s => `"${String(s ?? '').replace(/"/g, '""')}"`, T = { d: 'Gasto', r: 'Receita', x: 'Transferência', g: 'Guardado', u: 'Resgate' };
  const linhas = lista.map(l => [l.data.split('-').reverse().join('/'), T[l.t], q(l.d), q(catDe(l.cat)?.n), q(contaDe(l.conta)?.n), ((l.t === 'r' || l.t === 'u' ? 1 : -1) * l.v / 100).toFixed(2).replace('.', ','), l.ok === false ? 'Não' : 'Sim', q(l.nota)].join(';'));
  return '\ufeff' + ['Data;Tipo;Descrição;Categoria;Conta;Valor;Pago;Nota', ...linhas].join('\r\n');
}
