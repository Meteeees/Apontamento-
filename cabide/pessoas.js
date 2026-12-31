'use strict';
// Quem vai vestir: escaneia a pessoa, guarda o cadastro, mostra a leitura do corpo e diz se cada look e cada peça combina com ela.
// A foto é medida no aparelho e descartada. Só os números ficam salvos, na área privada de quem usa.
window.Pessoas = app => {
  const { S, $, $$, esc, ic, topo, abrirFolha, fecharFolha, avisar, gravar, novoId, roupas, ctx, exemplo, fotoDe, giravel, figCena, semGL, refazer, erroClaude, idLook } = app;
  const cont = $('#folha-c'), primeiro = n => String(n || '').trim().split(/\s+/)[0] || 'Pessoa', metro = cm => (cm / 100).toFixed(2).replace('.', ',') + ' m', cm = v => String(Math.round(v));

  // ---------- quem está vestindo ----------
  const pronta = q => !!q && !q.menor && Corpo.adulto(q) && +q.altura > 0 && !!q.corpo, memo = new Map();
  function contexto(q) { // corpo estimado e o que a análise usa; null: manequim padrão, sem análise
    if (!pronta(q)) return null; const k = JSON.stringify(CAMPOS.map(c => q[c] ?? null)); let c = memo.get(k);
    if (!c) { c = Analise.perfil(q, Corpo.estimar(q)); c.nota = l => Analise.nota(c, l); c.folga = p => Math.max(-1, Math.min(1.6, Analise.tamanho(c, p)?.passos || 0)); if (memo.size > 40) memo.clear(); memo.set(k, c); } return c;
  }
  const CAMPOS = ['nome', 'corpo', 'altura', 'peso', 'idade', 'medidas', 'foto', 'pele', 'cabelo', 'ajuste', 'metas', 'tamanhos'], cheio = v => v && (typeof v !== 'object' || Object.keys(v).length);
  const guardavel = q => q.menor ? { nome: q.nome, menor: true, criado: q.criado } : { ...Object.fromEntries(CAMPOS.filter(c => cheio(q[c])).map(c => [c, q[c]])), criado: q.criado };
  const pessoa = () => S.pessoas.find(p => p.id === S.pessoa) || null, atual = () => contexto(pessoa());
  const guardarAjustes = () => gravar('ajustes', 'app', { gosto: S.gosto, pessoa: S.pessoa || '' });
  function vestirEm(id) { if (id === S.pessoa) return; S.pessoa = id; guardarAjustes().catch(() => {}); refazer(); }
  const nua = c => () => Vestir.look({ acc: [] }, () => '', c?.est), BONECO = '<svg viewBox="0 0 60 120" aria-hidden="true"><path fill="#a883bd" d="M30 6a9 10 0 0 1 4 19v4l12 5 6 30-5 2-6-22-2 14 4 54h-8L30 74l-5 38h-8l4-54-2-14-6 22-5-2 6-30 12-5v-4A9 10 0 0 1 30 6Z"/></svg>';
  const retrato = q => { const c = q && contexto(q); return figCena('pessoa|' + (c?.est.chave || ''), nua(c), BONECO); };
  const resumo = q => { if (q.menor) return 'Sem medidas nem análise de corpo'; const c = contexto(q); return c ? `${metro(q.altura)}, camiseta ${c.tam.letra}, calça ${c.tam.calca}` : 'Complete altura e idade'; };
  function chip() { const p = pessoa(), b = $('#quem'); b.innerHTML = ic('pessoa') + `<span>${esc(p ? primeiro(p.nome) : 'Manequim')}</span>`; b.setAttribute('aria-label', `Quem está vestindo: ${p ? p.nome : 'manequim padrão'}. Trocar`); }
  const linha = (q, edita) => `<li><button class="gente" data-a="vestir-em" data-id="${esc(q?.id || '')}" aria-pressed="${(q?.id || '') === (S.pessoa || '')}"><span class="q">${retrato(q)}</span><span><b>${esc(q ? q.nome : 'Manequim padrão')}</b><small>${q ? resumo(q) : 'Sem análise de corpo'}</small></span></button>${q && edita ? `<button class="btn" data-a="pessoa-editar" data-id="${esc(q.id)}" aria-label="Editar ${esc(q.nome)}">Editar</button>` : ''}</li>`;
  const lista = () => `<ul class="pessoas">${[null, ...S.pessoas].map(q => linha(q, true)).join('')}</ul>`;
  const folhaQuem = () => abrirFolha(topo('Quem vai vestir?') + lista() + '<button class="btn chanfro" data-a="pessoa-ir">Escanear uma pessoa</button>');

  // ---------- escanear a pessoa ----------
  const ERROS = {
    nada: 'Não achei uma pessoa nesta foto. Use um fundo mais liso, com o corpo inteiro à vista.', recorte: 'A leitura da foto não abriu neste aparelho. Preencha só com as medidas.', duas: 'Tem mais de uma pessoa na foto. Tire outra só com quem vai vestir.',
    longe: 'A pessoa ficou muito longe. Chegue mais perto, sem cortar os pés nem a cabeça.', pes: 'Os pés ficaram de fora. Afaste o celular até aparecer o corpo inteiro.', cabeca: 'A cabeça ficou cortada. Afaste o celular até aparecer o corpo inteiro.',
    pessoa: 'Não consegui ler o corpo. A pessoa precisa estar em pé, de frente, com roupa que não esconda a forma.', lado: 'A pessoa está virada. Ela precisa ficar de frente para a câmera.', bracos: 'Os braços estão colados no corpo. Afaste um pouco as mãos das coxas.',
    pernas: 'As pernas não aparecem separadas. Use calça justa ou short e deixe um espaço entre os pés.', abrir: 'Não consegui abrir esta foto. Tente outra ou tire de novo.',
  };
  const diz = (t, v) => { S.lendoP = t ? { t, v } : null; estado(); };
  function estado() { const e = $('#p-estado'), f = S.lendoP; e.innerHTML = f ? `<b>${esc(f.t)}</b><div class="anda" style="--v:${f.v}%"></div>` : S.erroP ? `<p class="falta">${esc(S.erroP)}</p>` : ''; $$('#e-pessoa .acoes .btn').forEach(b => { b.classList.toggle('parado', !!f); }); }
  async function medir(arq, aoDizer) { // foto -> { foto, linhas... } ou { erro }
    let c; try { c = await Escaner.abrir(arq, 1600); } catch (e) { console.warn(e); return { erro: 'abrir' }; }
    aoDizer('Procurando a pessoa na foto', 35); Escaner.aoAndar = v => { aoDizer(v < 1 ? `Preparando a leitura pela primeira vez: ${Math.round(v * 100)}%` : 'Medindo ombros, cintura e quadril', v < 1 ? 5 + 60 * v : 70); };
    try { return await Medir.foto(c); } catch (e) { console.warn('medir', e); return { erro: 'nada' }; } finally { Escaner.aoAndar = null; }
  }
  const concorda = () => { const ok = $('#p-adulta').checked; if (!ok) { S.erroP = 'Antes da foto, marque que a pessoa é adulta e concorda.'; estado(); $('#p-adulta').focus(); } return ok; };
  async function receber(arq) {
    if (!arq || S.lendoP || !concorda()) return; S.erroP = ''; diz('Abrindo a foto', 10); const r = await medir(arq, diz); diz('');
    if (r.erro) { S.erroP = ERROS[r.erro]; estado(); $('#p-estado').scrollIntoView({ block: 'center' }); return; } folha({ foto: { ...r.foto, roupa: 'normal' } }, r);
  }
  function desenhar() { // aba Escanear, parte da pessoa
    const on = S.modo === 'pessoa'; $('#e-roupas').hidden = on; $('#e-pessoa').hidden = !on; $$('#modo button').forEach(b => b.setAttribute('aria-pressed', b.dataset.id === S.modo)); if (!on) return;
    const q = pessoa(), modelo = q && !q.menor ? q : { nome: '', corpo: 'f', altura: 166, peso: 62, idade: 30 }; $('#visor-p').innerHTML = retrato(modelo) + '<div class="mira"></div>'; estado();
    $('#pessoas').innerHTML = S.pessoas.length ? `<h2 class="sub">Quem está vestindo</h2>${lista()}` : '';
  }
  for (const id of ['p-camera', 'p-galeria']) { const i = $('#' + id); i.closest('label').addEventListener('click', e => { if (S.lendoP || !concorda()) e.preventDefault(); }); i.addEventListener('change', () => { const a = i.files[0]; receber(a); i.value = ''; }); }
  $('#p-adulta').addEventListener('change', () => { S.erroP = ''; estado(); });

  // ---------- cadastro ----------
  let P = null; const G = Analise, LIM = { altura: [135, 215], peso: [30, 250], idade: [1, 110], ombros: [25, 60], peito: [60, 170], cintura: [45, 180], quadril: [60, 180], entrepernas: [55, 110] };
  const FITA = [['ombros', 'Ombros', 'Em linha reta, de um osso ao outro'], ['peito', 'Peito ou busto', 'Na parte mais cheia'], ['cintura', 'Cintura', 'Na parte mais fina'], ['quadril', 'Quadril', 'Na parte mais larga'], ['entrepernas', 'Entrepernas', 'Da virilha ao chão']];
  const valor = (k, v) => { let n = parseFloat(String(v).replace(',', '.').replace(/[^\d.]/g, '')); if (k === 'altura' && n < 3) n = Math.round(n * 100); const [a, b] = LIM[k]; return n >= a && n <= b ? Math.round(n * 10) / 10 : 0; };
  const mostra = v => v ? String(v).replace('.', ',') : '', escolhas = (nome, l, on) => l.map(([id, n]) => `<button type="button" data-p="${nome}" data-id="${id}" aria-pressed="${on(id)}">${n}</button>`).join(''), chips = (nome, l, on) => l.map(x => `<button type="button" class="chip" data-p="${nome}" data-id="${x.id}" aria-pressed="${on(x.id)}">${x.nome}</button>`).join('');
  const campo = (k, n, v, ex, dica = '') => `<div><label class="rot" for="p-${k}">${n}</label><input type="text" inputmode="decimal" id="p-${k}" data-n="${k}" maxlength="6" autocomplete="off" placeholder="${ex}" value="${mostra(v)}">${dica ? `<small class="apoio">${dica}</small>` : ''}</div>`;
  const tons = (nome, l, v, rot) => `<div><span class="rot">${rot}</span><div class="tons seis">${l.map(([id, h], i) => `<button type="button" class="tom" style="--c:${h}" data-p="${nome}" data-id="${id}" aria-label="${rot} ${i + 1} de ${l.length}" aria-pressed="${v === id}"></button>`).join('')}</div></div>`;
  function folha(q, med) {
    const velha = !!q.id; P = { q: structuredClone({ medidas: {}, tamanhos: {}, metas: [], ...q }), velha, med };
    const x = P.q, t = x.tamanhos; if (x.idade === undefined && x.menor) x.idade = 0;
    abrirFolha(topo(velha ? q.nome : med ? 'Foto medida' : 'Nova pessoa') + '<div class="f-foto corpo" id="p-foto"></div>' +
      `<div class="duas"><div><label class="rot" for="p-nome">Nome ou apelido</label><input type="text" id="p-nome" maxlength="24" autocomplete="off" value="${esc(q.nome)}"></div><div id="p-molde"><span class="rot">Corpo</span><div class="seg">${escolhas('corpo', [['f', 'Feminino'], ['m', 'Masculino']], i => i === x.corpo)}</div></div></div>` +
      `<div class="tres"><div id="p-alt">${campo('altura', 'Altura (cm)', x.altura, 'Ex.: 168')}</div><div id="p-kg">${campo('peso', 'Peso (kg)', x.peso, 'Ex.: 64')}</div>${campo('idade', 'Idade', x.idade, 'Ex.: 30')}</div><p id="p-menor" class="apoio" role="status" hidden>Para menores de 18 anos o app não mede, não guarda e não analisa o corpo. Os looks seguem cor, estilo e momento, no manequim padrão.</p>` +
      `<div id="p-so" class="p-so"><div id="p-roupa"></div><section id="p-leitura" class="painel leitura"></section>` +
      `<details class="painel loja"${Object.keys(x.medidas).length ? ' open' : ''}><summary>Medidas com a fita métrica</summary><div class="loja-c"><p class="apoio">Opcional. O que você medir vale mais que a conta. Em branco, vale o número em cinza.</p><div class="duas">${FITA.map(([k, n, d]) => campo(k, n + ' (cm)', x.medidas[k], '', d)).join('')}</div></div></details>` +
      `<details class="painel loja"><summary>Gosto, tamanhos e cores</summary><div class="loja-c"><div><span class="rot">Como gosta da roupa</span><div class="seg">${escolhas('ajuste', [['justo', 'Justa'], ['reto', 'Reta'], ['solto', 'Solta'], ['', 'Tanto faz']], i => i === (x.ajuste || ''))}</div></div><div><span class="rot">O que a roupa deve fazer</span><div class="quebra">${chips('metas', G.METAS, i => x.metas.includes(i))}</div></div>` +
      `<div class="tres">${[['cima', 'Camiseta', 'Ex.: M'], ['baixo', 'Calça', 'Ex.: 40'], ['pes', 'Calçado', 'Ex.: 38']].map(([k, n, e]) => `<div><label class="rot" for="p-t-${k}">${n}</label><input type="text" id="p-t-${k}" data-t="${k}" maxlength="5" autocomplete="off" placeholder="${e}" value="${esc(t[k])}"></div>`).join('')}</div>${tons('pele', G.PELES, x.pele, 'Tom de pele')}${tons('cabelo', G.CABELOS, x.cabelo, 'Cabelo')}<p class="apoio">Pele e cabelo servem só para ver se a cor da roupa destaca o rosto.</p></div></details></div>` +
      `<p id="p-erro" class="falta" role="alert" hidden></p><button class="btn chanfro" data-p="guardar">${velha ? 'Salvar mudanças' : 'Salvar e vestir'}</button>${velha ? '<button class="btn liso perigo" data-p="apagar">Apagar pessoa</button>' : ''}`, () => { P = null; });
    roupaDaFoto(); refaz();
  }
  function roupaDaFoto() {
    const f = P.q.foto; $('#p-roupa').innerHTML = (f ? `<span class="rot">Como era a roupa na foto</span><div class="seg">${escolhas('roupa', [['justa', 'Justa'], ['normal', 'Normal'], ['larga', 'Larga']], i => i === (f.roupa || 'normal'))}</div><p class="apoio">O app desconta a folga da roupa.${P.med ? ' Confira se as linhas caíram nos ombros, na cintura e no quadril.' : ''}</p>` : '') +
      `<div class="dupla"><label class="btn"><input type="file" id="p-outra" accept="image/*">${f ? 'Trocar a foto' : 'Medir por foto'}</label>${f ? '<button type="button" class="btn" data-p="semfoto">Não usar a foto</button>' : ''}</div><p id="p-lendo" class="apoio" role="status">${f ? '' : 'Só de adultos e com a permissão da pessoa. A foto é medida no aparelho e descartada.'}</p>`;
  }
  function contorno(cv) { // sombra da pessoa com as linhas medidas; a foto em si nunca aparece
    const { ligada, linhas, y0, y1, W, H } = P.med; let x0 = W, x1 = 0; for (let y = y0; y <= y1; y += 2) for (let x = 0; x < W; x++) if (ligada(x, y)) { if (x < x0) x0 = x; if (x > x1) x1 = x; }
    const g = 14, w = x1 - x0 + 2 * g, h = y1 - y0 + 2 * g; cv.width = w; cv.height = h; const c = cv.getContext('2d'), d = c.createImageData(w, h); for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { const a = x + x0 - g, b = y + y0 - g; if (a >= 0 && b >= 0 && a < W && b < H && ligada(a, b)) { const i = (y * w + x) * 4; d.data[i] = 92; d.data[i + 1] = 61; d.data[i + 2] = 124; d.data[i + 3] = 255; } } c.putImageData(d, 0, 0);
    c.strokeStyle = '#f0ca6c'; c.lineWidth = Math.max(4, h / 90); for (const l of linhas) { c.beginPath(); c.moveTo(l.a - x0 + g, l.y - y0 + g); c.lineTo(l.b - x0 + g, l.y - y0 + g); c.stroke(); }
  }
  let espera = 0; const refaz = () => { // corpo, leitura e números mudam juntos
    const q = P.q, menor = q.menor; for (const id of ['p-so', 'p-molde', 'p-alt', 'p-kg', 'p-foto']) $('#' + id).hidden = !!menor; $('#p-menor').hidden = !menor; if (menor) return;
    const c = contexto(q), e = $('#p-foto'), eu = P; $$('[data-n]').forEach(i => { const k = i.dataset.n; if (FITA.some(f => f[0] === k)) i.placeholder = c ? `cerca de ${cm(c.est.medidas[k])}` : ''; }); leitura(c);
    e.classList.toggle('dois', !!P.med); if (!e.children.length) e.innerHTML = '<canvas class="contorno" role="img" aria-label="Contorno lido na foto, com linhas nos ombros, na cintura e no quadril" hidden></canvas><div class="gira3d"></div>';
    const s = e.firstChild; s.hidden = !P.med; if (P.med && s.feito !== P.med) { s.feito = P.med; contorno(s); }
    if (semGL()) e.lastChild.innerHTML = BONECO; else giravel(e.lastChild, eu, 'pessoa|' + (c?.est.chave || ''), nua(c), `Manequim com o corpo de ${q.nome || 'quem vai vestir'}`, () => P === eu, BONECO);
  };
  const itens = (l, n) => l.length ? `<ul class="prol">${l.slice(0, n).map(i => `<li class="${i.bom ? 'bom' : 'cuida'}"><span class="so-voz">${i.bom ? 'A favor: ' : 'Atenção: '}</span>${i.nome ? `<b>${esc(i.nome)}.</b> ` : ''}${esc(i.texto)}</li>`).join('')}</ul>` : '';
  function leitura(c) {
    const e = $('#p-leitura'); if (!c) { e.innerHTML = '<h2>Leitura do corpo</h2><p class="apoio">Escolha o corpo e preencha altura e idade. O peso ajuda a acertar as medidas.</p>'; return; }
    const [n, t] = G.FORMATOS[c.formato], m = c.est.medidas, er = c.est.erro, g = G.guia(c), d = P.q.medidas, E = { ombros: er.acromio, peito: er.torax, cintura: er.cintura, quadril: er.quadril };
    e.innerHTML = `<h2>Leitura do corpo</h2><p><b>${n}.</b> ${t}</p>${c.medido ? '' : '<p class="apoio">Por enquanto é um palpite: com altura, peso e idade, o app supõe a forma mais comum. Uma foto ou a fita métrica acertam mais.</p>'}` +
      `<dl class="numeros">${FITA.filter(([k]) => k !== 'entrepernas' || d[k]).map(([k, r]) => `<div><dt>${k === 'peito' ? c.est.sexo === 'f' ? 'Busto' : 'Peito' : r}</dt><dd>${cm(m[k])} cm</dd><dd class="apoio">${d[k] ? 'da fita' : E[k] ? `± ${Math.max(1, Math.round(E[k]))}` : 'estimado'}</dd></div>`).join('')}${[['Camiseta', c.tam.letra, c.tam.usaCima], ['Calça', c.tam.calca, c.tam.usaBaixo]].map(([n, v, u]) => `<div><dt>${n}</dt><dd>${esc(v)}</dd><dd class="apoio">${u ? 'o que usa' : 'provável'}</dd></div>`).join('')}</dl>` +
      (g.bons.length ? `<h3>Favorecem</h3>${itens(g.bons.map(x => ({ ...x, bom: true })), 4)}` : '') + (g.cuidado.length ? `<h3>Pedem cuidado</h3>${itens(g.cuidado, 4)}` : '') + (g.bons.length || g.cuidado.length ? '' : '<p>Proporções na média: quase todo corte cai bem. Vale mais a cor e o momento.</p>');
  }
  const erro = (t, id) => { const e = $('#p-erro'); e.textContent = t; e.hidden = !t; if (t && id) $(id).focus(); return false; };
  function conferir() {
    const q = P.q; q.nome = (q.nome || '').trim(); if (!q.nome) return erro('Escreva um nome ou apelido.', '#p-nome'); if (q.menor) return true;
    for (const [k, n, ex] of [['altura', 'a altura', 'em centímetros, como 168'], ['idade', 'a idade', 'em anos, como 30'], ['peso', 'o peso', 'em quilos, como 64'], ...FITA.map(([k, n]) => [k, n.toLowerCase(), 'em centímetros'])]) { const i = $('#p-' + k), v = i.value.trim(); if (v ? !valor(k, v) : k === 'altura' || k === 'idade') { i.closest('details')?.setAttribute('open', ''); return erro(`Confira ${n}: ${ex}.`, '#p-' + k); } }
    return q.corpo ? true : erro('Escolha o corpo: feminino ou masculino.', '#p-molde button');
  }
  async function guardar() {
    if (!conferir()) return; const { q, velha } = P, antes = pessoa(); if (!velha) { q.id = novoId(); q.criado = Date.now(); } const doc = guardavel(q), n = { ...doc, id: q.id };
    S.pessoas = velha ? S.pessoas.map(p => p.id === q.id ? n : p) : [...S.pessoas, n]; fecharFolha(); if (!velha) { S.pessoa = q.id; $('#p-adulta').checked = false; }
    if (!velha || antes?.id === q.id) refazer(); else app.redesenhar(); if (!velha) { location.hash = 'look'; scrollTo(0, 0); }
    try { await gravar('pessoas', q.id, doc); if (!velha) await guardarAjustes(); avisar(velha ? 'Mudanças salvas.' : q.menor ? `${primeiro(q.nome)} está no app.` : `Os looks agora vestem ${primeiro(q.nome)}.`); } catch {}
  }
  function apagar(b) {
    if (!b.dataset.certo) { b.dataset.certo = 1; b.textContent = 'Apagar de vez? Toque de novo para confirmar'; return; }
    const id = P.q.id, era = S.pessoa === id; fecharFolha(); S.pessoas = S.pessoas.filter(p => p.id !== id); if (era) { S.pessoa = ''; guardarAjustes().catch(() => {}); refazer(); } else app.redesenhar(); gravar('pessoas', id, null).then(() => avisar('Pessoa e medidas apagadas.')).catch(() => {});
  }
  cont.addEventListener('input', e => {
    if (!P) return; const i = e.target, q = P.q, n = i.dataset.n, t = i.dataset.t; erro(''); if (i.id === 'p-nome') { q.nome = i.value; return; }
    if (n) { const v = valor(n, i.value); if (LIM[n] && FITA.some(f => f[0] === n)) { if (v) q.medidas[n] = v; else delete q.medidas[n]; } else q[n] = v || undefined; if (n === 'idade') q.menor = v > 0 && v < 18 && (q.menor || i.value.trim().length > 1); }
    if (t) { const v = i.value.trim(); if (v) q.tamanhos[t] = v; else delete q.tamanhos[t]; } clearTimeout(espera); espera = setTimeout(() => P && refaz(), 260);
  });
  cont.addEventListener('focusout', e => { if (P && e.target.id === 'p-idade') { const v = valor('idade', e.target.value); P.q.menor = v > 0 && v < 18; if (P.q.menor) { P.q.foto = undefined; P.med = null; } refaz(); } });
  cont.addEventListener('change', async e => {
    if (!P || e.target.id !== 'p-outra') return; const a = e.target.files[0], eu = P; e.target.value = ''; if (!a) return; const fala = t => { const x = $('#p-lendo'); if (P === eu && x) x.textContent = t; };
    fala('Abrindo a foto.'); const r = await medir(a, t => fala(t + '.')); if (P !== eu) return; if (r.erro) return fala(ERROS[r.erro]); P.q.foto = { ...r.foto, roupa: P.q.foto?.roupa || 'normal' }; P.med = r; roupaDaFoto(); refaz(); $('#folha').scrollTop = 0;
  });
  cont.addEventListener('click', e => {
    const b = e.target.closest('[data-p]'); if (!b || !P) return; const { p: a, id } = b.dataset, q = P.q, um = () => $$(`[data-p=${a}]`).forEach(x => x.setAttribute('aria-pressed', x === b)); if (a !== 'guardar') erro('');
    if (a === 'guardar') return guardar(); if (a === 'apagar') return apagar(b); if (a === 'corpo' || a === 'ajuste') { q[a] = id; um(); } if (a === 'roupa') { q.foto.roupa = id; um(); } if (a === 'semfoto') { delete q.foto; P.med = null; roupaDaFoto(); }
    if (a === 'metas') { q.metas = q.metas.includes(id) ? q.metas.filter(x => x !== id) : [...q.metas, id]; b.setAttribute('aria-pressed', q.metas.includes(id)); } if (a === 'pele' || a === 'cabelo') { q[a] = q[a] === id ? undefined : id; $$(`[data-p=${a}]`).forEach(x => x.setAttribute('aria-pressed', x.dataset.id === q[a])); } refaz();
  });

  // ---------- análise do look e da peça ----------
  const cor = n => n >= .82 ? 'alta' : n >= .74 ? '' : 'media', opinioes = new Map(), chaveOp = (l, c) => [idLook(l), c.est.chave, (l.ctx || ctx()).momento].join('|');
  function sugerir(l, c) { // uma troca que valoriza mais o corpo sem piorar o look
    let m = null; const cx = l.ctx || ctx(), todas = roupas(); for (const v of ['baixo', 'cima', 'pes', 'camada', 'corpo']) { const a = l[v]; if (!a || S.fixas.includes(a.id)) continue; for (const x of Motor.trocas(l, v, todas, cx).slice(0, 14)) { if (x.peca.id === a.id || x.total < l.total + .005) continue; const n = c.nota({ ...l, [v]: x.peca }); if (n > l.partes.corpo + .035 && (!m || n > m.n)) m = { v, de: a, por: x.peca, n }; } }
    return m;
  }
  function painel(l) {
    const p = pessoa(), c = atual(); if (!p) return S.pessoas.length || exemplo() ? '' : '<section class="painel"><h2>Combina com quem vai vestir?</h2><p>Escaneie a pessoa: o manequim toma a forma do corpo e o app diz se o look combina com ele.</p><button class="btn" data-a="pessoa-ir">Escanear pessoa</button></section>';
    const nome = esc(primeiro(p.nome)); if (!c) return p.menor ? `<section class="painel"><h2>Vestindo ${nome}</h2><p class="apoio">Para menores de 18 anos não há análise de corpo. Os looks seguem cor, estilo e momento.</p></section>` : `<section class="painel"><h2>Vestindo ${nome}</h2><p>Falta completar o cadastro para analisar o corpo.</p><button class="btn" data-a="pessoa-editar" data-id="${esc(p.id)}">Completar</button></section>`;
    const r = G.ver(c, l), t = sugerir(l, c), o = opinioes.get(chaveOp(l, c)), novo = t && G.ver(c, { ...l, [t.v]: t.por }).itens.find(i => i.bom && !r.itens.some(x => x.bom && x.id === i.id));
    return `<section class="painel corpo"><div class="entre"><h2>No corpo de ${nome}</h2><b class="nivel ${cor(r.nota)}">${r.veredito}</b></div>${itens(r.itens, 4) || '<p>As peças são neutras para esse corpo: nada corta nem pesa.</p>'}` +
      (t ? `<div class="troca"><p>${esc(t.por.nome)} no lugar de ${esc(t.de.nome)} valoriza mais.${novo ? ' ' + esc(novo.texto) : ''}</p><button class="btn" data-a="ajustar" data-id="${esc(t.por.id)}" data-v="${t.v}">Fazer a troca</button></div>` : '') +
      (o ? opiniao(o) : S.claude && !exemplo() ? '<button class="btn" data-a="opiniao">Pedir análise do Claude</button><p class="apoio" id="op-estado" role="status">Ele recebe as medidas e a imagem do manequim, sem nome nem foto. Gasta do seu limite.</p>' : '') + '</section>';
  }
  const opiniao = o => `<div class="opiniao"><h3>Análise do Claude: ${esc(o.veredito)}</h3>${itens(o.pontos, 4)}${o.trocas.map(t => `<div class="troca"><p>${esc(t.por.nome)} no lugar de ${esc(t.de.nome)}. ${esc(t.porque)}</p><button class="btn" data-a="ajustar" data-id="${esc(t.por.id)}" data-v="${t.v}">Fazer a troca</button></div>`).join('')}</div>`;
  async function pedir(l, b) {
    const c = atual(), p = pessoa(), k = chaveOp(l, c), est = c.est, m = est.medidas, cx = l.ctx || ctx(), fala = t => { const e = $('#op-estado'); if (e) e.textContent = t; }; b.disabled = true; fala('Analisando. Costuma levar menos de um minuto.');
    const usa = Motor.pecasDe(l), outras = roupas().filter(x => !x.lavando && !usa.some(u => u.id === x.id)).map(x => [Motor.notaMomento(x, MOMENTO[cx.momento]), x]).sort((a, b) => b[0] - a[0]).slice(0, 50).map(x => x[1]), todas = [...usa, ...outras];
    const desc = (x, i) => [i + 1, TIPO[x.tipo].nome, x.nome, x.cores.map(y => COR[y.id].nome).join('/'), x.estampa, (MODELAGENS.find(y => y.id === x.ficha?.modelagem) || {}).nome || 'modelagem não informada', x.ficha?.tamanho && 'tamanho ' + x.ficha.tamanho].filter(Boolean).join(' | '), metas = G.METAS.filter(x => p.metas?.includes(x.id)).map(x => x.nome.toLowerCase());
    try {
      const img = await app.imagemLook(l, est), r = await S.claude.json(`Você é consultor de imagem. Diga se o look combina com o corpo de quem vai vestir.
${img ? 'A imagem é um manequim 3D com as medidas da pessoa, vestindo o look. Não é uma foto dela.\n' : ''}Corpo: molde ${est.sexo === 'f' ? 'feminino' : 'masculino'}, ${metro(est.altura)}, formato ${G.FORMATOS[c.formato][0].toLowerCase()}. Medidas em cm${c.medido ? '' : ', estimadas'}: ${FITA.map(([k, n]) => `${n.toLowerCase()} ${cm(m[k])}`).join(', ')}. Idade: ${Math.round(est.idade)} (só contexto: nunca diga que uma roupa não serve pela idade).
${metas.length ? `Quer: ${metas.join(', ')}. ` : ''}${p.ajuste ? `Gosta de roupa ${{ justo: 'justa', reto: 'reta', solto: 'solta' }[p.ajuste]}.` : ''}
Momento: ${MOMENTO[cx.momento].nome}, clima ${cx.clima}.
Look:
${usa.map(desc).join('\n')}
Outras roupas da pessoa:
${outras.map((x, i) => desc(x, i + usa.length)).join('\n') || 'nenhuma'}
Responda só com JSON: {"veredito":"até 5 palavras","pontos":[{"bom":true,"texto":"uma frase curta"}],"trocas":[{"sai":2,"entra":17,"porque":"uma frase curta"}]}
De 2 a 4 pontos, do mais para o menos importante, sobre proporção, caimento, comprimento e cor perto do rosto. "bom" é false quando atrapalha. Até 2 trocas, só se melhorarem de verdade, com "sai" do look e "entra" da lista, do mesmo tipo de lugar no corpo. Senão, []. Português simples. Fale do efeito da roupa, nunca de peso, saúde, emagrecer ou defeito da pessoa.`, { cache: false, ...(img ? { images: [img] } : {}) });
      const txt = (v, n) => String(v || '').trim().slice(0, n), vagaDe = x => Motor.vagaDe(x), trocas = (Array.isArray(r?.trocas) ? r.trocas : []).map(t => { const de = usa[t.sai - 1], por = todas[t.entra - 1]; return de && por && !usa.includes(por) && vagaDe(de) === vagaDe(por) && vagaDe(de) !== 'acc' ? { de, por, v: vagaDe(de), porque: txt(t.porque, 180) } : null; }).filter(Boolean).slice(0, 2), pontos = (Array.isArray(r?.pontos) ? r.pontos : []).map(x => ({ bom: x?.bom !== false, texto: txt(x?.texto, 220) })).filter(x => x.texto).slice(0, 4);
      if (!pontos.length) throw new Error('vazio'); opinioes.set(k, { veredito: txt(r.veredito, 60) || 'Veja os pontos', pontos, trocas }); app.redesenhar();
    } catch (e) { console.warn('analise', e?.code, e?.message); fala(erroClaude(e)); b.disabled = false; }
  }
  function painelPeca(p, vestida) {
    const c = atual(); if (!c || !p.tipo) return ''; const r = G.peca(c, { ...p }), nome = esc(primeiro(c.q.nome)); if (!r) return ''; const v = Motor.vagaDe(p), prov = v === 'pes' ? c.tam.pes : v === 'baixo' ? c.tam.calca : c.tam.letra;
    return `<section class="painel corpo"><div class="entre"><h2>Em ${nome}</h2><b class="nivel ${cor(r.nota)}">${r.veredito}</b></div>${itens(r.itens, 3) || '<p>Peça neutra para esse corpo. O resultado depende do resto do look.</p>'}${r.tamanho || !prov ? '' : `<p class="apoio">Tamanho provável: ${esc(String(prov))}. Anote o da etiqueta em Identificar na loja para saber se serve.</p>`}${semGL() ? '' : `<button type="button" class="btn" data-e="vestida" aria-pressed="${!!vestida}">${vestida ? 'Ver só a peça' : `Vestir em ${nome}`}</button>`}</section>`;
  }
  const acoes = {
    quem: folhaQuem, 'vestir-em': id => { const na = S.aba === 'look'; fecharFolha(); vestirEm(id); desenhar(); if (!na) avisar(id ? `Os looks agora vestem ${primeiro(pessoa()?.nome)}.` : 'Os looks voltaram para o manequim padrão.', 'Ver looks', () => { location.hash = 'look'; }); },
    modo: id => { S.modo = id; desenhar(); app.acordar(); }, 'pessoa-ir': () => { fecharFolha(); S.modo = 'pessoa'; if (S.aba === 'escanear') desenhar(); else location.hash = 'escanear'; scrollTo(0, 0); app.acordar(); },
    'pessoa-nova': () => folha({}), 'pessoa-editar': id => { const q = S.pessoas.find(p => p.id === id); if (q) folha(q); }, ajustar: (id, b) => { const p = roupas().find(x => x.id === id); if (p) app.trocarLook({ ...S.lista[S.i], [b.dataset.v]: p }); }, opiniao: (_, b) => pedir(S.lista[S.i], b),
  };
  const limpa = v => { const n = (o, l) => Object.fromEntries(l.filter(k => +o?.[k] > 0).map(k => [k, +o[k]])), r = { ...v, nome: String(v.nome || 'Pessoa').slice(0, 24), medidas: n(v.medidas, FITA.map(f => f[0])), metas: (Array.isArray(v.metas) ? v.metas : []).filter(m => G.METAS.some(x => x.id === m)), tamanhos: v.tamanhos || {} }; if (v.corpo !== 'm' && v.corpo !== 'f') delete r.corpo; return r; }; // o que veio do banco
  return { atual, pessoa, chip, painel, painelPeca, desenhar, acoes, guardarAjustes, limpa };
};
