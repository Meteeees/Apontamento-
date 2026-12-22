/*
 * Fusão dos dados entre aparelhos.
 * Cada registro é visto como folhas (caminho → valor) e cada folha guarda a hora da última mudança. Juntar é ficar com a folha mais
 * nova: um hábito marcado no celular e outro no tablet, no mesmo dia, ficam os dois. A ordem de chegada não importa e receber a mesma
 * coisa duas vezes não muda nada.
 *
 * Caminhos: '' é o registro, '/h/abc' é o campo abc dentro de h, '/#x' é o item de id x de uma lista. Um objeto é a folha {} mais os
 * campos dele; uma lista de objetos com id é a folha { o: [ids na ordem] } mais os itens; as outras listas contam como um valor só.
 * Apagar guarda a hora em x. Uma folha vale se for mais nova que o último "apagado" dela e de tudo que está acima dela, e se o que
 * está acima existir. Por isso apagar um registro (x['']) e criar de novo, ou mexer de um lado e apagar do outro, dá sempre o mesmo fim.
 *
 * Ficha de um registro (loja s_meta): { k: 'loja|id', b: hora das folhas que não têm hora própria, p: { caminho: hora },
 *   x: { caminho: hora em que foi apagado }, g: { caminho: [hora, valor] } folhas que ainda não aparecem (chegaram antes do resto),
 *   o: { caminho: [ids] } a ordem certa de uma lista, quando algum item dela ainda não chegou ou está fora da ordem,
 *   q: 1 (tudo) ou { caminho: 1 }, o que mudou aqui e ainda não entrou em um pacote fechado; s: 1 quando há q (índice) }
 * Hora = milissegundos × 16 + vaga do aparelho, para nunca empatar entre dois aparelhos.
 */
export const PASSO = 16;
export const horaDe = (ms, vaga) => ms * PASSO + vaga;
const logoDepois = (t, vaga) => (Math.floor(Math.max(0, t) / PASSO) + 1) * PASSO + vaga;

