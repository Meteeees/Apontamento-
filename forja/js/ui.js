/* Peças de interface do Forja: ícones, folhas (bottom sheets), avisos, gráficos e o mapa muscular. */
import { fmtN } from './calc.js';

export const $ = (s, r = document) => r.querySelector(s);
export const $$ = (s, r = document) => [...r.querySelectorAll(s)];
export const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

const I = {
  hoje: '<path d="M3.5 11 12 4l8.5 7"/><path d="M5.5 9.5V20h13V9.5"/><path d="M10 20v-5h4v5"/>',
  treino: '<path d="M6.5 6v12M17.5 6v12M3.5 9v6M20.5 9v6M6.5 12h11"/>',
  ia: '<path d="M4 8V5.5A1.5 1.5 0 0 1 5.5 4H8M16 4h2.5A1.5 1.5 0 0 1 20 5.5V8M20 16v2.5a1.5 1.5 0 0 1-1.5 1.5H16M8 20H5.5A1.5 1.5 0 0 1 4 18.5V16"/><circle cx="12" cy="8.2" r="1.7"/><path d="M12 10v4.2M8.8 12.2 12 11l3.2 1.2M9.8 17.6l2.2-3.4 2.2 3.4"/>',
  dieta: '<path d="M12 7.5c-1.8-1.7-6.5-1.6-6.5 3.2 0 4.4 3.2 9.3 6.5 9.3s6.5-4.9 6.5-9.3c0-4.8-4.7-4.9-6.5-3.2z"/><path d="M12 7.5c0-2 .8-3.3 2.8-4.3"/>',
  progresso: '<path d="M4 4v16h16"/><path d="m7.5 15 3.8-4.2 3 2.7L19 8"/>',
  ajustes: '<path d="M4 6.5h9M17 6.5h3M4 12h3M11 12h9M4 17.5h11M19 17.5h1"/><circle cx="15" cy="6.5" r="2"/><circle cx="9" cy="12" r="2"/><circle cx="17" cy="17.5" r="2"/>',
  mais: '<path d="M12 5v14M5 12h14"/>',
  mic: '<rect x="9" y="3" width="6" height="11.5" rx="3"/><path d="M5.5 11.5a6.5 6.5 0 0 0 13 0M12 18v3"/>',
  menos: '<path d="M5 12h14"/>',
  check: '<path d="m5 12.5 4.5 4.5L19 7.5"/>',
  x: '<path d="M6 6l12 12M18 6 6 18"/>',
  voltar: '<path d="M15 5l-7 7 7 7"/>',
  seta: '<path d="m9 5 7 7-7 7"/>',
  tempo: '<circle cx="12" cy="13" r="7.5"/><path d="M12 9.5V13l2.4 2.4M9.5 2.8h5"/>',
  fogo: '<path d="M12 3c1 3.6 5.2 5.6 5.2 10.2a5.2 5.2 0 0 1-10.4 0c0-2.6 1.4-4.2 2.6-5.2.3 1.7 1 2.7 2 3.1 0-3 .1-5.6.6-8.1z"/>',
  agua: '<path d="M12 3.5c3 4 6 7.2 6 10.6a6 6 0 0 1-12 0c0-3.4 3-6.6 6-10.6z"/>',
  balanca: '<rect x="3.5" y="4" width="17" height="16" rx="3.5"/><path d="M8.3 9.5a4.4 4.4 0 0 1 7.4 0M12 9.8l1.6-2"/>',
  trofeu: '<path d="M8 4h8v5.5a4 4 0 0 1-8 0z"/><path d="M8 6H5.2a3 3 0 0 0 3.2 4.2M16 6h2.8a3 3 0 0 1-3.2 4.2M12 13.5v3.5M8.5 20h7M10 17h4"/>',
  trocar: '<path d="M4.5 10a7.8 7.8 0 0 1 13.4-3.4L20 9"/><path d="M20 4.5V9h-4.5"/><path d="M19.5 14a7.8 7.8 0 0 1-13.4 3.4L4 15"/><path d="M4 19.5V15h4.5"/>',
  pontos: '<circle cx="5.5" cy="12" r=".9"/><circle cx="12" cy="12" r=".9"/><circle cx="18.5" cy="12" r=".9"/>',
  play: '<path d="M7.5 5.2v13.6L18.5 12z"/>',
  pare: '<rect x="6.5" y="6.5" width="11" height="11" rx="2"/>',
  som: '<path d="M4 9.5h3.5L12 5.5v13l-4.5-4H4z"/><path d="M15.5 9a4.2 4.2 0 0 1 0 6M18 6.5a7.8 7.8 0 0 1 0 11"/>',
  mudo: '<path d="M4 9.5h3.5L12 5.5v13l-4.5-4H4z"/><path d="m16 9.5 5 5M21 9.5l-5 5"/>',
  camera: '<path d="M4 8h3l2-3h6l2 3h3v11H4z"/><circle cx="12" cy="13" r="3.5"/>',
  video: '<rect x="3" y="6" width="12.5" height="12" rx="2"/><path d="m15.5 10.5 5-3v9l-5-3"/>',
  gravar: '<circle cx="12" cy="12" r="8"/><circle cx="12" cy="12" r="3.2"/>',
  lixo: '<path d="M4.5 7h15M10 11v6M14 11v6M6.5 7l1 13h9l1-13M9.5 7V4.5h5V7"/>',
  estrela: '<path d="m12 3.5 2.6 5.3 5.9.9-4.3 4.1 1 5.8L12 16.9l-5.2 2.7 1-5.8-4.3-4.1 5.9-.9z"/>',
  info: '<circle cx="12" cy="12" r="8.5"/><path d="M12 11v5.5M12 7.8v.4"/>',
  lapis: '<path d="m4.5 19.5 4-1 10.5-10.5-3-3L5.5 15.5z"/><path d="m14 7 3 3"/>',
  busca: '<circle cx="11" cy="11" r="6.3"/><path d="m20 20-4.3-4.3"/>',
  copiar: '<rect x="8.5" y="8.5" width="11.5" height="11.5" rx="2"/><path d="M15.5 8.5V5.5a1.5 1.5 0 0 0-1.5-1.5H5.5A1.5 1.5 0 0 0 4 5.5V14a1.5 1.5 0 0 0 1.5 1.5h3"/>',
  baixar: '<path d="M12 4v11.5M7 10.5l5 5 5-5"/><path d="M5 20h14"/>',
  subir: '<path d="M12 16V4.5M7 9.5l5-5 5 5"/><path d="M5 20h14"/>',
  raio: '<path d="M13.5 2.5 5 14h6.5l-1 7.5L19 10h-6.5z"/>',
  livro: '<path d="M5 4.5A1.5 1.5 0 0 1 6.5 3H19v15H6.5A1.5 1.5 0 0 0 5 19.5z"/><path d="M5 19.5A1.5 1.5 0 0 0 6.5 21H19v-3M9 7.5h6"/>',
  ar: '<path d="M3 8.5h10a3 3 0 1 0-3-3M3 12.5h15a3 3 0 1 1-3 3M3 16.5h6"/>',
  alerta: '<path d="M12 4 21 19.5H3z"/><path d="M12 10v4.5M12 17v.3"/>',
  ok: '<circle cx="12" cy="12" r="8.5"/><path d="m8.3 12.3 2.6 2.6 5-5.2"/>',
  calendario: '<rect x="4" y="5" width="16" height="15" rx="2.5"/><path d="M4 10h16M9 3v4M15 3v4"/>',
  anilha: '<circle cx="12" cy="12" r="8.5"/><circle cx="12" cy="12" r="2.2"/>',
  corpo: '<circle cx="12" cy="5" r="2"/><path d="M12 8v6.5M6.5 10.3 12 11l5.5-.7M9 21l3-6.5 3 6.5"/>',
  girar: '<path d="M4 8h3l2-3h6l2 3h3v11H4z"/><path d="M9.3 13.6a2.8 2.8 0 0 1 5-1.7M14.7 12.4a2.8 2.8 0 0 1-5 1.7"/>',
  lista: '<path d="M9 6.5h11M9 12h11M9 17.5h11M4.5 6.5h.5M4.5 12h.5M4.5 17.5h.5"/>',
  garfo: '<path d="M7 3.5v6.5a2 2 0 0 0 2 2h0a2 2 0 0 0 2-2V3.5M9 12v8.5M17 20.5V3.5c-2.2 1.7-3 4.4-3 7.5 0 1.4.9 2.5 2.5 2.5h.5"/>',
  sol: '<circle cx="12" cy="12" r="4"/><path d="M12 2.5v2M12 19.5v2M2.5 12h2M19.5 12h2M5.3 5.3l1.4 1.4M17.3 17.3l1.4 1.4M5.3 18.7l1.4-1.4M17.3 6.7l1.4-1.4"/>',
  lua: '<path d="M19.5 14.5A8 8 0 0 1 9.5 4.5a8 8 0 1 0 10 10z"/>',
  regua: '<path d="m3.5 16.5 13-13 4 4-13 13z"/><path d="m7.5 12.5 2 2M10.5 9.5l1.5 1.5M13.5 6.5l2 2"/>',
  pausa: '<path d="M8.5 5.5v13M15.5 5.5v13"/>',
  // rotina
  habitos: '<path d="M4 6.5 5.8 8.3 9 5M4 13l1.8 1.8L9 11.5M4 19.5l1.8 1.8L9 18"/><path d="M12.5 7H20M12.5 13.5H20M12.5 20H20"/>',
  semana: '<rect x="3.5" y="4.5" width="17" height="15.5" rx="2.5"/><path d="M3.5 9h17"/><path d="M7.5 12v5M12 12v2.5M16.5 13.5V17"/>',
  foco: '<circle cx="12" cy="12" r="8.5"/><circle cx="12" cy="12" r="4.6"/><circle cx="12" cy="12" r=".9"/>',
  cama: '<path d="M3.5 18.5v-12M3.5 15h17M20.5 18.5v-5a3 3 0 0 0-3-3h-7V15"/><circle cx="7" cy="11.4" r="1.7"/>',
  alarme: '<circle cx="12" cy="13" r="6.8"/><path d="M12 9.5V13l2.4 1.6M3.8 6.6 7 3.9M20.2 6.6 17 3.9M7.2 18.4 5.6 20.4M16.8 18.4l1.6 2"/>',
  mala: '<rect x="3.5" y="8" width="17" height="11.5" rx="2.2"/><path d="M9 8V6.3A1.8 1.8 0 0 1 10.8 4.5h2.4A1.8 1.8 0 0 1 15 6.3V8M3.5 13h17M12 12v2"/>',
  capelo: '<path d="M2.5 9.6 12 5l9.5 4.6L12 14.2z"/><path d="M6.5 11.6v4.6c1.5 1.5 3.3 2.2 5.5 2.2s4-.7 5.5-2.2v-4.6M21.5 9.6v5"/>',
  redacao: '<path d="M6 3.5h8.5L19 8v12.5H6z"/><path d="M14.2 3.7v4.6H19M9 12.3h7M9 16h5"/>',
  sinc: '<path d="M5 10.5a7.2 7.2 0 0 1 12.6-3.2L20 9.5"/><path d="M20 4.8v4.7h-4.7"/><path d="M19 13.5a7.2 7.2 0 0 1-12.6 3.2L4 14.5"/><path d="M4 19.2v-4.7h4.7"/>',
  tablet: '<rect x="4.6" y="2.8" width="14.8" height="18.4" rx="2"/><path d="M10.8 18.3h2.4"/>',
  celular: '<rect x="7" y="2.8" width="10" height="18.4" rx="2.3"/><path d="M10.8 18.2h2.4"/>',
  semcelular: '<path d="M7 7.6v11.3a2.3 2.3 0 0 0 2.3 2.3h5.4a2.3 2.3 0 0 0 2.2-1.7M8.2 3.1a2.3 2.3 0 0 1 1.1-.3h5.4A2.3 2.3 0 0 1 17 5.1v8.6M3.8 4.2l16.4 16"/>',
  camiseta: '<path d="M8.6 4 3.8 6.6l1.9 4L8 9.8V20h8V9.8l2.3.8 1.9-4L15.4 4a3.5 3.5 0 0 1-6.8 0z"/>',
  quimono: '<path d="M8 3.5 4 6v7h3.5M16 3.5 20 6v7h-3.5"/><path d="M8 3.5l4 8 4-8M7.5 8.5v12h9v-12M7.5 14.5h9M12 14.5l-1.6 3.5M12 14.5l1.6 3.5"/>',
  calculadora: '<rect x="5" y="3.5" width="14" height="17" rx="2.2"/><path d="M8.2 7.7h7.6M8.6 12h.1M12 12h.1M15.4 12h.1M8.6 16.2h.1M12 16.2h.1M15.4 16.2h.1"/>',
  letras: '<path d="M3.2 18 8 6l4.8 12M5 14h6"/><circle cx="17.2" cy="14.9" r="3"/><path d="M20.2 11.6V18"/>',
  monitor: '<rect x="3" y="4.5" width="18" height="12" rx="2.2"/><path d="M9 20h6M12 16.5V20"/>',
  justica: '<path d="M12 4v16M8 20h8M5 7.2h14"/><path d="m5 7.2-2.6 6a2.8 2.8 0 0 0 5.2 0zM19 7.2l-2.6 6a2.8 2.8 0 0 0 5.2 0z"/>',
  cafe: '<path d="M5 9h12v5.5a4.5 4.5 0 0 1-4.5 4.5h-3A4.5 4.5 0 0 1 5 14.5z"/><path d="M17 10.5h1.1a2.4 2.4 0 0 1 0 4.8H17M8.8 3.4v2.2M13.2 3.4v2.2"/>',
  bandeira: '<path d="M5.5 21V4h12l-2.4 4.2 2.4 4.3h-12"/>',
  adiar: '<path d="M4 12h12M11.5 7l5 5-5 5M20 5v14"/>',
  tesoura: '<circle cx="6.3" cy="7" r="2.5"/><circle cx="6.3" cy="17" r="2.5"/><path d="M8.5 8.4 20 17M8.5 15.6 20 7"/>',
  sino: '<path d="M6.5 10a5.5 5.5 0 0 1 11 0c0 5 2 6.5 2 6.5h-15s2-1.5 2-6.5z"/><path d="M10 19.5a2.2 2.2 0 0 0 4 0"/>',
  musica: '<circle cx="7" cy="17.5" r="2.5"/><circle cx="17" cy="15.5" r="2.5"/><path d="M9.5 17.5v-11l10-2v11"/>',
  coracao: '<path d="M12 20S3.8 15.2 3.8 9.3A4.4 4.4 0 0 1 12 7.2a4.4 4.4 0 0 1 8.2 2.1C20.2 15.2 12 20 12 20z"/>',
  planta: '<path d="M4 20c0-7 5-13 16-14 0 9-4.5 14-11 14-2 0-3.3-.7-4-2"/><path d="M4 20c2.5-5 6-8 10-9.5"/>',
  aviao: '<path d="M10.6 13.4 3.5 11l17-7-7 17z"/><path d="M10.6 13.4 20.5 4"/>',
  casa: '<path d="M3.5 11 12 4l8.5 7"/><path d="M5.5 9.5V20h13V9.5"/><path d="M10 20v-5h4v5"/>',
  // finanças
  carteira: '<path d="M17.5 8V5.5H6A2.5 2.5 0 0 0 3.5 8v9.5A2.5 2.5 0 0 0 6 20h12a2.5 2.5 0 0 0 2.5-2.5v-7A2.5 2.5 0 0 0 18 8H6"/><path d="M20.5 12h-4a2 2 0 0 0 0 4h4"/>',
  resumo: '<path d="M12 3.5a8.5 8.5 0 1 0 8.5 8.5H12z"/><path d="M15.5 3.9a8.5 8.5 0 0 1 4.7 4.6h-4.7z"/>',
  extrato: '<path d="M6 3.5h12v17l-2-1.5-2 1.5-2-1.5-2 1.5-2-1.5-2 1.5z"/><path d="M9 8.5h6M9 12.5h6"/>',
  planejar: '<path d="M4 18.5h16"/><path d="M4 15 9 9.5l3.5 3L19.5 5"/><path d="M15 5h4.5v4.5"/>',
  analise: '<path d="M5 20v-8M12 20V4.5M19 20v-5.5"/>',
  cartao: '<rect x="3" y="5.5" width="18" height="13" rx="2.5"/><path d="M3 10h18M6.5 14.8h4"/>',
  banco: '<path d="M3.5 9.5 12 4l8.5 5.5zM5.5 9.5V17M10 9.5V17M14 9.5V17M18.5 9.5V17M3.5 20h17M4.5 17h15"/>',
  cofre: '<rect x="3.5" y="4.5" width="17" height="14" rx="2.3"/><circle cx="12" cy="11.5" r="3.2"/><path d="M12 8.3V7M12 16v-1.3M15.2 11.5h1.3M6.8 18.5v1.8M17.2 18.5v1.8"/>',
  cedula: '<rect x="2.8" y="6.5" width="18.4" height="11" rx="1.9"/><circle cx="12" cy="12" r="2.6"/><path d="M6 9.6v.1M18 14.3v.1"/>',
  carrinho: '<path d="M2.8 4.5h2.3l2.1 10a1.7 1.7 0 0 0 1.7 1.4h7.7a1.7 1.7 0 0 0 1.7-1.3L20 8H6"/><circle cx="9.6" cy="19.5" r="1.2"/><circle cx="16.4" cy="19.5" r="1.2"/>',
  onibus: '<rect x="4.5" y="4" width="15" height="13" rx="2.3"/><path d="M4.5 11h15M12 4v7M7.5 17v2.5M16.5 17v2.5M7.9 14h.1M16 14h.1"/>',
  carro: '<path d="M4 16.5v-4l1.9-4.9A2 2 0 0 1 7.8 6.3h8.4a2 2 0 0 1 1.9 1.3l1.9 4.9v4z"/><path d="M4 12.5h16M6 16.5v2M18 16.5v2M7.4 14.5h.1M16.5 14.5h.1"/>',
  wifi: '<path d="M3 9.7a13.5 13.5 0 0 1 18 0M6 13.2a9 9 0 0 1 12 0M9 16.5a4.6 4.6 0 0 1 6 0M12 19.6v.1"/>',
  jogo: '<path d="M7.5 7.5h9a4.5 4.5 0 0 1 4.4 5.4l-.7 3.4a2.2 2.2 0 0 1-4 .8L15 15H9l-1.2 2.1a2.2 2.2 0 0 1-4-.8l-.7-3.4a4.5 4.5 0 0 1 4.4-5.4z"/><path d="M8.5 10v3M7 11.5h3M15.6 11.5h.1"/>',
  sacola: '<path d="M5.5 8h13l1 12h-15z"/><path d="M8.8 10.5V7a3.2 3.2 0 0 1 6.4 0v3.5"/>',
  presente: '<rect x="4" y="9" width="16" height="11" rx="1.6"/><path d="M4 13.2h16M12 9v11M12 9C10.5 5 6 5 6.5 7.7 6.8 9 9.5 9 12 9zM12 9c1.5-4 6-4 5.5-1.3C17.2 9 14.5 9 12 9z"/>',
  pata: '<circle cx="6.8" cy="10.8" r="1.6"/><circle cx="10" cy="7" r="1.6"/><circle cx="14" cy="7" r="1.6"/><circle cx="17.2" cy="10.8" r="1.6"/><path d="M12 12.2c-2.6 0-4.7 2.6-4.7 4.8 0 1.6 1.3 2.5 2.7 2.2 1.3-.3 2.7-.3 4 0 1.4.3 2.7-.6 2.7-2.2 0-2.2-2.1-4.8-4.7-4.8z"/>',
  tablet: '<rect x="5" y="3" width="14" height="18" rx="2.3"/><path d="M10.8 18h2.4"/>',
  chave: '<circle cx="8" cy="15.5" r="3.9"/><path d="m10.8 12.7 8.7-8.7M16.3 7.2l2.5 2.5M13.5 10l1.9 1.9"/>',
  luz: '<path d="M9 17.5h6M10 20.5h4"/><path d="M8.8 14.8a6 6 0 1 1 6.4 0c-.7.5-1 1.2-1 2.7h-4.4c0-1.5-.3-2.2-1-2.7z"/>',
  olho: '<path d="M2.8 12S6.2 5.8 12 5.8 21.2 12 21.2 12 17.8 18.2 12 18.2 2.8 12 2.8 12z"/><circle cx="12" cy="12" r="2.8"/>',
  semolho: '<path d="M5.2 8.2C3.6 9.9 2.8 12 2.8 12S6.2 18.2 12 18.2c1.5 0 2.8-.4 4-1M9 6.3a8.7 8.7 0 0 1 3-.5c5.8 0 9.2 6.2 9.2 6.2a16 16 0 0 1-2.3 3.1M10 10a2.8 2.8 0 0 0 4 4M4 4l16 16"/>',
  filtro: '<path d="M4 6.5h16M7 12h10M10 17.5h4"/>',
  transferir: '<path d="M4 9h15M15 5l4 4-4 4M20 15.5H5M9 11.5l-4 4 4 4"/>',
  compartilhar: '<circle cx="6" cy="12" r="2.5"/><circle cx="17.5" cy="5.8" r="2.5"/><circle cx="17.5" cy="18.2" r="2.5"/><path d="m8.2 10.8 7-3.8M8.2 13.2l7 3.8"/>',
  cadeado: '<rect x="5" y="10.5" width="14" height="9.5" rx="2.2"/><path d="M8 10.5V8a4 4 0 0 1 8 0v2.5"/>',
  sobe: '<path d="M12 19V6M6.5 11 12 5.5l5.5 5.5"/>',
  desce: '<path d="M12 5v13M6.5 13l5.5 5.5 5.5-5.5"/>'
};
export const ICONES = I;
export const ico = (n, cls = '') => `<svg class="i ${cls}" viewBox="0 0 24 24" aria-hidden="true">${I[n] || ''}</svg>`;

