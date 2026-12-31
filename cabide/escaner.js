'use strict';
// Escaner: abre a foto, pede ao Claude o que há nela, recorta cada peça e lê as cores do tecido.
{
  const tela = (w, h) => { const c = document.createElement('canvas'); c.width = Math.max(1, Math.round(w)); c.height = Math.max(1, Math.round(h)); return c; };
  const cx = c => c.getContext('2d', { willReadFrequently: true });
  const blobDe = (c, tipo, q) => new Promise((ok, no) => c.toBlob(b => b ? ok(b) : no(new Error('blob')), tipo, q));

  async function abrir(arquivo, lado = 1400) {
    const url = URL.createObjectURL(arquivo);
    try {
      const img = new Image(); img.src = url; await img.decode();
      const k = Math.min(1, lado / Math.max(img.naturalWidth, img.naturalHeight));
      const c = tela(img.naturalWidth * k, img.naturalHeight * k);
      cx(c).drawImage(img, 0, 0, c.width, c.height);
      return c;
    } finally { URL.revokeObjectURL(url); }
  }
  function reduzir(c, lado) {
    const k = Math.min(1, lado / Math.max(c.width, c.height)); if (k === 1) return c;
    const d = tela(c.width * k, c.height * k); cx(d).imageSmoothingQuality = 'high'; cx(d).drawImage(c, 0, 0, d.width, d.height); return d;
  }
  function girar(c, graus) {
    graus = ((graus % 360) + 360) % 360; if (!graus) return c;
    const d = graus % 180 ? tela(c.height, c.width) : tela(c.width, c.height), x = cx(d);
    x.translate(d.width / 2, d.height / 2); x.rotate(graus * Math.PI / 180); x.drawImage(c, -c.width / 2, -c.height / 2); return d;
  }

  // ---------- Claude: o que há na foto ----------
  const PEDIDO = () => `Você cataloga roupas a partir de fotos, para um app de guarda-roupa.
A imagem anexa é uma foto tirada pela pessoa. Liste cada peça de roupa, calçado ou acessório que seja assunto da foto, no máximo 8. Ignore fundo, cama, cabide, móveis e roupa que mal aparece. Um par de calçados é uma peça só. Se alguém estiver vestindo, liste as peças que a pessoa veste.
Responda só com JSON, neste formato:
{"pecas":[{"tipo":"camiseta","nome":"Camiseta listrada azul","cores":["marinho","branco"],"estampa":"listras","formal":2,"calor":1,"estilos":["casual"],"modelagem":"reta","manga":"curta","marca":"","vestida":false,"caixa":[120,80,870,910],"giro":0}],"etiqueta":null}
Regras de cada campo:
- tipo: um destes códigos: ${TIPOS.map(t => `${t.id} (${t.nome})`).join(', ')}. Calça que não é jeans é "calca". Moletom com zíper aberto na frente é "jaqueta".
- nome: em português, até 4 palavras, com o tipo e o que diferencia a peça.
- cores: de 1 a 3 códigos, da que ocupa mais área para a menor: ${CORES.map(c => c.id).join(', ')}. Diga a cor real do tecido, descontando sombra e luz amarelada ou azulada da foto. Não conte botão, etiqueta nem costura.
- estampa: ${ESTAMPAS.map(e => e.id).join(', ')}. Logotipo pequeno conta como "lisa".
- formal: 1 treino, 2 casual, 3 arrumado, 4 social, 5 gala.
- calor: quanto a peça esquenta: 1 leve, 2 média, 3 quente.
- estilos: de 1 a 3 destes: ${ESTILOS.map(e => e.id).join(', ')}.
- modelagem: ${MODELAGENS.map(m => m.id).join(', ')}, pelo corte da peça. manga: ${MANGAS.map(m => m.id).join(', ')}. Use "" quando não se aplica.
- marca: só se o nome ou o logotipo aparece na foto; senão "".
- vestida: true se alguém está usando a peça.
- caixa: retângulo justo em volta da peça inteira, [esquerda, topo, direita, base], de 0 a 1000 em cada eixo da imagem.
- giro: quantos graus girar a imagem no sentido horário para a peça ficar de pé: 0, 90, 180 ou 270.
- etiqueta: se aparece uma etiqueta que dá para ler, {"marca":"","codigo":"","ean":"","tamanho":"","composicao":"","cor":""}, copiando sem adivinhar. "codigo" é a referência do produto e "ean" são os números do código de barras. Senão, null.
Se a foto for só da etiqueta, ou se não houver roupa nela, "pecas" fica [].`;

  const dentro = (v, a, b, padrao) => Number.isFinite(+v) ? Math.max(a, Math.min(b, +v)) : padrao;
  function limpar(p) { // só passa o que está nas listas do app
    if (!p || !TIPO[p.tipo]) return null;
    const t = TIPO[p.tipo], lista = (v, ok, n) => [...new Set(Array.isArray(v) ? v : [])].filter(ok).slice(0, n);
    const cores = lista(p.cores, c => COR[c], 3), estilos = lista(p.estilos, e => ESTILOS.some(x => x.id === e), 3);
    let cx4 = Array.isArray(p.caixa) && p.caixa.length === 4 ? p.caixa.map(v => dentro(v, 0, 1000, 0) / 1000) : [0, 0, 1, 1];
    if (cx4[2] - cx4[0] < .04 || cx4[3] - cx4[1] < .04) cx4 = [0, 0, 1, 1];
    return {
      tipo: p.tipo, nome: String(p.nome || t.nome).slice(0, 40), nomesCor: cores,
      estampa: ESTAMPAS.some(e => e.id === p.estampa) ? p.estampa : 'lisa',
      formal: Math.round(dentro(p.formal, 1, 5, t.formal)), calor: Math.round(dentro(p.calor, 1, 3, t.calor)),
      estilos: estilos.length ? estilos : t.estilos.slice(0, 2), modelagem: MODELAGENS.some(m => m.id === p.modelagem) ? p.modelagem : '', manga: MANGAS.some(m => m.id === p.manga) ? p.manga : '', marca: String(p.marca || '').slice(0, 40), vestida: p.vestida === true, caixa: cx4, giro: [90, 180, 270].includes(+p.giro) ? +p.giro : 0,
    };
  }
  async function reconhecer(sample, foto) {
    const img = await blobDe(reduzir(foto, 1024), 'image/jpeg', .85);
    const r = await sample.json(PEDIDO(), { images: [img] });
    return { pecas: (Array.isArray(r) ? r : r?.pecas || []).map(limpar).filter(Boolean).slice(0, 8), etiqueta: Loja.limparEtiqueta(r?.etiqueta) };
  }

  // ---------- recorte ----------
  let w = null, wMorto = false, seq = 0; const espera = new Map(); let aoAndar = null;
  function mascaraIA(c) {
    if (wMorto) return Promise.resolve(null);
    if (!w) {
      const morre = () => { wMorto = true; for (const f of espera.values()) f(null); espera.clear(); };
      try { w = new Worker('ia/recorte.js'); } catch { wMorto = true; return Promise.resolve(null); }
      w.onerror = e => { e.preventDefault?.(); console.warn('recorte:', e.message); morre(); };
      w.onmessage = ({ data }) => {
        if (data.andamento !== undefined) return aoAndar?.(data.andamento);
        const f = espera.get(data.id); espera.delete(data.id);
        if (data.erro) { console.warn('recorte:', data.erro); f?.(null); morre(); } else f?.(data.mascara);
      };
    }
    const p = tela(320, 320); cx(p).imageSmoothingQuality = 'high'; cx(p).drawImage(c, 0, 0, 320, 320);
    const rgba = cx(p).getImageData(0, 0, 320, 320).data, id = ++seq;
    return new Promise(ok => { espera.set(id, ok); w.postMessage({ id, rgba }, [rgba.buffer]); });
  }
  // Plano B sem o modelo: apaga o que tem a cor da borda da foto e encosta nela.
  function mascaraBorda(c) {
    const N = 320, p = tela(N, N); cx(p).drawImage(c, 0, 0, N, N);
    const d = cx(p).getImageData(0, 0, N, N).data, L = new Array(N * N), m = new Float32Array(N * N).fill(1), pilha = [];
    for (let i = 0; i < N * N; i++) L[i] = Motor.rgbLab(d[i * 4], d[i * 4 + 1], d[i * 4 + 2]);
    const entra = (i, de) => { if (m[i] && Motor.dist(L[i], L[de]) < .035 && Math.min(...ref.map(r => Motor.dist(L[i], r))) < .11) { m[i] = 0; pilha.push(i); } };
    const borda = []; for (let i = 0; i < N; i += 4) borda.push(i, (N - 1) * N + i, i * N, i * N + N - 1);
    const ref = []; for (const i of borda) if (!ref.some(r => Motor.dist(r, L[i]) < .06)) { if (ref.length < 6) ref.push(L[i]); }
    for (const i of borda) if (m[i]) { m[i] = 0; pilha.push(i); }
    while (pilha.length) { const i = pilha.pop(), x = i % N; if (x) entra(i - 1, i); if (x < N - 1) entra(i + 1, i); if (i >= N) entra(i - N, i); if (i < N * (N - 1)) entra(i + N, i); }
    return m;
  }
  // Tira ilhas soltas: fica o maior pedaço e os que têm pelo menos 12% dele (o outro pé do par, por exemplo).
  function semIlhas(m) {
    const N = 320, marca = new Int32Array(N * N), tam = [0]; let k = 0;
    for (let s = 0; s < N * N; s++) {
      if (marca[s] || m[s] < .5) continue;
      const pilha = [s]; marca[s] = ++k; let n = 0;
      while (pilha.length) { const i = pilha.pop(), x = i % N; n++; for (const j of [x ? i - 1 : -1, x < N - 1 ? i + 1 : -1, i - N, i + N]) if (j >= 0 && j < N * N && !marca[j] && m[j] >= .5) { marca[j] = k; pilha.push(j); } }
      tam.push(n);
    }
    const maior = Math.max(...tam); let area = 0;
    const some = new Uint8Array(N * N);
    for (let i = 0; i < N * N; i++) { if (marca[i] && tam[marca[i]] < maior * .12) some[i] = 1; else if (marca[i]) area++; }
    for (let i = 0; i < N * N; i++) if (some[i]) m[i] = 0;
    return area / (N * N);
  }
  // Filtro guiado: faz a borda da máscara (320 px) seguir a borda do tecido na foto maior.
  function caixaMedia(a, W, H, r) {
    const t = new Float32Array(W * H), o = new Float32Array(W * H);
    for (let y = 0; y < H; y++) { let s = 0; for (let x = -r; x < W; x++) { if (x + r < W) s += a[y * W + x + r]; if (x - r - 1 >= 0) s -= a[y * W + x - r - 1]; if (x >= 0) t[y * W + x] = s / (Math.min(W - 1, x + r) - Math.max(0, x - r) + 1); } }
    for (let x = 0; x < W; x++) { let s = 0; for (let y = -r; y < H; y++) { if (y + r < H) s += t[(y + r) * W + x]; if (y - r - 1 >= 0) s -= t[(y - r - 1) * W + x]; if (y >= 0) o[y * W + x] = s / (Math.min(H - 1, y + r) - Math.max(0, y - r) + 1); } }
    return o;
  }
  function guiar(I, p, W, H, r, eps) {
    const mul = (a, b) => { const o = new Float32Array(a.length); for (let i = 0; i < a.length; i++) o[i] = a[i] * b[i]; return o; }, M = a => caixaMedia(a, W, H, r);
    const mI = M(I), mp = M(p), mIp = M(mul(I, p)), mII = M(mul(I, I)), a = new Float32Array(I.length), b = new Float32Array(I.length);
    for (let i = 0; i < I.length; i++) { a[i] = (mIp[i] - mI[i] * mp[i]) / (mII[i] - mI[i] * mI[i] + eps); b[i] = mp[i] - a[i] * mI[i]; }
    const ma = M(a), mb = M(b), o = new Float32Array(I.length);
    for (let i = 0; i < I.length; i++) o[i] = ma[i] * I[i] + mb[i];
    return o;
  }
  // contorno no tamanho da foto: 1 é a peça (ou a pessoa), 0 é o fundo
  async function contorno(c) {
    c = reduzir(c, 960);
    let m = await mascaraIA(c), area = m ? semIlhas(m) : 0;
    if (!m || area < .03) { m = mascaraBorda(c); area = semIlhas(m); if (area > .93) area = 0; }
    if (area < .03) return null;
    const W = c.width, H = c.height, pm = tela(320, 320), im = cx(pm).createImageData(320, 320);
    for (let i = 0; i < m.length; i++) { im.data[i * 4] = Math.max(0, Math.min(1, m[i])) * 255; im.data[i * 4 + 3] = 255; }
    cx(pm).putImageData(im, 0, 0);
    const g = tela(W, H); cx(g).imageSmoothingQuality = 'high'; cx(g).drawImage(pm, 0, 0, W, H);
    const md = cx(g).getImageData(0, 0, W, H).data, src = cx(c).getImageData(0, 0, W, H), d = src.data, I = new Float32Array(W * H), P = new Float32Array(W * H);
    for (let i = 0; i < W * H; i++) { I[i] = (d[i * 4] * .3 + d[i * 4 + 1] * .59 + d[i * 4 + 2] * .11) / 255; P[i] = md[i * 4] / 255; }
    const q = guiar(I, P, W, H, Math.max(3, Math.round(Math.max(W, H) / 110)), 2e-4);
    for (let i = 0; i < W * H; i++) q[i] = P[i] < .04 ? 0 : P[i] > .97 ? 1 : q[i];
    return { c, src, v: q, W, H };
  }
  async function recortar(foto) {
    const k = await contorno(foto); if (!k) return null; const { c, src, v, W, H } = k, d = src.data;
    let x0 = W, y0 = H, x1 = 0, y1 = 0;
    for (let i = 0; i < W * H; i++) {
      let t = Math.max(0, Math.min(1, (v[i] - .42) / .36)); t = t * t * (3 - 2 * t);
      d[i * 4 + 3] = t * 255;
      if (t > .4) { const x = i % W, y = i / W | 0; if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y; }
    }
    if (x1 - x0 < 12 || y1 - y0 < 12) return null;
    cx(c).putImageData(src, 0, 0);
    const o = tela(x1 - x0 + 3, y1 - y0 + 3); cx(o).drawImage(c, 1 - x0, 1 - y0);
    return o;
  }

  // ---------- cores do tecido ----------
  function lerCores(c) {
    const p = reduzir(c, 110), W = p.width, H = p.height, d = cx(p).getImageData(0, 0, W, H).data, conta = {};
    let total = 0;
    for (let i = 0; i < W * H; i++) {
      if (d[i * 4 + 3] < 245) continue;
      const L = Motor.rgbLab(d[i * 4], d[i * 4 + 1], d[i * 4 + 2]), n = Motor.corMaisPerto(L).id, k = conta[n] ||= { n: 0, r: 0, g: 0, b: 0 };
      k.n++; k.r += d[i * 4]; k.g += d[i * 4 + 1]; k.b += d[i * 4 + 2]; total++;
    }
    const hex = k => '#' + [k.r, k.g, k.b].map(v => Math.round(v / k.n).toString(16).padStart(2, '0')).join('');
    const l = Object.entries(conta).map(([id, k]) => ({ id, hex: hex(k), p: k.n / total })).sort((a, b) => b.p - a.p);
    // sombra e brilho do mesmo tecido viram uma cor só
    const s = [];
    for (const x of l) { const a = Motor.lab(x.hex), y = s.find(y => { const b = Motor.lab(y.hex); return Math.hypot((a[0] - b[0]) * .45, a[1] - b[1], a[2] - b[2]) < .06; }); if (y) y.p += x.p; else s.push({ ...x }); }
    return s.sort((a, b) => b.p - a.p);
  }
  // Os nomes vêm do Claude, que desconta a luz; o tom exato vem da foto quando os dois batem.
  function juntarCores(nomes, lidas) {
    if (!nomes?.length) return lidas.filter((c, i) => !i || c.p > .14).slice(0, 3).map(c => ({ ...c, p: +c.p.toFixed(2) }));
    const partes = [[1], [.72, .28], [.6, .25, .15]][nomes.length - 1];
    return nomes.map((id, i) => {
      const ref = Motor.lab(COR[id].hex), perto = lidas.map(c => [Motor.dist(Motor.lab(c.hex), ref), c]).filter(x => x[1].p > .03).sort((a, b) => a[0] - b[0])[0];
      return { id, hex: perto && perto[0] < .1 ? perto[1].hex : COR[id].hex, p: partes[i] };
    });
  }

  function cortarCaixa(foto, [a, b, c, d]) {
    const fx = (c - a) * .05 + .01, fy = (d - b) * .05 + .01;
    const x0 = Math.max(0, a - fx) * foto.width, y0 = Math.max(0, b - fy) * foto.height, x1 = Math.min(1, c + fx) * foto.width, y1 = Math.min(1, d + fy) * foto.height;
    const o = tela(x1 - x0, y1 - y0); cx(o).drawImage(foto, -x0, -y0); return o;
  }
  async function figura(c, recorte) { // imagem final guardada: até 900 px, para a estampa sair nítida no modelo, com fundo transparente quando há recorte
    c = reduzir(c, 900);
    let b = await blobDe(c, 'image/webp', .86);
    if (b.type !== 'image/webp' && !recorte) b = await blobDe(c, 'image/jpeg', .85);
    return { blob: b, url: URL.createObjectURL(b), ar: +(c.width / c.height).toFixed(3) };
  }
  async function prepararPeca(foto, info) {
    const inteira = girar(cortarCaixa(foto, info?.caixa || [0, 0, 1, 1]), info?.giro || 0);
    const corte = await recortar(inteira), lidas = lerCores(corte || inteira);
    return { inteira, corte, modo: corte ? 'recorte' : 'foto', fig: await figura(corte || inteira, !!corte), cores: juntarCores(info?.nomesCor, lidas) };
  }
  window.Escaner = { abrir, reduzir, blobDe, girar, reconhecer, prepararPeca, figura, limpar, juntarCores, lerCores, recortar, contorno, get semIA() { return wMorto; }, set aoAndar(f) { aoAndar = f; } };
}
