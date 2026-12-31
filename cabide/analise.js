'use strict';
// Diz se uma peça ou um look combina com o corpo de quem vai vestir. Roda no aparelho e não gasta nada.
// São convenções de moda sobre proporção, não regras: o texto sempre diz o porquê, e a pessoa decide.
{
  const node = typeof module !== 'undefined', D = node ? require('./dados.js') : { TIPO, COR }, M = node ? require('./motor.js') : Motor, Md = node ? require('./modelo.js') : Modelo;
  const entre = (v, a, b) => Math.min(1, Math.max(0, (v - a) / (b - a))); // 0 em a, 1 em b
  const sem = s => String(s || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();

  // ---------- tamanhos ----------
  // Tabela média das lojas do Brasil, em cm: meio da faixa de cada número. Cada marca tem a sua, por isso o resultado é só o provável.
  const TAB = { m: { peito: [36, 86, 2], cintura: [36, 72, 2] }, f: { peito: [34, 79, 2.05], cintura: [34, 60, 2.05], quadril: [34, 87.5, 2.05] } }; // [primeiro número, medida dele, cm por número]
  const numero = (s, k, cm) => { const [n, m, q] = TAB[s][k]; return n + (cm - m) / q; };
  const MEIO = { m: { PP: 36, P: 38, M: 41, G: 45, GG: 48.5, XG: 52, XXG: 56 }, f: { PP: 34, P: 37, M: 41, G: 45, GG: 49, XG: 53, XXG: 57 } }, IGUAL = { XS: 'PP', S: 'P', L: 'G', XL: 'GG', EG: 'XG', XGG: 'XXG', EGG: 'XXG', XXL: 'XG', XXXL: 'XXG', G1: 'XG', G2: 'XXG' };
  const letra = (s, n) => Object.entries(MEIO[s]).reduce((a, b) => Math.abs(b[1] - n) < Math.abs(a[1] - n) ? b : a)[0], par = (s, n) => Math.min(64, Math.max(s === 'm' ? 36 : 34, Math.round(n / 2) * 2));
  function lerTamanho(s, t, tipo) { // "M", "42", "G1", "W32" -> número brasileiro
    const v = sem(t).toUpperCase().trim(); if (!v) return null; const l = v.match(/^(PP|P|M|GG|G[12]?|XGG|XG|XXG|EGG|EG|XS|S|L|XXXL|XXL|XL)$/)?.[0]; if (l) return MEIO[s][IGUAL[l] || l];
    const n = +(v.match(/\d{2}/) || [])[0]; if (!n) return null; if (/W ?\d/.test(v) || tipo === 'jeans' && (n < 34 || n % 2)) return numero(s, 'cintura', n * 2.54 + 2); return n >= 32 && n <= 70 ? n : null;
  }
  // número provável da pessoa em cima e embaixo; o tamanho que ela já usa vale mais que a conta
  function tamanhos(q, e) {
    const s = e.sexo, m = e.medidas, u = q.tamanhos || {}, a = numero(s, 'peito', m.peito), b = s === 'm' ? numero(s, 'cintura', m.cintura) : (numero(s, 'cintura', m.cintura) + 2 * numero(s, 'quadril', m.quadril)) / 3, x = lerTamanho(s, u.cima), y = lerTamanho(s, u.baixo, 'calca');
    return { cima: x ?? a, baixo: y ?? b, corpo: s === 'f' ? Math.max(a, b) : a, usaCima: x !== null, usaBaixo: y !== null, pes: +u.pes || 0, letra: u.cima || letra(s, x ?? a), calca: u.baixo || String(par(s, y ?? b)) };
  }
  // compara a etiqueta (ou a medida da loja) com a pessoa: { nivel, por, provavel } ou null quando não há dado
  function tamanho(c, p) {
    const f = p.ficha || {}, v = D.TIPO[p.tipo].vaga, s = c.est.sexo, md = c.est.medidas, largo = f.modelagem === 'oversized' ? 8 : f.modelagem === 'larga' ? 4 : 0, nivel = (d, a, j, b, l) => d < a ? 'apertada' : d < j ? 'justa' : d <= b ? 'certa' : d <= l ? 'solta' : 'larga';
    if (v === 'acc') return null; if (v === 'pes') { const n = +String(f.tamanho || '').match(/\d{2}/)?.[0]; return n && c.tam.pes ? { nivel: nivel(n - c.tam.pes, -.9, -.9, 1, 1), provavel: c.tam.pes, por: 'etiqueta' } : null; }
    const cima = v !== 'baixo', lab = lerTamanho(s, f.tamanho, p.tipo), meu = cima ? v === 'corpo' ? c.tam.corpo : c.tam.cima : c.tam.baixo, usa = cima ? c.tam.usaCima : c.tam.usaBaixo, provavel = cima && (!/\d/.test(f.tamanho || '') || v === 'camada') ? c.tam.letra : cima ? String(par(s, meu)) : /^\D+$/.test(f.tamanho || '') ? letra(s, meu) : c.tam.calca;
    for (const { nome, cm } of f.medidas || []) { // medida da peça ou do corpo que ela veste; largura vem medida com a peça deitada
      const n = sem(nome), k = /peit|bust|tora|largura/.test(n) && cima ? 'peito' : /cintura|cos\b/.test(n) && !cima ? 'cintura' : /quadril/.test(n) && !cima ? 'quadril' : ''; if (!k) continue; const g = cm < (k === 'cintura' ? 56 : 72) ? cm * 2 : +cm, d = g - md[k];
      if (Math.abs(d) < 60) return { nivel: k === 'peito' ? nivel(d, -5, -2, 18 + largo, 28 + largo) : nivel(d, k === 'cintura' ? -5 : -4, k === 'cintura' ? -3 : -1, k === 'cintura' ? 7 : 14 + largo, k === 'cintura' ? 12 : 24 + largo), por: 'medida', provavel };
    }
    if (lab === null) return null; const d = lab - meu, x = usa ? 0 : 1.2, elast = p.tipo === 'short' || Md.de(p) === 'jogger' ? 1 : 0; return { nivel: cima ? nivel(d, -4.2 - x, -2.6 - x, 3.2 + x, 7 + x) : nivel(d, -4 - x - elast, -2.3 - x - elast, 2.3 + x + elast, 5 + x + elast), por: 'etiqueta', provavel, passos: d / 4 };
  }

  // ---------- corpo ----------
  const FORMATOS = {
    oval: ['Oval', 'O volume fica mais no meio do corpo.'], triangulo: ['Triângulo', 'O quadril aparece mais que os ombros.'], invertido: ['Triângulo invertido', 'Os ombros aparecem mais que o quadril.'],
    ampulheta: ['Ampulheta', 'Ombros e quadril parecidos, com a cintura marcada.'], trapezio: ['Trapézio', 'Ombros largos e cintura mais fina.'], retangulo: ['Retângulo', 'Ombros, cintura e quadril com larguras parecidas.'], equilibrado: ['Equilibrado', 'Ombros, cintura e quadril perto da média.'],
  };
  // q: cadastro da pessoa; e: Corpo.estimar(q). Os cortes vieram das medidas de 507 adultos (veja o README)
  function perfil(q, e) {
    const h = e.sexo === 'm', v = e.vista, m = e.medidas, oq = v.l_ombro / v.l_quadril, cm = v.l_cintura / ((v.l_torax + v.l_quadril) / 2), metas = new Set(q.metas || []), nome = String(q.nome || '').trim().split(/\s+/)[0] || 'quem veste';
    const t = {
      baixa: h ? entre(e.altura, 171, 160) : entre(e.altura, 160, 150), alta: h ? entre(e.altura, 181, 192) : entre(e.altura, 169, 180), curta: h ? entre(e.pernas, .474, .460) : entre(e.pernas, .462, .448),
      quadril: h ? entre(oq, 1.40, 1.33) : entre(oq, 1.225, 1.165), ombro: h ? entre(oq, 1.465, 1.53) : entre(oq, 1.268, 1.32), marcada: h ? entre(cm, .80, .765) : entre(cm, .745, .71), reta: h ? entre(cm, .845, .90) : entre(cm, .785, .845),
      centro: h ? (entre(m.barriga / m.peito, .91, .99) + entre(m.barriga / m.quadril, .93, 1)) / 2 : (entre(m.barriga / m.peito, 1, 1.07) + entre(m.barriga / m.quadril, .90, .97)) / 2, magro: entre(e.imc, 20, 17.5),
    };
    const formato = t.centro >= .5 ? 'oval' : t.quadril >= .35 ? 'triangulo' : t.ombro >= .35 ? 'invertido' : t.marcada >= .3 ? h ? 'trapezio' : 'ampulheta' : t.reta >= .35 ? 'retangulo' : 'equilibrado';
    const medido = q.foto && Object.keys(q.foto).some(k => k.startsWith('l_')) || ['cintura', 'quadril'].filter(k => +q.medidas?.[k] > 0).length === 2, g = metas.has('perna') ? 1 : 0, alto = metas.has('alto') ? 1 : 0, meio = metas.has('meio') ? .85 : 0;
    const c = { q, est: e, nome, t, formato, medido: !!medido, tam: tamanhos(q, e), pele: D_TOM(q.pele, PELES), cabelo: D_TOM(q.cabelo, CABELOS), ajuste: q.ajuste || '', cabe: new WeakMap() };
    c.w = { // peso de cada assunto: o que o corpo pede e o que a pessoa quer
      linha: Math.max(t.baixa, alto, t.curta * .3, t.centro * .5, meio * .5, .22 * (1 - t.alta)), perna: Math.max(t.curta, t.baixa * .7, g, alto * .7, .22 * (1 - t.alta)), alta: alto ? 0 : t.alta, meio: Math.max(t.centro, meio), quadril: (metas.has('equilibrio') && t.quadril > .1 ? Math.max(.7, t.quadril) : t.quadril) * (1 - .6 * t.centro), ombro: metas.has('equilibrio') && t.ombro > .1 ? Math.max(.7, t.ombro) : t.ombro,
      cintura: metas.has('cintura') ? 1 : t.centro > .4 || meio ? 0 : h ? t.marcada * .3 : Math.max(t.marcada * .7, t.reta * .5), pouco: Math.max(t.baixa, t.magro * .7, .35), volume: metas.has('volume') ? 1 : t.magro * .7,
    };
    return c;
  }
  // tons só para comparar com a cor da roupa perto do rosto
  const PELES = [['p1', '#f3d9c6'], ['p2', '#e6bc9a'], ['p3', '#cf9a72'], ['p4', '#a9714b'], ['p5', '#7a4a30'], ['p6', '#4c2d20']], CABELOS = [['c1', '#1d1816'], ['c2', '#4a2f22'], ['c3', '#8a5f3c'], ['c4', '#c9a063'], ['c5', '#9c4a24'], ['c6', '#bdbab6']];
  const D_TOM = (id, l) => { const x = l.find(x => x[0] === id); return x ? M.lab(x[1]) : null; };

  // ---------- o que cada peça tem ----------
  const cache = new WeakMap();
  function traco(p) {
    let r = cache.get(p); if (r) return r; const n = Md.texto(p), mo = Md.de(p), f = p.ficha || {}, tem = x => x.test(n), c = p.cores[0], g = sem(f.gola);
    const vol = { justa: 0, reta: 1, larga: 2, oversized: 3 }[f.modelagem] ?? (tem(/oversized|boxy/) ? 3 : tem(/\blarg[ao]\b|wide|pantalona|baggy|\bmom\b|folgad/) ? 2 : tem(/slim|skinny|\bjust[ao]\b|legging|segunda pele|baby ?look|tubinho/) ? 0 : p.tipo === 'moletom' || p.tipo === 'jaqueta' ? 2 : 1);
    r = { mo, vol, L: M.luz(c), lab: M.lab(c.hex), estampa: !p.estampa || p.estampa === 'lisa' ? 0 : p.estampa === 'desenho' ? .5 : 1, curta: tem(/cropped/), alta: tem(/cintura alta|cos alto|hot ?pant/), encorpada: /^(sueter|moletom|jaqueta|jaquetajeans)$/.test(mo),
      gola: tem(/gola alta|cacharrel|rol[eê]\b/) || /alta|rol[ea]/.test(g) ? -1 : /^(camisa|camisacurta|polo|blazer)$/.test(mo) || tem(/gola v|decote v/) || /\bv\b|aberta|decote/.test(g) ? 1 : 0, roda: vol === 1 && (p.tipo === 'saia' || p.tipo === 'vestido') && !tem(/lapis|tubo|macac|reto|reta/), estrutura: mo === 'blazer' || mo === 'jaquetajeans' || tem(/ombreira|puffer|estruturad/),
      fim: mo === 'bermuda' ? 'joelho' : mo === 'short' ? 'curto' : mo === 'jogger' ? 'punho' : tem(/pantacourt|capri|midi/) ? 'canela' : p.tipo === 'saia' || p.tipo === 'vestido' ? tem(/mini|\bcurt[ao]\b/) ? 'curto' : tem(/long[ao]/) ? 'longa' : '' : 'longa' };
    cache.set(p, r); return r;
  }

  // ---------- as regras ----------
  // Cada uma soma ou tira um pouco da nota. "poe" recebe o assunto, o valor e a peça que mais pesa nele.
  const juntas = (a, b) => M.dist(a.lab, b.lab) < .1 || a.L < .45 && b.L < .45 && Math.abs(a.L - b.L) < .17;
  function regras(c, l, poe) {
    const w = c.w, t = c.t, z = p => { let r = c.cabe.get(p); if (r === undefined) c.cabe.set(p, r = p.ficha?.tamanho || p.ficha?.medidas?.length ? tamanho(c, p) : null); return r; }, cabe = p => !p || !z(p) || z(p).nivel === 'certa', { cima, baixo, corpo, camada, pes } = l, a = cima || corpo, A = a && traco(a), B = baixo && traco(baixo), J = camada && traco(camada), P = pes && traco(pes), topo = J || A, dentro = cima && baixo && Md.porDentro(l), alongado = dentro || A?.curta || B?.alta, cinto = (l.acc || []).find(p => p.tipo === 'cinto');
    // linha do corpo: um tom só alonga, contraste forte na cintura corta
    if (corpo) poe('inteira', .05 * w.linha, corpo);
    else if (B) { const tom = juntas(A, B), dL = Math.abs(A.L - B.L); let e = tom ? 1 : dL < .12 ? .4 : dL > .42 ? -1 : dL > .30 ? -.5 : 0; if (camada && e < 0) e *= .45; poe(tom || e <= 0 ? 'linha' : 'suaviza', .10 * w.linha * e, baixo); if (w.alta && dL > .3) poe('divide', .03 * w.alta, baixo); }
    // pernas: calçado, barra e comprimento da parte de cima
    if (P && B) { const dL = Math.abs(P.L - B.L); if (B.fim === 'longa' || B.fim === 'punho') poe('calcado', .06 * w.perna * (juntas(P, B) ? 1 : dL > .42 ? -.6 : 0), pes); else if (P.mo === 'bota') poe('bota', -.03 * w.perna, pes); }
    if (B) {
      if (!corpo) poe(alongado ? dentro ? 'dentro' : A.curta ? 'cropped' : 'alta' : 'comprida', .08 * w.perna * (alongado ? 1 : A.vol >= 3 ? -1 : A.mo === 'moletom' ? -.4 : 0), alongado && B.alta && !dentro ? baixo : cima);
      const f = { joelho: -.7, canela: -1, curto: .7, punho: -.6 }[B.fim]; if (f) poe(B.fim, .07 * w.perna * f, baixo); if (w.alta && (B.vol >= 2 || B.fim === 'joelho')) poe('proporcional', .03 * w.alta, baixo);
      if (B.vol >= 2 && B.fim === 'longa' && c.t.baixa) poe(alongado ? 'pantalona' : 'pantalonaSolta', .06 * c.t.baixa * (alongado ? .4 : -.8), baixo);
      if (A.vol >= 2 && B.vol >= 2 && A.vol + B.vol >= 5 && !dentro) poe('tecido', -.09 * w.pouco * (c.ajuste === 'solto' ? .3 : 1), cima);
    }
    // meio do corpo
    if (w.meio) {
      if (camada) poe('aberta', .05 * w.meio, camada); else if (A.vol === 0) poe('justa', -.10 * w.meio, a); else if (A.vol < 3 && !dentro) poe('cai', .035 * w.meio, a);
      poe(topo.L < .45 && !topo.estampa ? 'discreta' : 'clara', .05 * w.meio * (topo.L < .45 && !topo.estampa ? .6 : topo.L > .7 && topo.estampa >= 1 ? -.8 : 0), camada || a);
      if (cinto && dentro && Math.min(Math.abs(traco(cinto).L - A.L), Math.abs(traco(cinto).L - B.L)) > .25) poe('cinto', -.05 * w.meio, cinto);
    }
    if (!camada && !w.meio && !(corpo && A.roda && (w.quadril || w.ombro)) && cabe(a) && cabe(baixo)) { if (A.vol === 1 && (!B || B.vol === 1)) poe('acompanha', .014, a); else if (A.vol === 0 && t.magro < .3) poe('desenha', .014, a); }
    // ombros e quadril
    if (B && w.quadril) { poe(B.roda ? 'roda' : B.vol && B.fim !== 'punho' ? 'reta' : 'quadril', .08 * w.quadril * (B.vol === 0 ? -.8 : B.fim === 'punho' ? -.4 : B.vol === 1 && !B.roda ? .4 : .6), baixo); const d = topo.L - B.L; const e = (d > .18 ? 1 : d < -.25 ? -.8 : 0) + (topo.estampa > B.estampa ? .5 : B.estampa > topo.estampa ? -.8 : 0); poe(e > 0 ? 'sobe' : 'desce', .07 * w.quadril * Math.max(-1, Math.min(1, e)), e > 0 ? camada || cima : baixo); }
    if (B && w.ombro) { poe(B.vol >= 2 || B.roda ? 'base' : 'fina', .08 * w.ombro * (B.vol >= 2 ? 1 : B.roda ? .7 : B.vol === 0 ? -.8 : 0), baixo); const d = topo.L - B.L; const e = (d < -.18 ? 1 : d > .3 ? -.7 : 0) + (B.estampa > topo.estampa ? .5 : topo.estampa > B.estampa ? -.6 : 0); poe(e > 0 ? 'suave' : 'ombros', .07 * w.ombro * Math.max(-1, Math.min(1, e)), camada || cima); }
    if (corpo) { if (w.quadril) poe(A.roda ? 'roda' : 'quadril', .08 * w.quadril * (A.roda ? .6 : A.vol ? 0 : -.8), corpo); if (w.ombro && A.roda) poe('base', .05 * w.ombro, corpo); }
    if (J?.estrutura) { poe('presenca', .05 * w.quadril, camada); poe('marcado', -.045 * w.ombro, camada); }
    // cintura
    if (w.cintura) { const marca = corpo ? A.vol <= 1 && c.est.sexo === 'f' || cinto : alongado; poe(marca ? 'cintura' : 'esconde', .08 * w.cintura * (marca ? 1 : A.vol >= 2 ? -.8 : 0), a); }
    // pescoço e rosto
    const gola = topo.gola || A.gola; if (gola) poe(gola > 0 ? 'pescoco' : 'golaalta', .03 * gola * Math.max(w.linha * .5, w.meio * .7, w.ombro * .5), camada && J.gola ? camada : a);
    if (c.pele) { const d = M.dist(A.lab, c.pele); poe(d < .085 ? 'apaga' : 'ilumina', d < .085 ? -.06 : d > .3 ? .018 : 0, a);
      if (c.cabelo) { const d2 = Math.abs(Math.abs(c.pele[0] - c.cabelo[0]) - Math.abs(c.pele[0] - A.L)); poe('rosto', d2 < .12 ? .02 : d2 > .42 ? -.016 : 0, a); } }
    // volume, gosto e tamanho
    const grandes = [camada, a, baixo].filter(Boolean); if (w.volume) { const soma = grandes.filter(p => traco(p).encorpada).length + (camada ? .5 : 0), fino = grandes.every(p => traco(p).vol === 0); if (soma || fino) poe(fino ? 'fino' : 'volume', .06 * w.volume * (fino ? -1 : Math.min(1, soma * .7)), camada || a); }
    if (c.ajuste) for (const p of grandes) { const v = traco(p).vol, e = { justo: [.5, 0, -.7, -1], reto: [-.5, .4, 0, -.6], solto: [-1, 0, .6, .7] }[c.ajuste]?.[v] || 0; poe(e > 0 ? 'gosta' : 'evita', .05 * e / grandes.length * 1.6, p); }
    for (const p of [...grandes, pes].filter(Boolean)) { const m = z(p); if (m) poe(m.nivel, { apertada: -.14, justa: -.03, certa: .018, solta: traco(p).vol >= 2 || c.ajuste === 'solto' ? 0 : -.025, larga: traco(p).vol >= 2 || c.ajuste === 'solto' ? -.03 : -.08 }[m.nivel], p, m); }
  }
  const TXT = {
    inteira: () => 'Peça inteira faz uma linha só, sem corte, e alonga.', divide: () => 'O contraste entre cima e baixo divide bem a altura.',
    linha: (p, v) => v > 0 ? 'Cima e baixo em tons próximos: a linha segue sem corte e alonga.' : 'O contraste forte entre cima e baixo corta o corpo ao meio e encurta.',
    suaviza: () => 'Cima e baixo com claridade parecida: o corte entre eles fica suave.',
    calcado: (p, v) => v > 0 ? `${p.nome} em tom próximo ao da calça: a perna parece mais longa.` : `${p.nome} em cor bem diferente da calça encurta a perna.`, bota: p => `${p.nome} com a perna de fora corta a canela.`,
    dentro: () => 'Com a parte de cima por dentro, a perna parece mais longa.', cropped: p => `${p.nome} sobe a cintura e alonga a perna.`, alta: () => 'A cintura alta alonga a perna.', comprida: p => `${p.nome} por fora cobre o quadril e encurta a perna.`,
    joelho: p => `${p.nome} termina no joelho e corta a perna.`, canela: p => `${p.nome} termina no meio da canela e encurta a perna.`, curto: p => `${p.nome} fica acima do joelho e alonga a perna.`, punho: p => `${p.nome} prende no tornozelo e encurta a perna.`,
    proporcional: (p, v, c) => `${p.nome} fica proporcional à altura de ${c.nome}.`, pantalona: p => `${p.nome} com a parte de cima curta ou por dentro mantém a proporção.`, pantalonaSolta: p => `${p.nome} com blusa solta por cima encurta. Por dentro funciona melhor.`, tecido: (p, v, c) => `Muito tecido em cima e embaixo: ${c.nome} some dentro da roupa.`,
    aberta: p => `${p.nome} por cima cria uma linha na vertical e afina o meio.`, justa: p => `${p.nome} marca o meio do corpo. Uma peça reta cai melhor.`, cai: p => `${p.nome} cai sem marcar o meio do corpo.`, discreta: p => `${p.nome}, em cor escura e lisa, deixa o meio do corpo discreto.`, clara: p => `${p.nome}, clara e estampada, puxa o olhar para o meio do corpo.`, cinto: p => `${p.nome} em contraste para o olhar no meio do corpo.`,
    acompanha: () => 'Corte reto: acompanha o corpo sem apertar nem sobrar.', desenha: p => `${p.nome} desenha a silhueta.`,
    reta: p => `${p.nome} desce em linha reta do quadril e equilibra com os ombros.`, quadril: p => `${p.nome} chama atenção para o quadril.`, roda: p => `${p.nome} abre a partir da cintura e passa leve pelo quadril.`, sobe: () => 'Cima mais clara ou estampada que a parte de baixo: o olhar sobe.', desce: p => `${p.nome} é a parte que mais chama atenção e puxa o olhar para o quadril.`,
    base: p => `O volume embaixo, com ${p.nome.charAt(0).toLowerCase() + p.nome.slice(1)}, equilibra os ombros.`, fina: p => `${p.nome} afina embaixo e faz os ombros parecerem maiores.`, suave: () => 'Mais escuro em cima que embaixo: suaviza os ombros.', ombros: p => `${p.nome} chama atenção para os ombros.`, presenca: p => `${p.nome} dá presença aos ombros e equilibra o quadril.`, marcado: p => `${p.nome} tem ombro marcado e alarga ainda mais os ombros.`,
    cintura: () => 'A cintura aparece e a silhueta ganha forma.', esconde: p => `${p.nome} por fora esconde a cintura.`, pescoco: () => 'A abertura no pescoço alonga.', golaalta: () => 'A gola alta encurta o pescoço.', apaga: p => `${p.nome} tem quase a cor da pele e apaga o rosto.`, ilumina: p => `${p.nome} se destaca da pele e ilumina o rosto.`,
    rosto: (p, v) => v > 0 ? `${p.nome} acompanha o contraste entre a pele e o cabelo.` : `${p.nome} tem contraste bem diferente do que há entre a pele e o cabelo.`,
    volume: () => 'Camadas e tecido encorpado dão volume.', fino: () => 'Tudo justo deixa o corpo mais fino.', gosta: (p, v, c) => `O caimento é o que ${c.nome} prefere.`, evita: (p, v, c) => `${p.nome} tem ${traco(p).vol > { justo: 0, reto: 1, solto: 2 }[c.ajuste] ? 'mais' : 'menos'} folga do que ${c.nome} gosta.`,
    apertada: (p, v, c, z) => tam(p, z, `deve apertar em ${c.nome}`), certa: (p, v, c, z) => z.por === 'medida' ? `${p.nome}: a medida da loja bate com a de ${c.nome}.` : `${p.nome}: o tamanho da etiqueta é o provável de ${c.nome}.`, solta: (p, v, c, z) => tam(p, z, `deve ficar com folga em ${c.nome}`), larga: (p, v, c, z) => tam(p, z, `deve sobrar em ${c.nome}`),
  };
  const tam = (p, z, fim) => `${p.nome}${p.ficha?.tamanho ? `: o tamanho ${p.ficha.tamanho}` : ''} ${fim}.${z.provavel && String(z.provavel) !== String(p.ficha?.tamanho) ? ` O provável é ${z.provavel}.` : ''}`;
  const dizer = (id, p, v, c, z) => id === 'justa' && z ? tam(p, z, `deve ficar no limite em ${c.nome}`) : TXT[id](p, v, c, z);

  const BASE = .80;
  const nota = (c, l) => { let n = BASE; regras(c, l, (id, v) => { n += v; }); return Math.max(.2, Math.min(1, n)); };
  // motivos do mais forte ao mais fraco; textos iguais não se repetem
  function ver(c, l) {
    const r = []; let n = BASE; regras(c, l, (id, v, p, z) => { n += v; if (Math.abs(v) >= .009) r.push({ id, v, p, z }); }); r.sort((a, b) => Math.abs(b.v) - Math.abs(a.v)); const ditos = new Set(), itens = [];
    for (const x of r) { if (ditos.has(x.id)) continue; ditos.add(x.id); itens.push({ id: x.id, v: x.v, bom: x.v > 0, p: x.p, texto: dizer(x.id, x.p, x.v, c, x.z) }); }
    n = Math.max(.2, Math.min(1, n)); return { nota: n, veredito: veredito(n, itens), itens };
  }
  const veredito = (n, itens = []) => n >= .88 && itens.every(i => i.v > -.015) ? 'Valoriza muito' : n >= .82 ? 'Valoriza' : n >= .74 ? 'Fica bem' : n >= .64 ? 'Dá para ajustar' : 'Pede ajuste';

  // ---------- uma peça sozinha, e o guia da pessoa ----------
  const semNome = (x, n) => { const r = n && x.startsWith(n) ? x.slice(n.length).replace(/^[:,]? /, '') : ''; return r && r.length < x.length - n.length ? r[0].toUpperCase() + r.slice(1) : x; }; // o nome já está no título
  const liso = (tipo, mais) => ({ id: 'base-' + tipo, tipo, nome: '', cores: [{ id: 'cinza', hex: '#84878b', p: 1 }], estampa: 'lisa', estilos: ['casual'], formal: 2, calor: 1, ficha: { modelagem: 'reta' }, ...mais });
  const FUNDO = { cima: liso('camiseta'), baixo: liso('calca'), pes: liso('tenis') };
  // compara o corpo com uma roupa neutra e com a peça no lugar: a diferença é o que a peça faz
  function peca(c, p) {
    const v = D.TIPO[p.tipo].vaga; if (v === 'acc') return null; const l = v === 'corpo' ? { corpo: p, pes: FUNDO.pes, acc: [] } : { ...FUNDO, [v]: p, acc: [] }, base = new Map(); regras(c, { ...FUNDO, acc: [] }, (id, x) => base.set(id, (base.get(id) || 0) + x));
    const r = ver(c, l), itens = r.itens.filter(i => i.p === p && Math.abs(i.v - (base.get(i.id) || 0)) > .008 && !['linha', 'calcado', 'divide'].includes(i.id)).map(i => ({ ...i, texto: semNome(i.texto, p.nome) })), soma = itens.reduce((s, i) => s + i.v, 0), n = Math.max(.2, Math.min(1, BASE + soma)); return { nota: n, veredito: veredito(n, itens), itens, tamanho: tamanho(c, p) };
  }
  const CORTES = [
    ['Camiseta justa', 'cima', 'camiseta', { modelagem: 'justa' }], ['Camiseta reta', 'cima', 'camiseta', { modelagem: 'reta' }], ['Camiseta oversized', 'cima', 'camiseta', { modelagem: 'oversized' }], ['Moletom', 'cima', 'moletom', {}], ['Blazer', 'camada', 'blazer', {}], ['Jaqueta', 'camada', 'jaqueta', {}],
    ['Calça justa', 'baixo', 'calca', { modelagem: 'justa' }], ['Calça reta', 'baixo', 'calca', { modelagem: 'reta' }], ['Pantalona', 'baixo', 'calca', { modelagem: 'larga' }], ['Jogger', 'baixo', 'calca', {}], ['Bermuda', 'baixo', 'short', {}], ['Short', 'baixo', 'short', {}, 1], ['Saia midi', 'baixo', 'saia', {}], ['Vestido', 'corpo', 'vestido', {}],
  ].map(([nome, vaga, tipo, ficha, formal]) => ({ nome, vaga, p: liso(tipo, { nome, ficha, formal: formal || 2, estilos: formal ? ['esportivo'] : ['casual'] }) }));
  function guia(c) { // cortes que favorecem e os que pedem cuidado, com o motivo mais forte
    const r = []; for (const { nome, vaga, p } of CORTES) { if (c.est.sexo === 'm' && ['saia', 'vestido'].includes(p.tipo)) continue; const x = peca(c, p), i = x.itens.filter(i => !['evita', 'gosta'].includes(i.id) || c.ajuste)[0], d = x.nota - BASE; if (i && Math.abs(d) >= .014 && i.v * d > 0) r.push({ nome, vaga, d, texto: semNome(i.texto, nome) }); }
    const l1 = { ...FUNDO, acc: [] }, tom = c.w.linha; if (tom >= .3) r.push({ nome: 'Look de um tom só', d: .1 * tom, texto: TXT.linha(null, 1) }, { nome: 'Contraste forte na cintura', d: -.1 * tom, texto: TXT.linha(null, -1) });
    return { bons: r.filter(x => x.d > 0).sort((a, b) => b.d - a.d).slice(0, 4), cuidado: r.filter(x => x.d < 0).sort((a, b) => a.d - b.d).slice(0, 4) };
  }
  const METAS = [['alto', 'Alongar a silhueta'], ['perna', 'Alongar as pernas'], ['cintura', 'Marcar a cintura'], ['meio', 'Disfarçar a barriga'], ['equilibrio', 'Equilibrar ombros e quadril'], ['volume', 'Ganhar volume']].map(([id, nome]) => ({ id, nome }));
  const Analise = { perfil, nota, ver, peca, guia, tamanho, tamanhos, lerTamanho, veredito, FORMATOS, METAS, PELES, CABELOS, traco };
  if (node) module.exports = Analise; else window.Analise = Analise;
}