// ---------- formatos ----------
export const fmtKg = v => fmtN(v, 2);
const SEM = ['dom', 'seg', 'ter', 'qua', 'qui', 'sex', 'sáb'];
const MES = ['jan', 'fev', 'mar', 'abr', 'mai', 'jun', 'jul', 'ago', 'set', 'out', 'nov', 'dez'];
export const fmtData = (t, ano) => { const d = new Date(t); return `${SEM[d.getDay()]}, ${d.getDate()} ${MES[d.getMonth()]}${ano && d.getFullYear() !== new Date().getFullYear() ? ' ' + d.getFullYear() : ''}`; };
export const fmtDataCurta = t => { const d = new Date(t); return `${d.getDate()} ${MES[d.getMonth()]}`; };
export const fmtHora = t => new Date(t).toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' });
export const fmtDur = ms => { const m = Math.max(0, Math.round(ms / 6e4)); return m >= 60 ? `${Math.floor(m / 60)}h ${String(m % 60).padStart(2, '0')}min` : `${m} min`; };
export const fmtRelogio = s => { s = Math.max(0, Math.round(s)); const h = Math.floor(s / 3600), m = Math.floor(s % 3600 / 60), ss = s % 60; return (h ? h + ':' + String(m).padStart(2, '0') : m) + ':' + String(ss).padStart(2, '0'); };
export const quandoFoi = t => {
  const d0 = new Date(); d0.setHours(0, 0, 0, 0);
  const dias = Math.round((d0 - new Date(t).setHours(0, 0, 0, 0)) / 864e5);
  return dias <= 0 ? 'hoje' : dias === 1 ? 'ontem' : dias < 7 ? `há ${dias} dias` : dias < 14 ? 'há 1 semana' : dias < 60 ? `há ${Math.round(dias / 7)} semanas` : `há ${Math.round(dias / 30)} meses`;
};

