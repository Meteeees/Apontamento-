/* A revelação na mão da pessoa: filme, ajustes, quadro e a leitura do fotógrafo. O original nunca muda. */
import { $, el, ic, entrar, voltar, folha, aviso, confirmar, regua, escolha, chave, compartilhar, baixar } from './ui.js';
import { FILMES, FILME } from './filmes.js';
import { CORPOS, CORPO, LENTE } from './objetos.js';
import { PARTES, NOME_PARTE, miudo } from './fotografo.js';
import { tamanho } from './enquadre.js';
import { guardar, apagar, coisa, original } from './banco.js';
import { revelar, provas, arquivo, nomeArquivo, miniatura, emPe, assentar } from './laboratorio.js';
import { emPe as desenharEmPe, acabar } from './captura.js';
import { pref } from './pref.js';
import { fatiar, tamanhoFinal } from './moldura.js';
import { paraJpeg } from './camera.js';

const lim = (v, a, b) => v < a ? a : v > b ? b : v;
/** A mesma foto sem filme nem ajuste, para comparar. */
const crua = f => ({ ...f, filme: 'limpo', forca: 0, aj: {}, man: {}, fx: {}, fundo: 0, vaza: 0, graoX: 0 });

export function abrirFoto(app, f, { depois } = {}) {
  f.man ||= {}; f.razao ||= CORPO[f.corpo]?.razao || 0.75; let aba = 'filmes', pede = false, roda = false, vivo = true, mexeu = false, comparando = false, tG = 0;
  const tela = el('canvas'), grade = el('div.grade', { hidden: true }), area = el('div.foto-area', { role: 'img', 'aria-label': 'Foto revelada. Segure para ver sem filme.' }, tela, grade), painel = el('div.painel', { role: 'tabpanel' }), abas = el('div.abas', { role: 'tablist' });
  const ABAS = [['filmes', 'Filme'], ['ajustes', 'Ajustes'], ['quadro', 'Quadro'], ['nota', 'Nota']]; abas.append(...ABAS.map(([k, n]) => el('button', { role: 'tab', 'aria-selected': String(k === aba), onclick: () => mudarAba(k), 'data-aba': k }, n)));
  const bComp = el('button.botao', { onclick: () => enviar() }, el('span', { html: ic('compartilhar') }), 'Compartilhar'), bSalva = el('button.principal', { onclick: () => trabalhar(bSalva, () => salvarFotos([f])) }, el('span', { html: ic('salvar') }), 'Salvar');
  const raiz = el('section.tela', { 'aria-label': 'Foto' }, el('header.tela-topo', {}, el('button.icone', { 'aria-label': 'Voltar', html: ic('voltar'), onclick: () => voltar() }), el('h1', {}, FILME[f.filme]?.nome || 'Foto'), el('button.icone', { 'aria-label': 'Apagar foto', html: ic('lixo'), onclick: apaga })), area, abas, painel, el('footer.pe-foto', {}, bComp, bSalva));
  document.body.append(raiz); entrar(async () => { vivo = false; ro.disconnect(); clearTimeout(tG); raiz.remove(); if (mexeu) await gravarJa(); depois?.(); app.retomar(); }); const ro = new ResizeObserver(() => desenhar()); ro.observe(area); mudarAba(aba);

  // ---------- desenho: um por vez, sempre o mais novo ----------
  function desenhar() { pede = true; if (!roda) laco(); }
  async function laco() {
    roda = true; while (pede && vivo) {
      pede = false; try {
        const e = emPe(f), r0 = f.q.w * e.w / (f.q.h * e.h), T = tamanhoFinal(CORPO[f.corpo] || CORPO.mirante, 1000, 1000 / r0), r = T.W / T.H, mw = area.clientWidth - 24, mh = area.clientHeight - 24, w = Math.min(mw, mh * r), larg = Math.min(1400, Math.round(w * Math.min(3, devicePixelRatio || 1))) * 1000 / T.W;
        await revelar(comparando ? crua(f) : f, { larg, tela }); tela.style.width = w + 'px'; tela.style.height = w / r + 'px'; if (!grade.hidden) { const a = tela.getBoundingClientRect(), b = area.getBoundingClientRect(), m = (1 - 1000 / T.W) / 2 * a.width, lw = a.width - 2 * m; Object.assign(grade.style, { left: a.left - b.left + m + 'px', top: a.top - b.top + m + 'px', width: lw + 'px', height: lw / r0 + 'px' }); }
      } catch (x) { console.warn('Mirante, revelação:', x); if (vivo) aviso(`Não consegui abrir a foto: ${x.message}.`); }
    } roda = false;
  }
  const muda = () => { mexeu = true; desenhar(); clearTimeout(tG); tG = setTimeout(gravarJa, 1500); };
  async function gravarJa() { mexeu = false; try { f.mini = await miniatura(f); await guardar(f); if (!vivo) app.atualizarRolo(); } catch (e) { console.warn('Mirante, gravar:', e); } }

  function mudarAba(k) { aba = k; for (const b of abas.children) b.setAttribute('aria-selected', String(b.dataset.aba === k)); grade.hidden = k !== 'quadro' || !!f.pronta; painel.replaceChildren(); painel.scrollTop = 0; ({ filmes, ajustes, quadro, nota })[k](); desenhar(); }

  function filmes() {
    const combina = (f.filmes || []).filter(i => FILME[i]), ids = [...new Set([f.filme, ...combina, ...FILMES.map(x => x.id)])], alvo = {}, fita = el('div.fita', { role: 'group', 'aria-label': 'Filmes' }, ids.map(i => { const x = FILME[i], p = alvo[i] = el('span.prova'); return el('button.filme', { 'aria-pressed': String(f.filme === i), 'aria-label': `${x.nome}. ${x.frase}`, onclick: e => { f.filme = i; for (const b of fita.children) b.setAttribute('aria-pressed', 'false'); e.currentTarget.setAttribute('aria-pressed', 'true'); $('h1', raiz).textContent = x.nome; frase.textContent = x.frase; muda(); } }, p, el('b', {}, x.nome.replace(' ' + x.iso, '')), el('small', {}, combina.includes(i) ? 'combina' : x.iso ? 'ISO ' + x.iso : 'natural')); })), frase = el('p.apoio', {}, FILME[f.filme]?.frase || '');
    for (const p of Object.values(alvo)) p.style.aspectRatio = '1'; painel.append(fita, frase, regua('Força do filme', { min: 0, max: 100, valor: Math.round((f.forca ?? 1) * 100), zero: 100, texto: v => v + '%' }, v => { f.forca = v / 100; muda(); })); provas(f, ids, 170, (i, c) => alvo[i]?.replaceChildren(c)).catch(() => {});
  }
  function ajustes() {
    const m = f.man, r = (n, k, op = {}) => regua(n, { valor: Math.round((m[k] || 0) * 100), ...op }, v => { m[k] = v / 100; muda(); }); painel.append(r('Luz', 'luz'), r('Contraste', 'contraste'), r('Cor', 'cor'), r('Calor', 'calor'), r('Tom, do verde ao rosa', 'tom'), r('Sombras', 'sombras'), r('Detalhe', 'clareza'), r('Névoa', 'nevoa', { min: 0 }),
      regua('Grão', { min: 0, max: 200, valor: Math.round((f.graoX ?? 1) * 100), zero: Math.round((f.graoA ?? 1) * 100), texto: v => v + '%' }, v => { f.graoX = v / 100; muda(); }), f.masc ? regua('Fundo desfocado', { min: 0, max: 100, valor: Math.round((f.fundo || 0) * 100), zero: Math.round((f.quanto || 0) * 100) }, v => { f.fundo = v / 100; muda(); }) : '', regua('Luz vazada', { min: 0, max: 100, valor: Math.round((f.vaza || 0) * 100) }, v => { f.vaza = v / 100; muda(); }),
      el('button.botao.cheio', { style: 'margin-top:10px', onclick: e => trabalhar(e.currentTarget, automatico) }, 'Voltar ao automático'));
  }
  /** Foto de uma versão antiga do app é analisada de novo, com o recorte da pessoa e o grão de hoje. O original continua o mesmo. */
  async function automatico() {
    f.man = {}; const antiga = f.graoA == null || f.masc && f.corte == null, o = antiga && !f.pronta && app.olho.modelos.size ? await original(f.id) : null;
    if (o) { const b = await createImageBitmap(o), masc = f.masc; f.masc = null; try { await acabar(f, b, app.olho, { pref: { ...pref, corpo: f.corpo }, op: { fixo: true } }); } finally { b.close(); if (!f.masc && f.corte == null) f.masc = masc; } } // sem o modelo (falta internet), fica o recorte que havia
    f.graoX = f.graoA ?? 1; f.fundo = f.masc && f.quanto ? f.quanto : 0; muda(); if (vivo) mudarAba('ajustes');
  }
  function quadro() {
    if (f.pronta) { painel.append(el('p.apoio', {}, 'Esta é uma montagem de várias fotos: o quadro dela não muda.'), chave('Data no canto', '', f.data, v => { f.data = v; muda(); })); return; }
    const r = f.razao, vira = Math.abs(r - 1) > 0.01; painel.append(el('p.apoio', { style: 'margin-bottom:8px' }, 'Arraste a foto para mudar o recorte. Dois dedos aproximam.'), el('div.linha-botoes', { style: 'margin:0 0 10px' }, el('button.botao', { onclick: e => trabalhar(e.currentTarget, melhor) }, 'Achar o recorte'), vira ? el('button.botao', { onclick: () => recortar(1 / f.razao) }, r > 1 ? 'Pôr em pé' : 'Deitar') : ''));
    const g = escolha('Formato', CORPOS.filter(c => !c.modo || c.modo === 'pano').map(c => [c.id, `${c.nome} ${c.rotulo}`]), f.corpo, id => { const c = CORPO[id]; f.corpo = id; f.data = !!c.data; f.vaza = c.vaza || 0; recortar(f.razao > 1 && c.razao < 1 ? 1 / c.razao : c.razao); }); g.classList.add('rola'); painel.append(g, regua('Endireitar', { min: -100, max: 100, valor: Math.round(-(f.giro || 0) * 10), texto: v => (v / 10).toFixed(1).replace('.', ',') + '°' }, v => { f.giro = -v / 10; assentar(f, livre()); muda(); }), regua('Paredes em pé', { min: -150, max: 150, valor: Math.round((f.queda || 0) * 10), texto: v => (v / 10).toFixed(1).replace('.', ',') + '°' }, v => { f.queda = v / 10; assentar(f, livre()); muda(); }), chave('Data no canto', '', f.data, v => { f.data = v; muda(); })); setTimeout(() => $('[aria-pressed="true"]', g)?.scrollIntoView({ block: 'nearest', inline: 'center' }));
  }
  function nota() {
    const c = f.critica, p = f.partes, L = LENTE[f.lente], hora = new Date(f.quando).toLocaleString('pt-BR', { day: 'numeric', month: 'long', hour: '2-digit', minute: '2-digit' }), e = emPe(f), mm = Math.round((f.uw ? 13 : 27) * (f.escala || 1)), mp = f.ow * f.oh / 1e6, como = { soma: f.n > 1 ? `foto cheia com ${f.n - 1} quadros somados` : '', pilha: `${f.n} cliques somados`, video: 'melhor quadro da sequência', galeria: 'vinda da galeria' }[f.origem];
    painel.append(f.nota == null ? el('p.apoio', {}, 'Sem leitura: esta foto foi revelada antes de o reconhecimento carregar, ou é uma montagem.') : el('div', {}, el('h3', {}, `Nota ${f.nota}${f.cena ? ', ' + f.cena.nome.toLowerCase() : ''}`), c?.bom ? el('p', {}, c.bom + '.') : '', c?.dica ? el('p', {}, el('b', {}, 'Na próxima: '), miudo(c.dica) + '. ', el('span.apoio', {}, c.porque || '')) : '', p ? el('ul.partes', {}, PARTES.filter(k => p[k] != null).map(k => el('li', {}, el('span', {}, NOME_PARTE[k]), el('i', { style: `--v:${Math.round(p[k] * 100)}%` }), el('span', {}, String(Math.round(p[k] * 100)))))) : ''), el('p.apoio', { style: 'margin-top:12px' }, [hora, f.origem === 'galeria' ? '' : `${mm} mm${L && L.id !== 'auto' && !/^\d+$/.test(L.id) ? ', ' + L.nome : ''}`, como, `${Math.round(f.q.w * e.w)} × ${Math.round(f.q.h * e.h)} pixels`, mp > 5 ? `original de ${Math.round(mp)} MP` : ''].filter(Boolean).join(' · ')));
  }

  // ---------- recorte ----------
  /** Recorte atual com o tamanho que a proporção pede, sem o encolhimento do endireitar. */
  function livre() { const e = emPe(f), t = tamanho(e.w / e.h, f.razao, Math.max(1, f.escala || 1)), cx = f.q.x + f.q.w / 2, cy = f.q.y + f.q.h / 2; return { x: lim(cx - t.w / 2, 0, 1 - t.w), y: lim(cy - t.h / 2, 0, 1 - t.h), w: t.w, h: t.h }; }
  function recortar(r) { f.razao = r; const q = livre(); f.giro || f.queda ? assentar(f, q) : f.q = q; muda(); painel.replaceChildren(); quadro(); }
  async function melhor() {
    const o = app.olho; if (!o.modelos.size) { aviso('O reconhecimento ainda está carregando.'); return; } const b = await createImageBitmap(await original(f.id)), m = desenharEmPe(b, f.rot, f.espelho, 640).transferToImageBitmap(); b.close(); const r = await o.foto(m, { pitch: f.sens?.pitch || 0, roll: f.sens?.roll || 0, giro: 0, temSensor: !!f.sens, frontal: f.frontal, tanV: f.tanV, tanH: f.tanH }, { razao: f.razao, escMin: 1, escMax: 3, sol: null });
    f.escala = r.q.escala; const q = { x: r.q.x, y: r.q.y, w: r.q.w, h: r.q.h }; f.giro || f.queda ? assentar(f, q) : f.q = q; Object.assign(f, { nota: r.nota, partes: r.partes, critica: r.critica }); muda();
  }
  const P = new Map(); let ini = null, tSeg = 0; const solta = e => { P.delete(e.pointerId); clearTimeout(tSeg); if (!P.size) { ini = null; if (comparando) { comparando = false; desenhar(); } } };
  area.addEventListener('pointerdown', e => { area.setPointerCapture?.(e.pointerId); P.set(e.pointerId, [e.clientX, e.clientY]); clearTimeout(tSeg); const L = [...P.values()]; ini = { q: { ...f.q }, esc: f.escala || 1, c: [L.reduce((a, p) => a + p[0], 0) / L.length, L.reduce((a, p) => a + p[1], 0) / L.length], d: L.length > 1 ? Math.hypot(L[0][0] - L[1][0], L[0][1] - L[1][1]) : 0 }; if (P.size === 1) tSeg = setTimeout(() => { if (!ini?.andou) { comparando = true; desenhar(); } }, 260); });
  area.addEventListener('pointermove', e => {
    if (!P.has(e.pointerId) || !ini) return; P.set(e.pointerId, [e.clientX, e.clientY]); const L = [...P.values()], c = [L.reduce((a, p) => a + p[0], 0) / L.length, L.reduce((a, p) => a + p[1], 0) / L.length], dx = c[0] - ini.c[0], dy = c[1] - ini.c[1]; if (!ini.andou && Math.hypot(dx, dy) < 8 && L.length < 2) return; ini.andou = true; clearTimeout(tSeg); if (aba !== 'quadro' || f.pronta || comparando) return;
    const b = tela.getBoundingClientRect(), k = L.length > 1 && ini.d ? Math.hypot(L[0][0] - L[1][0], L[0][1] - L[1][1]) / ini.d : 1, ep = emPe(f); f.escala = lim(ini.esc * k, 1, 5); const t = tamanho(ep.w / ep.h, f.razao, f.escala), cx = ini.q.x + ini.q.w / 2 - dx / b.width * ini.q.w, cy = ini.q.y + ini.q.h / 2 - dy / b.height * ini.q.h, q = { x: lim(cx - t.w / 2, 0, 1 - t.w), y: lim(cy - t.h / 2, 0, 1 - t.h), w: t.w, h: t.h }; f.giro || f.queda ? assentar(f, q) : f.q = q; muda();
  }); area.addEventListener('pointerup', solta); area.addEventListener('pointercancel', solta); area.addEventListener('contextmenu', e => e.preventDefault());

  // ---------- sair com a foto ----------
  async function trabalhar(b, faz) { b.disabled = true; try { await faz(); } catch (e) { console.warn('Mirante:', e); aviso(`Não deu certo: ${e.message}. Tente de novo.`); } finally { b.disabled = false; } }
  function enviar() { if (CORPO[f.corpo]?.modo !== 'pano') return trabalhar(bComp, () => compartilharFotos([f])); folha('Compartilhar panorâmica', el('div.opcoes', {}, el('button.botao', { onclick: async () => { await voltar(); trabalhar(bComp, () => compartilharFotos([f], true)); } }, 'Carrossel de 3 telas que se emendam'), el('button.botao', { onclick: async () => { await voltar(); trabalhar(bComp, () => compartilharFotos([f])); } }, 'Uma foto só, larga'))); }
  async function apaga() { if (await confirmar('Apagar esta foto?', 'Ela sai do Mirante e não volta. Se você já salvou no celular, a cópia continua lá.', 'Apagar', true)) { mexeu = false; clearTimeout(tG); await apagar(f.id); await voltar(); app.atualizarRolo(); aviso('Foto apagada'); } }
}

