'use strict';
// Motor de combinação. Roda inteiro no aparelho: não chama o Claude nem gasta nada.
{
  const D = typeof module !== 'undefined' ? require('./dados.js') : { COR, CORES, TIPO, MOMENTO };

  // ---------- cor ----------
  const lin = v => (v /= 255) <= .04045 ? v / 12.92 : ((v + .055) / 1.055) ** 2.4;
  function rgbLab(r, g, b) { // OKLab: distância parecida com a que o olho vê
    r = lin(r); g = lin(g); b = lin(b);
    const l = Math.cbrt(.4122214708 * r + .5363325363 * g + .0514459929 * b);
    const m = Math.cbrt(.2119034982 * r + .6806995451 * g + .1073969566 * b);
    const s = Math.cbrt(.0883024619 * r + .2817188376 * g + .6299787005 * b);
    return [.2104542553 * l + .793617785 * m - .0040720468 * s, 1.9779984951 * l - 2.428592205 * m + .4505937099 * s, .0259040371 * l + .7827717662 * m - .808675766 * s];
  }
  const memo = {};
  function lab(hex) {
    return memo[hex] ||= rgbLab(parseInt(hex.slice(1, 3), 16), parseInt(hex.slice(3, 5), 16), parseInt(hex.slice(5, 7), 16));
  }
  const dist = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]);
  const matiz = c => { const [, a, b] = lab(c.hex); return (Math.atan2(b, a) * 180 / Math.PI + 360) % 360; };
  const croma = c => { const [, a, b] = lab(c.hex); return Math.hypot(a, b); };
  const luz = c => lab(c.hex)[0];
  const giro = (a, b) => { const d = Math.abs(a - b) % 360; return d > 180 ? 360 - d : d; };
  function corMaisPerto(L) {
    let m = null, md = 9;
    for (const c of D.CORES) { const l = lab(c.hex), d = Math.hypot((l[0] - L[0]) * .8, (l[1] - L[1]) * 1.6, (l[2] - L[2]) * 1.6); if (d < md) { md = d; m = c; } }
    return m;
  }

  // ---------- look ----------
  const PESO = { cima: .36, baixo: .33, corpo: .69, camada: .3, pes: .16, acc: .05 };
  const vagaDe = p => D.TIPO[p.tipo].vaga;
  const pecasDe = l => [l.camada, l.corpo, l.cima, l.baixo, l.pes, ...(l.acc || [])].filter(Boolean);
  const chave = l => pecasDe(l).map(p => p.id).sort().join('+');
  const neutroDe = c => D.COR[c.id].neutro;
  const nomeCor = c => D.COR[c.id].nome;
  const min = s => s.charAt(0).toLowerCase() + s.slice(1);
  const grande = p => !['pes', 'acc'].includes(vagaDe(p));

  function verCor(l) {
    const ps = pecasDe(l), itens = [];
    for (const p of ps) p.cores.slice(0, 3).forEach((c, i) => {
      if (i && (c.p || 0) < .12) return;
      itens.push({ p, c, i, w: PESO[vagaDe(p)] * (i ? .35 : 1), n: neutroDe(c), h: matiz(c), C: croma(c), L: luz(c) });
    });
    // junta as cores de verdade em grupos de matiz parecido
    const vivos = itens.filter(x => x.n < 1).sort((a, b) => b.w * (1 - b.n) - a.w * (1 - a.n));
    const grupos = [];
    for (const x of vivos) {
      const g = grupos.find(g => giro(g.h, x.h) < 24);
      if (g) { g.w += x.w * (1 - x.n); g.itens.push(x); } else grupos.push({ h: x.h, w: x.w * (1 - x.n), itens: [x] });
    }
    const g = grupos.filter(g => g.w > .018), m = [];
    const cita = g => min(g.itens[0].p.nome), cn = g => nomeCor(g.itens[0].c);
    let nota, tipo;
    const principais = ps.filter(grande), base = [l.cima || l.corpo, l.baixo].filter(Boolean);
    if (!g.length) {
      const ids = new Set(principais.map(p => p.cores[0].id));
      if (ids.size === 1 && principais.length > 1) { nota = .84; tipo = 'Tom único'; m.push(`Look inteiro em ${nomeCor(principais[0].cores[0])}: limpo e fácil de acertar.`); }
      else { nota = .86; tipo = 'Só neutros'; m.push('Só cores neutras, que combinam entre si sem esforço.'); }
    } else if (g.length === 1) {
      const donos = new Set(g[0].itens.map(x => x.p.id));
      if (donos.size > 1) { nota = .93; tipo = 'Tom sobre tom'; m.push(`O tom de ${cn(g[0])} aparece em mais de uma peça e amarra o look.`); }
      else { nota = .95; tipo = 'Um destaque'; m.push(`O ${cn(g[0])} é a única cor forte; o resto é neutro e deixa a peça aparecer.`); }
    } else {
      let soma = 0, sw = 0, pior = null;
      for (let i = 0; i < Math.min(g.length, 4); i++) for (let j = i + 1; j < Math.min(g.length, 4); j++) {
        const d = giro(g[i].h, g[j].h), w = Math.min(g[i].w, g[j].w);
        let s = d < 50 ? .9 : d < 80 ? .74 : d < 110 ? .5 : d < 140 ? .64 : .88;
        if (d >= 140) { if (g[j].w < g[i].w * .45) s += .05; else if (g[i].itens[0].C > .13 && g[j].itens[0].C > .13) s -= .18; }
        // cor pouco viva perdoa mais
        s = 1 - (1 - s) * Math.min(1, .45 + 6 * Math.min(g[i].itens[0].C, g[j].itens[0].C) * .7);
        soma += s * w; sw += w;
        if (!pior || s < pior.s) pior = { s, d };
      }
      nota = soma / sw - (g.length > 2 ? .13 * (g.length - 2) : 0);
      const d = giro(g[0].h, g[1].h), par = `${cn(g[0])} e ${cn(g[1])}`;
      if (g.length > 2) { tipo = 'Várias cores'; m.push(`São ${g.length} cores disputando atenção; ${par} mandam.`); }
      else if (d < 80) { tipo = 'Cores vizinhas'; m.push(`${par[0].toUpperCase() + par.slice(1)} ficam lado a lado no círculo das cores: a passagem é suave.`); }
      else if (d >= 140) { tipo = 'Cores opostas'; m.push(`${par[0].toUpperCase() + par.slice(1)} ficam em lados opostos do círculo das cores: contraste que chama atenção.`); }
      else { tipo = 'Contraste médio'; m.push(`${par[0].toUpperCase() + par.slice(1)} têm contraste médio: nem parecidos, nem opostos.`); }
    }
    if (base.length === 2) {
      const [a, b] = base.map(p => p.cores[0]), d = Math.abs(luz(a) - luz(b)), igual = a.id === b.id;
      const jeans = ['jeans', 'jeansescuro'];
      if (jeans.includes(a.id) && jeans.includes(b.id)) { nota -= .12; m.push('Jeans com jeans: só funciona se for de propósito.'); }
      else if (!igual && dist(lab(a.hex), lab(b.hex)) < .1) { nota -= .13; m.push(`${nomeCor(a)[0].toUpperCase() + nomeCor(a).slice(1)} com ${nomeCor(b)} são quase iguais e podem parecer erro.`); }
      else if (igual && neutroDe(a) < .5) nota -= .1;
      else if (d > .28) { nota += .04; if (m.length < 2) m.push(`${luz(a) > luz(b) ? 'Claro em cima e escuro embaixo' : 'Escuro em cima e claro embaixo'}: o contraste separa bem as peças.`); }
      if (base.every(p => croma(p.cores[0]) > .14 && neutroDe(p.cores[0]) < .5) && !igual) nota -= .1;
    }
    const estampadas = principais.filter(p => p.estampa && p.estampa !== 'lisa');
    if (estampadas.length > 1) { nota -= .26; m.push('Duas estampas grandes juntas brigam entre si.'); }
    else if (estampadas.length === 1) {
      const e = estampadas[0];
      const eco = ps.find(p => p !== e && e.cores.some(c => c.id !== 'branco' && p.cores[0].id !== 'branco' && dist(lab(c.hex), lab(p.cores[0].hex)) < .09));
      if (eco) { nota += .05; m.push(`${eco.nome} repete uma cor da estampa.`); }
    }
    if (l.pes) {
      const cp = l.pes.cores[0], eco = ps.find(p => p !== l.pes && p !== l.baixo && !['branco'].includes(cp.id) && dist(lab(cp.hex), lab(p.cores[0].hex)) < .08);
      if (eco) { nota += .03; m.push(`${l.pes.nome} conversa com ${artigo(eco)} ${min(eco.nome)}.`); }
      const cinto = (l.acc || []).find(p => p.tipo === 'cinto');
      if (cinto && l.pes.tipo !== 'tenis') nota += dist(lab(cp.hex), lab(cinto.cores[0].hex)) < .12 ? .03 : -.06;
    }
    return { nota: Math.max(.05, Math.min(1, nota)), tipo, motivos: m, pontos: itens.filter(x => !x.i || x.n < .5).map(x => ({ hex: x.c.hex, h: x.h, C: x.C, neutro: x.n >= 1, w: x.w })) };
  }
  const artigo = p => D.TIPO[p.tipo].f ? 'a' : 'o';

  function verEstilo(l) {
    const ps = pecasDe(l).filter(p => vagaDe(p) !== 'acc');
    const f = ps.map(p => p.formal), r = Math.max(...f) - Math.min(...f);
    const a = r <= 1 ? 1 : r <= 1.5 ? .9 : r <= 2 ? .74 : r <= 2.5 ? .5 : r <= 3 ? .3 : .1;
    let junto = 0, n = 0;
    for (let i = 0; i < ps.length; i++) for (let j = i + 1; j < ps.length; j++) { n++; junto += ps[i].estilos.some(e => ps[j].estilos.includes(e)) ? 1 : 0; }
    const s = n ? junto / n : 1, conta = {};
    ps.forEach(p => p.estilos.forEach(e => conta[e] = (conta[e] || 0) + 1));
    const comum = Object.entries(conta).sort((x, y) => y[1] - x[1])[0];
    return { nota: .55 * a + .45 * s, amplitude: r, comum: comum && comum[1] === ps.length ? comum[0] : null };
  }

  // Volume: larga de um lado e reta do outro equilibra; larga nos dois só cabe em momento solto.
  function verVolume(l, m) {
    const a = (l.cima || l.camada)?.ficha?.modelagem, b = l.baixo?.ficha?.modelagem, larga = v => v === 'larga' || v === 'oversized'; if (!a || !b) return { soma: 0 };
    if (larga(a) && larga(b)) return m.formal[0] >= 2.5 ? { soma: -.03 } : { soma: 0 };
    if (larga(a)) return { soma: .02, motivo: 'Larga em cima e mais reta embaixo: o volume fica equilibrado.' };
    return larga(b) ? { soma: .02, motivo: 'Mais justa em cima e larga embaixo: o volume fica equilibrado.' } : { soma: 0 };
  }

  function notaMomento(p, m) {
    const [a, b] = m.formal, fora = p.formal < a ? a - p.formal : p.formal > b ? p.formal - b : 0;
    const est = p.estilos.length ? Math.max(...p.estilos.map(e => m.estilo[e] ?? .5)) : .5;
    const n = Math.max(0, 1 - fora * .36) * .5 + est * .5, teto = m.evita[p.tipo];
    return teto === undefined ? n : Math.min(n, teto);
  }
  function verMomento(l, m) {
    let s = 0, w = 0, pior = 1;
    for (const p of pecasDe(l)) { const n = notaMomento(p, m), k = PESO[vagaDe(p)]; s += n * k; w += k; if (n < pior) pior = n; }
    let nota = .55 * s / w + .45 * pior;
    if (m.quer) nota = Math.min(1, nota + (pecasDe(l).some(p => p.tipo === m.quer) ? .05 : -.08));
    if (m.escuro) { const c = (l.camada || l.cima || l.corpo).cores[0]; nota += luz(c) < .42 ? .03 : -.02; }
    return Math.max(0, Math.min(1, nota));
  }

  function verClima(l, clima, chuva) {
    let n = 0, w = 0; const cima = l.cima || l.corpo;
    const T = { calor: [1, .55, .12], ameno: [.88, 1, .72], frio: [.35, .75, 1] }[clima];
    for (const [p, k] of [[cima, .5], [l.baixo, .3], [l.pes, .2]]) {
      if (!p) continue;
      let v = T[Math.round(p.calor) - 1];
      if (p === l.baixo && clima === 'calor') v = [1, .8, .35][Math.round(p.calor) - 1];
      if (p === l.pes && clima === 'frio') v = p.tipo === 'chinelo' ? .05 : .9;
      if (p.tipo === 'short' && clima === 'frio') v = .1;
      if (p.tipo === 'regata' && clima === 'frio') v = .15;
      n += v * k; w += k;
    }
    n /= w;
    if (l.camada) n = clima === 'calor' ? n * (l.camada.calor > 2 ? .25 : .5) : clima === 'frio' ? Math.min(1, n + .35 + (l.camada.calor - 2) * .1) : Math.min(1, n + (l.camada.calor > 2 ? -.06 : .03));
    else if (clima === 'frio') n *= .72;
    if (chuva) { if (l.pes?.tipo === 'chinelo') n *= .55; if (l.pes?.tipo === 'bota') n = Math.min(1, n + .08); if (l.pes && luz(l.pes.cores[0]) > .85) n *= .84; if (l.camada && clima !== 'calor') n = Math.min(1, n + .06); }
    return n;
  }

  const DIA = 864e5;
  const diasDesde = (d, hoje) => d ? Math.round((Date.parse(hoje + 'T12:00') - Date.parse(d + 'T12:00')) / DIA) : null;
  function verRodizio(l, hoje) {
    const v = p => { const d = diasDesde(p.ultimo, hoje); return d === null ? 1 : d < 2 ? .1 : d < 4 ? .45 : d < 8 ? .78 : 1; };
    const c = l.cima || l.corpo;
    return l.baixo ? v(c) * .75 + Math.min(1, v(l.baixo) + .4) * .25 : v(c);
  }

  function parCor(l) { const a = l.cima || l.corpo, b = l.baixo; return b ? 'c:' + [a.cores[0].id, b.cores[0].id].sort().join('~') : null; }
  function parPeca(l) { const a = l.cima || l.corpo, b = l.baixo || l.pes; return b ? 'p:' + [a.id, b.id].sort().join('~') : null; }
  function gosto(l, g) {
    if (!g) return 0;
    const lim = (v, a, b) => Math.max(a, Math.min(b, v || 0));
    return lim(g[parPeca(l)], -3, 3) * .07 + lim(g[parCor(l)], -3, 3) * .025;
  }

  function pontuar(l, ctx) {
    const m = D.MOMENTO[ctx.momento] || D.MOMENTO.dia;
    const cor = verCor(l), est = verEstilo(l), mom = verMomento(l, m), cli = m.quer && l.camada?.tipo === m.quer && ctx.clima === 'calor' ? verClima({ ...l, camada: null }, 'calor', ctx.chuva) * .92 : verClima(l, ctx.clima, ctx.chuva), rod = verRodizio(l, ctx.hoje);
    let t = .36 * cor.nota + .24 * mom + .18 * est.nota + .15 * cli + .07 * rod + verVolume(l, m).soma;
    if (mom < .45) t -= (.45 - mom) * .45;
    if (cli < .4) t -= (.4 - cli) * .35;
    t += gosto(l, ctx.gosto);
    // corpo de quem vai vestir: .80 é "tanto faz", acima ajuda e abaixo atrapalha
    const corpo = ctx.pessoa ? ctx.pessoa.nota(l) : null; if (corpo !== null) t += .55 * (corpo - .8);
    return { ...l, total: Math.max(0, t), partes: { cor: cor.nota, momento: mom, estilo: est.nota, clima: cli, ...(corpo === null ? {} : { corpo }) }, harmonia: cor.tipo, pontos: cor.pontos, _cor: cor, _est: est };
  }

  function motivos(l, ctx) {
    const m = D.MOMENTO[ctx.momento], r = [...l._cor.motivos.slice(0, 2)];
    const estilo = { casual: 'casual', street: 'street', esportivo: 'esportivo', classico: 'clássico', social: 'social', praia: 'de praia', noite: 'de noite' };
    const pior = pecasDe(l).map(p => [notaMomento(p, m), p]).sort((a, b) => a[0] - b[0])[0];
    if (pior[0] < .45) r.push(`${pior[1].nome} foge um pouco do que ${m.nome.toLowerCase()} pede, mas é o que você tem de mais perto.`);
    else if (l._est.comum && l._est.amplitude <= 1.5) r.push(`Todas as peças têm o mesmo ar ${estilo[l._est.comum]}.`);
    else if (l._est.amplitude > 2) r.push('Mistura peça arrumada com peça solta: ousado, mas pode funcionar.');
    const vol = verVolume(l, m); if (vol.motivo) r.push(vol.motivo);
    if (l.partes.clima < .5) r.push({ calor: 'Pode esquentar com esse calor.', ameno: 'Fica no limite para o clima ameno.', frio: 'Pode faltar agasalho para o frio.' }[ctx.clima]);
    const velha = pecasDe(l).filter(grande).map(p => [diasDesde(p.ultimo, ctx.hoje), p]).filter(x => x[0] !== null && x[0] >= 21).sort((a, b) => b[0] - a[0])[0];
    if (velha) r.push(`Faz ${velha[0]} dias que você não usa ${artigo(velha[1])} ${min(velha[1].nome)}.`);
    return r.slice(0, 4);
  }

  // ---------- busca ----------
  const camadaPossivel = p => vagaDe(p) === 'camada';
  function montar(roupas, ctx) {
    const m = D.MOMENTO[ctx.momento], fixas = ctx.fixas || [];
    const uso = roupas.filter(p => !p.lavando || fixas.includes(p.id));
    const fixa = v => uso.filter(p => fixas.includes(p.id) && vagaDe(p) === v);
    const pega = (v, n) => {
      const f = fixa(v); if (f.length) return f;
      const lista = uso.filter(p => vagaDe(p) === v);
      if (lista.length <= n) return lista;
      const nota = p => notaMomento(p, m) + .5 * verClima({ cima: p, camada: null }, ctx.clima) + .3 * verRodizio({ cima: p }, ctx.hoje);
      return lista.map(p => [v === 'pes' || v === 'baixo' ? notaMomento(p, m) : nota(p), p]).sort((a, b) => b[0] - a[0]).slice(0, n).map(x => x[1]);
    };
    const cimas = pega('cima', 26), baixos = pega('baixo', 22), corpos = pega('corpo', 14), pes = pega('pes', 14), camadas = pega('camada', 10);
    const pe = pes.length ? pes : [null], bases = [];
    const querCorpo = fixa('corpo').length, querPar = fixa('cima').length || fixa('baixo').length;
    if (!querCorpo) for (const c of cimas) for (const b of baixos) for (const s of pe) bases.push(pontuar({ cima: c, baixo: b, pes: s, acc: [] }, ctx));
    if (!querPar) for (const c of corpos) for (const s of pe) bases.push(pontuar({ corpo: c, pes: s, acc: [] }, ctx));
    if (!bases.length) return [];
    bases.sort((a, b) => b.total - a.total);
    const camFixa = fixa('camada').length > 0, tenta = camFixa || ctx.clima !== 'calor' || m.quer === 'blazer';
    let com = [];
    for (const b of bases.slice(0, 160)) {
      let melhor = camFixa ? null : b;
      if (tenta) for (const j of camadas) { const n = pontuar({ ...b, camada: j }, ctx); if (!melhor || n.total > melhor.total) melhor = n; }
      com.push(melhor || b);
    }
    com.sort((a, b) => b.total - a.total);
    // variedade: cada nova sugestão perde pontos por repetir peça das anteriores
    const saida = [], vistos = {}, max = ctx.quantos || 8;
    com = com.slice(0, 120);
    while (saida.length < max && com.length) {
      let mi = 0, mv = -9;
      com.forEach((l, i) => {
        let v = l.total; for (const p of pecasDe(l)) if (!fixas.includes(p.id)) v -= (vistos[p.id] || 0) * (grande(p) ? .05 : .025);
        if (v > mv) { mv = v; mi = i; }
      });
      const [l] = com.splice(mi, 1);
      pecasDe(l).forEach(p => vistos[p.id] = (vistos[p.id] || 0) + 1);
      saida.push(comAcessorios(l, uso, ctx, m, fixas));
    }
    // a ordem mostrada começa pelo melhor
    return saida.sort((a, b) => b.total - a.total);
  }
  function comAcessorios(l, uso, ctx, m, fixas) {
    let atual = l;
    const accs = uso.filter(p => vagaDe(p) === 'acc'), tipos = [...new Set(accs.map(p => p.tipo))];
    const presos = accs.filter(p => fixas.includes(p.id));
    for (const p of presos) atual = pontuar({ ...atual, acc: [...atual.acc, p] }, ctx);
    const ordem = ['cinto', 'relogio', 'bone', 'oculos', 'joia', 'bolsa'];
    for (const t of tipos.sort((a, b) => ordem.indexOf(a) - ordem.indexOf(b))) {
      if (atual.acc.length >= 3 || presos.some(p => p.tipo === t)) continue;
      if (t === 'cinto' && (!l.baixo || !['calca', 'jeans'].includes(l.baixo.tipo) || (l.cima && l.cima.formal < 2.5))) continue;
      if (t === 'bone' && ctx.momento !== 'praia' && (l.cima || l.corpo).formal > 2.6) continue;
      if (t === 'oculos' && ctx.chuva) continue;
      let melhor = null;
      for (const p of accs.filter(p => p.tipo === t)) { if (notaMomento(p, m) < .6) continue; const n = pontuar({ ...atual, acc: [...atual.acc, p] }, ctx); if (!melhor || n.total > melhor.total) melhor = n; }
      if (melhor && melhor.total >= atual.total - .012) atual = melhor;
    }
    return atual;
  }
  // Opções para trocar uma peça só, da melhor para a pior.
  function trocas(l, vaga, roupas, ctx, tipoAcc) {
    const lista = roupas.filter(p => !p.lavando && vagaDe(p) === vaga && (vaga !== 'acc' || !tipoAcc || p.tipo === tipoAcc));
    return lista.map(p => pontuar(vaga === 'acc' ? { ...l, acc: [...l.acc.filter(a => a.tipo !== p.tipo), p] } : { ...l, [vaga]: p }, ctx))
      .map((n, i) => ({ peca: lista[i], total: n.total })).sort((a, b) => b.total - a.total);
  }
  // Monta um look a partir de uma lista de peças (looks salvos ou sugeridos pelo Claude).
  function deLista(ps) {
    const l = { acc: [] };
    for (const p of ps) { const v = vagaDe(p); if (v === 'acc') l.acc.push(p); else if (!l[v]) l[v] = p; }
    if (l.corpo && l.cima && !l.camada && ['sueter', 'moletom', 'camisa'].includes(l.cima.tipo)) l.camada = l.cima;
    if (l.corpo) { delete l.cima; delete l.baixo; }
    return l.corpo || (l.cima && l.baixo) ? l : null;
  }
  const Motor = { rgbLab, lab, dist, matiz, croma, luz, corMaisPerto, vagaDe, pecasDe, chave, pontuar, motivos, montar, trocas, deLista, diasDesde, parCor, parPeca, notaMomento, artigo, min };
  if (typeof module !== 'undefined') module.exports = Motor; else window.Motor = Motor;
}