// ---------- avisos ----------
let tToast;
export function toast(msg, ms = 2800) {
  let t = $('#toast');
  if (!t) { t = document.createElement('div'); t.id = 'toast'; t.setAttribute('role', 'status'); document.body.appendChild(t); }
  t.textContent = msg;
  t.classList.add('show');
  clearTimeout(tToast);
  tToast = setTimeout(() => t.classList.remove('show'), ms);
}

/** Aviso com um botão (ex.: Desfazer). */
export function toastAcao(msg, rotulo, fn, ms = 5000) {
  toast(msg, ms);
  const t = $('#toast'), b = document.createElement('button');
  b.textContent = rotulo;
  b.onclick = () => { t.classList.remove('show'); fn(); };
  t.append(b);
}

// ---------- folhas (sobem de baixo; o botão Voltar do celular fecha) ----------
const pilha = [];
let aposPop = null;
addEventListener('popstate', () => {
  if (aposPop) { const f = aposPop; aposPop = null; f(); return; }
  if (pilha.length) pilha.at(-1).fecharSemHistorico();
});
export const temFolha = () => pilha.length > 0;
/** Cada tela diz como se redesenhar quando chegam dados de outro aparelho, sem perder filtro, dia nem rolagem. false: precisa da tela do zero. */
let refazer = null;
export const aoAtualizar = fn => { refazer = fn; };
export const refazerTela = () => !!refazer && refazer() !== false;
/** Fecha tudo sem mexer no histórico (usado quando a tela muda por outro caminho). */
export const fecharFolhas = () => [...pilha].forEach(f => f.fecharSemHistorico());
/** Parâmetros depois do "?" no endereço (#/rota?chave=valor). */
export const parametros = () => new URLSearchParams(location.hash.split('?')[1] || '');

