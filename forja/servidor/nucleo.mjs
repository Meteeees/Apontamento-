/*
 * Serviço do Forja. Faz duas coisas, sem saber de quem são os dados nem o que dizem:
 * 1. Acorda o celular na hora combinada (Web Push). Guarda só o endereço de aviso do aparelho e uma lista de horários; o aviso sai
 *    vazio e o texto nasce no aparelho, em ../sw.js.
 * 2. Passa pacotes cifrados de um aparelho para o outro (sincronia). A chave nunca chega aqui: só os aparelhos têm.
 *    Cada aparelho escreve apenas na vaga dele, então não existe disputa de gravação e nada aqui depende de gravação condicional.
 */
import { createHash, webcrypto as wc } from 'node:crypto';

export const ORIGEM = 'https://meteeees.github.io', GIRO = 56 * 1440; // a lista cobre 56 dias; sem o app abrir, ela se repete
const APARELHOS = 20, TAMANHO = 60000, VENCE = 200 * 1440, CASAS = [/^fcm\.googleapis\.com$/, /^updates\.push\.services\.mozilla\.com$/, /(^|\.)push\.apple\.com$/, /\.notify\.windows\.com$/];
const b64 = x => Buffer.from(x).toString('base64url'), minutoDe = ms => Math.floor(ms / 6e4), resumo = e => createHash('sha256').update(e).digest('hex'), nome = e => 'ap/' + resumo(e);

/** O par de chaves nasce aqui na primeira vez e a parte secreta nunca sai do armazenamento do serviço. */
export async function chaves(caixa) {
  const tem = await caixa.get('chaves', { type: 'json' });
  if (tem) return tem;
  const par = await wc.subtle.generateKey({ name: 'ECDSA', namedCurve: 'P-256' }, true, ['sign', 'verify']);
  await caixa.setJSON('chaves', { publica: b64(await wc.subtle.exportKey('raw', par.publicKey)), secreta: await wc.subtle.exportKey('jwk', par.privateKey) }, { onlyIfNew: true });
  return caixa.get('chaves', { type: 'json' });
}

/** Manda um aviso vazio. Devolve o código de resposta do serviço de push (0 se nem chegou lá). */
export async function empurrar(ch, endereco, { agora = Date.now(), busca = fetch } = {}) {
  const corpo = `${b64(JSON.stringify({ typ: 'JWT', alg: 'ES256' }))}.${b64(JSON.stringify({ aud: new URL(endereco).origin, exp: Math.floor(agora / 1000) + 12 * 3600, sub: ORIGEM }))}`;
  const chave = await wc.subtle.importKey('jwk', ch.secreta, { name: 'ECDSA', namedCurve: 'P-256' }, false, ['sign']);
  const assina = b64(await wc.subtle.sign({ name: 'ECDSA', hash: 'SHA-256' }, chave, Buffer.from(corpo)));
  try {
    const r = await busca(endereco, { method: 'POST', headers: { authorization: `vapid t=${corpo}.${assina}, k=${ch.publica}`, ttl: '900', urgency: 'high', topic: 'forja' }, signal: AbortSignal.timeout(8000) });
    return r.status;
  } catch (e) { return 0; }
}
const morto = s => s === 403 || s === 404 || s === 410;

/** Há toque entre "de" (fora) e "ate" (dentro)? Depois do fim da lista, vale o mesmo dia da semana e a mesma hora de 56 dias antes. */
export function tocaEntre({ t, f }, de, ate) {
  const tem = new Set(t);
  for (let m = de + 1; m <= ate; m++) if (tem.has(m > f ? m - GIRO * Math.ceil((m - f) / GIRO) : m)) return true;
  return false;
}

/** Roda a cada cinco minutos. Guarda até onde já foi, para não perder nem repetir horário se uma rodada atrasar. */
export async function tocar(caixa, op = {}) {
  const ate = minutoDe(op.agora ?? Date.now()), de = Math.max((await caixa.get('ate', { type: 'json' })) ?? ate - 5, ate - 15);
  if (de >= ate) return 0;
  await caixa.setJSON('ate', ate);
  if (ate % 60 < 5) await limparCodigos(caixa, ate);
  const { blobs } = await caixa.list({ prefix: 'ap/' }), ch = blobs.length ? await chaves(caixa) : null;
  const foi = await Promise.all(blobs.map(async ({ key }) => {
    const a = await caixa.get(key, { type: 'json' });
    if (!a) return 0;
    if (ate - a.em > VENCE) { await caixa.delete(key); return 0; }
    if (!tocaEntre(a, de, ate)) return 0;
    if (morto(await empurrar(ch, a.e, op))) await caixa.delete(key);
    return 1;
  }));
  return foi.reduce((x, y) => x + y, 0);
}

