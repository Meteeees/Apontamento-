/* Finanças: gravações que mexem em mais de um registro, sem tela. A folha de lançar e a voz usam as mesmas. */
import { iso } from './calc.js';
import { catDe, ehCartao, garantirConta, salvarLanc, apagarLanc, salvarFixo, apagarFixo } from './fin-estado.js';
import { ocorrencia, ymDe, ymHoje, limites, reais } from './fin-calc.js';

/** Paga (ou recebe) uma conta fixa: a previsão do mês vira um lançamento. i: item de contasDoMes(). */
export async function pagarFixa(i, { v = i.v, data = null, conta = null } = {}) {
  const c = conta || i.conta || (await garantirConta()).id, hj = iso();
  const quando = data || (ymHoje() === i.ym || i.data > hj ? hj : i.data);
  return salvarLanc({ t: i.t, v, data: quando, d: i.d, cat: i.cat || null, conta: c, para: i.para || null, ok: true, fixo: i.fx.id, ym: i.ym, ...(i.parc ? { parc: i.parc } : {}) });
}

/** Um lançamento que continua nos próximos meses: parcelado ou de todo mês. Devolve { fx, l (o deste mês, se já saiu), parte, desfaz }. */
export async function repetirLanc(l, { parcelas = 1, todoMes = false }) {
  const ym = ymDe(l.data), dia = +l.data.slice(8), parte = Math.floor(l.v / parcelas), resto = l.v - parte * parcelas;
  const fx = await salvarFixo({ t: l.t, v: todoMes ? l.v : parte, d: l.d || catDe(l.cat)?.n, cat: l.cat, conta: l.conta, dia, de: ym, ...(todoMes ? {} : { n: parcelas, exc: resto ? { [ym]: { v: parte + resto } } : undefined }) });
  // a primeira já saiu hoje (no cartão, quem cuida é a fatura)
  let l1 = null;
  if (!ehCartao(l.conta) && l.ok !== false && l.data <= iso()) l1 = await pagarFixa({ ...ocorrencia(fx, ym), t: fx.t, d: fx.d, cat: fx.cat, conta: fx.conta, fx, ym }, { data: l.data });
  return { fx, l: l1, parte, desfaz: async () => { if (l1) await apagarLanc(l1.id); await apagarFixo(fx.id); } };
}

/** Perto do limite da categoria (ou depois dele), diz quanto falta. */
export function avisoLimite(l, op) {
  const x = l.t === 'd' && limites(ymDe(l.data)).find(y => y.cat.id === l.cat);
  return !x || x.pct < 0.8 ? '' : x.resta >= 0 ? `${x.cat.n}: restam ${reais(x.resta, op)} do limite.` : `${x.cat.n} passou ${reais(-x.resta, op)} do limite.`;
}