export function folha(html, { aoFechar, classe = '' } = {}) {
  $('#toast')?.classList.remove('show'); // um aviso antigo não pode ficar em cima dos botões da folha
  const raiz = document.createElement('div');
  raiz.className = 'camada';
  raiz.innerHTML = `<div class="veu"></div><div class="folha ${classe}" role="dialog" aria-modal="true"><div class="pega" aria-hidden="true"></div>${html}</div>`;
  document.body.appendChild(raiz);
  requestAnimationFrame(() => requestAnimationFrame(() => raiz.classList.add('aberta')));
  history.pushState({ folha: pilha.length + 1 }, '');
  let fechada = false;
  const sumir = () => {
    if (fechada) return false;
    fechada = true;
    pilha.splice(pilha.indexOf(api), 1);
    raiz.classList.remove('aberta');
    setTimeout(() => raiz.remove(), 280);
    aoFechar?.();
    return true;
  };
  const api = {
    el: raiz.querySelector('.folha'),
    /** Fecha e, se vier uma função, chama depois que o histórico voltou (serve para abrir a próxima folha). */
    fechar(depois) { if (sumir()) { aposPop = typeof depois === 'function' ? depois : () => {}; history.back(); } },
    fecharSemHistorico: sumir
  };
  pilha.push(api);
  raiz.querySelector('.veu').onclick = () => api.fechar();
  raiz.addEventListener('click', e => {
    if (e.target.closest('[data-fechar]')) { api.fechar(); return; }
    const a = e.target.closest('a[href^="#"]');
    if (a) { e.preventDefault(); ir(a.getAttribute('href')); }
  });
  return api;
}