// ---------------- sincronia ----------------
const VAGAS = 12, SALAS = 40, PACOTE = 2.4e6, RESPOSTA = 4e6, TOPO = 3e5, CODIGO = 15; // tamanhos em letras; validade do código em minutos
const inteiro = (v, a, b) => Number.isInteger(v) && v >= a && v <= b, ident = s => typeof s === 'string' && /^[\w-]{4,24}$/.test(s), capa = s => typeof s === 'string' && /^[\w-]{43}$/.test(s), cifra = (s, max) => typeof s === 'string' && s.length <= max && /^[\w-]*$/.test(s);

/**
 * Uma ida e volta da sincronia. p = { s: sala, v: vaga, i: aparelho, poe?: { selos: [[nome, corpo]], topo?: { n, selos, corpo }, tira: [nomes] },
 *   viu: { vaga: [aparelho, n] }, lista?: olhar todas as vagas, quer?: [[vaga, nome]], fim?: apagar a sala }
 * Em cada vaga há um "topo" (as mudanças recentes) e pacotes fechados ("selos"). Devolve só os topos que o aparelho ainda não viu.
 */
export async function sala(p, caixa, agora) {
  if (!capa(p?.s) || !inteiro(p.v, p.poe ? 0 : -1, VAGAS - 1) || !ident(p.i)) return 400; // -1: ainda sem vaga, só olhando
  const base = `s/${resumo(p.s)}/`, topo = v => `${base}${v}/topo`, selo = (v, n) => `${base}${v}/${n}`, le = k => caixa.get(k, { type: 'json' }), r = { agora };
  if (p.fim) {
    await caixa.setJSON(base + 'fim', { em: agora });
    const { blobs } = await caixa.list({ prefix: base });
    await Promise.all(blobs.filter(b => b.key !== base + 'fim').map(b => caixa.delete(b.key)));
    return { ...r, fim: true };
  }
  const viu = p.viu || {}, vagas = p.lista ? [...Array(VAGAS).keys()] : Object.keys(viu).map(Number).filter(v => inteiro(v, 0, VAGAS - 1)), fora = vagas.filter(v => v !== p.v);
  const [meu, ...outros] = await Promise.all([(p.poe || p.lista) && p.v >= 0 ? le(topo(p.v)) : null, ...fora.map(v => le(topo(v)))]);
  if ((p.lista || (p.poe && !meu)) && await le(base + 'fim')) return { ...r, fim: true };
  if (meu) { r.meu = meu.n; if (meu.i !== p.i) r.ocupada = true; }
  if (p.poe && !(r.ocupada && !p.toma)) {
    const { selos = [], topo: t, tira = [] } = p.poe;
    if (!Array.isArray(selos) || selos.length > 3 || !selos.every(x => ident(x?.[0]) && cifra(x[1], PACOTE)) || !Array.isArray(tira) || tira.length > 200 || !tira.every(ident)) return 400;
    if (t && (!inteiro(t.n, 1, 1e9) || !Array.isArray(t.selos) || t.selos.length > 200 || !t.selos.every(ident) || !cifra(t.corpo, TOPO))) return 400;
    if (!meu && outros.every(x => !x) && (await caixa.list({ prefix: 's/', directories: true })).directories.length >= SALAS) return 507;
    await Promise.all(selos.map(([n, c]) => caixa.set(selo(p.v, n), c)));
    // um envio atrasado (repetido, ou do aviso de "voltou a internet") nunca passa por cima de um mais novo
    if (t && !(meu && meu.i === p.i && t.n <= meu.n)) { await caixa.setJSON(topo(p.v), { i: p.i, n: t.n, selos: t.selos, corpo: t.corpo, em: agora }); r.meu = t.n; r.foi = true; r.novo = !meu; }
    if (r.foi) await Promise.all(tira.filter(n => !t.selos.includes(n)).map(n => caixa.delete(selo(p.v, n))));
  }
  r.topos = {};
  fora.forEach((v, j) => { const t = outros[j]; if (t && !(viu[v]?.[0] === t.i && viu[v][1] >= t.n)) r.topos[v] = t; });
  if (Array.isArray(p.quer)) {
    r.selos = [];
    let cabe = RESPOSTA;
    for (const [v, n] of p.quer.slice(0, 60)) { if (!inteiro(v, 0, VAGAS - 1) || !ident(n)) return 400; if (cabe < 0) break; const c = await caixa.get(selo(v, n)); cabe -= c?.length || 0; r.selos.push([v, n, c]); }
  }
  return r;
}