/** Prontas para o Instagram, na medida dele. carrossel divide a panorâmica em três. */
export async function compartilharFotos(L, carrossel) {
  const arqs = []; for (const f of L.slice(0, 10)) { if (carrossel) { const c = await revelar(f, {}); for (const [i, p] of fatiar(c).entries()) arqs.push([await paraJpeg(p, 0.95), nomeArquivo(f, '_' + (i + 1))]); } else arqs.push([await arquivo(f, 'instagram'), nomeArquivo(f)]); }
  const r = await compartilhar(arqs); if (r === 'toque') aviso('Fotos prontas', { acao: ['Enviar', () => compartilhar(arqs)] }); else if (r === 'nao') { for (const [b, n] of arqs) baixar(b, n); aviso('Este navegador não compartilha arquivos. Salvei em Downloads.'); } return r;
}
/** Grava em tamanho cheio: na pasta escolhida nos ajustes ou em Downloads, que aparece na Galeria. */
export async function salvarFotos(L, { quieto } = {}) {
  let pasta = await coisa('pasta').catch(() => null); if (pasta) try { let p = await pasta.queryPermission({ mode: 'readwrite' }); if (p !== 'granted' && !quieto) p = await pasta.requestPermission({ mode: 'readwrite' }); if (p !== 'granted') pasta = null; } catch { pasta = null; }
  let naPasta = 0; for (const f of L) { const b = await arquivo(f), n = nomeArquivo(f); if (pasta) try { const h = await pasta.getFileHandle(n, { create: true }), w = await h.createWritable(); await w.write(b); await w.close(); naPasta++; f.salva = true; await guardar(f); continue; } catch (e) { console.warn('Mirante, pasta:', e); } baixar(b, n); f.salva = true; await guardar(f); if (L.length > 1) await new Promise(o => setTimeout(o, 350)); }
  if (!quieto) aviso(naPasta === L.length ? `Salva${L.length > 1 ? 's' : ''} na pasta ${pasta.name}` : `Salva${L.length > 1 ? 's' : ''} em Downloads. A Galeria mostra no álbum Download.`); return true;
}