/** Fecha as folhas abertas e então navega (sem bagunçar o histórico do botão Voltar). */
export function ir(hash, substituir) {
  const go = () => { if (substituir) location.replace(hash); else location.hash = hash; };
  if (!pilha.length) return go();
  const n = pilha.length;
  [...pilha].forEach(f => f.fecharSemHistorico());
  aposPop = go;
  history.go(-n);
}

export function confirmar(msg, { ok = 'Confirmar', perigo = false, detalhe = '' } = {}) {
  return new Promise(res => {
    let r = false;
    const f = folha(`<h3 class="ft">${esc(msg)}</h3>${detalhe ? `<p class="mut">${esc(detalhe)}</p>` : ''}
      <div class="lin2"><button class="btn s" data-fechar>Cancelar</button><button class="btn ${perigo ? 'perigo' : 'p'}" data-sim>${esc(ok)}</button></div>`,
    { aoFechar: () => res(r) });
    f.el.querySelector('[data-sim]').onclick = () => { r = true; f.fechar(); };
  });
}

/** Menu de opções em uma folha. opcoes: [{ id, n, ic, d, cor, perigo }]. Resolve com o id (ou null). */
export function escolher(titulo, opcoes, { valor, detalhe = '' } = {}) {
  return new Promise(res => {
    let r = null;
    const f = folha(`<h3 class="ft">${esc(titulo)}</h3>${detalhe ? `<p class="mut peq">${esc(detalhe)}</p>` : ''}<div class="menu">${opcoes.map(o =>
      `<button data-id="${esc(o.id)}" class="${o.perigo ? 'perigo-t' : ''}" ${o.id === valor ? 'aria-current="true"' : ''}>${o.cor ? bolha(o.ic || 'bandeira', o.cor, 'p') : ico(o.ic || 'seta')}<span class="menu-t"><b>${esc(o.n)}</b>${o.d ? `<small>${esc(o.d)}</small>` : ''}</span>${o.id === valor ? ico('check', 'marcado') : ''}</button>`).join('')}</div>`,
    { aoFechar: () => { if (r === null) res(null); } });
    f.el.addEventListener('click', e => { const b = e.target.closest('[data-id]'); if (b) { r = opcoes.find(o => String(o.id) === b.dataset.id).id; f.fechar(() => res(r)); } });
  });
}
/** Pede um texto curto. Resolve com o texto ou null se a pessoa cancelar. */
export function perguntar(titulo, { valor = '', ph = '', ok = 'Salvar', max = 80, modo = 'text', detalhe = '' } = {}) {
  return new Promise(res => {
    let r = null;
    const f = folha(`<h3 class="ft">${esc(titulo)}</h3>${detalhe ? `<p class="mut peq">${esc(detalhe)}</p>` : ''}<label class="campo"><input id="pgTxt" placeholder="${esc(ph)}" value="${esc(valor)}" maxlength="${max}" inputmode="${modo}" aria-label="${esc(titulo)}"></label>
      <div class="lin2"><button class="btn s" data-fechar>Cancelar</button><button class="btn p" id="pgOk">${esc(ok)}</button></div>`, { aoFechar: () => { if (r === null) res(null); } });
    const i = f.el.querySelector('#pgTxt'), vai = () => { r = i.value.trim(); f.fechar(() => res(r)); };
    setTimeout(() => i.focus(), 280);
    f.el.querySelector('#pgOk').onclick = vai;
    i.onkeydown = e => { if (e.key === 'Enter') vai(); };
  });
}

