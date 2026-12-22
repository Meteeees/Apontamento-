/*
 * Endereço do serviço da pasta servidor/. Vazio: o app funciona inteiro no aparelho, sem sincronia e sem aviso na hora com ele fechado.
 * Ao preencher, colocar o mesmo endereço no connect-src do index.html.
 */
export const SERVIDOR = '';
/** Pedido simples (sem pré-voo do navegador): GET sem corpo ou POST com JSON em texto. */
export const falar = (rota, corpo, op = {}) => fetch(SERVIDOR + rota, corpo ? { method: 'POST', headers: { 'content-type': 'text/plain' }, body: typeof corpo === 'string' ? corpo : JSON.stringify(corpo), ...op } : { cache: 'no-store', ...op });