const nomeia = k => String(k).replace(/~/g, '~0').replace(/\//g, '~1').replace(/^#/, '~2');
const desnomeia = k => k.replace(/~2/g, '#').replace(/~1/g, '/').replace(/~0/g, '~');
const objeto = x => x !== null && typeof x === 'object' && !Array.isArray(x);
const temId = x => objeto(x) && (typeof x.id === 'string' || typeof x.id === 'number');
const porId = a => a.every(temId) && new Set(a.map(x => String(x.id))).size === a.length;
export const igual = (a, b) => a === b || (a !== null && b !== null && typeof a === 'object' && typeof b === 'object' && JSON.stringify(a) === JSON.stringify(b));

/** Desmonta um valor. op: { atomico: o registro inteiro é uma folha só, fora: caminhos que são de cada aparelho }. */
export function folhas(v, op = {}) {
  const out = new Map();
  const anda = (x, p) => {
    if (x === undefined || typeof x === 'function') return;
    if (op.atomico || x === null || typeof x !== 'object') out.set(p, x);
    else if (!Array.isArray(x)) { out.set(p, {}); for (const k of Object.keys(x)) anda(x[k], `${p}/${nomeia(k)}`); }
    else if (porId(x)) { out.set(p, { o: x.map(y => y.id) }); for (const y of x) anda(y, `${p}/#${nomeia(y.id)}`); }
    else out.set(p, x);
  };
  anda(v, '');
  for (const f of op.fora || []) out.delete(f);
  return out;
}

/** Monta o valor. F: Map caminho → [hora, valor]; X: { caminho: apagado }. Devolve o valor, os caminhos que aparecem nele e as listas que saíram com outra ordem. */
export function montar(F, X = {}, op = {}) {
  const no = () => ({ f: new Map(), h: -1 }), raiz = no(), vistos = new Set(), ordens = {};
  for (const [p, [h, v]] of F) {
    let n = raiz;
    if (p && !op.atomico) for (const k of p.slice(1).split('/')) { let c = n.f.get(k); if (!c) n.f.set(k, c = no()); n = c; }
    n.v = v; n.h = h;
  }
  const valor = (n, p, corte) => {
    const c = Math.max(corte, X[p] ?? -1);
    if (n.h <= c) return undefined;
    vistos.add(p);
    if (op.atomico || !objeto(n.v)) return n.v;
    if (!n.v.o) {
      const o = {};
      for (const [k, f] of n.f) if (k[0] !== '#') { const x = valor(f, `${p}/${k}`, c); if (x !== undefined) o[desnomeia(k)] = x; }
      return o;
    }
    const itens = new Map(), out = [];
    for (const [k, f] of n.f) if (k[0] === '#') { const x = valor(f, `${p}/${k}`, c); if (temId(x)) itens.set(String(x.id), x); }
    for (const id of n.v.o) { const x = itens.get(String(id)); if (x) { out.push(x); itens.delete(String(id)); } }
    for (const id of [...itens.keys()].sort()) out.push(itens.get(id)); // item que o outro aparelho criou fora desta ordem vai para o fim
    if (!igual(out.map(x => x.id), n.v.o)) ordens[p] = n.v.o;
    return out;
  };
  return { valor: valor(raiz, '', -1), vistos, ordens };
}

const horaNa = (m, p) => m.p?.[p] ?? m.b ?? 0;
/** Todas as folhas de um registro com a hora de cada uma: as que aparecem no valor e as guardadas. */
function abrir(atual, m, op) {
  const F = new Map();
  for (const [p, v] of folhas(atual, op)) F.set(p, [horaNa(m, p), m.o?.[p] ? { o: m.o[p] } : v]);
  for (const p in m.g || {}) F.set(p, m.g[p]);
  return F;
}
/** Joga fora o que nunca mais vai valer: folhas e marcas mais velhas que o "apagado" de algo acima delas. */
function podar(F, X) {
  const corte = (p, eu) => { let c = eu ? X[p] ?? -1 : -1; for (let i = p.lastIndexOf('/'); i >= 0; i = p.lastIndexOf('/', i - 1)) { c = Math.max(c, X[p.slice(0, i)] ?? -1); if (!i) break; } return c; };
  for (const [p, [h]] of F) if (h <= corte(p, true)) F.delete(p);
  for (const p in X) if (X[p] <= corte(p, false)) delete X[p];
}
const cheio = o => { for (const k in o) return true; return false; };
/** Fecha o registro: valor montado e ficha enxuta. */
function fechar(k, F, X, q, op) {
  podar(F, X);
  const { valor, vistos, ordens } = montar(F, X, op), n = { k, b: 0 }, conta = new Map(), p = {}, g = {};
  for (const c of vistos) { const h = F.get(c)[0]; conta.set(h, (conta.get(h) || 0) + 1); }
  if (conta.size) n.b = [...conta].reduce((a, c) => c[1] > a[1] ? c : a)[0]; // a hora mais comum vira a base; só as outras ocupam espaço
  for (const [c, f] of F) if (!vistos.has(c)) g[c] = f; else if (f[0] !== n.b) p[c] = f[0];
  if (cheio(p)) n.p = p;
  if (cheio(X)) n.x = X;
  if (cheio(g)) n.g = g;
  if (cheio(ordens)) n.o = ordens;
  if (q === 1 || cheio(q)) { n.q = q; n.s = 1; }
  return { valor, ficha: n };
}

/** Copia para "valor" as partes que são de cada aparelho. */
function comLocais(valor, de, fora) {
  for (const f of fora || []) {
    const ks = f.slice(1).split('/').map(desnomeia), fim = ks.pop();
    let a = de, b = valor;
    for (const k of ks) { a = a?.[k]; if (objeto(b) && !objeto(b[k]) && objeto(a)) b[k] = {}; b = b?.[k]; }
    if (objeto(b) && a?.[fim] !== undefined) b[fim] = a[fim];
  }
  return valor;
}

/**
 * Uma gravação deste aparelho: compara com o que havia e anota o que mudou. "novo" undefined apaga.
 * base: o que a tela tinha quando mudou, se for diferente do que está no banco agora (chegou algo de outro aparelho no meio).
 * Devolve { valor, ficha } ou null se não há nada para anotar.
 */
export function anotar(k, atual, m, novo, hora, op = {}, base = atual) {
  const vaga = hora % PASSO, A = folhas(base, op), N = folhas(novo, op), muda = [], sai = [];
  for (const [p, v] of N) if (!A.has(p) || !igual(A.get(p), v)) muda.push(p);
  for (const p of A.keys()) if (!N.has(p)) sai.push(p);
  if (!muda.length && !sai.length) return null;
  m ||= { k, b: 0 };
  const F = abrir(atual, m, op), X = { ...m.x };
  // relógio atrasado não faz a mudança de agora perder para uma antiga
  let h = hora;
  for (const p of [...muda, ...sai]) h = Math.max(h, logoDepois(F.get(p)?.[0] ?? 0, vaga));
  for (const p in X) h = Math.max(h, logoDepois(X[p], vaga));
  const some = p => { F.delete(p); X[p] = h; };
  for (const p of muda) F.set(p, [h, N.get(p)]);
  if (sai.includes('')) some(''); else sai.forEach(some);
  let extra = [];
  if (cheio(m.g) && novo !== undefined && base === atual) { extra = [...montar(F, X, op).vistos].filter(p => !N.has(p)); extra.forEach(some); } // folha guardada não aparece de surpresa
  const q = m.q === 1 || muda.includes('') && !A.has('') || novo === undefined ? 1 : { ...m.q };
  if (q !== 1) for (const p of [...muda, ...sai, ...extra]) q[p] = 1;
  const r = fechar(k, F, X, q, op);
  return { ficha: r.ficha, valor: base === atual ? novo : comLocais(r.valor, novo, op.fora) };
}

/** O que mandar de um registro: { f: { hora: { caminho: valor } }, x: { hora: [caminhos] } }. tudo: o registro inteiro. */
export function empacotar(m, atual, op = {}, tudo = false) {
  const q = tudo ? 1 : m.q, r = {}, f = {}, x = {};
  if (!q) return null;
  for (const [p, [h, v]] of abrir(atual, m, op)) if (q === 1 || q[p]) (f[h] ||= {})[p] = v;
  for (const p in m.x || {}) if (q === 1 || q[p]) (x[m.x[p]] ||= []).push(p);
  if (cheio(f)) r.f = f;
  if (cheio(x)) r.x = x;
  return r;
}

/** Junta o que veio de outro aparelho. Devolve { valor, ficha, mudou } ou null se nada era novidade. */
export function juntar(k, atual, m, r, op = {}) {
  m ||= { k, b: 0 };
  const fora = new Set(op.fora), F = abrir(atual, m, op), X = { ...m.x };
  let novidade = false;
  for (const t in r.f || {}) for (const p in r.f[t]) {
    const h = +t, v = r.f[t][p], tem = F.get(p);
    if (fora.has(p) || h <= (X[p] ?? -1)) continue;
    if (!tem || h > tem[0] || (h === tem[0] && !igual(v, tem[1]) && JSON.stringify(v) > JSON.stringify(tem[1]))) { F.set(p, [h, v]); novidade = true; }
  }
  for (const t in r.x || {}) for (const p of r.x[t]) if (+t > (X[p] ?? -1)) { X[p] = +t; if (F.get(p)?.[0] <= +t) F.delete(p); novidade = true; }
  if (!novidade) return null;
  const n = fechar(k, F, X, m.q, op);
  if (n.valor !== undefined) comLocais(n.valor, atual, op.fora);
  return { ...n, mudou: !igual(atual, n.valor) };
}