/** Pede para o app redesenhar as abas (pontos de "em andamento"). */
export const avisarMenus = () => dispatchEvent(new Event('fj-menus'));

// ---------- peças ----------
/** Ícone em uma bolinha colorida. */
export const bolha = (ic, cor, cls = '') => `<span class="bolha ${cls}" style="--c:${cor}">${ico(ic)}</span>`;
/** O X do calendário, desenhado à mão. */
export const marcaX = (cls = '') => `<svg class="mx ${cls}" viewBox="0 0 40 40" aria-hidden="true"><path d="M8.5 7.5C15 14 23 23.5 32 33"/><path d="M32.5 6.5C25 15 16 24 7 32.5"/></svg>`;
/** Botões lado a lado. opcoes: [[valor, nome]] */
export const seg = (nome, opcoes, valor) => `<div class="seg" data-seg="${nome}" role="group">${opcoes.map(([v, n]) => `<button type="button" data-v="${esc(v)}" class="${String(v) === String(valor) ? 'on' : ''}" aria-pressed="${String(v) === String(valor)}">${n}</button>`).join('')}</div>`;
/** Marca o botão tocado de um .seg (ou de fichas .chips com data-seg) e devolve o valor. */
export function tocarSeg(e, raiz) {
  const b = e.target.closest('[data-seg] [data-v]');
  if (!b || !raiz.contains(b)) return null;
  const g = b.closest('[data-seg]');
  g.querySelectorAll('[data-v]').forEach(x => { x.classList.toggle('on', x === b); x.setAttribute('aria-pressed', x === b); });
  return { nome: g.dataset.seg, v: b.dataset.v };
}
export const valorSeg = (raiz, nome) => raiz.querySelector(`[data-seg="${nome}"] .on`)?.dataset.v ?? null;
export const fichas = (nome, opcoes, valor, cls = '') => `<div class="chips ${cls}" data-seg="${nome}" role="group">${opcoes.map(([v, n, cor, ic]) => `<button type="button" data-v="${esc(v)}" class="chip ${String(v) === String(valor) ? 'on' : ''}" aria-pressed="${String(v) === String(valor)}" ${cor ? `style="--c:${cor}"` : ''}>${ic ? ico(ic, 'pq') : ''}${esc(n)}</button>`).join('')}</div>`;
export const campoCores = (cores, valor, nome = 'cor') => `<div class="cores" data-seg="${nome}" role="group" aria-label="Cor">${cores.map((c, i) => `<button type="button" data-v="${c}" class="${c === valor ? 'on' : ''}" style="--c:${c}" aria-label="Cor ${i + 1}" aria-pressed="${c === valor}">${ico('check')}</button>`).join('')}</div>`;
export const campoIcones = (lista, valor, nome = 'ic') => `<div class="icones" data-seg="${nome}" role="group" aria-label="Ícone">${lista.map(i => `<button type="button" data-v="${i}" class="${i === valor ? 'on' : ''}" aria-label="Ícone ${i}" aria-pressed="${i === valor}">${ico(i)}</button>`).join('')}</div>`;
/** Toque longo (e botão direito) em elementos que casam com o seletor. */
export function toqueLongo(raiz, seletor, fn) {
  let t = null, x = 0, y = 0, feito = false;
  const cancela = () => { clearTimeout(t); t = null; };
  raiz.onpointerdown = e => {
    const el = e.target.closest(seletor);
    feito = false; cancela();
    if (!el) return;
    x = e.clientX; y = e.clientY;
    t = setTimeout(() => { feito = true; navigator.vibrate?.(12); fn(el); }, 480);
  };
  raiz.onpointermove = e => { if (t && Math.hypot(e.clientX - x, e.clientY - y) > 9) cancela(); };
  raiz.onpointerup = raiz.onpointercancel = cancela;
  raiz.oncontextmenu = e => { if (e.target.closest(seletor)) e.preventDefault(); };
  /** O clique que vem depois do toque longo deve ser ignorado. */
  return () => { const f = feito; feito = false; return f; };
}

