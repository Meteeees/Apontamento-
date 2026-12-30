// node cabide/testes/tela.js <pasta das fotos> <pasta das capturas>  (servidor na raiz do repositório, porta 8123)
const { chromium, devices } = require('playwright'), fs = require('fs'), assert = require('assert');
const [, , FOTOS, SAIDA] = process.argv, URL_ = 'http://127.0.0.1:8123/cabide/index.html', sim = fs.readFileSync(__dirname + '/simulado.js', 'utf8');
(async () => {
  const nav = await chromium.launch(), erros = [];
  const abrir = async (op, antes) => {
    const cx = await nav.newContext(op), p = await cx.newPage();
    p.on('pageerror', e => erros.push(e.message)); p.on('console', m => m.type() === 'error' && !/fonts\.g|ERR_|Failed to load/.test(m.text()) && erros.push(m.text()));
    await p.route(/fonts\.(googleapis|gstatic)/, r => r.abort());
    await p.route('**/_blob/*', async r => { const id = r.request().url().split('/').pop(); const b = await p.evaluate(async id => { const b = window.__blobs?.[id]; if (!b) return null; const u = new Uint8Array(await b.arrayBuffer()); let s = ''; for (const c of u) s += String.fromCharCode(c); return btoa(s); }, id); b ? r.fulfill({ contentType: 'image/webp', body: Buffer.from(b, 'base64') }) : r.fulfill({ status: 404 }); });
    if (antes) await p.addInitScript(sim + antes); await p.goto(URL_); await p.waitForSelector('.palco .peca, .palco.vazio p'); await p.waitForTimeout(250); return p;
  };
  const semRolagem = async (p, n) => assert(await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth), 'rolagem lateral: ' + n);
  const cel = { viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true };
  const foto = (p, n, op) => p.screenshot({ path: `${SAIDA}/${n}.png`, ...op });

  // 1. primeira vez, sem banco: exemplos
  let p = await abrir(cel); await semRolagem(p, 'look'); await foto(p, '1-exemplo');
  assert.match(await p.textContent('#painel'), /roupas são de exemplo/); assert.equal(await p.isVisible('#recado'), true);
  await p.context().close();

  // 2. guarda-roupa vazio com banco: escanear uma foto com quatro peças e uma com uma só
  const pecas = [{ tipo: 'polo', nome: 'Polo verde-militar', cores: ['militar'], estampa: 'lisa', formal: 3, calor: 1, estilos: ['classico', 'casual'], caixa: [50, 70, 520, 400], giro: 0 }, { tipo: 'short', nome: 'Bermuda cáqui', cores: ['caqui'], estampa: 'lisa', formal: 2, calor: 1, estilos: ['casual'], caixa: [530, 100, 940, 400], giro: 0 }, { tipo: 'chinelo', nome: 'Chinelo preto', cores: ['preto'], estampa: 'lisa', formal: 1, calor: 1, estilos: ['praia'], caixa: [100, 530, 430, 760] }, { tipo: 'bone', nome: 'Boné <b>marinho</b>', cores: ['marinho'], formal: 2, calor: 1, estilos: ['street'], caixa: [520, 580, 950, 780] }, { tipo: 'nave espacial' }];
  p = await abrir(cel, `criarSimulado();window.__respostas=[{pecas:${JSON.stringify(pecas)}},{pecas:[{tipo:'tenis',nome:'Tênis branco',cores:['branco'],formal:2,calor:1,estilos:['casual'],caixa:[0,0,1000,1000],giro:0}]},{code:'rate_limited',message:''}];`);
  assert.match(await p.textContent('#painel'), /exemplo/);
  await p.click('#abas a[href="#escanear"]'); await p.waitForTimeout(150); await semRolagem(p, 'escanear'); await foto(p, '2-escanear');
  await p.setInputFiles('#galeria', FOTOS + '/varias.jpg'); await p.waitForSelector('.foto .grade .item', { timeout: 60000 }); await foto(p, '3-conferir', { fullPage: true });
  assert.equal(await p.locator('.foto [data-a=rascunho]').count(), 4); assert.equal(await p.locator('.foto b b').count(), 0, 'nome vindo do Claude virou HTML');
  await p.click('[data-a=rascunho] >> nth=3'); await p.fill('#e-nome', 'Boné marinho'); await p.waitForTimeout(100); await semRolagem(p, 'folha'); await foto(p, '4-editar'); await p.click('[data-e=girar]'); await p.waitForTimeout(400); for (let i = 0; i < 3; i++) { await p.click('[data-e=girar]'); await p.waitForTimeout(150); } await p.click('[data-e=guardar]');
  await p.setInputFiles('#camera', FOTOS + '/tenis-madeira.jpg'); await p.waitForFunction(() => document.querySelectorAll('[data-a=rascunho]').length === 5, null, { timeout: 60000 });
  await p.click('[data-a=guardar-todas]'); await p.waitForFunction(() => [...__docs.keys()].filter(k => k.includes('/pecas/')).length === 5);
  const salvo = await p.evaluate(() => [...__docs].filter(([k]) => k.includes('/pecas/')).map(([k, v]) => [k, v])); for (const [k, v] of salvo) { assert(k.startsWith('data/users/u_teste/lists/pecas/')); assert(v.foto && !v.url && !v.exemplo && v.modo === 'recorte', JSON.stringify(v)); }
  assert(salvo.some(([, v]) => v.nome === 'Boné marinho'));
  // sem reconhecimento: pede o tipo
  await p.setInputFiles('#galeria', FOTOS + '/jeans-madeira.jpg'); await p.waitForSelector('[data-a=rascunho]', { timeout: 60000 }); assert.match(await p.textContent('#fila'), /limite de uso/); assert(await p.isDisabled('[data-a=guardar-todas]'));
  await p.click('[data-a=rascunho]'); await p.selectOption('#e-tipo', 'jeans'); await p.click('[data-e=guardar]'); await p.click('[data-a=guardar-todas]'); await p.waitForFunction(() => [...__docs.keys()].filter(k => k.includes('/pecas/')).length === 6);
  await p.click('#abas a[href="#roupas"]'); await p.waitForTimeout(300); await semRolagem(p, 'roupas'); await foto(p, '5-roupas', { fullPage: true });
  await p.click('#abas a[href="#look"]'); await p.waitForTimeout(400); await foto(p, '6-look-fotos', { fullPage: true });
  assert.doesNotMatch(await p.textContent('#painel'), /exemplo/);

  // 3. usar, desfazer, salvar, trocar, fixar, rejeitar
  const nomes = () => p.evaluate(() => { const t = document.querySelector('#trilho'), i = Math.round(t.scrollLeft / t.clientWidth); return [...t.children[i].querySelectorAll('.peca')].map(b => b.getAttribute('aria-label').split(':')[0]).sort().join('|'); });
  const antes = await nomes(); await p.click('[data-a=usar]'); await p.waitForTimeout(200); assert.equal(await nomes(), antes, 'o look mudou ao marcar uso'); assert.match(await p.textContent('[data-a=usar]'), /Usando hoje/);
  assert(await p.evaluate(() => [...__docs.values()].filter(v => v.usos === 1 && v.ultimo).length >= 3));
  await p.click('[data-a=usar]'); await p.waitForTimeout(200); assert.equal(await p.evaluate(() => [...__docs.values()].filter(v => v.ultimo).length), 0); assert.equal(await p.evaluate(() => [...__docs.keys()].filter(k => k.includes('/looks/')).length), 0);
  await p.click('[data-a=salvar]'); await p.waitForTimeout(150); assert.match(await p.textContent('[data-a=salvar]'), /Salvo/);
  await p.click('[data-v=baixo] >> nth=0'); await p.waitForSelector('.opcoes .item'); await foto(p, '7-trocar'); await p.click('.opcoes .item >> nth=0'); await p.waitForTimeout(200); assert.notEqual(await nomes(), antes);
  await p.click('[data-v=pes] >> nth=0'); await p.click('[data-a=fixar]'); await p.waitForTimeout(200); assert(await p.isVisible('#fixas .chip')); assert.equal(await p.locator('.presa').count(), await p.locator('#trilho > .palco').count());
  await p.click('[data-a=soltar]'); const n0 = await p.locator('#trilho > .palco').count(); await p.click('[data-a=nao]'); await p.waitForTimeout(150); assert.equal(await p.locator('#trilho > .palco').count(), n0 - 1); await p.click('#aviso button'); await p.waitForTimeout(150); assert.equal(await p.locator('#trilho > .palco').count(), n0); assert.equal(await p.evaluate(() => Object.values(__docs.get('data/users/u_teste/lists/ajustes/app').gosto).some(v => v < 0)), false);
  // pedir ao Claude
  await p.evaluate(() => { window.__respostas = [{ looks: [{ pecas: [1, 2, 3, 4, 5, 6], titulo: 'Churrasco à noite', porque: 'Fica arrumado sem exagero.' }, { pecas: [99] }] }]; });
  await p.fill('#pedido', 'churrasco à noite'); await p.click('#pedir'); await p.waitForFunction(() => /look novo/.test(document.querySelector('#ideia-estado').textContent)); await p.waitForTimeout(200); assert.match(await p.textContent('#painel h1'), /Churrasco/); await foto(p, '8-claude');
  await p.click('[data-a=usar]'); await p.click('#abas a[href="#salvos"]'); await p.waitForTimeout(250); await semRolagem(p, 'salvos'); await foto(p, '9-salvos', { fullPage: true }); assert.match(await p.textContent('#salvos'), /Usando hoje/);
  await p.click('[data-a=lavar]'); await p.waitForTimeout(150); await p.click('#abas a[href="#roupas"]'); await p.click('[data-a=vaga][data-id=lavagem]'); assert.equal(await p.locator('.item.lav').count(), 2); await p.click('[data-a=limpar-tudo]'); await p.waitForTimeout(150); assert.equal(await p.locator('.item.lav').count(), 0);
  await p.fill('#busca', 'calcado'); await p.fill('#busca', 'bone'); assert.equal(await p.locator('#grade .item').count(), 1); await p.fill('#busca', '');
  await p.click('#grade .item >> nth=0'); await p.click('[data-e=apagar]'); await p.click('[data-e=apagar]'); await p.waitForTimeout(150); assert.equal(await p.locator('#grade .item').count(), 5);
  console.log('pedidos ao Claude:', JSON.stringify(await p.evaluate(() => __log.pediu.map(x => [x.texto.length, x.imagens, x.bytes])))); await p.context().close();

  // 4. telas largas e estreita
  for (const [n, w, h] of [['tablet', 800, 1200], ['chat', 700, 800], ['pc', 1280, 800], ['mini', 340, 640]]) { p = await abrir({ viewport: { width: w, height: h } }); await semRolagem(p, n); await foto(p, 'x-' + n); if (n === 'pc') { await p.click('#prox'); await p.waitForTimeout(700); assert.match(await p.textContent('#conta'), /^2 de/); await p.click('#abas a[href="#escanear"]'); await p.waitForTimeout(150); await foto(p, 'x-pc-escanear'); } await p.context().close(); }
  await nav.close(); assert.deepEqual(erros, []); console.log('tudo certo');
})().catch(e => { console.error(e); process.exit(1); });
