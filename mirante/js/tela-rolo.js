/* O rolo: todas as fotos guardadas no celular, com seleção, importação e espaço ocupado. */
import { $, el, ic, entrar, voltar, confirmar, aviso } from './ui.js';
import { listar, apagar, espaco } from './banco.js';
import { abrirFoto, salvarFotos, compartilharFotos } from './tela-foto.js';

export function abrirRolo(app) {
  let marcadas = null, fotos = [], urls = []; const corpo = el('div.tela-corpo'), titulo = el('h1', {}, 'Rolo'), bSel = el('button.elo', { onclick: () => { marcadas = marcadas ? null : new Set(); desenhar(); } }, 'Selecionar'), barra = el('div.barra-baixo', { hidden: true });
  const raiz = el('section.tela', { 'aria-label': 'Rolo de fotos' }, el('header.tela-topo', {}, el('button.icone', { 'aria-label': 'Voltar para a câmera', html: ic('voltar'), onclick: () => voltar() }), titulo, bSel, el('button.icone', { 'aria-label': 'Revelar fotos da galeria', html: ic('importar'), onclick: () => app.escolherArquivo() })), corpo, barra);
  document.body.append(raiz); entrar(() => { document.removeEventListener('rolo', carregar); urls.forEach(u => URL.revokeObjectURL(u)); raiz.remove(); app.retomar(); }); document.addEventListener('rolo', carregar); carregar();
  async function carregar() { fotos = (await listar()).sort((a, b) => b.id - a.id); desenhar(); }
  function desenhar() {
    const topo = corpo.scrollTop; urls.forEach(u => URL.revokeObjectURL(u)); urls = []; bSel.hidden = !fotos.length; bSel.textContent = marcadas ? 'Cancelar' : 'Selecionar'; titulo.textContent = marcadas ? `${marcadas.size} escolhida${marcadas.size === 1 ? '' : 's'}` : 'Rolo';
    if (!fotos.length) { corpo.replaceChildren(el('div.vazio', {}, el('h3', {}, 'Nenhuma foto ainda'), el('p.apoio', {}, 'O que você fotografar aparece aqui. Também dá para revelar fotos que já estão na galeria.'), el('button.principal', { onclick: () => app.escolherArquivo() }, 'Revelar fotos da galeria'))); barra.hidden = true; return; }
    const dias = new Map(); for (const f of fotos) { const d = new Date(f.quando).toDateString(); if (!dias.has(d)) dias.set(d, []); dias.get(d).push(f); } const hoje = new Date().toDateString(), ontem = new Date(Date.now() - 864e5).toDateString();
    corpo.replaceChildren(...[...dias].flatMap(([d, l]) => [el('h2.dia', {}, d === hoje ? 'Hoje' : d === ontem ? 'Ontem' : new Date(d).toLocaleDateString('pt-BR', { day: 'numeric', month: 'long', year: new Date(d).getFullYear() === new Date().getFullYear() ? undefined : 'numeric' })), el('div.grade-fotos', {}, l.map(botao))]), rodape()); corpo.scrollTop = topo; barraBaixo();
  }
  function botao(f) {
    const u = f.mini ? URL.createObjectURL(f.mini) : null; if (u) urls.push(u); const h = new Date(f.quando).toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' }); let t = 0, longo = false;
    const b = el('button', { 'aria-label': `Foto das ${h}${f.nota != null ? ', nota ' + f.nota : ''}`, 'aria-pressed': marcadas ? String(marcadas.has(f.id)) : null, oncontextmenu: e => e.preventDefault(), onpointerdown: () => { longo = false; t = setTimeout(() => { longo = true; marcadas ||= new Set(); marcadas.add(f.id); navigator.vibrate?.(15); desenhar(); }, 480); }, onpointerup: () => clearTimeout(t), onpointercancel: () => clearTimeout(t), onpointerleave: () => clearTimeout(t), onclick: () => { if (longo) return; if (marcadas) { marcadas.has(f.id) ? marcadas.delete(f.id) : marcadas.add(f.id); b.setAttribute('aria-pressed', String(marcadas.has(f.id))); $('.marca', b).innerHTML = marcadas.has(f.id) ? ic('certo', 18) : ''; titulo.textContent = `${marcadas.size} escolhida${marcadas.size === 1 ? '' : 's'}`; barraBaixo(); } else abrirFoto(app, f, { depois: carregar }); } }, u ? el('img', { src: u, alt: '', loading: 'lazy' }) : el('span', { html: ic('filme') }), marcadas ? el('span.marca', { html: marcadas.has(f.id) ? ic('certo', 18) : '' }) : ''); return b;
  }
  function rodape() { const p = el('p.apoio', { style: 'margin-top:18px' }, ''); espaco().then(e => { p.textContent = `As fotos ficam só neste celular${e.usado > 5e6 ? `, ocupando ${(e.usado / 1e6).toLocaleString('pt-BR', { maximumFractionDigits: 0 })} MB com o app` : ''}. Se você limpar os dados do Chrome, elas somem: salve as que quer guardar.`; }); return p; }
  function barraBaixo() {
    barra.hidden = !marcadas; if (!marcadas) return; const n = marcadas.size, l = () => fotos.filter(f => marcadas.has(f.id)), fim = () => { marcadas = null; desenhar(); };
    barra.replaceChildren(el('button.botao', { disabled: !n, onclick: async () => { await compartilharFotos(l()); fim(); } }, 'Compartilhar'), el('button.botao', { disabled: !n, onclick: async () => { await salvarFotos(l()); fim(); } }, 'Salvar'), el('button.botao.perigo', { disabled: !n, onclick: async () => { const q = l(); if (await confirmar(q.length > 1 ? `Apagar ${q.length} fotos?` : 'Apagar esta foto?', 'Elas saem do Mirante e não voltam. As que você já salvou no celular continuam lá.', 'Apagar', true)) { await apagar(q.map(f => f.id)); marcadas = null; await carregar(); aviso(q.length > 1 ? 'Fotos apagadas' : 'Foto apagada'); } } }, 'Apagar'));
  }
}
