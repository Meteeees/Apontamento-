/* Preferências: poucas e pequenas, lidas na hora de abrir. */
const CHAVE = 'mr:prefs';
const PADRAO = { corpo: 'mirante', lente: 'auto', filme: 'auto', flash: 'auto', grade: false, nivel: true, som: true, vibra: true, relogio: 0, dispara: false, enquadra: true, espelho: true, salva: false, visto: false, lugar: null, fora: 0, ultima: '', vista: '' };
let lido = {}; try { lido = JSON.parse(localStorage.getItem(CHAVE) || '{}') || {}; } catch { /* começa do padrão */ }
export const pref = { ...PADRAO, ...lido, ev: 0 };
export function gravar(m = {}) { Object.assign(pref, m); const { ev, ...g } = pref; try { localStorage.setItem(CHAVE, JSON.stringify(g)); } catch { /* sem espaço: vale só até fechar */ } return pref; }
export const vibra = p => { if (pref.vibra) navigator.vibrate?.(p); };