/** Código de juntar aparelhos: guarda por alguns minutos o segredo da sala, cifrado com o próprio código (que não passa por aqui). */
export async function codigo(p, caixa, agora) {
  if (!capa(p?.i)) return 400;
  const k = 'par/' + resumo(p.i);
  if (p.tira) { await caixa.delete(k); return { ok: true }; }
  if (p.c != null) { if (!cifra(p.c, 2000)) return 400; await caixa.setJSON(k, { c: p.c, em: minutoDe(agora) }); return { ok: true, vale: CODIGO }; }
  const x = await caixa.get(k, { type: 'json' });
  return x && minutoDe(agora) - x.em <= CODIGO ? { c: x.c } : {};
}
async function limparCodigos(caixa, minuto) {
  const { blobs } = await caixa.list({ prefix: 'par/' });
  await Promise.all(blobs.map(async ({ key }) => { const x = await caixa.get(key, { type: 'json' }); if (!x || minuto - x.em > 60) await caixa.delete(key); }));
}

// ---------------- pedidos ----------------
function lerEndereco(e) { try { const u = new URL(e); return typeof e === 'string' && e.length < 1200 && u.protocol === 'https:' && !u.port && CASAS.some(c => c.test(u.hostname)) ? e : null; } catch (x) { return null; } }

/** GET /api/chave, POST /api/ligar { e: endereço, k: chave pública usada, t: minutos, f: fim da lista }, POST /api/desligar { e }, POST /api/sala e POST /api/par. */
export async function atender(req, caixa, op = {}) {
  const origem = op.origem || ORIGEM, diz = (status, corpo = '') => new Response(corpo, { status, headers: { 'access-control-allow-origin': origem, 'access-control-allow-headers': 'content-type', 'cache-control': 'no-store', 'content-type': 'text/plain; charset=utf-8' } });
  const rota = new URL(req.url).pathname.split('/').pop();
  if (req.method === 'OPTIONS') return diz(200);
  if (rota === 'chave' && req.method === 'GET') return diz(200, (await chaves(caixa)).publica);
  if (req.method !== 'POST' || !['ligar', 'desligar', 'sala', 'par'].includes(rota)) return diz(404);
  if (req.headers.get('origin') !== origem) return diz(403);
  const txt = await req.text();
  if (txt.length > (rota === 'sala' ? PACOTE + TOPO : TAMANHO)) return diz(413);
  let p; try { p = JSON.parse(txt); } catch (e) { return diz(400); }
  if (rota === 'sala' || rota === 'par') { const r = await (rota === 'sala' ? sala : codigo)(p, caixa, op.agora ?? Date.now()); return typeof r === 'number' ? diz(r) : diz(200, JSON.stringify(r)); }
  const e = lerEndereco(p?.e);
  if (!e) return diz(400);
  if (rota === 'desligar') { await caixa.delete(nome(e)); return diz(200, 'ok'); }
  const agora = minutoDe(op.agora ?? Date.now()), ch = await chaves(caixa);
  if (p.k !== ch.publica) return diz(409); // o aparelho se inscreveu com outra chave: precisa refazer
  if (!inteiro(p.f, agora, agora + GIRO + 2880) || !Array.isArray(p.t) || p.t.length > 3000 || !p.t.every(m => inteiro(m, agora - 2880, p.f + 1440))) return diz(400);
  const { blobs } = await caixa.list({ prefix: 'ap/' }), novo = !blobs.some(b => b.key === nome(e));
  if (novo && blobs.length >= APARELHOS) return diz(429);
  // aparelho novo recebe a primeira na hora: se o empurrão não passa, nem adianta guardar
  if (novo && morto(await empurrar(ch, e, op))) return diz(410);
  await caixa.setJSON(nome(e), { e, t: p.t, f: p.f, em: agora });
  return diz(200, novo ? 'novo' : 'ok');
}