// ---------- gráficos ----------
export function anel(pct, { tam = 120, esp = 11, cor = 'var(--acc)', fundo = 'var(--card3)', html = '' } = {}) {
  const r = (tam - esp) / 2, c = 2 * Math.PI * r, p = Math.max(0, Math.min(1, pct || 0));
  return `<div class="anel" style="width:${tam}px;height:${tam}px"><svg viewBox="0 0 ${tam} ${tam}" aria-hidden="true">
    <circle cx="${tam / 2}" cy="${tam / 2}" r="${r}" fill="none" stroke="${fundo}" stroke-width="${esp}"/>
    ${p > 0.004 ? `<circle cx="${tam / 2}" cy="${tam / 2}" r="${r}" fill="none" stroke="${cor}" stroke-width="${esp}" stroke-linecap="round"
      stroke-dasharray="${(c * p).toFixed(1)} ${c.toFixed(1)}" transform="rotate(-90 ${tam / 2} ${tam / 2})"/>` : ''}</svg><div class="anel-c">${html}</div></div>`;
}

export const barra = (pct, cor = 'var(--acc)') => `<div class="barra"><i style="width:${Math.max(0, Math.min(100, (pct || 0) * 100)).toFixed(1)}%;background:${cor}"></i></div>`;

function limites(vals, folga = 0.08) {
  let a = Math.min(...vals), b = Math.max(...vals);
  if (a === b) { a -= 1; b += 1; }
  const d = (b - a) * folga;
  return [a - d, b + d];
}

/** Linha no tempo: pontos (bolinhas) e, opcionalmente, uma linha de tendência. */
export function grafLinha({ pontos = [], linha = null, w = 340, h = 160, fmtY = v => fmtN(v, 1), fmtX = v => fmtDataCurta(v), cor = 'var(--acc)', area = false }) {
  if (!pontos.length) return '<div class="vazio">Sem dados ainda.</div>';
  const L = 38, R = 10, T = 10, B = 24;
  const xs = pontos.map(p => p.x).concat(linha ? linha.map(p => p.x) : []);
  const ys = pontos.map(p => p.y).concat(linha ? linha.map(p => p.y) : []);
  let [x0, x1] = [Math.min(...xs), Math.max(...xs)];
  if (x0 === x1) { x0 -= 864e5; x1 += 864e5; }
  const [y0, y1] = limites(ys);
  const X = x => L + (x - x0) / (x1 - x0) * (w - L - R), Y = y => T + (1 - (y - y0) / (y1 - y0)) * (h - T - B);
  const grade = [y0 + (y1 - y0) * 0.1, (y0 + y1) / 2, y1 - (y1 - y0) * 0.1].map(v =>
    `<line x1="${L}" x2="${w - R}" y1="${Y(v).toFixed(1)}" y2="${Y(v).toFixed(1)}" class="g-grade"/><text x="${L - 6}" y="${(Y(v) + 3.5).toFixed(1)}" class="g-txt" text-anchor="end">${esc(fmtY(v))}</text>`).join('');
  const caminho = arr => arr.map((p, i) => `${i ? 'L' : 'M'}${X(p.x).toFixed(1)} ${Y(p.y).toFixed(1)}`).join(' ');
  const base = linha || pontos;
  const areaP = area ? `<path d="${caminho(base)} L${X(base.at(-1).x).toFixed(1)} ${h - B} L${X(base[0].x).toFixed(1)} ${h - B} Z" fill="${cor}" opacity=".12"/>` : '';
  const pts = pontos.length > 120 ? '' : pontos.map(p => `<circle cx="${X(p.x).toFixed(1)}" cy="${Y(p.y).toFixed(1)}" r="${linha ? 2.4 : 3}" fill="${linha ? 'var(--mut)' : cor}"/>`).join('');
  return `<svg class="graf" viewBox="0 0 ${w} ${h}" preserveAspectRatio="none" role="img">${grade}${areaP}
    <path d="${caminho(base)}" fill="none" stroke="${cor}" stroke-width="2.4" stroke-linejoin="round" stroke-linecap="round"/>${pts}
    <text x="${L}" y="${h - 6}" class="g-txt">${esc(fmtX(x0))}</text><text x="${w - R}" y="${h - 6}" class="g-txt" text-anchor="end">${esc(fmtX(x1))}</text></svg>`;
}

export function grafBarras({ valores, rotulos, w = 340, h = 140, cor = 'var(--acc)', fmt = v => fmtN(v, 0), faixa = null }) {
  const L = 8, R = 8, T = 16, B = 20, n = valores.length, max = Math.max(1, ...valores, faixa ? faixa[1] : 0);
  const bw = (w - L - R) / n, Y = v => T + (1 - v / max) * (h - T - B);
  const fx = faixa ? `<rect x="${L}" y="${Y(faixa[1]).toFixed(1)}" width="${w - L - R}" height="${(Y(faixa[0]) - Y(faixa[1])).toFixed(1)}" fill="var(--ok)" opacity=".09"/>` : '';
  const bars = valores.map((v, i) => {
    const x = L + i * bw + bw * 0.18, bh = Math.max(v > 0 ? 2 : 0, h - B - Y(v));
    return `<rect x="${x.toFixed(1)}" y="${(h - B - bh).toFixed(1)}" width="${(bw * 0.64).toFixed(1)}" height="${bh.toFixed(1)}" rx="3" fill="${cor}" opacity="${v > 0 ? 1 : 0.25}"/>` +
      (v > 0 ? `<text x="${(x + bw * 0.32).toFixed(1)}" y="${(h - B - bh - 4).toFixed(1)}" class="g-txt" text-anchor="middle">${esc(fmt(v))}</text>` : '') +
      `<text x="${(x + bw * 0.32).toFixed(1)}" y="${h - 5}" class="g-txt" text-anchor="middle">${esc(rotulos[i])}</text>`;
  }).join('');
  return `<svg class="graf" viewBox="0 0 ${w} ${h}" role="img">${fx}${bars}</svg>`;
}

