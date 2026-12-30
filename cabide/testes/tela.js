// node cabide/testes/tela.js <pasta das fotos> <pasta das capturas> [fluxo|telas]  (sem a última palavra, roda as duas partes; servidor na raiz do repositório, porta 8123)
const { chromium, devices } = require('playwright'), fs = require('fs'), assert = require('assert');
const [, , FOTOS, SAIDA, PARTE] = process.argv, URL_ = 'http://127.0.0.1:8123/cabide/index.html', sim = fs.readFileSync(__dirname + '/simulado.js', 'utf8');
(async () => {
  const nav = await chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] }), erros = []; // WebGL desenhado no processador
  const abrir = async (op, antes) => {
    const cx = await nav.newContext(op), p = await cx.newPage(); p.setDefaultTimeout(8000);
    p.on('pageerror', e => erros.push(e.message)); p.on('console', m => m.type() === 'error' && !/fonts\.g|ERR_|Failed to load/.test(m.text()) && erros.push(m.text()));
    await p.route(/fonts\.(googleapis|gstatic)/, r => r.abort());
    await p.route('**/_blob/*', async r => { const id = r.request().url().split('/').pop(); const b = await p.evaluate(async id => { const b = window.__blobs?.[id]; if (!b) return null; const u = new Uint8Array(await b.arrayBuffer()); let s = ''; for (const c of u) s += String.fromCharCode(c); return btoa(s); }, id); b ? r.fulfill({ contentType: 'image/webp', body: Buffer.from(b, 'base64') }) : r.fulfill({ status: 404 }); });
    if (antes) await p.addInitScript(sim + antes); p.t0 = Date.now(); await p.goto(URL_); await p.waitForSelector('.palco .peca, .palco.vazio p'); await p.waitForTimeout(250); return p;
  };
  const semRolagem = async (p, n) => assert(await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth), 'rolagem lateral: ' + n);
  const vestido = p => p.waitForFunction(() => { const t = document.querySelector('#trilho'); return t.children[Math.round(t.scrollLeft / t.clientWidth)]?.matches('[data-ok],.plano'); }, null, { timeout: 25000 }); // o look à vista já está desenhado
  const retratos = async (p, sel) => { for (const i of await p.locator(sel + ' img[data-m3]').all()) await i.scrollIntoViewIfNeeded(); await p.waitForFunction(s => !document.querySelector(s + ' img.montando'), sel, { timeout: 25000 }); await p.evaluate(() => scrollTo(0, 0)); };
  const toca = async (p, v, fx = .3, fy = .45) => { await vestido(p); const r = await p.evaluate(v => { const t = document.querySelector('#trilho'), b = t.children[Math.round(t.scrollLeft / t.clientWidth)].querySelector(`.peca[data-v=${v}]`), r = b.getBoundingClientRect(); return { x: r.x, y: r.y, w: r.width, h: r.height, nome: b.getAttribute('aria-label').split(':')[0] }; }, v); await p.mouse.click(r.x + r.w * fx, r.y + r.h * fy); await p.waitForSelector('.opcoes'); assert((await p.textContent('#folha')).includes(r.nome), `tocou em ${r.nome} e abriu outra peça`); };
  const cel = { viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true };
  const foto = (p, n, op) => p.screenshot({ path: `${SAIDA}/${n}.png`, ...op });

  // 1. primeira vez, sem banco: exemplos
  if (PARTE !== 'fluxo') {
  const p = await abrir(cel); await semRolagem(p, 'look'); await vestido(p); console.log('primeiro look vestido até', Date.now() - p.t0, 'ms depois de abrir'); await foto(p, '1-exemplo');
  assert.match(await p.textContent('#painel'), /roupas são de exemplo/); assert.equal(await p.isVisible('#recado'), true);
  await p.context().close();
  }

  // 2. guarda-roupa vazio com banco: escanear uma foto com quatro peças e uma com uma só
  if (PARTE !== 'telas') { let p;
  const pecas = [{ tipo: 'polo', nome: 'Polo verde-militar', cores: ['militar'], estampa: 'lisa', formal: 3, calor: 1, estilos: ['classico', 'casual'], caixa: [50, 70, 520, 400], giro: 0 }, { tipo: 'short', nome: 'Bermuda cáqui', cores: ['caqui'], estampa: 'lisa', formal: 2, calor: 1, estilos: ['casual'], caixa: [530, 100, 940, 400], giro: 0 }, { tipo: 'chinelo', nome: 'Chinelo preto', cores: ['preto'], estampa: 'lisa', formal: 1, calor: 1, estilos: ['praia'], caixa: [100, 530, 430, 760] }, { tipo: 'bone', nome: 'Boné <b>marinho</b>', cores: ['marinho'], formal: 2, calor: 1, estilos: ['street'], caixa: [520, 580, 950, 780] }, { tipo: 'nave espacial' }];
  p = await abrir(cel, `criarSimulado();window.__respostas=[{pecas:${JSON.stringify(pecas)}},{pecas:[{tipo:'tenis',nome:'Tênis branco',cores:['branco'],formal:2,calor:1,estilos:['casual'],caixa:[0,0,1000,1000],giro:0}]},{code:'rate_limited',message:''}];`);
  assert.match(await p.textContent('#painel'), /exemplo/);
  await p.click('#abas a[href="#escanear"]'); await p.waitForTimeout(150); await semRolagem(p, 'escanear'); await foto(p, '2-escanear');
  await p.setInputFiles('#galeria', FOTOS + '/varias.jpg'); await p.waitForSelector('.foto .grade .item', { timeout: 60000 }); await retratos(p, '.foto'); await foto(p, '3-conferir', { fullPage: true });
  assert.equal(await p.locator('.foto [data-a=rascunho] img[data-m3]:not(.montando)').count(), 4, 'o modelo realista não apareceu depois de escanear');
  assert.equal(await p.locator('.foto [data-a=rascunho]').count(), 4); assert.equal(await p.locator('.foto b b').count(), 0, 'nome vindo do Claude virou HTML');
  await p.click('[data-a=rascunho] >> nth=3'); { // o modelo gira com o dedo e com as setas
    const pixels = () => p.evaluate(() => { const c = document.querySelector('#e-foto canvas'); return c.toDataURL().length + c.toDataURL().slice(-400, -300); });
    await p.waitForSelector('#e-foto canvas[data-ok]'); await p.waitForTimeout(1400); const a = await pixels(), q = await p.locator('#e-foto canvas').boundingBox(); await p.mouse.move(q.x + 100, q.y + 90); await p.mouse.down(); await p.mouse.move(q.x + 220, q.y + 90, { steps: 4 }); await p.mouse.up(); await p.waitForTimeout(80); const b = await pixels(); assert.notEqual(a, b); await p.focus('#e-foto canvas'); await p.keyboard.press('ArrowLeft'); await p.waitForTimeout(80); assert.notEqual(await pixels(), b);
    await p.click('[data-e=visual][data-id=foto]'); assert.equal(await p.locator('#e-foto img[data-img]').count(), 1); await p.click('[data-e=visual][data-id=foto3d]'); await p.waitForSelector('#e-foto canvas');
  }
  await p.fill('#e-nome', 'Boné marinho'); await p.waitForTimeout(100); await semRolagem(p, 'folha'); await foto(p, '4-editar'); await p.click('[data-e=girar]'); await p.waitForTimeout(400); for (let i = 0; i < 3; i++) { await p.click('[data-e=girar]'); await p.waitForTimeout(150); } await p.click('[data-e=guardar]');
  await p.setInputFiles('#camera', FOTOS + '/tenis-madeira.jpg'); await p.waitForFunction(() => document.querySelectorAll('[data-a=rascunho]').length === 5, null, { timeout: 60000 });
  await p.click('[data-a=guardar-todas]'); await p.waitForFunction(() => [...__docs.keys()].filter(k => k.includes('/pecas/')).length === 5);
  const salvo = await p.evaluate(() => [...__docs].filter(([k]) => k.includes('/pecas/')).map(([k, v]) => [k, v])); for (const [k, v] of salvo) { assert(k.startsWith('data/users/u_teste/lists/pecas/')); assert(v.foto && !v.url && !v.exemplo && v.modo === 'recorte', JSON.stringify(v)); }
  assert(salvo.some(([, v]) => v.nome === 'Boné marinho'));
  // sem reconhecimento: pede o tipo
  await p.setInputFiles('#galeria', FOTOS + '/jeans-madeira.jpg'); await p.waitForSelector('[data-a=rascunho]', { timeout: 60000 }); assert.match(await p.textContent('#fila'), /limite de uso/); assert(await p.isDisabled('[data-a=guardar-todas]'));
  await p.click('[data-a=rascunho]'); await p.selectOption('#e-tipo', 'jeans'); await p.click('[data-e=guardar]'); await p.click('[data-a=guardar-todas]'); await p.waitForFunction(() => [...__docs.keys()].filter(k => k.includes('/pecas/')).length === 6);
  await p.click('#abas a[href="#roupas"]'); await p.waitForTimeout(300); await semRolagem(p, 'roupas'); await retratos(p, '#grade'); await foto(p, '5-roupas', { fullPage: true });
  // pelo código da loja: pesquisa, escolhe, troca a foto e guarda
  const guardadas = () => p.evaluate(() => [...__docs].filter(([k]) => k.includes('/pecas/')).map(([, v]) => v));
  await p.click('#abas a[href="#escanear"]'); await p.click('[data-a=manual]'); await p.click('[data-e=buscar]'); assert.match(await p.textContent('#e-estado'), /Digite o código/);
  await p.evaluate(() => { window.__respostas = [{ achados: [{ produto: 'Tênis Nike <img src=x onerror=alert(1)> Dunk Low Retro', nome: 'Tênis Nike Dunk', marca: 'Nike', codigo: 'DD1391-100', cor: 'Branco/Branco/Preto', cores: ['branco', 'preto'], hex: '#ffffff', tipo: 'tenis', estampa: 'lisa', modelagem: 'reta', manga: 'nenhuma', tecido: 'Couro', medidas: [{ nome: 'Palmilha', cm: '27,5' }, { nome: 'x', cm: 'y' }], tamanhoMedidas: '42', certeza: 'alta', link: 'https://www.nike.com/t/dunk/DD1391-100' }, { produto: 'Outro', certeza: 'certeza', link: 'javascript:alert(1)', tipo: 'foguete' }, { nada: 1 }] }]; });
  await p.fill('#e-cod', 'DD1391-100'); await p.fill('#e-tam', '42'); await p.click('[data-e=buscar]'); await p.waitForSelector('.achado'); assert.equal(await p.locator('.achado').count(), 2); assert.equal(await p.locator('.achado img').count(), 0); assert.equal(await p.locator('.achado a').count(), 1); await p.locator('#e-painel').scrollIntoViewIfNeeded(); await semRolagem(p, 'loja'); await foto(p, '5a-loja');
  const ped = await p.evaluate(() => __log.pediu.at(-1)); assert(ped.web && ped.texto.includes('DD1391-100') && !ped.imagens && !/undefined|null/.test(ped.texto), ped.texto);
  await p.click('[data-e=este] >> nth=0'); await p.waitForSelector('.ficha'); assert.equal(await p.inputValue('#e-tipo'), 'tenis'); assert.equal(await p.inputValue('#e-nome'), 'Tênis Nike Dunk'); assert.match(await p.textContent('.ficha'), /Palmilha 27,5 cm/); await p.waitForTimeout(1300); await p.evaluate(() => { document.querySelector('#folha').scrollTop = 0; }); await foto(p, '5b-ficha');
  await p.setInputFiles('#e-trocar', FOTOS + '/tenis-madeira.jpg'); await p.waitForSelector('[data-e=visual][data-id=foto3d][aria-pressed=true]', { timeout: 60000 }); await p.click('[data-e=guardar]'); await p.waitForTimeout(300);
  { const v = (await guardadas()).find(v => v.nome === 'Tênis Nike Dunk'); assert(v && v.foto && !v.url && v.modo === 'recorte' && v.ficha.codigo === 'DD1391-100' && v.ficha.tamanho === '42' && v.ficha.medidas.length === 1 && v.cores[0].hex === '#ffffff' || v.cores[0].id === 'branco', JSON.stringify(v)); assert(!('manga' in v.ficha) && !('difere' in v.ficha)); }
  // foto só da etiqueta: leva à pesquisa com o código preenchido
  await p.evaluate(() => { window.__respostas = [{ pecas: [], etiqueta: { marca: 'Renner', codigo: '', ean: '7891000315507', tamanho: 'M' } }, { code: 'rate_limited', message: '' }]; });
  await p.setInputFiles('#galeria', FOTOS + '/jeans-madeira.jpg'); await p.waitForSelector('[data-a=etiqueta]'); assert.match(await p.textContent('#fila'), /Etiqueta Renner/); await p.click('[data-a=etiqueta]'); assert.equal(await p.inputValue('#e-loja'), 'Renner'); assert.equal(await p.inputValue('#e-cod'), '7891000315507'); await p.click('[data-e=buscar]'); await p.waitForFunction(() => /limite de uso/.test(document.querySelector('#e-estado').textContent)); await p.click('[data-a=fechar]'); await p.click('[data-a=tirar-foto]');
  // tira a peça de teste para o resto do roteiro
  await p.click('#abas a[href="#roupas"]'); await p.fill('#busca', 'dd1391'); assert.equal(await p.locator('#grade .item').count(), 1); const fotosAntes = await p.evaluate(() => Object.keys(__blobs).length); await p.click('#grade .item'); await p.click('[data-e=apagar]'); await p.click('[data-e=apagar]'); await p.waitForTimeout(200); assert.equal(await p.evaluate(() => Object.keys(__blobs).length), fotosAntes - 1); await p.fill('#busca', '');
  await p.click('#abas a[href="#look"]'); await vestido(p); await p.waitForTimeout(400); await foto(p, '6-look-fotos', { fullPage: true });
  await p.click('#girar'); await p.waitForSelector('.palco.gira'); assert(await p.isDisabled('#girar')); await p.waitForTimeout(1900); await foto(p, '6a-girando'); await p.waitForSelector('.palco.gira', { state: 'detached', timeout: 12000 }); assert.equal(await p.isDisabled('#girar'), false);
  assert.doesNotMatch(await p.textContent('#painel'), /exemplo/);

  // 3. usar, desfazer, salvar, trocar, fixar, rejeitar
  const nomes = () => p.evaluate(() => { const t = document.querySelector('#trilho'), i = Math.round(t.scrollLeft / t.clientWidth); return [...t.children[i].querySelectorAll('.peca')].map(b => b.getAttribute('aria-label').split(':')[0]).sort().join('|'); });
  const antes = await nomes(); await p.click('[data-a=usar]'); await p.waitForTimeout(200); assert.equal(await nomes(), antes, 'o look mudou ao marcar uso'); assert.match(await p.textContent('[data-a=usar]'), /Usando hoje/);
  assert(await p.evaluate(() => [...__docs.values()].filter(v => v.usos === 1 && v.ultimo).length >= 3));
  await p.click('[data-a=usar]'); await p.waitForTimeout(200); assert.equal(await p.evaluate(() => [...__docs.values()].filter(v => v.ultimo).length), 0); assert.equal(await p.evaluate(() => [...__docs.keys()].filter(k => k.includes('/looks/')).length), 0);
  await p.click('[data-a=salvar]'); await p.waitForTimeout(150); assert.match(await p.textContent('[data-a=salvar]'), /Salvo/);
  await toca(p, 'baixo'); await p.waitForSelector('.opcoes .item'); await retratos(p, '.opcoes'); await foto(p, '7-trocar'); await p.click('.opcoes .item >> nth=0'); await p.waitForTimeout(200); assert.notEqual(await nomes(), antes);
  await toca(p, 'pes', .16, .6); await p.click('[data-a=fixar]'); await p.waitForTimeout(200); assert(await p.isVisible('#fixas .chip')); assert.equal(await p.locator('.presa').count(), await p.locator('#trilho > .palco').count());
  await p.click('[data-a=soltar]'); const n0 = await p.locator('#trilho > .palco').count(); await p.click('[data-a=nao]'); await p.waitForTimeout(150); assert.equal(await p.locator('#trilho > .palco').count(), n0 - 1); await p.click('#aviso button'); await p.waitForTimeout(150); assert.equal(await p.locator('#trilho > .palco').count(), n0); assert.equal(await p.evaluate(() => Object.values(__docs.get('data/users/u_teste/lists/ajustes/app').gosto).some(v => v < 0)), false);
  // pedir ao Claude
  await p.evaluate(() => { window.__respostas = [{ looks: [{ pecas: [1, 2, 3, 4, 5, 6], titulo: 'Churrasco à noite', porque: 'Fica arrumado sem exagero.' }, { pecas: [99] }] }]; });
  await p.fill('#pedido', 'churrasco à noite'); await p.click('#pedir'); await p.waitForFunction(() => /look novo/.test(document.querySelector('#ideia-estado').textContent)); await p.waitForTimeout(200); assert.match(await p.textContent('#painel h1'), /Churrasco/); await foto(p, '8-claude');
  await p.click('[data-a=usar]'); await p.click('#abas a[href="#salvos"]'); await p.waitForTimeout(250); await semRolagem(p, 'salvos'); await foto(p, '9-salvos', { fullPage: true }); assert.match(await p.textContent('#salvos'), /Usando hoje/);
  await p.click('[data-a=lavar]'); await p.waitForTimeout(150); await p.click('#abas a[href="#roupas"]'); await p.click('[data-a=vaga][data-id=lavagem]'); assert.equal(await p.locator('.item.lav').count(), 2); await p.click('[data-a=limpar-tudo]'); await p.waitForTimeout(150); assert.equal(await p.locator('.item.lav').count(), 0);
  await p.fill('#busca', 'calcado'); await p.fill('#busca', 'bone'); assert.equal(await p.locator('#grade .item').count(), 1); await p.fill('#busca', '');
  await p.click('#grade .item >> nth=0'); await p.click('[data-e=apagar]'); await p.click('[data-e=apagar]'); await p.waitForTimeout(150); assert.equal(await p.locator('#grade .item').count(), 5);
  console.log('pedidos ao Claude:', JSON.stringify(await p.evaluate(() => __log.pediu.map(x => [x.texto.length, x.imagens, x.bytes])))); await p.context().close();
  }

  // 4. telas largas e estreita
  if (PARTE !== 'fluxo') for (const [n, w, h] of [['tablet', 800, 1200], ['chat', 700, 800], ['pc', 1280, 800], ['mini', 340, 640]]) { const p = await abrir({ viewport: { width: w, height: h } }); await semRolagem(p, n); await vestido(p); await foto(p, 'x-' + n); if (n === 'pc') { await p.click('#prox'); await p.waitForTimeout(700); assert.match(await p.textContent('#conta'), /^2 de/); await p.click('#abas a[href="#escanear"]'); await p.waitForTimeout(150); await foto(p, 'x-pc-escanear'); } await p.context().close(); }
  await nav.close(); assert.deepEqual(erros, []); console.log('tudo certo', PARTE || '');
})().catch(e => { console.error(e); process.exit(1); });
