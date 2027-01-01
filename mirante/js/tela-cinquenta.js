/* A folha que explica a foto de 50 MP e liga a pasta da câmera do celular. */
import { el, folha, voltar, aviso } from './ui.js';
import { gravar } from './pref.js';
import { temPasta, pastaLigada, ligarPasta, desligarPasta } from './pasta.js';

export function abrirCinquenta(app) {
  const area = el('div'), sair = async f => { await voltar(); f(); }, saiu = () => { if (document.hidden) gravar({ fora: Date.now() }); };
  const passo = (a, b) => el('li', {}, el('b', {}, a), b ? el('small', {}, b) : '');
  folha('Foto de 50 MP', [el('p', {}, 'Os 50 megapixels só abrem na câmera da Samsung. Fotografe lá: o Mirante pega a foto, acha o melhor quadro e revela inteira.'),
    el('ol.passos', {}, passo('Abra a câmera da Samsung', 'Dois toques no botão lateral costumam abrir.'), passo('Toque em 12M e escolha 50M', 'Fica no alto da tela, no modo Foto.'), passo('Fotografe e volte para cá')), area,
    el('div.linha-botoes', {}, el('button.botao', { onclick: () => sair(() => app.escolherArquivo({ cheia: true })) }, 'Usar a galeria'), el('button.botao', { onclick: () => sair(app.samsung) }, 'Abrir a câmera')),
    el('p.apoio', { style: 'margin-top:14px' }, 'De dia, 50M guarda mais detalhe e aguenta recorte. À noite, deixe em 12M: cada ponto soma a luz de quatro.')], { alta: true, aoFechar: () => document.removeEventListener('visibilitychange', saiu) });
  document.addEventListener('visibilitychange', saiu); mostrar();
  async function mostrar() {
    const h = await pastaLigada(); if (!temPasta()) { area.replaceChildren(); return; }
    area.replaceChildren(...(h ? [el('p', {}, el('b', {}, `Pasta ${h.name} ligada. `), 'Quando você voltar, as fotos novas entram sozinhas.'), el('div.linha-botoes', {}, el('button.principal', { onclick: () => app.daCamera({ toque: true, avisa: true }) }, 'Buscar as novas'), el('button.botao', { onclick: async () => { await desligarPasta(); mostrar(); } }, 'Desligar pasta'))]
      : [el('button.principal.cheio', { onclick: ligar }, 'Ligar a pasta da câmera'), el('p.apoio', { style: 'margin-top:8px' }, 'Só na primeira vez. No seletor, abra o menu, toque no nome do celular, em DCIM e em Camera. Depois, em Usar esta pasta.')]));
  }
  async function ligar() {
    try { const r = await ligarPasta(); if (r.vazia) { aviso(`Não achei fotos da câmera em ${r.vazia}. Escolha DCIM e depois Camera.`, { ms: 6000 }); return; } if (r.agora.length) { sair(() => app.importar(r.agora, { cheia: true })); return; } aviso('Pasta ligada'); mostrar(); }
    catch (e) { if (e.name !== 'AbortError') { console.warn('Mirante, pasta da câmera:', e); aviso('O Android não liberou essa pasta. Toque em Usar a galeria.'); } }
  }
}