// ---------- mapa muscular (frente e costas) ----------
// Formas do lado esquerdo da figura; o lado direito é o espelho.
const F = {
  trapF: 'M44 25Q38 29 31 31.5L44 31Z',
  ombro: 'M31 31.5Q23 32.5 22.5 41Q22.5 47 25.5 51Q28 44 33 39.5Q36 35 41 33Z',
  peito: 'M49.2 33L41 33Q34.5 36 33 41.5Q33 50 38 54Q44 56.5 49.2 53Z',
  braco: 'M25.5 52Q22 58 22 67Q23 71.5 26 72Q29.5 69 30.5 62Q31.5 56 32.5 50Q28.5 49 25.5 52Z',
  antebraco: 'M22 74Q18.5 82 18 93Q19 96 21.5 96Q24.5 88 27 81Q28 76 27 73Q24 72.5 22 74Z',
  obliquo: 'M35.5 55Q39 57 41.5 58Q40.5 73 41.5 87Q37.5 84 36 76Q34.5 64 35.5 55Z',
  quad: 'M36.5 94Q32.5 106 33 122Q34 134 38.5 139Q44 139.5 46.5 131Q48 117 48.5 103Q46 96 41.5 91Q38 91 36.5 94Z',
  adutor: 'M48.5 100Q49.5 102 49.8 106L49.8 121Q47.5 122 47 118Q47 108 48.5 100Z',
  pantF: 'M36 150Q33.5 160 35 174Q36.5 181 39.5 181.5Q42 172 43.5 160Q44 153 42.5 149Q39 147 36 150Z',
  dorsal: 'M34.5 40Q33 50 35.5 61Q39 72 45.5 79Q48 70 49 60Q47 50 44 43Q40 39.5 34.5 40Z',
  gluteo: 'M37 91Q34.5 98 36 106Q40 112.5 47 111Q49.8 108 49.8 100L49.8 93Q44 89 37 91Z',
  posterior: 'M36.5 113Q33.5 124 35 136Q37.5 141 42 140.5Q46.5 138 47.5 128Q48.5 120 48 113.5Q42 115.5 36.5 113Z',
  pantB: 'M36.5 148Q33 156 35 167Q37 174 40.5 174Q44.5 170 45 160Q45.5 152 43.5 148Q40 145.5 36.5 148Z',
  canela: 'M37 175Q37 180 38.5 182L42.5 182Q43.5 178 43.5 173Z',
  mao: 'M19.5 96.8a3.2 4.2 0 1 0 .01 0Z',
  joelho: 'M40.5 140a4.5 4 0 1 0 .01 0Z',
  pe: 'M36 184Q35 190 38.5 192L44 192Q44.5 187 42.5 184Z'
};
const CENTRO = {
  cabeca: 'M50 2.5a8.5 10.5 0 1 0 .01 0Z',
  pescoco: 'M45 21L55 21L56 29L44 29Z',
  abdomen: 'M42.5 56Q50 58 57.5 56Q59 72 58 88Q54 94 50 94.5Q46 94 42 88Q41 72 42.5 56Z',
  trapB: 'M50 21Q46 27 38 30Q33 31.5 31 32Q38 34 42 38Q46 44 50 56Q54 44 58 38Q62 34 69 32Q67 31.5 62 30Q54 27 50 21Z',
  lombar: 'M45.5 78Q50 80 54.5 78Q56.5 84 56 90Q50 92 44 90Q43.5 84 45.5 78Z'
};
const FRENTE = [['trapezio', ['trapF']], ['ombros', ['ombro']], ['peito', ['peito']], ['biceps', ['braco']], ['antebracos', ['antebraco']],
  ['abdomen', ['obliquo'], ['abdomen']], ['quadriceps', ['quad']], ['adutores', ['adutor']], ['panturrilhas', ['pantF']]];
const COSTAS = [['trapezio', [], ['trapB']], ['ombros', ['ombro']], ['dorsais', ['dorsal']], ['triceps', ['braco']], ['antebracos', ['antebraco']],
  ['lombar', [], ['lombar']], ['gluteos', ['gluteo']], ['posteriores', ['posterior']], ['panturrilhas', ['pantB']]];
let nMapa = 0;

/** cores: { musculo: cor }. Músculos sem cor ficam neutros. */
export function mapaCorpo(cores = {}, { neutro = 'var(--corpo)', titulo = 'Mapa muscular' } = {}) {
  const u = 'm' + (++nMapa);
  const defs = Object.entries(F).map(([k, d]) => `<path id="${u}${k}" d="${d}"/>`).join('');
  const par = (k, fill, extra = '') => `<g fill="${fill}"${extra}><use href="#${u}${k}"/><use href="#${u}${k}" transform="matrix(-1 0 0 1 100 0)"/></g>`;
  const fig = (lista, dx, rotulo) => {
    let s = `<g transform="translate(${dx} 0)">` + `<path d="${CENTRO.cabeca}" fill="${neutro}"/><path d="${CENTRO.pescoco}" fill="${neutro}"/>` +
      par('mao', neutro) + par('joelho', neutro) + par('pe', neutro) + (dx ? par('canela', neutro) : '');
    for (const [m, lados, centro = []] of lista) {
      const c = cores[m] || neutro;
      for (const k of lados) s += par(k, c, ` data-m="${m}"`);
      for (const k of centro) s += `<path d="${CENTRO[k]}" fill="${c}" data-m="${m}"/>`;
    }
    return s + `<text x="50" y="199" class="g-txt" text-anchor="middle">${rotulo}</text></g>`;
  };
  return `<svg class="corpo" viewBox="0 0 210 202" role="img" aria-label="${esc(titulo)}"><defs>${defs}</defs>${fig(FRENTE, 0, 'frente')}${fig(COSTAS, 110, 'costas')}</svg>`;
}

/** Cor da recuperação: vermelho (cansado) → amarelo → verde (pronto). */
export function corRec(p) {
  const h = Math.round(Math.max(0, Math.min(100, p)) * 1.25); // 0 → vermelho, 100 → verde
  return `hsl(${h} 72% ${p >= 90 ? 46 : 52}%)`;
}
