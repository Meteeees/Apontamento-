/*
 * Voz: transforma uma frase em comandos. Aqui só tem texto: nada é gravado, nada sai do aparelho e não há tela.
 * Quem faz o que foi pedido é o voz-acoes.js; quem ouve e responde é o telas-voz.js.
 *
 * entender(frase, c) devolve uma lista de { a: ação, ... }. c é o que existe no app agora (voz-acoes.js, contexto()):
 * { hoje, agora (minutos), cats, contas, metas, fixas, habitos, blocos, materias, tarefas, alimentos, adivinha, ultimo, espera }.
 */

/** Sem acento e minúsculo, do mesmo tamanho: o que a busca achar em um serve para cortar o outro. */
export const plano = s => String(s ?? '').replace(/[\u00c0-\u024f]/g, x => x.normalize('NFD')[0]).toLowerCase();
const escRe = s => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
const maiu = s => s ? s[0].toUpperCase() + s.slice(1) : '';
const pad = n => String(n).padStart(2, '0');
const deIso = s => { const [a, m, d] = s.split('-').map(Number); return new Date(a, m - 1, d, 12); };
const iso = d => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
const soma = (s, n) => { const d = deIso(s); d.setDate(d.getDate() + n); return iso(d); };
const MESES = ['janeiro', 'fevereiro', 'marco', 'abril', 'maio', 'junho', 'julho', 'agosto', 'setembro', 'outubro', 'novembro', 'dezembro'], RE_MES = MESES.join('|');
const DIAS = ['domingo', 'segunda', 'terca', 'quarta', 'quinta', 'sexta', 'sabado'];

// ---------------- números falados ----------------
const UN = { um: 1, uma: 1, dois: 2, duas: 2, tres: 3, quatro: 4, cinco: 5, seis: 6, sete: 7, oito: 8, nove: 9 };
const DEZ = { dez: 10, onze: 11, doze: 12, treze: 13, quatorze: 14, catorze: 14, quinze: 15, dezesseis: 16, dezessete: 17, dezoito: 18, dezenove: 19 };
const DZ = { vinte: 20, trinta: 30, quarenta: 40, cinquenta: 50, sessenta: 60, setenta: 70, oitenta: 80, noventa: 90 };
const CT = { cem: 100, cento: 100, duzentos: 200, duzentas: 200, trezentos: 300, trezentas: 300, quatrocentos: 400, quatrocentas: 400, quinhentos: 500, quinhentas: 500, seiscentos: 600, seiscentas: 600, setecentos: 700, setecentas: 700, oitocentos: 800, oitocentas: 800, novecentos: 900, novecentas: 900 };
const GIRIA = { dezao: 10, vintao: 20, trintao: 30, quarentao: 40, cinquentao: 50, cinquentinha: 50 };
/** "um" e "uma" só viram 1 antes destas palavras: em "um gasto de 35" são artigo. */
const CONTAVEL = /^(?:reais|real|contos?|pilas?|paus?|litros?|copos?|garrafas?|garrafinhas?|horas?|minutos?|vez|vezes|parcelas?|quilos?|kg|paginas?|questao|questoes|dias?|mil|colher|colheres|fatias?|unidades?|xicaras?|conchas?|latas?|scoops?|pedacos?|prato|pratos|capitulos?)$/;

/** Troca os números por extenso por algarismos: "trinta e cinco" → "35", "mil e duzentos" → "1200". */
export function algarismos(o) {
  const ps = o.split(' '), ns = ps.map(p => plano(p).replace(/[^a-z0-9]/g, '')), out = [];
  const fim = p => /[,.;!?]$/.test(p);
  for (let i = 0; i < ps.length;) {
    let j = i, total = 0, grupo = 0, nivel = 4, usou = false, mil = false;
    for (let k = i; k < ps.length; k++) {
      let p = k;
      if (usou && ns[p] === 'e') p++; // "trinta E cinco"
      const w = ns[p]; let v = null, nv = 0;
      if (w in UN && nivel > 1 && (usou || (w !== 'um' && w !== 'uma') || CONTAVEL.test(ns[p + 1] || ''))) { v = UN[w]; nv = 1; }
      else if (w in DEZ && nivel > 2) { v = DEZ[w]; nv = 1; }
      else if (w in DZ && nivel > 2) { v = DZ[w]; nv = 2; }
      else if (w in CT && nivel > 3) { v = CT[w]; nv = w === 'cem' ? 1 : 3; } // "cem e cinquenta" é 100,50; o 150 é "cento e cinquenta"
      else if (w in GIRIA && !usou) { v = GIRIA[w]; nv = 1; }
      else if (w === 'mil' && !usou && (/^\d[\d.,]*$/.test(out.at(-1) || '') || /^\d/.test(ps[k + 1 + (ns[k + 1] === 'e')] || ''))) break; // "2 mil", "mil e 500": resolvidos no fim
      else if (w === 'mil' && !mil && p === k) { total = (grupo || 1) * 1000; grupo = 0; nivel = 4; mil = usou = true; j = p + 1; if (fim(ps[p])) break; continue; }
      if (v == null) break;
      grupo += v; nivel = nv; usou = true; k = p; j = p + 1;
      if (fim(ps[p])) break;
    }
    if (!usou) { out.push(ps[i++]); continue; }
    out.push(String(total + grupo) + (/[,.;!?]+$/.exec(ps[j - 1])?.[0] || ''));
    i = j;
  }
  // "2 mil e 500" e "1,5 mil"
  return out.join(' ').replace(/(^|[^\d.,] )mil(?= (?:e )?\d)/gi, '$11 mil').replace(/\b(\d+(?:[.,]\d+)?) mil\b(?:(?: e)? (\d{1,3})(?![\d.,]*\d))?/gi, (_, a, b) => String(Math.round(parseFloat(a.replace(',', '.')) * 1000) + (+b || 0)));
}

