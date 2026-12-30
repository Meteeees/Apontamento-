'use strict';
// Telas e dados do Cabide. As roupas ficam na área privada de quem usa, no banco do próprio artefato.
{
  const $ = s => document.querySelector(s), $$ = s => [...document.querySelectorAll(s)];
  const esc = v => String(v ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
  const diaDe = d => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
  const hoje = () => diaDe(new Date());
  const dataCurta = d => d ? d.slice(8, 10) + '/' + d.slice(5, 7) : '';
  const plural = (n, um, varios) => `${n} ${n === 1 ? um : varios}`;
  const IC = {
    x: '<path d="M6 6l12 12M18 6 6 18"/>', fixo: '<path d="M7 11V8a5 5 0 0 1 10 0v3M5 11h14v9H5Z"/>', mais: '<path d="M12 5v14M5 12h14"/>',
    chuva: '<path d="M7 14a4 4 0 1 1 1-7.900A5 5 0 0 1 17.500 8 3 3 0 0 1 17 14ZM8 17l-1 3M12 17l-1 3M16 17l-1 3"/>',
  };
  const ic = n => `<svg class="ic" viewBox="0 0 24 24" aria-hidden="true">${IC[n]}</svg>`;
  const S = { aba: 'look', momento: 'dia', clima: 'calor', chuva: false, pecas: [], looks: {}, gosto: {}, lista: [], i: 0, fixas: [], pronto: false, semBanco: false, fila: [], vaga: 'todas', claude: null, ideias: [] };
  try { const g = JSON.parse(localStorage.getItem('cabide:v1') || '{}'); if (MOMENTO[g.momento]) S.momento = g.momento; if (CLIMAS.some(c => c.id === g.clima)) S.clima = g.clima; S.chuva = !!g.chuva; } catch {}
  const lembrar = () => { try { localStorage.setItem('cabide:v1', JSON.stringify({ momento: S.momento, clima: S.clima, chuva: S.chuva })); } catch {} };
  const exemplo = () => S.pronto && !S.pecas.length;
  const roupas = () => S.pecas.length ? S.pecas : S.pronto ? EXEMPLOS : [];
  const ctx = mais => ({ momento: S.momento, clima: S.clima, chuva: S.chuva, hoje: hoje(), fixas: S.fixas, gosto: S.gosto, ...mais });
  const acha = id => roupas().find(p => p.id === id);

  // ---------- guardar ----------
  const FALHA = {
    quota_exceeded: 'O espaço do app encheu. Apague peças antigas e tente de novo.',
    resource_exhausted: 'Muitas gravações seguidas. Espere um minuto e tente de novo.',
    revoked: 'O app perdeu o acesso aos dados. Feche e abra de novo.',
    invalid_argument: 'Não foi possível salvar aqui: só quem é dono do app grava nele.',
  };
  const B = { db: null, raiz: '', assets: null, vez: {} }, urls = {};
  async function gravar(col, id, dados) {
    if (!B.db) { if (S.semBanco) return; avisar('Seus dados ainda não abriram. Espere um pouco e tente de novo.'); throw new Error('sem banco'); }
    const c = `${B.raiz}${col}/${id}`;
    const faz = async () => {
      const ref = B.db.doc(c), vai = () => dados ? ref.set(dados) : ref.delete();
      try { await vai(); } catch (e) { if (e?.code !== 'unavailable') throw e; await new Promise(r => setTimeout(r, 900 + Math.random() * 900)); await vai(); }
    };
    const p = (B.vez[c] || Promise.resolve()).catch(() => {}).then(faz); B.vez[c] = p;
    try { await p; } catch (e) { avisar(FALHA[e?.code] || 'Não salvou: a conexão falhou. Tente de novo.'); throw e; }
  }
  const CAMPOS = ['nome', 'tipo', 'cores', 'estampa', 'formal', 'calor', 'estilos', 'foto', 'modo', 'ar', 'lavando', 'usos', 'ultimo', 'criado'];
  const corpoPeca = p => Object.fromEntries(CAMPOS.filter(k => p[k] !== undefined && p[k] !== null).map(k => [k, p[k]]));
  function porPeca(p) { const i = S.pecas.findIndex(x => x.id === p.id); if (i < 0) S.pecas = [p, ...S.pecas]; else S.pecas = S.pecas.map(x => x.id === p.id ? p : x); mudou(); return gravar('pecas', p.id, corpoPeca(p)); }
  const novoId = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 8);

  // assinatura do que muda as sugestões; usar uma peça hoje não troca o look que está na tela
  let assin = '';
  function mudou() {
    const a = roupas().map(p => [p.id, p.tipo, p.formal, p.calor, p.lavando ? 1 : 0, p.estampa, p.estilos, p.cores.map(c => c.hex)].join()).join('|');
    if (a !== assin) { assin = a; recalcular(); } else { S.lista = S.lista.map(l => { const n = Motor.deLista(Motor.pecasDe(l).map(p => acha(p.id) || p)); return { ...l, ...n }; }); desenharLook(true); }
    if (S.aba === 'roupas') desenharRoupas();
    if (S.aba === 'salvos') desenharSalvos();
  }
  function recalcular() {
    if (S.pronto) S.fixas = S.fixas.filter(acha);
    S.lista = Motor.montar(roupas(), ctx({ quantos: 8 }));
    S.i = 0; desenharFiltros(); desenharLook();
  }

  // ---------- figuras ----------
  const lugarImg = { xMidYMin: 't', xMidYMax: 'b' };
  function fig(p, pos = 'xMidYMid') {
    const u = p.url || urls[p.id] || (/^[\w-]+$/.test(p.foto || '') ? '/_blob/' + p.foto : '');
    return u ? `<img src="${esc(u)}" alt="" draggable="false" data-img="${esc(p.id)}" data-pos="${pos}"${p.modo === 'foto' ? ' class="crua"' : ''}>` : desenho(p, pos);
  }
  document.addEventListener('error', e => { // foto que não abre vira desenho
    const i = e.target; if (i.tagName !== 'IMG' || !i.dataset.img) return;
    const p = S.pecas.find(p => p.id === i.dataset.img); if (p) i.outerHTML = desenho(p, i.dataset.pos);
  }, true);
  const ARCOS = `<svg class="arcos" viewBox="0 0 100 112" preserveAspectRatio="xMidYMax slice" aria-hidden="true"><g fill="none" stroke="#b78fcb" stroke-width=".5">${[26, 28, 44, 46, 62, 64, 80, 82, 98, 100].map(r => `<circle cx="50" cy="112" r="${r}"/>`).join('')}</g></svg>`;
  const LARGURA = { short: 36, saia: 36, calca: 40, jeans: 40, chinelo: 22, bota: 28 };
  function lugares(l) { // posição de cada peça no palco, em % (o palco mede 100 x 112)
    const c = !!l.camada, eixo = c ? 66 : 50, r = [];
    const poe = (p, vaga, x, y, w, h, pos, z) => p && r.push({ p, vaga, x: x - w / 2, y, w, h, pos, z });
    poe(l.baixo, 'baixo', eixo, 43, LARGURA[l.baixo?.tipo] || 40, ['short', 'saia'].includes(l.baixo?.tipo) ? 31 : 44, 'xMidYMin', 1);
    poe(l.cima, 'cima', eixo, 3, c ? 50 : 56, 43, 'xMidYMax', 2);
    poe(l.corpo, 'corpo', eixo, 3, 56, 80, 'xMidYMid', 2);
    poe(l.pes, 'pes', eixo, 84, LARGURA[l.pes?.tipo] || 33, 14, 'xMidYMid', 3);
    poe(l.camada, 'camada', 25, 5, 48, 44, 'xMidYMid', 3);
    const a = l.acc || [], onde = c ? [[14, 54], [35, 54], [14, 74]] : [[88, 8], [88, 30], [88, 52]];
    a.slice(0, 3).forEach((p, i) => poe(p, 'acc', onde[i][0], onde[i][1], 18, 17, 'xMidYMid', 4));
    return r;
  }
  function palco(l, mudo) {
    return `<div class="palco">${ARCOS}<div class="boneco">${lugares(l).sort((a, b) => a.z - b.z).map(({ p, vaga, x, y, w, h, pos }) => {
      const st = `style="left:${x}%;top:${y}%;width:${w}%;height:${h}%"`, cl = `peca ${lugarImg[pos] || ''}`;
      return mudo ? `<span class="${cl}" ${st}>${fig(p, pos)}</span>` : `<button class="${cl}" ${st} data-a="peca-look" data-id="${esc(p.id)}" data-v="${vaga}" aria-label="${esc(p.nome)}: trocar ou fixar">${fig(p, pos)}${S.fixas.includes(p.id) ? `<span class="presa">${ic('fixo')}</span>` : ''}</button>`;
    }).join('')}</div></div>`;
  }

  // ---------- tela Look ----------
  function desenharFiltros() {
    const chip = (a, id, nome, on, extra = '') => `<button class="chip" data-a="${a}" data-id="${id}" aria-pressed="${on}">${extra}${nome}</button>`;
    const pos = $('#momentos').scrollLeft;
    $('#momentos').innerHTML = MOMENTOS.map(m => chip('momento', m.id, m.nome, m.id === S.momento)).join('');
    $('#momentos').scrollLeft = pos;
    $('#climas').innerHTML = CLIMAS.map(c => chip('clima', c.id, c.nome, c.id === S.clima)).join('') + chip('chuva', '', 'Chuva', S.chuva, ic('chuva'));
    $('#fixas').hidden = !S.fixas.length;
    $('#fixas').innerHTML = S.fixas.map(id => { const p = acha(id); return p ? `<button class="chip" aria-pressed="true" data-a="soltar" data-id="${esc(id)}" aria-label="Soltar ${esc(p.nome)}">${ic('fixo')}${esc(p.nome)}${ic('x')}</button>` : ''; }).join('');
  }
  const palavra = v => v >= .9 ? 'muito bem' : v >= .75 ? 'bem' : v >= .55 ? 'mais ou menos' : 'mal';
  const veredito = t => t >= .93 ? 'Combina muito' : t >= .84 ? 'Combina bem' : t >= .7 ? 'Dá para usar' : 'Combinação arriscada';
  function roda(l) { // círculo das cores com os tons do look marcados
    const n = 48, seg = [...Array(n)].map((_, i) => { const a = i / n * 2 * Math.PI, b = (i + 1.04) / n * 2 * Math.PI, R = 44, p = t => `${(50 + R * Math.cos(t)).toFixed(2)} ${(50 - R * Math.sin(t)).toFixed(2)}`; return `<path d="M${p(a)}A44 44 0 0 0 ${p(b)}" style="stroke:oklch(.7 .13 ${i / n * 360})"/>`; }).join('');
    const vivos = l.pontos.filter(p => !p.neutro), neutros = l.pontos.filter(p => p.neutro).slice(0, 5);
    const xy = p => { const r = 14 + Math.min(1, p.C / .17) * 18, t = p.h * Math.PI / 180; return [50 + r * Math.cos(t), 50 - r * Math.sin(t)]; };
    const linhas = vivos.length > 1 ? `<path d="M${vivos.slice(0, 3).map(p => xy(p).map(v => v.toFixed(1)).join(' ')).join('L')}" stroke="#f4ecdd" stroke-width="1.500" fill="none" stroke-dasharray="3 2.500"/>` : '';
    const bola = (x, y, r, h) => `<circle cx="${x.toFixed(1)}" cy="${y.toFixed(1)}" r="${r}" fill="${esc(h)}" stroke="#f4ecdd" stroke-width="1.800"/>`;
    return `<svg viewBox="0 0 100 100" width="96" height="96" role="img" aria-label="Cores do look no círculo das cores: ${esc(l.harmonia)}"><g fill="none" stroke-width="7">${seg}</g>${linhas}${neutros.map((p, i) => { const t = i / neutros.length * 2 * Math.PI + .5, r = neutros.length > 1 ? 7 : 0; return bola(50 + r * Math.cos(t), 50 - r * Math.sin(t), 5, p.hex); }).join('')}${vivos.map(p => bola(...xy(p), 6.500, p.hex)).join('')}</svg>`;
  }
  const idLook = l => { let a = 2166136261, b = 5381; for (const c of Motor.chave(l)) { a = Math.imul(a ^ c.charCodeAt(0), 16777619); b = Math.imul(b, 33) + c.charCodeAt(0) | 0; } return 'l' + (a >>> 0).toString(36) + (b >>> 0).toString(36); };

  function desenharLook(soTroca) {
    const t = $('#trilho'), n = S.lista.length, x = t.scrollLeft;
    $('#passo').hidden = $('#conta').hidden = n < 2; $('#ideia').hidden = !S.claude || exemplo() || !S.pronto || !n;
    if (!S.pronto) { t.innerHTML = `<div class="palco vazio"><p>${S.demora ? 'Seus dados ainda não responderam. Confira a internet; eu continuo tentando.' : 'Abrindo seu guarda-roupa.'}</p></div>`; $('#painel').innerHTML = ''; return; }
    if (!n) {
      const tem = v => roupas().some(p => Motor.vagaDe(p) === v && !p.lavando), falta = [!tem('cima') && 'uma parte de cima', !tem('baixo') && 'uma parte de baixo'].filter(Boolean);
      t.innerHTML = `<div class="palco vazio"><p>${S.fixas.length ? 'As peças fixadas não formam um look juntas.' : `Para montar um look falta ${falta.join(' e ')}${roupas().some(p => p.lavando) ? ' limpa' : ''}.`}</p>${S.fixas.length ? '<button class="btn" data-a="soltar-tudo">Soltar as peças</button>' : '<a class="btn" href="#escanear">Escanear roupas</a>'}</div>`;
      $('#painel').innerHTML = ''; return;
    }
    t.innerHTML = S.lista.map(l => palco(l)).join('');
    if (soTroca) t.scrollLeft = x; else { t.scrollLeft = 0; S.i = 0; }
    desenharPainel();
  }
  function desenharPainel() {
    const l = S.lista[S.i]; if (!l) return;
    $('#conta').textContent = `${S.i + 1} de ${S.lista.length}`; $('#ant').disabled = !S.i; $('#prox').disabled = S.i >= S.lista.length - 1;
    const doc = S.looks[idLook(l)], usando = doc?.usos?.includes(hoje()), c = l.ctx || ctx(), m = MOMENTO[c.momento];
    const quando = `${l.harmonia}. ${l.porque ? 'Ideia do Claude' : m.nome}, clima ${CLIMAS.find(x => x.id === c.clima).nome.toLowerCase()}${c.chuva ? ', chuva' : ''}`;
    const nomes = l.porque ? { cor: 'Cores', estilo: 'Estilo', clima: 'Clima' } : { cor: 'Cores', momento: 'Ocasião', estilo: 'Estilo', clima: 'Clima' };
    $('#painel').innerHTML = (exemplo() ? `<div class="exemplo"><p>Estas roupas são de exemplo. Escaneie as suas e os looks passam a ser feitos com elas.</p><a class="btn chanfro" href="#escanear">Escanear minhas roupas</a></div>` : '') +
      `<div class="veredito">${roda(l)}<div><h1>${esc(l.titulo || veredito(l.total))}</h1><p class="apoio">${esc(quando)}</p></div></div>` +
      (exemplo() ? '' : `<div class="acoes"><button class="btn chanfro${usando ? ' feito' : ''}" data-a="usar">${usando ? 'Usando hoje. Desfazer' : 'Vou usar hoje'}</button><div class="dupla"><button class="btn" data-a="salvar" aria-pressed="${!!doc?.salvo}">${doc?.salvo ? 'Salvo' : 'Salvar'}</button><button class="btn" data-a="nao">Não gostei</button><button class="btn" data-a="por">Pôr peça</button></div></div>`) +
      `<ul class="motivos">${(l.porque ? [l.porque, ...l._cor.motivos.slice(0, 2)] : Motor.motivos(l, c)).slice(0, 4).map(x => `<li>${esc(x)}</li>`).join('')}</ul>` +
      `<dl class="notas">${Object.entries(nomes).map(([k, n]) => `<div><dt>${n}</dt><dd>${palavra(l.partes[k])}</dd><i style="--v:${Math.round(l.partes[k] * 100)}%"></i></div>`).join('')}</dl>` +
      '<p class="apoio">Toque numa peça do look para trocar ou fixar.</p>';
  }
  const passar = d => { const t = $('#trilho'); t.scrollTo({ left: (S.i + d) * t.clientWidth, behavior: matchMedia('(prefers-reduced-motion:reduce)').matches ? 'auto' : 'smooth' }); };
  let raf = 0;
  $('#trilho').addEventListener('scroll', () => { cancelAnimationFrame(raf); raf = requestAnimationFrame(() => { const t = $('#trilho'), i = Math.max(0, Math.min(S.lista.length - 1, Math.round(t.scrollLeft / (t.clientWidth || 1)))); if (i !== S.i && S.lista.length) { S.i = i; desenharPainel(); } }); }, { passive: true });
  addEventListener('resize', () => { const t = $('#trilho'); if (S.lista.length) t.scrollLeft = S.i * t.clientWidth; });
  $('#trilho').addEventListener('keydown', e => { const d = { ArrowRight: 1, ArrowLeft: -1 }[e.key]; if (d) { e.preventDefault(); passar(d); } });
  $('#ant').onclick = () => passar(-1); $('#prox').onclick = () => passar(1);

  function trocarLook(novo) { // refaz a nota e mantém o look na mesma posição
    const velho = S.lista[S.i], c = velho.ctx || ctx();
    const base = { acc: novo.acc || [] }; for (const v of ['cima', 'baixo', 'corpo', 'camada', 'pes']) if (novo[v]) base[v] = novo[v];
    S.lista[S.i] = { ...Motor.pontuar(base, c), ctx: velho.ctx }; desenharLook(true);
  }
  const semSufixo = l => ({ pecas: Motor.pecasDe(l).map(p => p.id) });
  function guardarLook(l, muda) {
    const id = idLook(l), c = l.ctx || ctx(), v = S.looks[id] || { ...semSufixo(l), momento: c.momento, clima: c.clima, chuva: !!c.chuva, salvo: false, usos: [], criado: Date.now(), ...(l.titulo ? { titulo: l.titulo } : {}) };
    const n = { ...v, ...muda(v) };
    if (!n.salvo && !n.usos.length) { delete S.looks[id]; gravar('looks', id, null).catch(() => {}); } else { S.looks[id] = n; gravar('looks', id, n).catch(() => {}); }
  }
  function usar(l) {
    const id = idLook(l), d = hoje(), ja = S.looks[id]?.usos.includes(d);
    if (ja) {
      const antes = S.looks[id].antes || {};
      guardarLook(l, v => ({ usos: v.usos.filter(x => x !== d), antes: {} }));
      for (const p of Motor.pecasDe(l)) { const a = acha(p.id); if (a) porPeca({ ...a, usos: Math.max(0, (a.usos || 0) - 1), ultimo: antes[p.id] || undefined }).catch(() => {}); }
    } else {
      guardarLook(l, v => ({ usos: [...v.usos, d].slice(-60), antes: Object.fromEntries(Motor.pecasDe(l).filter(p => p.ultimo).map(p => [p.id, p.ultimo])) }));
      for (const p of Motor.pecasDe(l)) { const a = acha(p.id); if (a) porPeca({ ...a, usos: (a.usos || 0) + 1, ultimo: d }).catch(() => {}); }
      avisar('Anotado. Essas peças descansam uns dias antes de voltar.');
    }
    if (S.aba === 'look') desenharPainel(); else desenharSalvos();
  }
  function gostar(l, v) {
    for (const k of [Motor.parPeca(l), Motor.parCor(l)]) if (k) { const n = (S.gosto[k] || 0) + v; if (n) S.gosto[k] = n; else delete S.gosto[k]; }
    gravar('ajustes', 'app', { gosto: S.gosto }).catch(() => {});
  }

  // ---------- folha (janela de baixo) ----------
  const folha = $('#folha'), cont = $('#folha-c'); let aoFechar = null;
  function abrirFolha(html, fim) { cont.innerHTML = html; aoFechar = fim || null; if (!folha.open) folha.showModal(); folha.scrollTop = 0; }
  const fecharFolha = () => folha.open && folha.close();
  folha.addEventListener('close', () => { const f = aoFechar; aoFechar = null; f?.(); cont.innerHTML = ''; });
  folha.addEventListener('click', e => { if (e.target === folha) fecharFolha(); });
  const topo = t => `<div class="f-topo"><h2 id="folha-t">${esc(t)}</h2><button class="redondo" data-a="fechar" aria-label="Fechar">${ic('x')}</button></div>`;
  const opcao = (p, a, atual) => `<button class="item" data-a="${a}" data-id="${esc(p.id)}"${atual ? ' aria-current="true"' : ''}><span class="q">${fig(p)}</span><b>${esc(p.nome)}</b></button>`;
  let alvo = null;
  function folhaPecaLook(id, vaga) {
    const l = S.lista[S.i], p = acha(id); if (!p) return; alvo = { id, vaga };
    const lista = Motor.trocas(l, vaga, roupas(), ctx(), vaga === 'acc' ? p.tipo : null).filter(x => x.peca.id !== id).slice(0, 24), fixa = S.fixas.includes(id);
    abrirFolha(topo(p.nome) + `<div class="dupla"><button class="btn" data-a="fixar" aria-pressed="${fixa}">${fixa ? 'Fixada' : 'Fixar nos looks'}</button>${['acc', 'camada'].includes(vaga) ? '<button class="btn" data-a="tirar">Tirar do look</button>' : ''}${p.exemplo ? '' : '<button class="btn" data-a="ver-peca">Ver a peça</button>'}</div>` +
      (lista.length ? `<div><span class="rot">Trocar por, da que mais combina para a que menos combina</span><div class="opcoes">${lista.map(x => opcao(x.peca, 'troca')).join('')}</div></div>` : '<p class="apoio">Você ainda não tem outra peça desse tipo.</p>'));
  }
  function folhaPor() {
    const l = S.lista[S.i], tem = Motor.pecasDe(l).map(p => p.id), blocos = [['camada', 'Por cima'], ['acc', 'Acessórios'], ...(l.pes ? [] : [['pes', 'Calçados']])];
    const html = blocos.map(([v, n]) => { const r = Motor.trocas(l, v, roupas(), ctx()).filter(x => !tem.includes(x.peca.id)).slice(0, 24); return r.length ? `<div><span class="rot">${n}</span><div class="opcoes">${r.map(x => opcao(x.peca, 'soma')).join('')}</div></div>` : ''; }).join('');
    abrirFolha(topo('Pôr uma peça no look') + (html || '<p>Cadastre um casaco ou um acessório para somar aqui.</p>'));
  }

  // ---------- editar peça ----------
  let E = null;
  const botoes = (nome, itens, on) => itens.map(i => `<button type="button" class="chip" data-e="${nome}" data-id="${i.id}" aria-pressed="${on(i.id)}">${i.nome}</button>`).join('');
  const seg = (nome, l, v) => `<div class="seg">${l.map((n, i) => `<button type="button" data-e="${nome}" data-id="${i + 1}" aria-pressed="${Math.round(v) === i + 1}">${n}</button>`).join('')}</div>`;
  const textoCores = () => E.p.cores.length ? E.p.cores.map((c, i) => (i ? '' : 'principal ') + COR[c.id].nome).join(', ') : 'escolha uma';
  function folhaPeca(p, rasc) {
    E = { p: { ...p, cores: [...p.cores], estilos: [...p.estilos] }, rasc, mexeu: {} };
    const dias = Motor.diasDesde(p.ultimo, hoje()), velha = !rasc;
    abrirFolha(topo(velha ? p.nome : p.nome || 'Nova peça') + `<div class="f-foto" id="e-foto">${fig(E.p)}</div>` +
      (rasc?.inteira ? `<div class="dupla"><button class="btn" data-e="girar">Girar</button><button class="btn" data-e="recorte" aria-pressed="${rasc.modo === 'foto'}"${rasc.corte ? '' : ' disabled'}>Usar foto inteira</button></div>` : '') +
      (velha ? `<p class="apoio">${p.usos ? `Usada ${plural(p.usos, 'vez', 'vezes')}, a última ${dias === 0 ? 'hoje' : dias === 1 ? 'ontem' : 'há ' + dias + ' dias'}.` : 'Ainda não foi usada pelo app.'}</p><div class="dupla"><button class="btn" data-a="look-com">Montar look com ela</button><button class="btn" data-e="lavando" aria-pressed="${!!p.lavando}">${p.lavando ? 'Na lavagem' : 'Pôr na lavagem'}</button></div>` : '') +
      `<div class="duas"><div><label class="rot" for="e-nome">Nome</label><input type="text" id="e-nome" maxlength="40" autocomplete="off" value="${esc(p.nome)}"></div><div><label class="rot" for="e-tipo">Tipo</label><select id="e-tipo">${p.tipo ? '' : '<option value="">Escolha</option>'}${VAGAS.map(v => `<optgroup label="${v.nome}">${TIPOS.filter(t => t.vaga === v.id).map(t => `<option value="${t.id}"${t.id === p.tipo ? ' selected' : ''}>${t.nome}</option>`).join('')}</optgroup>`).join('')}</select></div></div>` +
      `<fieldset><legend>Cores: <span id="e-cores">${textoCores()}</span></legend><div class="tons">${CORES.map(c => `<button type="button" class="tom" style="--c:${c.hex}" data-e="cor" data-id="${c.id}" aria-label="${c.nome}" title="${c.nome}" aria-pressed="false"></button>`).join('')}</div></fieldset>` +
      `<fieldset><legend>Estampa</legend><div class="quebra">${botoes('estampa', ESTAMPAS, i => i === p.estampa)}</div></fieldset>` +
      `<fieldset><legend>Quanto é arrumada</legend>${seg('formal', FORMAIS, p.formal)}</fieldset><fieldset><legend>Quanto esquenta</legend>${seg('calor', CALORES, p.calor)}</fieldset>` +
      `<fieldset><legend>Estilos</legend><div class="quebra">${botoes('estilos', ESTILOS, i => p.estilos.includes(i))}</div></fieldset>` +
      `<p id="e-erro" class="falta" role="alert" hidden></p><button class="btn chanfro" data-e="guardar">${velha ? 'Salvar mudanças' : rasc.avulsa ? 'Guardar peça' : 'Pronto'}</button>${velha ? '<button class="btn liso perigo" data-e="apagar">Apagar peça</button>' : ''}`, () => { E = null; });
    marcarCores();
  }
  function marcarCores() { $$('.tom').forEach(b => { const i = E.p.cores.findIndex(c => c.id === b.dataset.id); b.setAttribute('aria-pressed', i >= 0); b.innerHTML = i >= 0 ? `<span>${i + 1}</span>` : ''; }); $('#e-cores').textContent = textoCores(); }
  const refig = () => { $('#e-foto').innerHTML = fig(E.p); };
  const PARTES = [[1], [.72, .28], [.6, .25, .15]];
  function mudarTipo(id) {
    const t = TIPO[id]; if (!t) return; E.p.tipo = id;
    if (!E.mexeu.formal) { E.p.formal = Math.round(t.formal); $$('[data-e=formal]').forEach(b => b.setAttribute('aria-pressed', +b.dataset.id === E.p.formal)); }
    if (!E.mexeu.calor) { E.p.calor = t.calor; $$('[data-e=calor]').forEach(b => b.setAttribute('aria-pressed', +b.dataset.id === E.p.calor)); }
    if (!E.mexeu.estilos) { E.p.estilos = t.estilos.slice(0, 3); $$('[data-e=estilos]').forEach(b => b.setAttribute('aria-pressed', E.p.estilos.includes(b.dataset.id))); }
    refig();
  }
  cont.addEventListener('change', e => { if (e.target.id === 'e-tipo') mudarTipo(e.target.value); });
  cont.addEventListener('input', e => { if (e.target.id === 'e-nome') { E.p.nome = e.target.value; E.mexeu.nome = 1; } });
  cont.addEventListener('click', async e => {
    const b = e.target.closest('[data-e]'); if (!b || !E) return; const { e: a, id } = b.dataset, p = E.p;
    const um = () => $$(`[data-e=${a}]`).forEach(x => x.setAttribute('aria-pressed', x === b));
    if (a === 'cor') { const i = p.cores.findIndex(c => c.id === id); if (i >= 0) p.cores.splice(i, 1); else { if (p.cores.length > 2) p.cores.pop(); p.cores.push({ id, hex: COR[id].hex }); } p.cores = p.cores.map((c, i) => ({ ...c, p: PARTES[p.cores.length - 1][i] })); marcarCores(); refig(); }
    if (a === 'estampa') { p.estampa = id; um(); refig(); }
    if (a === 'formal' || a === 'calor') { p[a] = +id; E.mexeu[a] = 1; um(); }
    if (a === 'estilos') { E.mexeu.estilos = 1; p.estilos = p.estilos.includes(id) ? p.estilos.filter(x => x !== id) : [...p.estilos, id].slice(-3); $$('[data-e=estilos]').forEach(x => x.setAttribute('aria-pressed', p.estilos.includes(x.dataset.id))); }
    if (a === 'lavando') { p.lavando = !p.lavando; b.setAttribute('aria-pressed', p.lavando); b.textContent = p.lavando ? 'Na lavagem' : 'Pôr na lavagem'; const o = acha(p.id); if (o) porPeca({ ...o, lavando: p.lavando }).catch(() => {}); }
    if (a === 'girar' || a === 'recorte') {
      const r = E.rasc; b.disabled = true;
      if (a === 'girar') { r.inteira = Escaner.girar(r.inteira, 90); if (r.corte) r.corte = Escaner.girar(r.corte, 90); } else { r.modo = r.modo === 'foto' ? 'recorte' : 'foto'; b.setAttribute('aria-pressed', r.modo === 'foto'); }
      URL.revokeObjectURL(r.fig.url); r.fig = await Escaner.figura(r.modo === 'foto' ? r.inteira : r.corte, r.modo !== 'foto');
      Object.assign(p, { url: r.fig.url, ar: r.fig.ar, modo: r.modo }); Object.assign(r.p, { url: p.url, ar: p.ar, modo: p.modo }); if (E) refig(); b.disabled = false; desenharFila();
    }
    if (a === 'guardar') {
      const erro = !p.tipo ? 'Escolha o tipo da peça.' : !p.cores.length ? 'Escolha pelo menos uma cor.' : '';
      if (erro) { $('#e-erro').textContent = erro; $('#e-erro').hidden = false; return; }
      p.nome = (p.nome || '').trim() || `${TIPO[p.tipo].nome} ${COR[p.cores[0].id].nome}`; if (!p.estilos.length) p.estilos = TIPO[p.tipo].estilos.slice(0, 2);
      const r = E.rasc; 
      if (r && !r.avulsa) { r.p = p; fecharFolha(); desenharFila(); return; }
      if (r) { p.id = novoId(); p.criado = Date.now(); p.usos = 0; }
      const { exemplo: _, url: __, ...limpo } = p; fecharFolha(); porPeca(limpo).then(() => avisar(r ? 'Peça guardada.' : 'Mudanças salvas.')).catch(() => {});
    }
    if (a === 'apagar') {
      if (!b.dataset.certo) { b.dataset.certo = 1; b.textContent = 'Apagar de vez? Toque de novo para confirmar'; return; }
      fecharFolha(); S.pecas = S.pecas.filter(x => x.id !== p.id); mudou();
      gravar('pecas', p.id, null).then(() => { if (p.foto) B.assets?.delete(p.foto).catch(() => {}); avisar('Peça apagada.'); }).catch(() => {});
    }
  });

  // ---------- escanear ----------
  const ERRO_CLAUDE = {
    not_granted: 'Sem permissão para usar o Claude, você escolhe o tipo de cada peça.', sampling_disabled: 'O Claude não está disponível nesta conta. Escolha o tipo de cada peça.',
    rate_limited: 'Você chegou ao limite de uso do Claude por agora. Escolha o tipo à mão ou tente mais tarde.', refused: 'O Claude não quis analisar esta foto. Escolha o tipo à mão.',
    session_expired: 'Sua sessão expirou. Entre de novo no Claude para reconhecer as peças.',
  };
  let trabalhando = false, prontoClaude = Promise.resolve();
  function receber(arquivos) {
    const l = [...arquivos].filter(a => !a.type || a.type.startsWith('image/')); if (!l.length) return;
    for (const arquivo of l) S.fila.unshift({ id: novoId(), arquivo, mini: URL.createObjectURL(arquivo), estado: 'espera', rascs: [] });
    desenharFila(); trabalhar(); $('#fila').scrollIntoView({ block: 'start' });
  }
  async function trabalhar() {
    if (trabalhando) return; trabalhando = true;
    for (let f; (f = [...S.fila].reverse().find(f => f.estado === 'espera'));) { try { await ler(f); } catch (e) { console.warn(e); f.estado = 'erro'; f.erro = 'Não consegui abrir esta foto. Tente outra ou tire de novo.'; } desenharFila(); if (S.aba === 'escanear' && !folha.open) $('#fila').scrollIntoView({ block: 'start' }); }
    trabalhando = false;
  }
  async function ler(f) {
    const diz = (t, v) => { f.estado = 'lendo'; f.texto = t; f.v = v; desenharFila(); };
    diz('Abrindo a foto', 10); const foto = await Escaner.abrir(f.arquivo);
    await prontoClaude; let infos = null; f.nota = '';
    if (S.claude) {
      diz('O Claude está olhando as peças', 30);
      try { infos = await Escaner.reconhecer(S.claude, foto); if (!infos.length) { f.estado = 'erro'; f.erro = 'Não achei roupa nesta foto. Aproxime a câmera e tente de novo.'; return; } }
      catch (e) { f.nota = ERRO_CLAUDE[e?.code] || 'O reconhecimento falhou nesta foto. Escolha o tipo à mão ou tente de novo.'; f.denovo = !['not_granted', 'sampling_disabled', 'refused'].includes(e?.code); if (['not_granted', 'sampling_disabled'].includes(e?.code)) S.claude = null; }
    } else f.nota = 'O reconhecimento automático não está disponível aqui. Escolha o tipo de cada peça.';
    const lista = infos || [null]; f.rascs = [];
    for (let i = 0; i < lista.length; i++) {
      diz(lista.length > 1 ? `Recortando ${i + 1} de ${lista.length}` : 'Recortando do fundo', 60 + 35 * i / lista.length);
      Escaner.aoAndar = v => { if (v < 1) diz(`Preparando o recorte pela primeira vez: ${Math.round(v * 100)}%`, 60 * v); };
      const info = lista[i], r = await Escaner.prepararPeca(foto, info), id = novoId();
      f.rascs.push({ ...r, id, p: { id, nome: info?.nome || '', tipo: info?.tipo || '', cores: r.cores, estampa: info?.estampa || 'lisa', formal: info?.formal || 2, calor: info?.calor || 1, estilos: info?.estilos || [], url: r.fig.url, ar: r.fig.ar, modo: r.modo } });
    }
    f.estado = 'pronta';
  }
  const pontos = p => `<span class="pontos">${p.cores.map(c => `<i style="background:${esc(c.hex)}"></i>`).join('')}</span>`;
  function desenharFila() {
    const rs = S.fila.flatMap(f => f.rascs), prontos = rs.filter(r => r.p.tipo), v = $('#fila');
    $('#b-camera').classList.toggle('chanfro', !rs.length);
    v.innerHTML = (rs.length ? `<div class="titulo" style="padding:0"><div><h2>Confira antes de guardar</h2><p class="apoio">Toque numa peça para corrigir nome, tipo ou cor.</p></div></div>` : '') + S.fila.map(f => `<div class="foto"><header><img src="${f.mini}" alt=""><div>${f.estado === 'erro' ? `<p class="falta">${esc(f.erro)}</p>` : f.estado === 'pronta' ? `<b>${plural(f.rascs.length, 'peça', 'peças')} nesta foto</b>${f.nota ? `<p class="apoio">${esc(f.nota)}</p>` : ''}` : f.estado === 'espera' ? '<b>Na fila</b>' : `<b>${esc(f.texto)}</b><div class="anda" style="--v:${f.v}%"></div>`}</div><div class="dupla">${(f.estado === 'erro' || f.denovo) && f.estado !== 'lendo' && f.estado !== 'espera' ? `<button class="btn" data-a="denovo" data-id="${f.id}">Tentar de novo</button>` : ''}${f.estado === 'erro' ? `<button class="btn" data-a="tirar-foto" data-id="${f.id}">Tirar da lista</button>` : ''}</div></header>` +
      (f.estado === 'pronta' && f.rascs.length ? `<div class="grade">${f.rascs.map(r => `<div class="item"><button class="tirar" data-a="descartar" data-id="${r.id}" aria-label="Descartar ${esc(r.p.nome || 'peça')}">${ic('x')}</button><button class="item" data-a="rascunho" data-id="${r.id}"><span class="q">${fig(r.p)}</span><span><b>${esc(r.p.nome || 'Sem nome')}</b><small>${r.p.tipo ? pontos(r.p) + esc(TIPO[r.p.tipo].nome) : '<span class="falta">Toque para escolher o tipo</span>'}</small></span></button></div>`).join('')}</div>` : '') + '</div>').join('') +
      (rs.length ? `<button class="btn chanfro guardar" data-a="guardar-todas"${prontos.length && !S.guardando ? '' : ' disabled'}>${S.guardando ? `Guardando ${S.guardando}` : `Guardar ${plural(prontos.length, 'peça', 'peças')}`}</button>` : '');
  }
  async function guardarTodas() {
    if (S.guardando) return; let ok = 0, semFoto = 0; const todos = S.fila.flatMap(f => f.rascs).filter(r => r.p.tipo);
    for (const r of todos) {
      S.guardando = `${ok + 1} de ${todos.length}`; desenharFila();
      const p = { ...r.p, criado: Date.now(), usos: 0 }, url = p.url; delete p.url; p.nome ||= TIPO[p.tipo].nome;
      try {
        if (B.assets) { try { p.foto = (await B.assets.upload(r.fig.blob)).id; } catch (e) { semFoto++; console.warn('foto', e?.code, e?.message); delete p.modo; } } else if (B.db) { semFoto++; delete p.modo; }
        if (p.foto || !B.db) urls[p.id] = url;
        await porPeca(p); ok++;
        for (const f of S.fila) f.rascs = f.rascs.filter(x => x !== r);
      } catch { S.pecas = S.pecas.filter(x => x.id !== p.id); mudou(); break; }
    }
    S.guardando = ''; S.fila = S.fila.filter(f => f.rascs.length || ['espera', 'lendo', 'erro'].includes(f.estado)); desenharFila();
    if (ok) avisar(semFoto ? `${plural(ok, 'peça guardada', 'peças guardadas')}, mas ${plural(semFoto, 'foto não subiu e virou desenho', 'fotos não subiram e viraram desenho')}.` : `${plural(ok, 'peça guardada', 'peças guardadas')}.`, 'Ver looks', () => { location.hash = 'look'; });
  }
  for (const id of ['camera', 'galeria']) $('#' + id).addEventListener('change', e => { receber(e.target.files); e.target.value = ''; });
  addEventListener('paste', e => { if (S.aba === 'escanear' && e.clipboardData?.files.length) receber(e.clipboardData.files); });
  addEventListener('dragover', e => { if (S.aba === 'escanear') e.preventDefault(); });
  addEventListener('drop', e => { if (S.aba === 'escanear' && e.dataTransfer?.files.length) { e.preventDefault(); receber(e.dataTransfer.files); } });

  // ---------- roupas ----------
  const semAcento = s => s.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
  function desenharRoupas() {
    const todas = S.pecas, n = v => todas.filter(p => Motor.vagaDe(p) === v).length, lav = todas.filter(p => p.lavando).length;
    $('#r-titulo').textContent = todas.length ? plural(todas.length, 'peça no guarda-roupa', 'peças no guarda-roupa') : 'Seu guarda-roupa está vazio';
    const comb = n('cima') * n('baixo') * Math.max(1, n('pes')) + n('corpo') * Math.max(1, n('pes'));
    $('#r-resumo').textContent = !S.pronto ? 'Abrindo.' : todas.length ? (comb ? `Dão ${comb.toLocaleString('pt-BR')} ${comb === 1 ? 'combinação' : 'combinações'} de cima, baixo e calçado.` : 'Falta parte de cima ou de baixo para montar looks.') : 'Escaneie a primeira peça para começar.';
    $('.busca').hidden = !todas.length;
    if (S.vaga === 'lavagem' && !lav) S.vaga = 'todas';
    $('#vagas').innerHTML = todas.length ? [{ id: 'todas', nome: 'Todas', n: todas.length }, ...VAGAS.map(v => ({ ...v, n: n(v.id) })), { id: 'lavagem', nome: 'Na lavagem', n: lav }].filter(v => v.n).map(v => `<button class="chip" data-a="vaga" data-id="${v.id}" aria-pressed="${v.id === S.vaga}">${v.nome} <small>${v.n}</small></button>`).join('') : '';
    const q = semAcento($('#busca').value.trim()), o = $('#ordem').value;
    let l = todas.filter(p => (S.vaga === 'todas' || (S.vaga === 'lavagem' ? p.lavando : Motor.vagaDe(p) === S.vaga)) && (!q || q.split(/\s+/).every(t => semAcento([p.nome, TIPO[p.tipo].nome, p.estampa, ...p.cores.map(c => COR[c.id].nome), ...p.estilos].join(' ')).includes(t))));
    const tomDe = p => { const c = p.cores[0]; return COR[c.id].neutro === 1 ? 1000 - Motor.luz(c) * 100 : Motor.matiz(c); };
    l = [...l].sort(o === 'cor' ? (a, b) => tomDe(a) - tomDe(b) : o === 'paradas' ? (a, b) => (a.ultimo || '').localeCompare(b.ultimo || '') : (a, b) => (b.criado || 0) - (a.criado || 0));
    $('#grade').innerHTML = l.map(p => { const d = Motor.diasDesde(p.ultimo, hoje()); return `<button class="item${p.lavando ? ' lav' : ''}" data-a="abrir-peca" data-id="${esc(p.id)}"><span class="q">${fig(p)}</span><span><b>${esc(p.nome)}</b><small>${pontos(p)}${p.lavando ? 'Na lavagem' : d === null ? 'Nova no app' : d === 0 ? 'Em uso hoje' : `Usada há ${plural(d, 'dia', 'dias')}`}</small></span></button>`; }).join('');
    if (todas.length && !l.length) $('#grade').innerHTML = '<p class="apoio">Nenhuma peça com esse filtro.</p>';
    if (S.vaga === 'lavagem') $('#grade').insertAdjacentHTML('afterbegin', '<div style="grid-column:1/-1"><button class="btn" data-a="limpar-tudo">Tudo limpo de novo</button></div>');
  }
  $('#busca').addEventListener('input', desenharRoupas); $('#ordem').addEventListener('change', desenharRoupas);

  // ---------- salvos ----------
  function deDoc(v) { const ps = v.pecas.map(id => S.pecas.find(p => p.id === id)).filter(Boolean), b = Motor.deLista(ps); return b && { ...Motor.pontuar(b, ctx({ momento: MOMENTO[v.momento] ? v.momento : 'dia', clima: v.clima || 'calor', chuva: v.chuva })), ctx: ctx({ momento: MOMENTO[v.momento] ? v.momento : 'dia', clima: v.clima || 'calor', chuva: v.chuva }), titulo: v.titulo }; }
  function desenharSalvos() {
    const t = Object.entries(S.looks).map(([id, v]) => ({ id, v, l: deDoc(v), ult: v.usos[v.usos.length - 1] || '' })), d = hoje();
    const cartao = ({ id, v, l, ult }) => `<article class="cartao">${l ? palco(l, true) : '<div class="palco vazio"><p>Uma peça deste look foi apagada.</p></div>'}<div><h2>${esc(v.titulo || MOMENTO[v.momento]?.nome || 'Look')}</h2><p class="apoio">${ult ? `Usado ${plural(v.usos.length, 'vez', 'vezes')}, a última em ${dataCurta(ult)}.` : 'Ainda não usado.'}${l && l.ctx ? ` Clima ${CLIMAS.find(c => c.id === l.ctx.clima).nome.toLowerCase()}.` : ''}</p></div><div class="dupla">${l ? `<button class="btn" data-a="usar-salvo" data-id="${id}">${ult === d ? 'Desfazer uso' : 'Usar hoje'}</button>` : ''}${l && ult === d ? `<button class="btn" data-a="lavar" data-id="${id}">Pôr para lavar</button>` : ''}<button class="btn liso" data-a="tirar-salvo" data-id="${id}">${v.salvo ? 'Tirar dos salvos' : l ? 'Salvar' : 'Remover'}</button></div></article>`;
    const agora = t.filter(x => x.ult === d), salvos = t.filter(x => x.v.salvo && x.ult !== d).sort((a, b) => b.v.criado - a.v.criado), antes = t.filter(x => !x.v.salvo && x.ult && x.ult !== d).sort((a, b) => b.ult.localeCompare(a.ult)).slice(0, 30);
    $('#salvos').innerHTML = (t.length ? '' : '<div class="nada"><h1>Nenhum look salvo ainda</h1><p>Quando um look agradar, toque em Salvar. Os que você usar também ficam guardados aqui, com a data.</p><a class="btn" href="#look">Ver looks de hoje</a></div>') +
      [['Usando hoje', agora], ['Looks salvos', salvos], ['Usados antes', antes]].filter(x => x[1].length).map(([n, l]) => `<h2 class="sub">${n}</h2><div class="lista">${l.map(cartao).join('')}</div>`).join('');
  }

  // ---------- pedir ao Claude ----------
  async function pedirIdeia(texto) {
    const est = $('#ideia-estado'), b = $('#pedir'), ps = S.pecas.filter(p => !p.lavando).slice(0, 220); b.disabled = true; est.textContent = 'Pensando no look. Costuma levar menos de um minuto.';
    const linhas = ps.map((p, i) => [i + 1, TIPO[p.tipo].nome, p.nome, p.cores.map(c => COR[c.id].nome).join('/'), p.estampa, `formal ${p.formal}`, `calor ${p.calor}`, p.estilos.join('/'), p.ultimo ? `usada há ${Motor.diasDesde(p.ultimo, hoje())} dias` : 'não usada'].join(' | ')).join('\n');
    try {
      const r = await S.claude.json(`Você é consultor de moda e monta looks só com as roupas que a pessoa tem.
Ocasião contada pela pessoa: ${JSON.stringify(texto)}
Clima marcado no app: ${S.clima}${S.chuva ? ', com chuva' : ''}. Se a ocasião disser outro clima, siga a ocasião.
Guarda-roupa (número | tipo | nome | cores | estampa | formal de 1 a 5 | calor de 1 a 3 | estilos | uso):
${linhas}
Monte até 3 looks diferentes, do melhor para o pior. Cada look tem uma parte de cima e uma de baixo, ou uma peça inteira, mais um calçado se houver, e só leva casaco ou acessório se ajudar. Combine as cores, evite duas estampas grandes juntas e prefira o que está parado há mais tempo quando empatar.
Responda só com JSON: {"looks":[{"pecas":[3,11,16],"titulo":"até 4 palavras","porque":"uma frase curta, simples, em português, falando com a pessoa por você"}]}`, { cache: false });
      const novos = (Array.isArray(r) ? r : r?.looks || []).slice(0, 3).map(x => {
        const base = Motor.deLista([...new Set((x.pecas || []).map(Number))].map(n => ps[n - 1]).filter(Boolean)); if (!base) return null;
        const c = ctx({ fixas: [] }); return { ...Motor.pontuar(base, c), ctx: c, titulo: String(x.titulo || '').slice(0, 40), porque: String(x.porque || '').slice(0, 220) };
      }).filter(Boolean);
      if (!novos.length) { est.textContent = 'O Claude não achou um look completo com o que você tem. Conte de outro jeito ou cadastre mais peças.'; return; }
      const ch = novos.map(Motor.chave); S.lista = [...novos, ...S.lista.filter(l => !ch.includes(Motor.chave(l)))]; desenharLook(); est.textContent = `${plural(novos.length, 'look novo', 'looks novos')} no começo da lista.`; $('.cena').scrollIntoView({ block: 'start' });
    } catch (e) {
      est.textContent = { not_granted: 'Você não liberou o uso do Claude neste app. As sugestões automáticas continuam funcionando.', rate_limited: 'Você chegou ao limite de uso do Claude por agora. Tente mais tarde.', session_expired: 'Sua sessão expirou. Entre de novo no Claude.' }[e?.code] || 'O Claude não respondeu desta vez. Tente de novo.';
    } finally { b.disabled = false; }
  }
  $('#ideia').addEventListener('submit', e => { e.preventDefault(); const t = $('#pedido').value.trim(); if (!t) { $('#ideia-estado').textContent = 'Conte a ocasião primeiro.'; $('#pedido').focus(); return; } pedirIdeia(t); });

  // ---------- avisos e cliques ----------
  let relogio = 0;
  function avisar(t, nome, f) { clearTimeout(relogio); const a = $('#aviso'); a.innerHTML = `<div><span>${esc(t)}</span>${nome ? `<button>${esc(nome)}</button>` : ''}</div>`; const b = a.querySelector('button'); if (b) b.onclick = () => { a.innerHTML = ''; f(); }; relogio = setTimeout(() => { a.innerHTML = ''; }, nome ? 7000 : 4200); }
  const rasc = id => S.fila.flatMap(f => f.rascs).find(r => r.id === id);
  const A = {
    momento: id => { S.momento = id; lembrar(); recalcular(); }, clima: id => { S.clima = id; lembrar(); recalcular(); }, chuva: () => { S.chuva = !S.chuva; lembrar(); recalcular(); },
    soltar: id => { S.fixas = S.fixas.filter(x => x !== id); recalcular(); }, 'soltar-tudo': () => { S.fixas = []; recalcular(); },
    fechar: fecharFolha, 'peca-look': (id, b) => folhaPecaLook(id, b.dataset.v), por: folhaPor,
    fixar: () => { const id = alvo.id, tinha = S.fixas.includes(id); fecharFolha(); if (tinha) S.fixas = S.fixas.filter(x => x !== id); else fixar(id); recalcular(); avisar(tinha ? 'Peça solta.' : 'Todos os looks agora usam essa peça.'); },
    tirar: () => { const l = S.lista[S.i], { id, vaga } = alvo; fecharFolha(); S.fixas = S.fixas.filter(x => x !== id); desenharFiltros(); trocarLook(vaga === 'acc' ? { ...l, acc: l.acc.filter(p => p.id !== id) } : { ...l, [vaga]: null }); },
    troca: id => { const l = S.lista[S.i], p = acha(id), v = alvo; fecharFolha(); S.fixas = S.fixas.filter(x => x !== v.id); desenharFiltros(); trocarLook(v.vaga === 'acc' ? { ...l, acc: l.acc.map(a => a.id === v.id ? p : a) } : { ...l, [v.vaga]: p }); },
    soma: id => { const l = S.lista[S.i], p = acha(id), v = Motor.vagaDe(p); fecharFolha(); trocarLook(v === 'acc' ? { ...l, acc: [...l.acc.filter(a => a.tipo !== p.tipo), p].slice(-3) } : { ...l, [v]: p }); },
    'ver-peca': () => { const p = acha(alvo.id); if (p) folhaPeca(p); }, 'abrir-peca': id => { const p = acha(id); if (p) folhaPeca(p); },
    'look-com': () => { const id = E.p.id; fecharFolha(); S.fixas = []; fixar(id); const o = acha(id); if (o?.lavando) porPeca({ ...o, lavando: false }).catch(() => {}); location.hash = 'look'; recalcular(); scrollTo(0, 0); },
    usar: () => usar(S.lista[S.i]),
    salvar: () => { const l = S.lista[S.i], era = S.looks[idLook(l)]?.salvo; guardarLook(l, () => ({ salvo: !era })); gostar(l, era ? -1 : 1); desenharPainel(); if (!era) avisar('Look salvo.', 'Ver salvos', () => { location.hash = 'salvos'; }); },
    nao: () => { const l = S.lista[S.i], i = S.i; gostar(l, -1); S.lista.splice(i, 1); S.i = Math.min(i, S.lista.length - 1); if (!S.lista.length) recalcular(); else { desenharLook(true); $('#trilho').scrollLeft = S.i * $('#trilho').clientWidth; } avisar('Anotado. Essa dupla vai aparecer menos.', 'Desfazer', () => { gostar(l, 1); S.lista.splice(i, 0, l); S.i = i; desenharLook(true); $('#trilho').scrollLeft = i * $('#trilho').clientWidth; }); },
    manual: () => folhaPeca({ nome: '', tipo: 'camiseta', cores: [{ id: 'branco', hex: COR.branco.hex, p: 1 }], estampa: 'lisa', formal: 2, calor: 1, estilos: ['casual', 'street'] }, { avulsa: true }),
    rascunho: id => { const r = rasc(id); if (r) folhaPeca(r.p, r); }, descartar: id => { for (const f of S.fila) f.rascs = f.rascs.filter(r => r.id !== id); S.fila = S.fila.filter(f => f.estado !== 'pronta' || f.rascs.length); desenharFila(); },
    denovo: id => { const f = S.fila.find(f => f.id === id); if (f) { f.estado = 'espera'; f.rascs = []; f.denovo = false; desenharFila(); trabalhar(); } }, 'tirar-foto': id => { S.fila = S.fila.filter(f => f.id !== id); desenharFila(); }, 'guardar-todas': guardarTodas,
    vaga: id => { S.vaga = id; desenharRoupas(); }, 'limpar-tudo': () => { for (const p of S.pecas.filter(p => p.lavando)) porPeca({ ...p, lavando: false }).catch(() => {}); avisar('Tudo de volta ao guarda-roupa.'); },
    'usar-salvo': id => { const l = deDoc(S.looks[id]); if (l) usar(l); }, 'tirar-salvo': id => { const v = S.looks[id], n = { ...v, salvo: !v.salvo }; if ((!n.salvo && !n.usos.length) || !deDoc(v)) { delete S.looks[id]; gravar('looks', id, null).catch(() => {}); } else { S.looks[id] = n; gravar('looks', id, n).catch(() => {}); } desenharSalvos(); },
    lavar: id => { const l = deDoc(S.looks[id]), ps = [l.cima, l.baixo, l.corpo].filter(Boolean); for (const p of ps) porPeca({ ...p, lavando: true }).catch(() => {}); avisar(`${plural(ps.length, 'peça foi', 'peças foram')} para a lavagem.`); },
  };
  function fixar(id) { // uma peça por vaga; peça inteira não convive com cima e baixo
    const v = Motor.vagaDe(acha(id)), briga = v === 'corpo' ? ['corpo', 'cima', 'baixo'] : ['cima', 'baixo'].includes(v) ? [v, 'corpo'] : [v];
    S.fixas = [...S.fixas.filter(x => { const p = acha(x); return p && (v === 'acc' ? p.tipo !== acha(id).tipo : !briga.includes(Motor.vagaDe(p))); }), id];
  }
  document.addEventListener('click', e => { const b = e.target.closest('[data-a]'); if (b && A[b.dataset.a]) A[b.dataset.a](b.dataset.id, b); });

  const ABAS = ['look', 'escanear', 'roupas', 'salvos'];
  function irPara() {
    const h = location.hash.slice(1); S.aba = ABAS.includes(h) ? h : 'look';
    for (const a of ABAS) $('#v-' + a).hidden = a !== S.aba;
    $$('#abas a').forEach(a => a.getAttribute('href') === '#' + S.aba ? a.setAttribute('aria-current', 'page') : a.removeAttribute('aria-current'));
    if (S.aba === 'look') { const t = $('#trilho'); t.scrollLeft = S.i * t.clientWidth; if (S.lista.length) desenharPainel(); } if (S.aba === 'roupas') desenharRoupas(); if (S.aba === 'salvos') desenharSalvos(); if (S.aba === 'escanear') desenharFila();
  }
  addEventListener('hashchange', () => { irPara(); scrollTo(0, 0); });

  // ---------- ligar ----------
  function abriu() { if (S.pronto) return; S.pronto = true; }
  async function ligar() {
    const c = window.claude?.use ? window.claude : null, use = n => c.use(n).catch(() => null);
    const semDados = () => { abriu(); S.semBanco = true; $('#recado').hidden = false; $('#recado').textContent = 'Aqui nada fica salvo. Abra o app pelo Claude, com a sua conta, para guardar suas roupas.'; mudou(); };
    if (!c) return semDados();
    prontoClaude = Promise.race([new Promise(r => setTimeout(r, 12000)), use('sample').then(async s => { if (s && (await s.limits().catch(() => null))?.images) S.claude = s; else if (s) S.claude = null; if (S.pronto) desenharLook(true); })]);
    use('assets').then(a => { B.assets = a; });
    const espera = setTimeout(() => { S.demora = true; if (!S.pronto) desenharLook(); }, 10000);
    const [db, user] = await Promise.all([use('db'), use('user')]), id = await user?.id().catch(() => null);
    if (!db || !id) { clearTimeout(espera); return semDados(); }
    B.raiz = `data/users/${id}/lists/`;
    const caiu = e => { clearTimeout(espera); if (!S.pronto) abriu(); if (!B.db) S.semBanco = true; $('#recado').hidden = false; $('#recado').textContent = FALHA[e?.code] || 'A ligação com seus dados caiu. Feche e abra o app de novo.'; mudou(); };
    let looksOk;
    db.collection(B.raiz + 'pecas').onSnapshot(s => {
      if (s.metadata.fromCache && !s.docs.length && !S.pronto) return; // vazio sem confirmação não quer dizer vazio
      if (!s.metadata.fromCache || s.docs.length) { clearTimeout(espera); B.db = db; abriu(); }
      S.pecas = s.docs.map(d => ({ ...d.data(), id: d.id })).filter(p => TIPO[p.tipo] && p.cores?.length && p.cores.every(c => COR[c.id])).sort((a, b) => (b.criado || 0) - (a.criado || 0)); mudou();
    }, caiu);
    db.collection(B.raiz + 'looks').onSnapshot(s => { S.looks = Object.fromEntries(s.docs.map(d => [d.id, { usos: [], ...d.data() }]).filter(([, v]) => Array.isArray(v.pecas))); looksOk = true; if (S.pronto && S.lista.length) desenharPainel(); if (S.aba === 'salvos') desenharSalvos(); }, () => {});
    db.doc(B.raiz + 'ajustes/app').onSnapshot(s => { S.gosto = { ...(s.data()?.gosto || {}) }; }, () => {});
  }
  function comecar(d) {
    if (d?.aba) { Object.assign(S, { vaga: d.vaga || 'todas', fixas: d.fixas || [] }); $('#pedido').value = d.pedido || ''; $('#busca').value = d.busca || ''; }
    $('#visor').innerHTML = desenho(EXEMPLOS[2]) + '<div class="mira"></div>';
    desenharFiltros(); irPara(); desenharLook(); ligar();
  }
  const hot = window.claude?.hot;
  hot?.snapshot?.(() => ({ aba: S.aba, vaga: S.vaga, fixas: S.fixas, pedido: $('#pedido').value, busca: $('#busca').value }));
  if (hot?.ready) hot.ready(comecar); else comecar(hot?.data);
}
