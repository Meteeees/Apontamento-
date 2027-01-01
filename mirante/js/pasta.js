/* Foto de 50 MP. A Samsung só abre os 50 megapixels na câmera dela: nenhum outro app recebe esse arquivo na hora do clique.
   O caminho é fotografar lá e buscar a foto pronta. Com a pasta da câmera ligada, o Mirante acha sozinho as que ela gravou. */
import { pref, gravar } from './pref.js';
import { coisa } from './banco.js';

const FOTO = /^\d{8}_\d{6}.*\.(jpe?g|png|webp|hei[cf])$/i, MAX = 20;
/** Nome em ordem de tempo: data e hora, depois as do mesmo segundo ("(0)", "_001"). */
export const chaveFoto = n => FOTO.test(n) ? n.slice(0, 15) + String(n.length).padStart(3, '0') + n : null;
export const temPasta = () => 'showDirectoryPicker' in window;
export const pastaLigada = async () => temPasta() ? await coisa('camera').catch(() => null) || null : null;
/** A pessoa saiu daqui há pouco para fotografar na câmera do celular? */
export const foiLa = () => Date.now() - (pref.fora || 0) < 18e5;
/** 'sem' (nenhuma pasta ligada), 'granted', 'prompt' (o Chrome pede um toque de novo) ou 'denied'. */
export async function estadoPasta() { const h = await pastaLigada(); if (!h) return 'sem'; try { return await h.queryPermission({ mode: 'read' }); } catch { return 'sem'; } }

async function listar(h, depois = '') { const l = []; for await (const [n, a] of h.entries()) { const c = a.kind === 'file' && chaveFoto(n); if (c && c > depois) l.push([c, a]); } return l.sort((a, b) => a[0] < b[0] ? -1 : 1); }
/** Fotos mais novas que a última que entrou, da mais antiga para a mais nova. Devolve {arqs, ultima}, ou null sem permissão. toque: veio de um toque, então pode pedir. */
export async function fotosNovas({ toque = false } = {}) {
  const h = await pastaLigada(); if (!h) return null; let p = await h.queryPermission({ mode: 'read' }); if (p !== 'granted' && toque) p = await h.requestPermission({ mode: 'read' }); if (p !== 'granted') return null;
  const l = (await listar(h, pref.ultima || '')).slice(-MAX), arqs = []; for (const [, a] of l) try { const f = await a.getFile(); if (f.size) arqs.push(f); } catch (e) { console.warn('Mirante, pasta da câmera:', e); } return { arqs, ultima: l.at(-1)?.[0] || '' };
}
export const desligarPasta = () => coisa('camera', null);
/** Liga a pasta. Só olha dali para a frente; a mais nova entra junto se acabou de ser tirada. */
export async function ligarPasta() {
  const h = await window.showDirectoryPicker({ id: 'camera', mode: 'read', startIn: 'pictures' }), l = await listar(h); if (!l.length) return { vazia: h.name };
  await coisa('camera', h); gravar({ ultima: l.at(-1)[0] }); const f = await l.at(-1)[1].getFile().catch(() => null); return { nome: h.name, agora: f && Date.now() - f.lastModified < 6e5 ? [f] : [] };
}