// ---------------- a frase ----------------
/** Palavras que só ligam as outras: saem das pontas da descrição. */
const LIGA = new Set('de da do das dos em no na nos nas com pra para pro pras pros por pelo pela o a os as um uma uns umas e ai la aqui ali que eu meu minha meus minhas foi deu ficou ja agora mais tambem nesse nessa neste nesta num numa ao aos valor total ainda nao so'.split(' '));
/** A frase e o que ainda falta entender dela: cada pedaço entendido é apagado. */
class Frase {
  constructor(o) { this.o = o; this.n = plano(o); }
  tem(re) { return re.test(this.n); }
  tira(re) { const m = re.exec(this.n); if (m) this.apaga(m.index, m[0].length); return m; }
  apaga(i, q) { const v = '\u0001'.repeat(q); this.n = this.n.slice(0, i) + v + this.n.slice(i + q); this.o = this.o.slice(0, i) + v + this.o.slice(i + q); }
  /** O que sobrou, com os acentos do original e sem as palavras de ligação nas pontas. */
  resto() {
    const out = [];
    for (const m of this.n.matchAll(/[^\u0001]+/g)) {
      const ws = [...m[0].matchAll(/[^\s,;:.!?"]+/g)]; let a = 0, b = ws.length - 1;
      while (a <= b && LIGA.has(ws[a][0])) a++;
      while (b >= a && LIGA.has(ws[b][0])) b--;
      if (a <= b) out.push(this.o.slice(m.index + ws[a].index, m.index + ws[b].index + ws[b][0].length));
    }
    return out.join(' ').trim();
  }
}

/** Tira o chamado ("opa, Forja"), os enfeites e escreve os números em algarismos. */
export function limpar(frase) {
  let o = String(frase || '').normalize('NFC').replace(/[\u0000-\u001f]+/g, ' ').replace(/\s+/g, ' ').trim().slice(0, 400);
  o = algarismos(o);
  for (const re of [/^(?:ok|ei|hey) google\b[,.!:]?\s*/, /^(?:(?:(?:ok|certo|claro|pronto)\b[,.!]?\s*)*(?:abr(?:e|ir|a|indo) )?(?:o )?(?:(?:opa|oi|ola|ei|e ai|fala|ok|alo|bom dia|boa tarde|boa noite)\b[,.!]?\s*)*(?:o )?forja\b[,.!:]?\s*)+/,
    /^(?:abr(?:e|ir|a|indo) )?(?:o )?opa,? (?:forge|forca|forma|forjar|forjas|forjo)\b[,.!:]?\s*/, // o reconhecimento às vezes escreve o nome assim
    /^(?:(?:opa|oi|ola|ei|e ai|alo|entao|olha|bom|tipo|ah|hum)\b[,.!]?\s*)+/, /^(?:por favor|voce pode|pode|da pra|quero que voce|eu quero que voce|eu quero|quero|queria|gostaria de|vai(?! (?:para|pra|pro|em|n[oa])\b))\b[,.]?\s+(?=[a-z])/]) { const m = re.exec(plano(o)); if (m) o = o.slice(m[0].length); }
  let n = plano(o);
  for (const re of [/[,\s]*\bpor (?:favor|gentileza)\b/, /[,\s]*\b(?:pra|para) mim\b/, /\s*\bai\b(?=\s|[,.!?]|$)/, /[,\s]*\b(?:ta bom|ta|beleza|viu|ne|blz)\b[.!?]*$/, /(?<=\w)[,\s]+forja\b[.!?]*$/]) { const m = re.exec(n); if (m) { o = o.slice(0, m.index) + o.slice(m.index + m[0].length); n = plano(o); } }
  return o.replace(/\s+/g, ' ').replace(/^[\s,.!:;]+|[\s,;:]+$/g, '').trim();
}

// ---------------- nomes parecidos ----------------
const FORA = new Set('de da do das dos em no na nos nas com para pra pro por e o a os as um uma meu minha que hoje ontem ja meus minhas ao'.split(' '));
/** Verbos que mudam demais de uma forma para a outra e nomes diferentes da mesma coisa. */
const VERBOS = { li: 'ler', leu: 'ler', lendo: 'ler', leitura: 'ler', leia: 'ler', bebi: 'beber', bebendo: 'beber', dormi: 'dormir', corri: 'correr', corrida: 'correr', escrevi: 'escrever', comi: 'comer', vi: 'ver', malhei: 'treinar', malhar: 'treinar', malhacao: 'treinar', doce: 'acucar', doces: 'acucar', refri: 'refrigerante', coca: 'refrigerante', guarana: 'refrigerante', pepsi: 'refrigerante', cerveja: 'alcool', cervejas: 'alcool', vinho: 'alcool', cachaca: 'alcool', chopp: 'alcool', vodka: 'alcool', whisky: 'alcool', energia: 'luz', eletricidade: 'luz', wifi: 'internet', telefone: 'celular' };
const raiz = w => VERBOS[w] || w.replace(/guei$/, 'gar').replace(/quei$/, 'car').replace(/(..)ei$/, '$1ar');
const raizes = s => (plano(s).match(/[a-z0-9]+/g) || []).filter(w => !FORA.has(w)).map(raiz);
function parentes(a, b) {
  if (a === b) return true;
  const m = Math.min(a.length, b.length); let p = 0;
  while (p < m && a[p] === b[p]) p++;
  return m >= 4 && p >= Math.max(4, m - 2);
}
/** Qual dos nomes [{ id, n }] a frase quer dizer? minimo: parte do nome que precisa aparecer. */
export function melhor(txt, lista, minimo = 0.5) {
  const f = raizes(txt); let r = null, nota = 0;
  if (!f.length) return null;
  for (const x of lista) {
    const n = raizes(x.n);
    if (!n.length) continue;
    const bateu = n.filter(w => f.some(y => parentes(w, y))).length, a = bateu / n.length, b = f.filter(y => n.some(w => parentes(w, y))).length / f.length;
    if (!bateu || a < minimo || b < 0.3) continue;
    if (a + b * 0.9 > nota + 1e-9) { nota = a + b * 0.9; r = x; }
  }
  return r && { ...r, nota };
}
/** Categoria pelo nome, pelo que já foi lançado antes ou pelas palavras que o app conhece. */
export function acharCat(txt, t, c) {
  const n = plano(txt).trim(), cats = c.cats.filter(k => k.t === t);
  if (n.length < 2) return null;
  return cats.find(k => plano(k.n) === n)?.id || c.adivinha?.(txt, t) || melhor(n, cats, 0.3)?.id || null;
}

// ---------------- dinheiro ----------------
const NUM = '(\\d{1,3}(?:\\.\\d{3})+(?:,\\d{1,2})?|\\d+(?:[.,]\\d{1,2})?)(?!\\d)', MOEDA = '(?:reais|real|contos?|pilas?|pratas?|mangos?|paus?)';
const DEPOIS = '(?=$|[,.;!?\\u0001]|\\s+(?:d[eoa]s?|n[oa]s?|em|com|pr[ao]s?|para|por|pel[oa]|hoje|ontem|anteontem|que|e|mais|la|ali|aqui)\\b|\\s*\\u0001)';
const CENT = `(?:\\s+(?:e|com)\\s+(?:(\\d{2})(?:\\s+centavos?)?|(\\d)\\s+centavos?)${DEPOIS})?`;
/** Números que não são dinheiro: "3 vezes", "2 horas", "500 ml", "dia 15"... */
const OUTRA_COISA = '(?!\\s*(?:x\\b|vez|parcela|prestac|%|por cento|h(?:\\d|\\b)|hs\\b|horas?\\b|min|ml\\b|l\\b|litro|kg\\b|quilo|g\\b|gramas?\\b|km\\b|dias?\\b|mes|ano|questo|quest|pag|copo|garraf|colher|:))';
const paraCent = (a, b, d) => { const v = a.lastIndexOf(','), p = a.lastIndexOf('.'); const x = v >= 0 ? a.replace(/\./g, '').replace(',', '.') : p >= 0 && a.length - p - 1 === 3 ? a.replace(/\./g, '') : a; return Math.round(parseFloat(x) * 100) + (/[.,]\d{1,2}$/.test(a) ? 0 : +(b || d || 0)); };
/** Valores em dinheiro da frase: { i, q (tamanho), v (centavos), moeda }. Sem "reais" ou "R$" em nenhum, valem os números soltos. */
function valores(f) {
  const out = [];
  for (const m of f.n.matchAll(new RegExp(`r\\$\\s*${NUM}(?:\\s*${MOEDA}\\b)?${CENT}|\\b${NUM}\\s*${MOEDA}\\b${CENT}|\\b(\\d{1,4})\\s+centavos?\\b`, 'g'))) out.push({ i: m.index, q: m[0].length, moeda: true, v: m[7] ? +m[7] : m[1] ? paraCent(m[1], m[2], m[3]) : paraCent(m[4], m[5], m[6]) });
  if (out.length) { // "30 reais de uber e 20 de almoço": o segundo também é dinheiro, mesmo sem dizer "reais"
    for (const m of f.n.matchAll(new RegExp(`(?<=(?:[,;]|\\be|\\bmais)\\s+)${NUM}${OUTRA_COISA}(?=\\s+(?:d[eoa]|n[oa]|em|com|pr[ao]|para)\\s+(?!(?:${RE_MES})\\b))`, 'g'))) if (!out.some(x => m.index < x.i + x.q && m.index + m[0].length > x.i)) out.push({ i: m.index, q: m[0].length, moeda: true, v: paraCent(m[1]) });
    return out.filter(x => x.v > 0 && x.v < 1e10).sort((a, b) => a.i - b.i);
  }
  const solto = [...f.n.matchAll(new RegExp(`(?<![\\d.,:/a-z])${NUM}${OUTRA_COISA}${CENT}`, 'g'))].filter(m => !/\bdia\s*$/.test(f.n.slice(0, m.index))).map(m => ({ i: m.index, q: m[0].length, moeda: false, v: paraCent(m[1], m[2], m[3]) })).filter(x => x.v > 0 && x.v < 1e10);
  const bons = solto.filter(x => new RegExp('^' + DEPOIS).test(f.n.slice(x.i + x.q))); // em "2 lanches por 20", o 2 conta lanches
  return bons.length ? bons : solto.slice(0, 1);
}

// ---------------- datas e horas ----------------
/** Tira a data da frase. futuro: em uma tarefa, "sexta" é a que vem; em um gasto, é a que passou. */
export function dataDita(f, hoje, futuro = false) {
  let m;
  if (f.tira(/\b(?:antes de ontem|anteontem)\b/)) return soma(hoje, -2);
  if (f.tira(/\b(?:para |pra )?depois de amanha\b/)) return soma(hoje, 2);
  if (f.tira(/\b(?:para |pra |ate )?amanha\b/)) return soma(hoje, 1);
  if (f.tira(/\bontem\b(?: (?:a|de) (?:noite|tarde|manha))?/)) return soma(hoje, -1);
  if (f.tira(/\b(?:para |pra |ate |de )?hoje\b(?: (?:a|de) (?:noite|tarde|manha))?/)) return hoje;
  if ((m = f.tira(new RegExp(`\\b(?:(?:n|d|nest|ness|dest|dess)[oae] |para |pra |ate |ate a )?(?:(proxim[ao]|ultim[ao]) )?(${DIAS.join('|')})(?:[- ]feira)?\\b(?! (?:parcela|via|vez))(?: (passad[ao]|que vem))?`)))) {
    const alvo = DIAS.indexOf(m[2]), dow = deIso(hoje).getDay(), frente = m[3] === 'que vem' || m[1]?.startsWith('p') || (futuro && !m[3]);
    return frente ? soma(hoje, (alvo - dow + 7) % 7 || 7) : soma(hoje, -((dow - alvo + 7) % 7 || (m[3] ? 7 : 0)));
  }
  if ((m = f.tira(new RegExp(`\\b(?:(?:n?o|do|ate o|para o|pro|ate) )?dia (\\d{1,2}|primeiro)\\b(?:/(\\d{1,2})\\b| de (${RE_MES})\\b| (?:do mes|deste mes) (que vem|passado)\\b| (?:d?o mes|deste mes|desse mes)\\b)?`)))) {
    const d = m[1] === 'primeiro' ? 1 : +m[1], h = deIso(hoje); let mes = h.getMonth(), ano = h.getFullYear();
    if (d < 1 || d > 31) return null;
    if (m[2] || m[3]) { mes = m[2] ? +m[2] - 1 : MESES.indexOf(m[3]); if (futuro && mes < h.getMonth()) ano++; if (!futuro && mes > h.getMonth()) ano--; }
    else if (m[4]) mes += m[4] === 'passado' ? -1 : 1;
    else if (futuro ? d < h.getDate() : d > h.getDate()) mes += futuro ? 1 : -1;
    const x = new Date(ano, mes, 1, 12); x.setDate(Math.min(d, new Date(x.getFullYear(), x.getMonth() + 1, 0).getDate()));
    return iso(x);
  }
  if (futuro && f.tira(/\b(?:n?a |para a |pra )?semana que vem\b/)) return soma(hoje, 8 - (deIso(hoje).getDay() || 7));
  if (futuro && f.tira(/\b(?:n?o |para o |pro )?mes que vem\b/)) { const h = deIso(hoje); return iso(new Date(h.getFullYear(), h.getMonth() + 1, 1, 12)); }
  return null;
}
/** "6 e meia", "23h", "11 da noite", "6:30" → minutos do dia. */
function horaDita(s) {
  if (/meia[- ]noite/.test(s)) return 0;
  if (/meio[- ]dia/.test(s)) return 720;
  const m = /(\d{1,2})(?:\s*(?::|h|horas?)\s*(?:e\s*)?(\d{2}|meia)?|\s+e\s+(\d{2}|meia))?(?:\s*(?:min\w*)?\s*da (noite|tarde|manha|madrugada))?/.exec(s);
  if (!m || +m[1] > 24) return null;
  const x = m[2] || m[3], h = +m[1] % 24 + ((m[4] === 'noite' || m[4] === 'tarde') && +m[1] < 12 ? 12 : 0);
  return h * 60 + (x === 'meia' ? 30 : +x || 0);
}
/** Tira a duração da frase, em minutos: "1 hora e meia", "1h30", "40 minutos", "meia hora". */
function duracaoDita(f) {
  if (f.tira(/\b(?:por |durante )?meia hora\b/)) return 30;
  let m = f.tira(/\b(?:por |durante |de )?(\d{1,2}(?:[.,]\d)?)\s*(?:h|hs|horas?)(?:\s*e\s*(meia|\d{1,2})(?:\s*min\w*)?|\s*(\d{2})(?:\s*min\w*)?)?\b(?!\s*da\b)/);
  if (m) return Math.round(parseFloat(m[1].replace(',', '.')) * 60) + (m[2] === 'meia' ? 30 : +(m[2] || m[3]) || 0);
  m = f.tira(/\b(?:por |durante |de )?(\d{1,3})\s*min(?:utos?|utinhos?)?\b/);
  return m ? +m[1] : null;
}
/** Período de uma pergunta: { de, ate, n (como dizer) }. Sem nada dito, é o mês. */
function periodo(f, hoje) {
  const h = deIso(hoje), mes = (a, m) => { const i = new Date(a, m, 1, 12), z = new Date(a, m + 1, 0, 12); return { de: iso(i), ate: iso(z), ym: iso(i).slice(0, 7) }; }, seg = soma(hoje, -((h.getDay() + 6) % 7)); let m;
  if (f.tira(/\bsemana passada\b/)) return { de: soma(seg, -7), ate: soma(seg, -1), n: 'na semana passada' };
  if (f.tira(/\b(?:[nd]?(?:esta|essa)|[nd]?a) semana\b/)) return { de: seg, ate: soma(seg, 6), n: 'nesta semana' };
  if (f.tira(/\b(?:n?o )?mes passado\b/)) return { ...mes(h.getFullYear(), h.getMonth() - 1), n: 'no mês passado' };
  if ((m = f.tira(/\b(?:n?os )?ultimos (\d{1,3}) dias\b/))) return { de: soma(hoje, 1 - +m[1]), ate: hoje, n: `nos últimos ${m[1]} dias` };
  if ((m = f.tira(new RegExp(`\\b(?:em |no mes de |de )(${RE_MES})\\b`)))) { const k = MESES.indexOf(m[1]); return { ...mes(h.getFullYear() - (k > h.getMonth() ? 1 : 0), k), n: `em ${['janeiro', 'fevereiro', 'março'][k] || MESES[k]}` }; }
  if (f.tira(/\b(?:n?este|n?esse|n?o) ano\b/)) return { de: `${h.getFullYear()}-01-01`, ate: `${h.getFullYear()}-12-31`, n: 'neste ano' };
  const dito = f.tira(/\b(?:n?est?e|n?esse|n?o) mes\b/) || f.tira(/\bmes\b/);
  if (!dito) { const d = dataDita(f, hoje); if (d) return { de: d, ate: d, n: d === hoje ? 'hoje' : d === soma(hoje, -1) ? 'ontem' : `em ${+d.slice(8)}/${+d.slice(5, 7)}` }; }
  return { ...mes(h.getFullYear(), h.getMonth()), n: 'neste mês', dito: !!dito };
}

// ---------------- gastos, receitas e metas ----------------
/** De que conta sai: pelo nome dela ou por "no cartão", "no vale", "em dinheiro". O Pix e o débito saem da conta de sempre. */
function contaDita(f, c) {
  for (const k of [...c.contas].sort((a, b) => b.n.length - a.n.length)) {
    const n = escRe(plano(k.n));
    const comum = /^(?:conta|carteira|cartao|dinheiro|banco|principal|corrente|poupanca|casa|vale)$/.test(n); // "a conta de luz" não é a conta "Conta"
    if (n.length > 2 && f.tira(new RegExp(`\\b(?:(?:n[oa]|d[oa]|pel[oa]|com [oa]|com|em) )${comum ? '' : '?'}(?:(?:conta|cartao(?: de credito)?|credito|debito) (?:d[oae] )?)?${n}(?![a-z0-9])${comum ? '(?! d[eoa]\\b)' : ''}`))) return { conta: k.id };
  }
  const tipo = (re, t, nome) => { if (!f.tira(re)) return null; const k = c.contas.find(x => x.tipo === t); return k ? { conta: k.id } : { semConta: nome }; };
  return tipo(/\b(?:(?:n[oa]|com o|pelo|com|de) )?(?:cartao de credito|credito|cartao)\b/, 'cartao', 'cartão') || tipo(/\b(?:n[oa]|com o|pelo) (?:vale(?:[- ](?:refeicao|alimentacao))?|v[ra]|ticket)\b/, 'vale', 'vale') || tipo(/\b(?:em|n[oa]|com) (?:dinheiro|especie)\b/, 'dinheiro', 'dinheiro')
    || (f.tira(/\b(?:(?:n[oa]|por|via|em|com|de) )?(?:o )?(?:pix|cartao de debito|debito)\b/) ? {} : null);
}
const POE = /^(?:(?:coloc|adicion|anot|registr|marc|acrescent|salv)(?:a|ar|e|ei|ue|o)|(?:bot|jog|som)(?:a|ar|e|ei)|poe|ponha|lanc(?:a|ar|e|ei|o)|inclu(?:i|ir|a)|insir[ae]|inser(?:e|ir)|cri(?:a|ar|e)|mete)\b\s*/;
const RECEBI = /\b(?:recebi|recebo|receber|recebemos|ganhei|ganho|entrou|entraram|caiu|cairam|me (?:pagaram|pagou|deu|deram|passou|transferiu|transferiram|mandou|devolveu)|vendi|rendeu)\b/, RECEITA = /\b(?:receitas?|entradas?)\b(?:\s+de\b)?/;
const GASTEI = /\b(?:gastei|gastamos|gastou|gastar|torrei|custou|saiu|assinei|passei(?= (?:r\$ ?)?[\d\u0001]))\b/, GASTO = /\b(?:gastos?|despesas?|saidas?)\b(?:\s+(?:de|com|em|no|na)\b)?/;
const PAGUEI = /\b(?:paguei|pagamos|pagar|pag[ao]|quitei|quitar|fiz (?:o|um) pagamento)\b/, COMPREI = /\b(?:comprei|compramos|comprar|parcelei)\b/;
const GUARDEI = /\b(?:guard(?:ei|a|ar|e|amos|ado)|poup(?:ei|a|ar)|economizei|separei|separa|investi|aportei|depositei)\b/, TIREI = /\b(?:tir(?:ei|a|ar)|resgat(?:ei|a|ar)|saquei|peguei)\b/, PASSA = /\b(?:transf(?:eri|ere|erir|ira)|saquei|sacar)\b/;

/** Um lançamento só. antes: o anterior da mesma frase, de quem ele herda o tipo, o dia e a conta. */
function dinheiro(o, c, antes) {
  const f = new Frase(o), poe = f.tira(POE); let m;
  const parc = f.tira(/\b(?:(?:em|de|por|parcelad[oa] em) )?(\d{1,2}) ?(?:x|vezes|parcelas|prestacoes)\b( de(?= (?:r\$ ?)?\d))?/), todoMes = !!f.tira(/\b(?:tod[oa]s? (?:o |os )?mes(?:es)?|mensal(?:mente)?|por mes|cada mes)\b/);
  const guarda = f.tem(GUARDEI), resgata = !guarda && f.tem(TIREI) && c.metas.length > 0, recebi = f.tem(RECEBI) || f.tem(RECEITA), pag = f.tem(PAGUEI), gasto = pag || f.tem(GASTEI) || f.tem(GASTO) || f.tem(COMPREI);
  const vs = valores(f), val = vs[0];
  const passa = f.tem(PASSA), fraca = !poe && !guarda && !resgata && !recebi && !gasto && !passa && !antes && !val?.moeda; // só nome e número
  if (fraca && !/^[^\d]{3,40}\d/.test(f.n) && !/^\d[\d.,]* [a-z]{2,}/.test(f.n)) return null;
  if (val) f.apaga(val.i, val.q);
  const dia = dataDita(f, c.hoje);
  if (passa && val && !(resgata && melhor(f.n.replace(/[^a-z ]+/g, ' '), c.metas, 0.5))) { // entre contas: "transferi 100 para a carteira", "saquei 50"
    const x = f.tem(/\bsa(?:quei|car)\b/) ? c.contas.find(y => y.tipo === 'dinheiro') : c.contas.find(y => new RegExp(`\\b(?:para|pra|pro|na|no|a) (?:a |o )?(?:conta (?:d[eoa] )?)?${escRe(plano(y.n))}(?![a-z0-9])`).test(f.n));
    if (x) return { a: 'lanc', t: 'x', v: val.v, data: dia || c.hoje, para: x.id, d: '', cat: null, moeda: true };
  }
  const k = contaDita(f, c);
  let comprou = false;
  const pegou = f.tem(/\bpeguei\b/); // "peguei um uber" não é tirar da meta
  for (const re of [GUARDEI, TIREI, PASSA, RECEBI, RECEITA, PAGUEI, GASTEI, GASTO, COMPREI]) comprou = !!f.tira(re) && re === COMPREI;
  f.tira(/\bcompras?\b(?=\s*(?:de |d[oa] )?\u0001|\s*$)/); f.tira(/\bcompras?\b(?= (?:d[eoa]|n[oa]) (?!mes))/);
  const catDita = f.tira(/\b(?:n?a|com a|em)? ?categoria (?:d[eoa] )?([a-z ]+)$/), tipo = guarda ? 'g' : resgata ? 'u' : recebi && !gasto ? 'r' : gasto || poe ? 'd' : antes?.t || 'd';
  const d = f.resto().slice(0, 60).trim(), v = val ? (parc?.[2] ? val.v * +parc[1] : val.v) : 0;
  const base = { v, data: dia || antes?.data || c.hoje, ...(k || (antes?.conta && { conta: antes.conta })), moeda: !!val?.moeda };

  // uma meta: "guardei 100 na reserva", "coloca 100 na reserva"
  const meta = d && melhor(d, c.metas, 0.5), t = tipo === 'u' && pegou && !meta ? 'd' : tipo;
  if ((t === 'g' || t === 'u') && !v && !meta && d && !/\b(?:dinheiro|grana)\b/.test(plano(d))) return null; // "separei a roupa", "tira o inglês de hoje"
  if (t === 'g' || t === 'u' || (poe && !gasto && !recebi && meta && meta.nota > 1.2 && !melhor(d, c.cats, 0.99))) return { a: 'guardar', t: t === 'u' ? 'u' : 'g', ...base, meta: meta?.id || null, d };
  // uma conta fixa do mês: "paguei a internet", "caiu o salário"
  if (d && !parc && !todoMes) {
    const fixas = c.fixas.filter(x => x.t === t), pagto = recebi && /^(?:pagamento|ordenado|salario|adiantamento)\b/.test(plano(d)) && fixas.filter(x => x.cat === 'salario'); // "caiu o pagamento"
    const fx = melhor(d, fixas.map(x => ({ ...x, id: x.chave })), 0.5) || (pagto?.length === 1 && { ...pagto[0], nota: 1.9 }), perto = fx && (!v || Math.abs(v - fx.v) <= fx.v * (t === 'r' ? 0.6 : 0.4));
    if (fx && fx.nota > 1.1 && perto && (pag || recebi || (fx.nota > 1.8 && v))) return { a: 'pagar', chave: fx.chave, t, ...base, data: dia };
    if (pag && !v && /\b(?:fatura|cartao)\b/.test(f.n + ' ' + plano(d) + (k?.semConta ? ' cartao' : ''))) return { a: 'fatura', conta: k?.conta || null };
  }
  if (pag && !v && k?.conta && !d) return { a: 'fatura', conta: k.conta };
  if (!v && !gasto && !recebi) return null;
  if (!v && /\b(?:saiu|custou|entrou|entraram|caiu|cairam|rendeu|passei)\b/.test(plano(o))) return null; // "o edital saiu"
  if (!v && !d && !poe) return null;
  if (fraca && (!d || /\d/.test(d))) return null;
  let cat = (catDita && acharCat(catDita[1], t, c)) || (d ? acharCat(d, t, c) : null);
  if (comprou && cat === 'contas' && c.cats.some(x => x.id === 'compras')) cat = 'compras'; // "comprei um celular" não é a conta do celular
  if (fraca && !cat) return null;
  return { a: 'lanc', t, ...base, d: maiu(d), cat, ...(parc && +parc[1] > 1 && { parc: +parc[1] }), ...(todoMes && { todoMes }) };
}
/** "35 de almoço e 12 de ônibus" são dois gastos; "35 e 50" é um valor só. */
function varios(o, c) {
  const f = new Frase(o); f.tira(/\b\d{1,2} ?(?:x|vezes|parcelas|prestacoes) de (?:r\$ ?)?[\d.,]+/);
  const vs = valores(f), out = []; let ini = 0, ant = null;
  for (let k = 1; k < vs.length; k++) {
    const de = vs[k - 1].i + vs[k - 1].q, meio = f.n.slice(de, vs[k].i), seps = [...meio.matchAll(/\s*(?:[,;]|\be\b|\bmais\b|\btambem\b|\bdepois\b)(?:\s+(?:e|mais|tambem|depois)\b)*\s*/g)];
    if (!seps.length) continue;
    const s = new Frase(meio.slice(0, seps.at(-1).index)).resto() ? seps.at(-1) : seps[0]; // o valor vem antes do nome ou depois dele?
    out.push(o.slice(ini, de + s.index)); ini = de + s.index + s[0].length;
  }
  out.push(o.slice(ini));
  const r = [];
  for (const p of out) { ant = dinheiro(p, c, ant); if (!ant) return null; r.push(ant); }
  return r;
}

// ---------------- comida ----------------
const REFS = [['cafe', /\b(?:n?o )?cafe da manha\b|\bno cafe\b/], ['almoco', /\b(?:n?o )?almoco\b|\balmocei\b/], ['lanche', /\bno lanche\b|\blanchei\b/], ['jantar', /\bn?[oa] jant(?:ar|a)\b|\bjantei\b/], ['ceia', /\bna ceia\b/]];
const singular = w => w.length > 3 ? w.replace(/oes$/, 'ao').replace(/([rz])es$/, '$1').replace(/s$/, '') : w;
function alimento(txt, c) {
  const q = (plano(txt).match(/[a-z]+/g) || []).filter(w => !FORA.has(w)).map(singular); let r = null, nota = 0;
  if (q.length === 1 && VERBOS[q[0]] === 'refrigerante') q[0] = 'refrigerante';
  if (!q.length) return null;
  c.alimentos.forEach((a, i) => {
    const n = (plano(a.n).match(/[a-z]+/g) || []).filter(w => !FORA.has(w)).map(singular), bateu = q.filter(w => n.includes(w)).length;
    if (bateu < q.length) return;
    if (plano(a.n).match(/[a-z]+(?:-[a-z]+)+/g)?.some(w => !q.includes(singular(w.split('-')[0])) && w.split('-').some(y => q.includes(singular(y))))) return; // "doce" não é batata-doce
    const x = bateu / n.length + (a.meu ? 2 : 0) + (a.id === q.join('-') ? 1.5 : a.id === q[0] ? 1 : a.id.startsWith(q[0]) ? 0.3 : 0) + (n[0] === q[0] ? 0.4 : 0) - i / 1e4;
    if (x > nota) { nota = x; r = a; }
  });
  return r;
}
function comida(f, c) {
  let ref = null;
  for (const [id, re] of REFS) if (f.tira(re)) { ref = id; break; }
  f.tira(/^\W*(?:comi|comemos|tomei|bebi|foi|foram)\b/);
  const data = dataDita(f, c.hoje) || c.hoje, itens = [], nao = [];
  for (const p of f.n.replace(/\u0001+/g, ' ').split(/\s*(?:[,;]|\be\b|\bmais\b|\bcom\b)\s*/)) {
    const s = p.trim().replace(/^(?:d[eoa]|n[oa]|em|um pouco de) /, '');
    if (!s || LIGA.has(s)) continue;
    const m = /^(?:(\d+(?:[.,]\d+)?|meia?|uma?)\s*)?(?:(kg|quilos?|g|gramas?|ml|l|litros?|colher(?:es)?(?: de (?:sopa|cha|servir))?|fatias?|conchas?|unidades?|copos?|latas?|scoops?|xicaras?|pratos?|pedacos?|escumadeiras?|espigas?|files?|bifes?|potes?|porc(?:ao|oes)) (?:de |do |da )?)?(.+)$/.exec(s), a = m && alimento(m[3], c);
    if (!a) { nao.push(m ? m[3] : s); continue; }
    const n = m[1] ? (/^mei/.test(m[1]) ? 0.5 : /^um/.test(m[1]) ? 1 : parseFloat(m[1].replace(',', '.'))) : 1, un = m[2] && singular(m[2].split(' ')[0]);
    if (/^(?:kg|quilo|g|grama|ml|l|litro)$/.test(un || '')) { const g = n * (/^(?:kg|quilo|l|litro)$/.test(un) ? 1000 : 1); itens.push({ aid: a.id, q: g, u: a.l ? 'ml' : 'g', g }); continue; }
    const u = (un && a.u?.find(([r]) => plano(r).startsWith(un))) || a.u?.[0];
    itens.push(u ? { aid: a.id, q: n, u: u[0], g: n * u[1] } : { aid: a.id, q: n * 100, u: a.l ? 'ml' : 'g', g: n * 100 });
  }
  return itens.length || nao.length ? { a: 'comida', itens, nao, ref, data } : null;
}

// ---------------- rotina ----------------
const COMECA = '(?:comec(?:a|ar|e|ei|o)|inici(?:a|ar|e|ei|o)|(?:to|estou) (?:estudando|comecando)|lig(?:a|ar|ue)|abr(?:e|ir|a)|roda|da play|bora|vamos|vou|hora de|partiu)';
/** Questões e acertos: "fiz 20 questões e acertei 15". */
function questoes(f) {
  const q = f.tira(/\b(?:e )?(?:(?:fiz|foram|com|resolvi|respondi) )?(\d{1,3}) (?:questoes|questao|exercicios)\b/), k = f.tira(/\b(?:e )?(?:acertei|acertos?|com) (\d{1,3})(?: certas?| acertos?| delas)?\b/) || f.tira(/\b(?:e )?(\d{1,3}) (?:certas?|acertos?|corretas?)\b/);
  return q || k ? { q: +(q?.[1] || k?.[1] || 0), ...(k && { c: Math.min(+(q?.[1] || 999), +k[1]) }) } : {};
}
const TIPOS = [['simulado', /\bsimulado\b/], ['redacao', /\bredac(?:ao|oes)\b/], ['revisao', /\brevis(?:ao|ar|ei|ando)\b/], ['questoes', /\b(?:questoes|exercicios)\b/], ['teoria', /\b(?:teoria|videoaula|aula|pdf)\b/]];
const tipoDito = f => TIPOS.find(([, re]) => f.tem(re))?.[0] || null;
const TELAS = [
  [/^(?:o )?(?:meu )?(?:treinos?|academia)$/, '#/hoje', 'Treino'], [/^gera\w+ treino$|^montar treino$/, '#/treino/gerar', 'Gerar treino'], [/^exercicios$|^biblioteca$/, '#/exercicios', 'Exercícios'], [/^(?:o )?corretor|^ia$|^camera$/, '#/ia', 'Corretor de IA'], [/^(?:a )?(?:minha )?(?:dieta|alimentacao|agua|comida)$/, '#/dieta', 'Dieta'], [/^(?:o )?(?:meu )?(?:progresso|peso)$/, '#/progresso', 'Progresso'],
  [/^(?:a )?(?:minha )?(?:rotina|agenda|dia|hoje|plano de hoje)$/, '#/rotina', 'Rotina'], [/^(?:os )?(?:meus )?habitos?$/, '#/rotina/habitos', 'Hábitos'], [/^(?:a )?(?:minha )?semana$/, '#/rotina/semana', 'Semana'], [/^(?:o )?(?:foco|cronometro|timer|pomodoro|estudos?)$/, '#/rotina/foco', 'Foco'], [/^(?:a )?(?:minha )?evolucao$/, '#/rotina/evolucao', 'Evolução'], [/^(?:as )?(?:minhas )?(?:mensagens|frases)$/, '#/rotina/mensagens', 'Mensagens'],
  [/^(?:as )?(?:minhas )?(?:financas|dinheiro|resumo|resumo do mes)$/, '#/financas', 'Finanças'], [/^(?:o )?(?:meu )?(?:extrato|gastos?|lancamentos)$/, '#/financas/extrato', 'Extrato'], [/^(?:o )?(?:planejar|planejamento|metas?|contas(?: fixas)?|orcamento|limites)$/, '#/financas/planejar', 'Planejar'], [/^(?:a )?analise$|^graficos?$/, '#/financas/analise', 'Análise'],
  [/^(?:a )?sincronia$/, '#/sincronia', 'Sincronia'], [/^(?:o )?(?:backup|dados)$/, '#/dados', 'Dados e backup'], [/^(?:os )?ajustes$|^configuracoes$|^perfil$/, '#/ajustes', 'Ajustes']
];

/** Perguntas: devolve o que calcular; quem calcula é o voz-acoes.js. */
function pergunta(f, c) {
  const n = f.n;
  if (/^(?:(?:pode|poderia|consegue|da pra|por favor) )*(?:coloc|bot[ae]|anot|registr|adicion|lanc[ae]|marc|comec[ae]|inici|abr[ae]|me lembr)/.test(n) && !/\bquant[oa]s?\b/.test(n)) return null;
  if (!/\bquant[oa]s?\b/.test(n) && !(/^(?:(?:os|as|meus|minhas) )*(?:gastos|despesas|receitas|saldo|contas|tarefas|pendencias|agenda)\b/.test(n) && !/\d/.test(n)) && !/^(?:e )?(?:me (?:diz|diga|fala|fale|mostra|mostre) )?(?:qual|quais|o que|que horas|como (?:esta|ta|estao|tao|vai|vou|anda)|falta|faltam|tem|tenho|quando|cade|onde|sera)\b/.test(n) && !/\?$/.test(n)) return null;
  const p = (q, x) => ({ a: 'pergunta', q, ...x });
  if (/\bfatura\b/.test(n)) return p('fatura');
  if (/\b(?:horas?|minutos|tempo)\b/.test(n) && !/\bque horas\b|\bfalta/.test(n)) { const g = new Frase(f.o), per = periodo(g, c.hoje); g.tira(/\bquant[oa]s?\b/); g.tira(/\b(?:horas?|minutos|tempo)\b/); const m = melhor(g.resto(), c.materias, 0.5); if (m) return p('estudo', { per, mat: m.id }); }
  if (/\b(?:sobr\w+|rest\w+|posso gastar|da pra gastar|livre)\b/.test(n)) return p('sobra');
  if (/\bsaldo\b|\bna(?:s)? conta(?:s)?\b(?!.*\bpagar\b)|\btenho (?:de|em) dinheiro\b|\bdinheiro (?:eu )?(?:tenho|tem)\b|\bno banco\b/.test(n)) return p('saldo');
  if (/\b(?:guard\w+|poup\w+|juntei|juntad\w+|metas?)\b/.test(n) || (/\bquanto\b.*\b(?:tenho|tem|falta)\b/.test(n) && melhor(n.replace(/\b(?:quanto|tenho|tem|falta|ja|eu)\b/g, ' '), c.metas, 0.5))) return p('guardado', { meta: melhor(n.replace(/\b(?:quanto|tenho|tem|falta|guard\w+|ja|eu)\b/g, ' '), c.metas, 0.5)?.id || null });
  if (/\b(?:gast\w+|despesas?|comprei)\b/.test(n) || (/\bpaguei\b/.test(n) && /\bquanto\b/.test(n))) {
    const per = periodo(f, c.hoje); if (f.tira(/^\W*onde\b/)) f.tira(/\bmais\b/); f.tira(/\bquant[oa]s?\b/); f.tira(/\b(?:gast\w+|despesas?|comprei|paguei)\b/); f.tira(/\b(?:reais|dinheiro)\b/); f.tira(/\b(?:foi|foram|sao|estao|tive)\b/); f.tira(/^\W*(?:qual|quais)\b(?: (?:foi|foram|sao|meus?|os|o))*/);
    const d = f.resto(); return p('gasto', { t: 'd', per, d, cat: d ? acharCat(d, 'd', c) : null });
  }
  if (/\b(?:recebi|ganhei|entrou|entra|vou receber|receitas)\b/.test(n)) return p('gasto', { t: 'r', per: periodo(f, c.hoje), d: '', cat: null });
  if (/\b(?:pagar|vence\w*|contas?)\b/.test(n)) return p('contas');
  if (/\b(?:prova|concurso)\b/.test(n)) return p('prova');
  if (/\b(?:corrente|sequencia|ofensiva|dias seguidos)\b/.test(n)) return p('corrente');
  if (/\b(?:trein\w+|malh\w+|academia|musculacao)\b/.test(n)) {
    if (/\bquanto (?:e|custa|fica|sai|ta|esta)\b/.test(n)) return p('contas');
    if (/\b(?:quant[oa]s?|ultim[oa]|quando|sera|ja|cade|fui|foi|treinei|malhei)\b/.test(n)) return p('treino', { per: periodo(f, c.hoje) });
  }
  if (/\bagua\b|\bbebi\b/.test(n)) return p('agua');
  if (/\b(?:calorias?|proteinas?|comi|dieta)\b/.test(n)) return p('dieta');
  if (/\b(?:peso|pesando|pesei)\b/.test(n)) return p('peso');
  if (/\b(?:tarefas?|pendencias?)\b/.test(n)) return p('tarefas');
  if (/\b(?:estud\w+|foco|questoes)\b/.test(n)) { const per = periodo(f, c.hoje); return p('estudo', { per: per.n === 'neste mês' && !per.dito ? { de: c.hoje, ate: c.hoje, n: 'hoje' } : per, mat: melhor(f.resto(), c.materias, 0.5)?.id || null }); }
  if (/\b(?:falta|faltam|faltando|pendente)\b/.test(n)) return p('falta');
  if (/\b(?:agora|proxim[ao]|depois|seguir)\b|^que horas sao/.test(n)) return p('agora');
  if (/\b(?:hoje|amanha|fazer|agenda|programad\w+|plano|dia|bloco|blocos|rotina)\b/.test(n)) return p('dia', { data: dataDita(f, c.hoje, true) || c.hoje });
  if (/\b(?:entr\w+|receb\w+|ganh\w+|mes)\b/.test(n)) return p('sobra');
  return null;
}

const INTERROGA = /^(?:e |mas |ai )?(?:quant[oa]s?|qual|quais|o que|que horas|por ?que|onde|cade|sera|quando|como (?:esta|ta|estao|tao|vai|vou|anda|foi|fui|estou|to))\b/;
const PASSADO = /^(?:(?:eu|ja|hoje|ontem|nao) )*[a-z]+(?:ei|i|iu|iz)\b/;
/** Uma ordem só. Devolve uma ação, uma lista (vários gastos) ou null. */
function uma(o, c) {
  const f = new Frase(o), n = f.n.replace(/[.!]+$/, ''); let m;
  if (/^(?:desfaz\w*|desfaca|cancel(?:a|ar|e)|apag(?:a|ar|ue)|volta atras|nao era isso|esta errado|ta errado|errado|errei)(?: (?:isso|esse|essa|este|esta|aquilo|tudo|o|a|ultim[oa]|gasto|lancamento|registro|comando|que|eu|falei|disse))*$/.test(n)) return { a: 'desfazer' };
  if (/^(?:ajuda|me ajuda|socorro|comandos|quais (?:sao )?(?:os )?comandos|o que (?:voce|vc|eu posso|posso|da pra|da para)\b.*|como (?:funciona|uso|falo|usar)\b.*)\??$/.test(n)) return { a: 'ajuda' };
  if (/^(?:tchau|(?:muito )?obrigad[oa]|valeu|(?:e |era )?so isso(?: mesmo)?|fech(?:a|ar|e)|pode fechar|sair|sai|nada|nao|nao,? obrigad[oa]|mais nada|falou|parar?|parar? de ouvir|silencio|(?:deixa|deixe) (?:pra|para) la|esquece|deixa quieto)$/.test(n)) return { a: 'tchau' };

  // corrigir o que acabou de ser lançado
  if (c.ultimo && (m = /^(?:(?:nao|na verdade|alias|errei|quis dizer|quero dizer|corrig\w*|mud(?:a|ar|e|ei)|troc(?:a|ar|ou)|troque|passa(?:r)?|era|e|foi|sao|eram)\b[,. ]*)+/.exec(n)) && n.split(' ').length <= 9) {
    const g = new Frase(o); g.apaga(0, m[0].length); g.tira(/\b(?:o valor|a categoria|a data|o dia|isso|esse|ele|a descricao|o nome|a conta)\b/);
    const val = valores(g)[0]; if (val) g.apaga(val.i, val.q);
    const seu = raizes(c.ultimo.d).concat('gasto', 'lancamento', 'compra'), data = dataDita(g, c.hoje), k = contaDita(g, c), resto = g.resto(), d = val && raizes(resto).every(w => seu.includes(w)) ? '' : resto, cat = d ? acharCat(d, c.ultimo.t, c) : null, x = { a: 'corrigir', ...(val && { v: val.v }), ...(data && { data }), ...(k?.conta && { conta: k.conta }), ...(d && /\bdescricao|nome\b/.test(n) ? { d: maiu(d) } : cat && { cat }) };
    if (Object.keys(x).length > 1 && !(val && d) && (!d || cat || x.d)) return x;
  }

  // só a conta, o dia ou a categoria, logo depois de lançar: "no nubank", "ontem", "mercado"
  if (c.ultimo && n.split(' ').length <= 4 && !/\d/.test(n.replace(/\bdia \d+/, ''))) {
    const g = new Frase(o), data = dataDita(g, c.hoje), k = contaDita(g, c), d = plano(g.resto()), cat = d && c.cats.find(y => y.t === c.ultimo.t && plano(y.n) === d)?.id;
    if (d ? cat : data || k?.conta) return { a: 'corrigir', ...(data && { data }), ...(k?.conta && { conta: k.conta }), ...(cat && { cat }) };
  }

  // tarefas vêm antes do dinheiro: "me lembra de pagar 50 para o João"
  m = /^(?:(?:coloc|adicion|anot|registr|cri|bot)(?:a|ar|e|ei|ue) (?:(?:uma|um|a|as|o|na|nas|nos|minha|minhas|mais|outra|nova|lista de) )*)?(?:nova )?(?:tarefas?|pendencias?|lembretes?|afazer|lista)\b[:,]? *(?:de |para |pra |que |a )?(.+)$/.exec(n) || /^(?:anot|registr|escrev|salv)\w* (?:para |pra |que )(?:eu )?(?:(?:preciso|tenho que|tenho de|nao esquecer(?: de)?) )?(.+)$/.exec(n) || /^(?:me |nao me |nao )?(?:lembr(?:a|ar|e)|deix(?:a|e) (?:eu )?esquecer|esquec(?:er|a|e))(?:-me)?(?: eu)? (?:de |que |pra |para |do |da )?(.+)$/.exec(n) || /^(?:eu )?(?:(?:preciso|tenho que|tenho de) (?!saber)|vou (?=(?:pagar|comprar|ligar|levar|mandar|buscar|resolver)\b))(.+)$/.exec(n);
  if (m && !/^(?:feita|concluida|pronta)/.test(m[1])) { const g = new Frase(o.slice(n.length - m[1].length, n.length)), data = dataDita(g, c.hoje, true), t = maiu(g.resto()); if (t) return { a: 'tarefa', t: t.slice(0, 140), data }; }

  // "não paguei a internet" e "já paguei a internet?" perguntam pela conta; nunca pagam
  if (/^(?:eu |ainda |hoje |ontem )*nao (?:paguei|pago|gastei|comprei|recebi|guardei|peguei)\b/.test(n) || (/\?$/.test(n) && /\b(?:paguei|recebi|foi pag[ao]|caiu)\b/.test(n) && !/\bquant[oa]s?\b/.test(n))) {
    const g = new Frase(o); g.tira(/^(?:(?:eu|ainda|hoje|ontem|ja|nao|a|o) )*(?:paguei|pago|gastei|comprei|recebi|guardei|peguei|caiu)\b/); g.tira(/\b(?:foi )?pag[ao]\b/); g.tira(/\?+$/);
    const fx = melhor(g.resto(), c.fixas.map(x => ({ ...x, id: x.chave })), 0.5);
    return fx ? { a: 'pergunta', q: 'paga', chave: fx.chave } : null;
  }
  const q = pergunta(new Frase(o.replace(/[.!]+$/, '')), c);
  if (q) return q;
  if (INTERROGA.test(n) || (/\?$/.test(n) && PASSADO.test(n))) return null; // pergunta que o app não sabe responder nunca vira registro
  // criar hábito, meta ou bloco e apagar lançamento antigo pedem a tela
  if (/^(?:(?:cri(?:a|ar|e)|adicion(?:a|ar|e)|coloc(?:a|ar)|faz(?:er)?|quero) )?(?:(?:um|uma|o|a|mais) )?(?:nov[oa] )?(habito|meta|bloco|conta|cartao|limite|categoria)\b/.test(n) && /^(?:cri|adicion|coloc|faz|quero|nov)/.test(n) && !/\d|\bcategoria\b.*\d/.test(n)) return { a: 'abrir', ...{ habito: { ir: '#/rotina/habitos', n: 'Hábitos' }, bloco: { ir: '#/rotina/semana', n: 'Semana' } }[/habito|bloco/.exec(n)?.[0]] || { ir: '#/financas/planejar', n: 'Planejar' }, criar: true };
  if (/^(?:apag|delet|remov|exclu)\w* /.test(n)) return { a: 'abrir', ir: '#/financas/extrato', n: 'Extrato', apagar: true };
  if (/^(?:mud|troc|troqu|corrig|alter|edit)\w* /.test(n)) return { a: '?', txt: o, corrigir: true };

  if ((m = /^(?:me )?(?:abr(?:e|ir|a)|mostr(?:a|ar|e)|vai (?:para|pra|pro|em)|ir (?:para|pra|pro)|entr(?:a|ar) (?:em|n[oa])|volta (?:para|pra|pro)|quero ver|ver)\b *(?:a tela (?:de |d[oa] )?|a aba (?:de |d[oa] )?|a area (?:de |d[oa] )?|n[oa] |o |a |as |os )?(?:meus? |minhas? )?(.+)$/.exec(n))) { const t = TELAS.find(([re]) => re.test(m[1].trim())); if (t) return { a: 'abrir', ir: t[1], n: t[2] }; }

  if (/^(?:eu )?(?:(?:me perdi|(?:to|estou) (?:perdid[oa]|distraid[oa]|sem foco|desfocad[oa])|perdi o foco|me distrai)|(?:me (?:da|manda|fala|diz) )?(?:uma )?(?:mensagem|motivacao|frase))\b[^\d]*$/.test(n)) return { a: 'abrir', ir: /mensagem|motivacao|frase/.test(n) ? '#/rotina/msg' : '#/rotina/msg?r=0', n: 'a mensagem' };

  // foco e estudo
  const doFoco = /\b(?:foco|focar|cronometro|pomodoro|timer|sessao|estud\w*)\b/.test(n);
  if (/^(?:paus(?:a|ar|e|ei)|dar? um tempo|segura)\b/.test(n) && (doFoco || c.foco || !/ /.test(n)) && !/\d/.test(n)) return { a: 'foco', faz: 'pausar' };
  if (/^(?:continu(?:a|ar|e)|retom(?:a|ar|e)|despaus(?:a|ar)|volt(?:a|ar|ei)(?: a| ao| pro| para o)?)\b/.test(n) && (doFoco || c.foco || !/ /.test(n)) && !/\d/.test(n)) return { a: 'foco', faz: 'continuar' };
  if (/^(?:termin(?:a|ar|e|ei)|encerr(?:a|ar|e|ei)|finaliz(?:a|ar|e|ei)|acab(?:a|ar|ei|ou)|par(?:a|ar|e|ei)|conclu(?:i|ir|a))\b/.test(n) && doFoco && !/\bbloco\b/.test(n)) return { a: 'foco', faz: 'terminar', ...questoes(f) };
  if (new RegExp(`^(?:${COMECA} )?(?:(?:a|o|um|uma|em|de) )*(?:foco|focar|pomodoro|cronometro|timer|estudar)\\b`).test(n) || new RegExp(`^${COMECA} .*\\b(?:foco|estudar|estudo)\\b`).test(n) || (new RegExp(`^${COMECA}\\b(?! pel)`).test(n) && melhor(new Frase(o.replace(/\d+ ?(?:h\w*|min\w*)?/g, ' ')).resto(), c.materias, 0.5)?.nota > 1)) { const pomo = f.tem(/\bpomodoro\b/), min = duracaoDita(f), tipo = tipoDito(f); return { a: 'foco', faz: 'comecar', min, pomo, tipo, mat: melhor(f.resto(), c.materias, 0.5)?.id || null }; }
  if (/^(?:eu |hoje |ontem |ja )*(?:estudei|revisei)\b/.test(n) || (POE.test(n) && /\b(?:estudo|sessao)\b/.test(n) && /\d ?(?:h|min)/.test(n)) || (/^(?:fiz|resolvi)\b.*\b(?:questoes|simulado|redacao)\b/.test(n))) {
    const x = questoes(f), min = duracaoDita(f), data = dataDita(f, c.hoje) || c.hoje, tipo = tipoDito(new Frase(o)) || 'questoes', mat = melhor(f.resto(), c.materias, 0.5)?.id || null;
    return { a: 'estudei', min, ...x, tipo, mat, data };
  }

  // água, peso, sono e comida
  const reais = /r\$|\b(?:reais|conto|contos|centavos|gastei|paguei|comprei|custou|conta de)\b/.test(n);
  if (!reais && (/\bagua\b/.test(n) || /^(?:eu |ja )*(?:bebi|tomei) \S+ ?(?:ml|l|litros?|copos?|garraf\w+)\b[^a-z]*$/.test(n)) && (/\b(?:bebi|tomei|beber|bebe)\b/.test(n) || /\d ?(?:ml|l|litros?|copos?|garraf\w+)\b|\bmeio litro\b|\bcopo\b|\b\d{3,4} (?:de )?agua\b|\bagua \d{3,4}\b/.test(n))) {
    m = /(\d+(?:[.,]\d+)?|meio) ?(ml|mililitros?|litros?|l|copos?|garrafas?|garrafinhas?)\b(?: e (meio))?/.exec(n) || /\b(\d{3,4})( )?(?:de )?/.exec(n);
    const x = m ? (m[1] === 'meio' ? 0.5 : parseFloat(m[1].replace(',', '.'))) + (m[3] ? 0.5 : 0) : 1, un = m?.[2]?.trim() || (m ? 'ml' : 'copo'), ml = Math.round(x * (/^m/.test(un) ? 1 : /^l/.test(un) ? 1000 : /^g/.test(un) ? 500 : 250));
    return ml > 0 && ml <= 5000 ? { a: 'agua', ml, data: dataDita(f, c.hoje) || c.hoje } : null;
  }
  if (!reais && /\b(?:peso|pesei|pesando|balanca)\b|\b(?:to|estou|tou) com \d{2,3}\S* ?(?:kg|quilos?)\b/.test(n) && (m = /(\d{2,3}(?:[.,]\d{1,2})?)(?: ?(?:kg|quilos?))?(?: e (meio|\d{1,3})(?: gramas?)?)?/.exec(n))) { const kg = parseFloat(m[1].replace(',', '.')) + (m[2] === 'meio' ? 0.5 : m[2] ? +m[2] / (m[2].length === 3 ? 1000 : m[2].length === 2 ? 100 : 10) : 0); if (kg >= 25 && kg <= 350) return { a: 'peso', kg: Math.round(kg * 100) / 100, data: dataDita(f, c.hoje) || c.hoje }; }
  if (!reais && /\b(?:dormi|dormir|deitei|deitar|acordei|levantei)\b/.test(n)) {
    const AS = '(?:(?:a|as|a[s]? umas|la pelas|umas|por volta d[ae]s?) )?';
    m = new RegExp(`\\b(?:dormi|deitei|(?:fui )?(?:dormir|deitar)) ${AS}(.+?),? (?:e )?(?:acordei|levantei) ${AS}(.+)$`).exec(n);
    if (m) { const d = horaDita(m[1]), a = horaDita(m[2]); if (d != null && a != null) return { a: 'sono', d: d >= 60 && d < 720 && d > a ? d + 720 : d === 0 ? 0 : d, ac: a, data: c.hoje }; }
    if ((m = /^(?:eu |ontem |hoje )*(?:dormi|deitei|(?:fui )?(?:dormir|deitar)) (?:as?|umas|la pelas|por volta d[ae]s?) (.+)$/.exec(n)) && (m = horaDita(m[1])) != null) return { a: 'sono', d: m >= 60 && m < 720 && m > 300 ? m + 720 : m, data: c.hoje };
    if ((m = new RegExp(`^(?:eu |hoje )*(?:acordei|levantei) ${AS}(.+)$`).exec(n)) && (m = horaDita(m[1])) != null) return { a: 'sono', ac: m, data: c.hoje };
    const min = duracaoDita(f); if (min >= 60 && min <= 960) return { a: 'sono', min, data: c.hoje };
  }
  // hábitos de evitar: "comi açúcar" é falha de "Sem açúcar"; "não comi açúcar" cumpre
  if (!reais && /^(?:eu |hoje |ontem )*(?:nao |fiquei sem |passei o dia sem )?\w+(?:ei|i|iu|sem)\b/.test(n)) for (const h of c.habitos.filter(x => x.tipo === 'evitar')) {
    const alvo = raizes(h.n).filter(w => !/^(?:sem|nao|zero|evitar|parar|menos|nada|ficar|longe|fora|desligado|guardado|bloqueado)$/.test(w)), tem = raizes(n.replace(/\bbatatas?[- ]doces?\b/g, 'batata'));
    if (alvo.length && alvo.every(w => tem.some(y => parentes(w, y)))) return { a: 'habito', id: h.id, data: /\bontem\b/.test(n) ? soma(c.hoje, -1) : c.hoje, ...(!/\b(?:nao|sem|nada|longe|fora|deslig\w+|guard\w+|bloque\w+|evitei|resisti)\b/.test(n) && { nega: true }) };
  }
  if (!reais && /^(?:eu |hoje |ja |no \w+ )*(?:comi|comemos|almocei|jantei|lanchei|tomei|bebi)\b/.test(n)) { const x = comida(f, c); if (x) return x; }

  // o tipo do dia
  if ((m = /(?:\bhoje(?: (?:e|vai ser|sera|foi|tem|ta|teve|vai ter|vou (?:ter|fazer)|fiz))?|\bdia (?:de|foi de|e de)|^dia|\bmodo|\bmarca (?:hoje|o dia) como)\b(?: (?:um|dia|de|so|dia de))* (folga|pauleira|corrido|puxado|hora extra|descanso|sem academia|sem treino|normal)\b/.exec(n)) && !reais) return { a: 'modo', modo: { folga: 'folga', pauleira: 'pauleira', corrido: 'pauleira', puxado: 'pauleira', 'hora extra': 'extra', descanso: 'descanso', 'sem academia': 'descanso', 'sem treino': 'descanso', normal: 'normal' }[m[1]], data: c.hoje };
  if (/^(?:comec(?:a|ar|e)|inici(?:a|ar|e)|bora|vamos|vou|partiu)\b.*\b(?:trein(?:o|ar)|malhar|academia)\b/.test(n)) return { a: 'treinar' };

  return (!reais || !/\d/.test(n)) && habito(o, n, c, reais) || varios(o, c);
}

/** Marcar hábito, bloco ou pendência: "fiz leitura", "li 10 páginas", "marca o inglês", "não treinei". */
function habito(o, n, c, reais) {
  const f = new Frase(o), poe = POE.test(n); f.tira(/[.!]+$/);
  const sem = /\bsem\b/.test(n), nega = /^(?:eu |hoje |ontem )*nao\b/.test(n) || /\bfalhei\b|\bcai n[oa]\b/.test(n), pula = /^(?:pul(?:a|ar|e|ei)|tir(?:a|ar|e))\b/.test(n), des = /^desmarc/.test(n), fim = /^(?:conclui|terminei|acabei|finalizei|completei|cumpri|resolvi)\b/.test(n);
  let verbo = f.tira(/^(?:eu |hoje |ontem |ja )*(?:(?:nao )?(?:fiz|consegui|cumpri)|falhei(?: em| n[oa])?|cai n[oa]|fiquei|marc(?:a|ar|ue|ei)|desmarc(?:a|ar|ue)|pul(?:a|ar|e|ei)|tir(?:a|ar|e)|conclui|terminei|acabei|finalizei|completei|resolvi|check(?: em)?|fui (?:a|na|no|ao|para [ao]|pra|pro)|feito|nao)\b/), data = /\bontem\b/.test(n) ? soma(c.hoje, -1) : c.hoje;
  dataDita(f, c.hoje); f.tira(/^\W*(?:como )?(?:feit[oa]|o habito(?: de)?|habito(?: de)?|a tarefa(?: de)?|tarefa(?: de)?|a pendencia(?: de)?)\b/); f.tira(/\bcomo feit[oa]\b/);
  const bloco = f.tira(/\b(?:o )?bloco(?: d[eoa]s?)?\b/);
  let v = null, un = null;
  const min = duracaoDita(f), qt = min == null && f.tira(/\b(\d+(?:[.,]\d+)?) ?(paginas?|pag|minutos?|min|vezes|x|copos?|km|capitulos?|repeticoes|flexoes|unidades?)?\b/);
  if (min != null) { v = min; un = 'min'; } else if (qt) { v = parseFloat(qt[1].replace(',', '.')); un = qt[2] || null; }
  if (poe && (min != null || qt?.[2] || !qt)) verbo = f.tira(POE) || verbo; // em "coloca 35 em alimentação", o 35 é dinheiro
  const d = f.resto(); if (!d) return null;
  if (reais) { const t = /^(?:eu |hoje |ja )*comprei\b/.test(n) && melhor(d, c.tarefas, 0.99); return t ? { a: 'feita', id: t.id } : null; } // "paguei a academia" é conta, não treino
  const fez = /^(?:eu |hoje |ontem |ja )*\w+(?:ei|i|iz)\b/.test(n), pend = melhor(d, c.tarefas, 0.5);
  if (pend?.nota > 1.4 && fez && !nega) return { a: 'feita', id: pend.id };
  const treino = /\b(?:trein\w+|malh\w+|academia|musculacao)\b/.test(n) && c.habitos.find(h => h.auto === 'treino');
  const h = !bloco && (treino || melhor(d, c.habitos, 0.5)), t = !h && pend, b = !h && !t && melhor(d, c.blocos, 0.5);
  if (h && (treino || h.nota > 1.7 || ((verbo || fez) && h.nota >= 1.2))) { const evita = c.habitos.find(x => x.id === h.id).tipo === 'evitar'; return { a: 'habito', id: h.id, data, ...(v != null && { v, un }), ...(pula ? { pula } : des ? { des } : evita ? (nega && !/^(?:eu |hoje |ontem )*nao\b/.test(n) ? { nega: true } : {}) : nega || sem ? { nega: true } : {}) }; }
  if (t && (fim || /\b(?:tarefa|pendencia)\b/.test(n) || /^(?:marc|fiz|feito|resolvi|ja )/.test(n) || (t.nota > 1.85 && /^(?:eu |hoje |ja )*\w+(?:ei|i|iz)\b/.test(n))) && !nega) return { a: 'feita', id: t.id };
  if (b && (verbo || bloco || (b.nota > 1.85 && /^(?:eu |hoje |ja )*\w+(?:ei|i|iz)\b/.test(n))) && !nega && !pula) return { a: 'bloco', id: b.id, des, data };
  return null;
}

/** A resposta para uma pergunta que o app acabou de fazer ("De quanto?", "Para qual meta?", "Quantas você acertou?"). */
function resposta(o, c) {
  const f = new Frase(o), e = c.espera, n = f.n;
  if (o.split(' ').length > 9 || /^(?:desfa|cancel|abr|quant|gastei|paguei|comprei|recebi|coloc|bot|anot|registr|marc|bebi|comi|comec)/.test(n)) return null;
  if (e.falta === 'meta') { const m = melhor(o, c.metas, 0.3); return m && { ...e.cmd, meta: m.id }; }
  if (e.falta === 'cartao') { const k = melhor(o, c.contas.filter(x => x.tipo === 'cartao'), 0.3); return k && { ...e.cmd, conta: k.id }; }
  if (e.falta === 'min') {
    const q = questoes(f), min = duracaoDita(f) ?? (/^(?:foi |foram |uns |umas )*(\d{1,3})$/.exec(n)?.[1] || null);
    return min ? { ...e.cmd, min: typeof min === 'string' ? (+min < 10 ? min * 60 : +min) : min, ...q } : null; // "2" são duas horas; "40", quarenta minutos
  }
  if (e.falta === 'acertos') {
    const ns = [...n.matchAll(/\b\d{1,3}\b/g)].map(m => +m[0]);
    if (!ns.length) return /\b(?:zero|nenhum|nenhuma|nada)\b/.test(n) ? { a: 'acertos', id: e.id, q: e.q || 0, c: 0 } : null;
    const dois = ns.length > 1, q = dois ? Math.max(ns[0], ns[1]) : e.q || (/\bacert|\bcert/.test(n) ? 0 : ns[0]), c2 = dois ? Math.min(ns[0], ns[1]) : e.q ? Math.min(e.q, ns[0]) : null;
    return { a: 'acertos', id: e.id, q, ...(c2 != null && { c: c2 }) };
  }
  const val = valores(f)[0];
  if (e.falta === 'v') { const x = val && dinheiro(o, c, e.cmd); return !val ? null : { ...e.cmd, v: val.v, ...(x?.a === 'lanc' && !e.cmd.d && x.d && { d: x.d, cat: x.cat }), ...(x?.conta && { conta: x.conta }) }; }
  if (e.falta === 'd' && !val) { f.tira(/^(?:foi|era|e|com|em)\b/); const data = dataDita(f, c.hoje), k = contaDita(f, c), d = f.resto(), cat = d && acharCat(d, c.ultimo?.t || 'd', c); return d ? { a: 'corrigir', d: maiu(d), ...(cat && { cat }), ...(data && { data }), ...(k?.conta && { conta: k.conta }) } : null; }
  return null;
}

const ORDEM = '(?:coloca|bota|anota|registra|adiciona|lanca|gastei|paguei|comprei|recebi|guardei|marca|bebi|tomei|comi|li|treinei|estudei|meditei|comeca|inicia|abre|me lembra)';
export function entender(frase, c) {
  const o = limpar(frase);
  if (!o) return [];
  if (c.espera) { const r = resposta(o, c); if (r) return [r]; }
  const lista = x => [].concat(x || []), n = plano(o);
  // duas ordens na mesma frase: "bebi 500 ml de água e marca leitura"
  if (!/\b(?:lembra|lembrar|tarefa|pendencia|preciso)\b/.test(n)) {
    const ps = []; let i = 0;
    for (const m of n.matchAll(new RegExp(`(?:\\s*[,;.]\\s*(?:e |depois |tambem )?|\\s+(?:e|depois|tambem|ai)\\s+(?:depois |tambem )?)(?=${ORDEM}\\b)`, 'g'))) if (m.index > 0) { ps.push(o.slice(i, m.index)); i = m.index + m[0].length; }
    if (ps.length) { ps.push(o.slice(i)); const r = ps.map(p => lista(uma(p, c))); if (r.every(x => x.length)) return r.flat(); }
  }
  const r = lista(uma(o, c));
  return r.length ? r : [{ a: '?', txt: o }];
}
