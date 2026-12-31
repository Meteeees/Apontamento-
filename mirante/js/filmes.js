/* Os filmes. Cada um é uma receita curta que vira uma tabela de cor 3D (33x33x33) usada pela placa de vídeo.
   Funções puras, sem DOM. Nomes e receitas próprios. */

const lim = (v, a = 0, b = 1) => v < a ? a : v > b ? b : v;
const suave = (a, b, v) => { const t = lim((v - a) / (b - a)); return t * t * (3 - 2 * t); };

/* Como ler uma receita
   ev: exposição · g: ganho por canal (temperatura) · c: contraste · b: preto · w: branco · o: maciez das altas luzes · p: pé (esmaga sombra)
   sat, vib: cor geral e cor só nos tons fracos · cores: ajuste por matiz {letra: [giro em graus, saturação, claridade]}
     V vermelho, L pele e laranja, A amarelo, F folha, C ciano, Z azul, R roxo, M magenta
   sombra, alta: tinta nas sombras e nas luzes [verde→magenta, azul→amarelo] em centésimos
   pb: pesos de vermelho, verde e azul quando é preto e branco
   grao, tam, gcor: força, tamanho e cor do grão · halo: brilho avermelhado em volta das luzes · vinheta · tinta: cores do rolinho */
export const FILMES = [
  // ---- cor
  { id: 'caju', nome: 'Caju 400', iso: 400, grupo: 'Cor', frase: 'Pele quente e macia', ev: 0.12, g: [1.03, 1, 0.965], c: 0.97, b: [0.028, 0.026, 0.03], w: [1, 0.992, 0.965], o: 1.1, sat: 0.98, vib: 0.12,
    cores: { V: [4, 0.96, 0.01], L: [2, 1.02, 0.012], A: [-5, 0.9, 0], F: [-7, 0.78, 0.01], C: [4, 0.86, 0.01], Z: [-6, 0.86, 0.01] }, sombra: [-0.35, -0.5], alta: [0.25, 1.3], grao: 0.026, tam: 1, gcor: 0.4, halo: 0.12, tinta: ['#d9654c', '#f4ecdd', '#e3b75b'] },
  { id: 'algodao', nome: 'Algodão 160', iso: 160, grupo: 'Cor', frase: 'Claro e delicado, para retrato', ev: 0.34, g: [1.005, 1, 1], c: 0.9, b: [0.05, 0.052, 0.058], w: [1, 0.995, 0.985], o: 1.16, sat: 0.9, vib: 0.1,
    cores: { V: [2, 0.92, 0.012], L: [1, 0.95, 0.015], A: [-3, 0.82, 0.01], F: [10, 0.68, 0.025], C: [6, 0.82, 0.02], Z: [-10, 0.86, 0.025] }, sombra: [-0.7, -0.5], alta: [0.35, 0.5], grao: 0.017, tam: 0.9, gcor: 0.4, halo: 0.08, tinta: ['#f4ecdd', '#9ec7bb', '#d99aa5'] },
  { id: 'domingo', nome: 'Domingo 200', iso: 200, grupo: 'Cor', frase: 'O dia a dia, sem exagero', ev: 0.06, g: [1.02, 1, 0.97], c: 1.05, b: [0.02, 0.018, 0.022], w: [1, 0.995, 0.97], o: 1.06, sat: 1.02, vib: 0.08,
    cores: { A: [-3, 1, 0], F: [-3, 0.88, 0], Z: [-4, 0.94, 0] }, sombra: [-0.2, -0.3], alta: [0.1, 1], grao: 0.024, tam: 1, gcor: 0.45, halo: 0.1, tinta: ['#e3b75b', '#1d1428', '#f4ecdd'] },
  { id: 'ipe', nome: 'Ipê 200', iso: 200, grupo: 'Cor', frase: 'Dourado de fim de tarde', ev: 0.08, g: [1.06, 1, 0.9], c: 1.07, b: [0.03, 0.024, 0.02], w: [1, 0.985, 0.93], o: 1.08, sat: 1.07, vib: 0.08,
    cores: { V: [5, 1.02, 0.005], L: [4, 1.06, 0.01], A: [-6, 1.08, 0.01], F: [-13, 0.86, 0], C: [-8, 0.8, 0], Z: [-10, 0.76, 0] }, sombra: [0.1, 0.5], alta: [0.4, 2.4], grao: 0.026, tam: 1, gcor: 0.45, halo: 0.2, tinta: ['#f0ca6c', '#5c3d7c', '#1d1428'] },
  { id: 'maresia', nome: 'Maresia 200', iso: 200, grupo: 'Cor', frase: 'Praia, areia clara e azul calmo', ev: 0.2, g: [1.0, 1, 0.99], c: 1, b: [0.022, 0.03, 0.036], w: [1, 0.995, 0.975], o: 1.1, sat: 1, vib: 0.12,
    cores: { V: [3, 0.98, 0], L: [1, 0.98, 0.012], A: [-2, 0.88, 0.012], F: [6, 0.82, 0.005], C: [-6, 1.02, 0.012], Z: [-17, 0.95, 0.015] }, sombra: [-1, -0.9], alta: [0.2, 1.2], grao: 0.02, tam: 0.95, gcor: 0.4, halo: 0.08, tinta: ['#2a9a84', '#f4ecdd', '#d9b98a'] },
  { id: 'pitanga', nome: 'Pitanga 400', iso: 400, grupo: 'Cor', frase: 'Rua e gente, vermelho vivo', ev: 0.02, g: [1.015, 1, 0.985], c: 1.12, b: [0.014, 0.02, 0.022], w: [1, 0.995, 0.975], o: 1.05, sat: 1.05, vib: 0.06,
    cores: { V: [-3, 1.12, -0.008], L: [1, 1, 0.005], A: [-3, 0.98, 0], F: [10, 0.86, -0.012], C: [2, 1, 0], Z: [-6, 1.02, -0.01] }, sombra: [-0.8, -0.4], alta: [0.2, 0.9], grao: 0.03, tam: 1.05, gcor: 0.5, halo: 0.12, tinta: ['#d9402f', '#f4ecdd', '#1d1428'] },
  { id: 'dende', nome: 'Dendê 400', iso: 400, grupo: 'Cor', frase: 'Comida com cara de quente', ev: 0.22, g: [1.03, 1, 0.965], c: 1.08, b: 0.016, w: [1, 0.995, 0.975], o: 1.08, sat: 1.08, vib: 0.12,
    cores: { V: [4, 1.08, 0.004], L: [3, 1.12, 0.012], A: [-4, 1.12, 0.012], F: [-6, 1.02, 0.008], C: [0, 0.82, 0], Z: [0, 0.74, 0] }, sombra: [0.1, 0.4], alta: [0, 0.6], grao: 0.014, tam: 0.95, gcor: 0.35, halo: 0.05, tinta: ['#d98a2a', '#7a2f1d', '#f0ca6c'] },
  { id: 'azulejo', nome: 'Azulejo 100', iso: 100, grupo: 'Cor', frase: 'Prédio e linha reta, branco limpo', ev: 0.12, g: [0.995, 1, 1.015], c: 1.09, b: [0.012, 0.014, 0.02], w: 1, o: 1.04, sat: 0.96, vib: 0.05,
    cores: { V: [0, 0.98, 0], L: [0, 0.92, 0.008], A: [-2, 0.88, 0.01], F: [6, 0.78, 0], C: [-2, 1.02, 0], Z: [-4, 1.08, -0.008] }, sombra: [-0.2, -1], alta: [0, 0.15], grao: 0.012, tam: 0.85, gcor: 0.3, halo: 0.04, tinta: ['#3e6fb0', '#f4ecdd', '#3e6fb0'] },
  { id: 'garoa', nome: 'Garoa 800', iso: 800, grupo: 'Cor', frase: 'Dia cinza, cidade calada', ev: 0.02, g: [0.985, 1, 1.0], c: 1.05, b: [0.03, 0.04, 0.045], w: [0.975, 0.985, 0.975], o: 1.12, sat: 0.74, vib: 0,
    cores: { V: [3, 1.04, 0], L: [2, 1.08, 0.005], A: [-4, 0.82, 0], F: [16, 0.68, -0.012], C: [0, 0.95, 0], Z: [-14, 0.85, -0.005] }, sombra: [-1.2, -1.1], alta: [-0.1, 0.9], grao: 0.036, tam: 1.1, gcor: 0.35, halo: 0.12, tinta: ['#6d8a88', '#1d1428', '#f4ecdd'] },
  // ---- cromo: cor forte
  { id: 'sertao', nome: 'Sertão 100', iso: 100, grupo: 'Cor forte', frase: 'Paisagem: terra viva, céu fundo', ev: 0, g: [1.025, 1, 0.985], c: 1.17, b: [0.012, 0.01, 0.014], w: [1, 0.995, 0.98], o: 1.05, sat: 1.12, vib: 0.1,
    cores: { V: [2, 1.08, -0.006], L: [0, 1.05, 0], A: [-4, 1.05, 0], F: [-3, 0.94, -0.01], C: [-4, 1.04, -0.01], Z: [-3, 1.12, -0.03] }, sombra: [0.1, -0.5], alta: [0.2, 0.9], grao: 0.011, tam: 0.85, gcor: 0.3, halo: 0.05, tinta: ['#b5482a', '#e3b75b', '#3e6fb0'] },
  { id: 'tropical', nome: 'Tropical 100', iso: 100, grupo: 'Cor forte', frase: 'Folha, flor e fruta no máximo', ev: 0.04, g: [1.005, 1, 0.995], c: 1.14, b: 0.01, w: 1, o: 1.04, sat: 1.18, vib: 0.08,
    cores: { V: [-1, 1.06, 0], L: [0, 0.98, 0.004], A: [0, 1.04, 0.004], F: [3, 1.08, -0.01], C: [-2, 1.04, 0], Z: [-2, 1.04, -0.012], M: [0, 1.08, 0] }, sombra: [0, -0.2], alta: [0, 0.3], grao: 0.009, tam: 0.8, gcor: 0.3, halo: 0.03, tinta: ['#2f8f4e', '#e0527c', '#f0ca6c'] },
  // ---- noite
  { id: 'cinema', nome: 'Cinema 500', iso: 500, grupo: 'Noite', frase: 'Lâmpada acesa e sombra azul', ev: 0.12, g: [0.955, 1, 1.09], c: 1.06, b: [0.022, 0.032, 0.05], w: [1, 0.99, 0.965], o: 1.12, sat: 0.98, vib: 0.08,
    cores: { V: [2, 1.08, 0], L: [2, 1.02, 0.008], A: [-6, 0.95, 0], F: [18, 0.76, 0], C: [2, 1.06, 0], Z: [-10, 1.06, 0] }, sombra: [-0.9, -2.3], alta: [0.3, 1.5], grao: 0.034, tam: 1.05, gcor: 0.45, halo: 0.75, tinta: ['#23344f', '#d9654c', '#9fc4d8'] },
  { id: 'neon', nome: 'Neon 800', iso: 800, grupo: 'Noite', frase: 'Letreiro, magenta e ciano', ev: 0.12, g: [1.01, 0.965, 1.06], c: 1.12, b: [0.03, 0.02, 0.05], w: [1, 0.985, 1], o: 1.1, sat: 1.12, vib: 0.14,
    cores: { V: [-9, 1.1, 0], L: [-5, 1.02, 0], A: [-8, 0.95, 0], F: [26, 0.9, 0], C: [2, 1.14, 0.008], Z: [6, 1.1, 0], R: [8, 1.15, 0], M: [0, 1.14, 0] }, sombra: [1, -2.2], alta: [0.5, 0.1], grao: 0.036, tam: 1.05, gcor: 0.55, halo: 0.6, tinta: ['#c23f97', '#31253f', '#3cc4cf'] },
  { id: 'luar', nome: 'Luar 1600', iso: 1600, grupo: 'Noite', frase: 'Quase sem luz, grão à mostra', ev: 0.3, g: [0.975, 1, 1.04], c: 0.99, b: [0.035, 0.045, 0.062], w: [0.99, 0.985, 0.96], o: 1.14, sat: 0.82, vib: 0,
    cores: { L: [2, 1.04, 0.008], F: [14, 0.75, 0], Z: [-6, 0.95, 0] }, sombra: [-0.5, -1.7], alta: [0.1, 1.4], grao: 0.055, tam: 1.2, gcor: 0.4, halo: 0.4, tinta: ['#4b3b5e', '#e9dfc0', '#1d1428'] },
  { id: 'jabuticaba', nome: 'Jabuticaba 1600', iso: 1600, grupo: 'Noite', frase: 'Festa e palco, roxo profundo', ev: 0.1, g: [1.0, 0.975, 1.05], c: 1.17, b: [0.028, 0.016, 0.042], w: [1, 0.985, 0.985], o: 1.08, sat: 1.04, vib: 0.05,
    cores: { V: [-3, 1.1, 0], L: [0, 1.03, 0.005], A: [-6, 0.95, 0], F: [12, 0.74, -0.01], Z: [10, 1.06, -0.01], R: [4, 1.15, 0], M: [0, 1.12, 0] }, sombra: [1.3, -1.6], alta: [0.4, 0.9], grao: 0.05, tam: 1.15, gcor: 0.5, halo: 0.45, tinta: ['#2b1638', '#a06fc6', '#f4ecdd'] },
  // ---- preto e branco
  { id: 'carvao', nome: 'Carvão 400', iso: 400, grupo: 'Preto e branco', frase: 'Contraste e grão, rua', ev: 0.06, c: 1.24, b: 0.012, w: 0.99, o: 1.08, pb: [0.36, 0.5, 0.14], sombra: [0, 0.1], alta: [0.05, 0.35], grao: 0.044, tam: 1.1, gcor: 0, halo: 0, tinta: ['#1d1428', '#f4ecdd', '#1d1428'] },
  { id: 'nanquim', nome: 'Nanquim 100', iso: 100, grupo: 'Preto e branco', frase: 'Tons longos e limpos', ev: 0.12, c: 1.06, b: 0.018, w: 1, o: 1.1, pb: [0.3, 0.55, 0.15], sombra: [-0.05, -0.35], alta: [0, 0.1], grao: 0.012, tam: 0.85, gcor: 0, halo: 0, tinta: ['#f4ecdd', '#1d1428', '#7f6c96'] },
  { id: 'temporal', nome: 'Temporal 400', iso: 400, grupo: 'Preto e branco', frase: 'Céu escuro e dramático', ev: 0.14, c: 1.2, b: 0.012, w: 1, o: 1.06, pb: [0.74, 0.32, -0.06], sombra: [0, -0.1], alta: [0, 0.15], grao: 0.034, tam: 1, gcor: 0, halo: 0, tinta: ['#7f6c96', '#1d1428', '#f4ecdd'] },
  { id: 'lambe', nome: 'Lambe-lambe', iso: 50, grupo: 'Preto e branco', frase: 'Retrato de praça, tom de chá', ev: 0.16, c: 1.0, b: 0.06, w: 0.965, o: 1.14, pb: [0.22, 0.52, 0.26], sombra: [1.2, 3.2], alta: [0.7, 3.8], grao: 0.03, tam: 1.15, gcor: 0, halo: 0, vinheta: 0.25, tinta: ['#a57c34', '#f4ecdd', '#6b4a2b'] },
  // ---- outras épocas
  { id: 'kombi', nome: 'Kombi 76', iso: 100, grupo: 'Outras épocas', frase: 'Álbum de família dos anos 70', ev: 0.14, g: [1.05, 1, 0.9], c: 0.95, b: [0.085, 0.062, 0.05], w: [0.985, 0.955, 0.875], o: 1.12, sat: 0.86, vib: 0,
    cores: { V: [8, 1.02, 0], L: [4, 1.04, 0], A: [-6, 1.04, 0], F: [-18, 0.8, 0], C: [-10, 0.7, 0], Z: [-22, 0.62, 0] }, sombra: [0.7, 0.9], alta: [0.3, 2.2], grao: 0.032, tam: 1.15, gcor: 0.4, halo: 0.2, vinheta: 0.12, tinta: ['#b5642a', '#e3b75b', '#5a4632'] },
  { id: 'verao', nome: 'Verão 89', iso: 200, grupo: 'Outras épocas', frase: 'Férias, cor de revista', ev: 0.12, g: [1.04, 1, 0.965], c: 1.12, b: [0.03, 0.03, 0.052], w: [1, 0.985, 0.94], o: 1.08, sat: 1.1, vib: 0.05,
    cores: { V: [2, 1.08, 0], L: [2, 1.04, 0.006], A: [-6, 1.04, 0.006], F: [-3, 0.9, 0], C: [-6, 1.06, 0], Z: [-15, 1.02, 0.004] }, sombra: [0.1, -1.6], alta: [0.6, 1.8], grao: 0.03, tam: 1.1, gcor: 0.5, halo: 0.22, tinta: ['#e0527c', '#3cc4cf', '#f0ca6c'] },
  { id: 'novela', nome: 'Novela 94', iso: 400, grupo: 'Outras épocas', frase: 'Rosa e verde-água, imagem macia', ev: 0.18, g: [1.01, 0.99, 1.01], c: 0.93, b: [0.06, 0.066, 0.08], w: [0.985, 0.965, 0.965], o: 1.14, sat: 0.92, vib: 0.05,
    cores: { V: [-6, 1, 0.006], L: [-3, 1, 0.006], A: [-6, 0.84, 0], F: [22, 0.76, 0.01], C: [4, 0.96, 0.01], Z: [-14, 0.9, 0.01] }, sombra: [-1.4, -1.3], alta: [1, 0.6], grao: 0.028, tam: 1.15, gcor: 0.7, halo: 0.3, tinta: ['#d99aa5', '#8cc7bd', '#f4ecdd'] },
  { id: 'instante', nome: 'Instante', iso: 600, grupo: 'Outras épocas', frase: 'Foto que sai na hora, creme e azul', ev: 0.16, g: [1.01, 1, 0.98], c: 1.02, b: [0.058, 0.076, 0.088], w: [0.985, 0.965, 0.9], o: 1.12, sat: 0.92, vib: 0,
    cores: { V: [4, 1, 0], L: [4, 1, 0.006], A: [-6, 0.94, 0], F: [8, 0.76, 0], C: [-4, 0.95, 0], Z: [-18, 0.88, 0.004] }, sombra: [-1.3, -1.5], alta: [0, 2], grao: 0.022, tam: 1.3, gcor: 0.35, halo: 0.18, vinheta: 0.14, tinta: ['#f4ecdd', '#9fc4d8', '#e3b75b'] },
  { id: 'festa', nome: 'Festa 2003', iso: 400, grupo: 'Outras épocas', frase: 'Câmera digital com flash', ev: 0.2, g: [0.99, 1, 1.03], c: 1.2, b: [0, 0.004, 0.012], w: 1, o: 1, p: 0.02, sat: 1.06, vib: 0,
    cores: { V: [-4, 1.05, 0], L: [-2, 0.95, 0.012], A: [2, 0.95, 0], F: [5, 1, 0], C: [0, 1.08, 0], Z: [4, 1.08, 0] }, sombra: [-0.2, -1], alta: [-0.2, -0.3], grao: 0.03, tam: 0.75, gcor: 0.95, halo: 0, tinta: ['#a9b2bd', '#3e6fb0', '#d9402f'] },
  { id: 'cruzado', nome: 'Cruzado', iso: 100, grupo: 'Outras épocas', frase: 'Revelado no banho errado de propósito', ev: 0.1, g: [1, 1, 0.98], c: [1.24, 1.18, 0.86], b: [0.01, 0.03, 0.13], w: [1, 1, 0.86], o: 1.06, sat: 1.1, vib: 0,
    cores: { L: [2, 0.95, 0.008], F: [-6, 1.05, 0], Z: [-10, 1.05, 0] }, sombra: [-0.6, -1.4], alta: [-0.8, 1.6], grao: 0.024, tam: 1, gcor: 0.5, halo: 0.1, tinta: ['#8bbf3f', '#3e6fb0', '#e0527c'] },
  { id: 'limpo', nome: 'Sem filme', iso: 0, grupo: 'Natural', frase: 'A cor da câmera, só bem revelada', ev: 0, c: 1.02, b: 0, w: 1, o: 1.02, sat: 1.02, vib: 0.05, cores: {}, sombra: [0, 0], alta: [0, 0], da: 0, ds: 0, grao: 0, tam: 1, gcor: 0, halo: 0, tinta: ['#7f6c96', '#31253f', '#bbadca'] }
];
export const FILME = Object.fromEntries(FILMES.map(f => [f.id, f]));

// ---------- conta de cor ----------
export const TAB = 33, K_LOG = 60, MAX_LIN = 4, LOG_MAX = Math.log2(1 + K_LOG * MAX_LIN); // a entrada aceita até 2 pontos acima do branco
const lin = c => c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
const cod = x => x <= 0.0031308 ? 12.92 * x : 1.055 * x ** (1 / 2.4) - 0.055;
const tri = v => Array.isArray(v) ? v : [v, v, v];

/** Curva de um canal: reta no meio, dobra macia nas pontas. Entra e sai no espaço da tela. */
export function curva(v, c, b, w, o, p) {
  const M = 0.46, ks = 0.68, kd = 0.27, t = M + (v - M) * c;
  if (t > ks) { const vm = M + (o - M) * c, T = w - ks, U = Math.max(0.2, (vm - ks) / T), u = (t - ks) / T; return u >= U ? w : ks + T * u * (1 + u / (U * U)) / (1 + u); }
  if (t < kd) { const vm = M + (p - M) * c, T = kd - b, U = Math.max(0.2, (kd - vm) / T), u = (kd - t) / T; return u >= U ? b : kd - T * u * (1 + u / (U * U)) / (1 + u); }
  return t;
}

const NOS = [['V', 25], ['L', 57], ['A', 100], ['F', 132], ['C', 192], ['Z', 250], ['R', 303], ['M', 345]];
function porMatiz(cores, h) {
  let i = NOS.findIndex(n => n[1] > h); if (i < 0) i = 0; const a = NOS[(i + 7) % 8], b = NOS[i]; let d = b[1] - a[1]; if (d < 0) d += 360; let t = h - a[1]; if (t < 0) t += 360;
  t = lim(t / d); t = t * t * (3 - 2 * t); const A = cores[a[0]] || [0, 1, 0], B = cores[b[0]] || [0, 1, 0];
  return [A[0] + (B[0] - A[0]) * t, A[1] + (B[1] - A[1]) * t, A[2] + (B[2] - A[2]) * t];
}
export function paraOk(r, g, b) {
  const l = Math.cbrt(0.4122214708 * r + 0.5363325363 * g + 0.0514459929 * b), m = Math.cbrt(0.2119034982 * r + 0.6806995451 * g + 0.1073969566 * b), s = Math.cbrt(0.0883024619 * r + 0.2817188376 * g + 0.6299787005 * b);
  return [0.2104542553 * l + 0.793617785 * m - 0.0040720468 * s, 1.9779984951 * l - 2.428592205 * m + 0.4505937099 * s, 0.0259040371 * l + 0.7827717662 * m - 0.808675766 * s];
}
export function deOk(L, a, b) {
  const l = (L + 0.3963377774 * a + 0.2158037573 * b) ** 3, m = (L - 0.1055613458 * a - 0.0638541728 * b) ** 3, s = (L - 0.0894841775 * a - 1.291485548 * b) ** 3;
  return [4.0767416621 * l - 3.3077115913 * m + 0.2309699292 * s, -1.2684380046 * l + 2.6097574011 * m - 0.3413193965 * s, -0.0041960863 * l - 0.7034186147 * m + 1.707614701 * s];
}

/** Uma cor passando pelo filme: entra luz linear, sai valor de tela 0..1. */
export function passar(f, r, g, b) {
  const G = f.g || [1, 1, 1], e = 2 ** (f.ev || 0), c = tri(f.c ?? 1), pr = tri(f.b ?? 0), br = tri(f.w ?? 1), o = f.o ?? 1, p = f.p ?? 0;
  r *= G[0] * e; g *= G[1] * e; b *= G[2] * e;
  if (f.pb) { const y = Math.max(0, r * f.pb[0] + g * f.pb[1] + b * f.pb[2]); r = g = b = y; }
  const v = [r, g, b].map((x, i) => lin(curva(cod(x), c[i], pr[i], br[i], o, p)));
  let [L, A, B] = paraOk(...v);
  if (!f.pb) {
    let C = Math.hypot(A, B), h = Math.atan2(B, A) * 180 / Math.PI; if (h < 0) h += 360;
    const [dh, s, dl] = porMatiz(f.cores || {}, h), k = suave(0.008, 0.045, C);
    h += dh * k; C *= (1 + (s - 1) * k) * (f.sat ?? 1) * (1 + (f.vib || 0) * (1 - lim(C / 0.18))); L += dl * lim(C / 0.1);
    C *= 1 - (f.da ?? 0.32) * suave(0.82, 1, L); C *= 1 - (f.ds ?? 0.2) * (1 - suave(0.08, 0.34, L));
    A = C * Math.cos(h * Math.PI / 180); B = C * Math.sin(h * Math.PI / 180);
  }
  const ws = 1 - suave(0.18, 0.68, L), wh = suave(0.42, 0.95, L) * (1 - 0.55 * suave(0.93, 1, L)), S = f.sombra || [0, 0], H = f.alta || [0, 0];
  A += 0.01 * (S[0] * ws + H[0] * wh); B += 0.01 * (S[1] * ws + H[1] * wh);
  let q = deOk(L, A, B); // cor fora da tela: tira saturação até caber, sem mudar o matiz
  if (Math.min(...q) < -0.0005 || Math.max(...q) > 1.0005) { L = lim(L); let a = 0, z = 1; for (let i = 0; i < 9; i++) { const m = (a + z) / 2; q = deOk(L, A * m, B * m); if (Math.min(...q) < -0.0005 || Math.max(...q) > 1.0005) z = m; else a = m; } q = deOk(L, A * a, B * a); }
  return q.map(x => lim(cod(lim(x))));
}

const prontas = new Map();
const COD = new Float32Array(4097); for (let i = 0; i < 4097; i++) COD[i] = cod(i / 4096);
const codR = x => { if (x <= 0) return 0; if (x >= 1) return 1; const t = x * 4096, i = t | 0; return i < 8 ? cod(x) : COD[i] + (COD[i + 1] - COD[i]) * (t - i); };
/** Tabela 3D do filme em ponto flutuante (RGBA), na ordem que a placa de vídeo espera. Mesma conta de passar(), escrita sem criar listas para ser rápida no celular. */
export function tabela(f) {
  if (prontas.has(f.id)) return prontas.get(f.id);
  const n = TAB, d = new Float32Array(n * n * n * 4), G = f.g || [1, 1, 1], e = 2 ** (f.ev || 0), c = tri(f.c ?? 1), pr = tri(f.b ?? 0), br = tri(f.w ?? 1), o = f.o ?? 1, p = f.p ?? 0;
  const nos = Array.from({ length: n }, (_, i) => (2 ** (i / (n - 1) * LOG_MAX) - 1) / K_LOG), canal = k => Float64Array.from(nos, x => lin(curva(cod(x * G[k] * e), c[k], pr[k], br[k], o, p))), T = [canal(0), canal(1), canal(2)];
  const MT = new Float32Array(361 * 3); for (let h = 0; h <= 360; h++) MT.set(porMatiz(f.cores || {}, h % 360), h * 3);
  const sat = f.sat ?? 1, vib = f.vib || 0, da = f.da ?? 0.32, ds = f.ds ?? 0.2, S = f.sombra || [0, 0], H = f.alta || [0, 0], RD = Math.PI / 180; let k = 0;
  for (let ib = 0; ib < n; ib++) for (let ig = 0; ig < n; ig++) for (let ir = 0; ir < n; ir++) {
    let r = T[0][ir], g = T[1][ig], b = T[2][ib];
    if (f.pb) { const y = Math.max(0, nos[ir] * e * f.pb[0] + nos[ig] * e * f.pb[1] + nos[ib] * e * f.pb[2]); r = g = b = lin(curva(cod(y), c[0], pr[0], br[0], o, p)); }
    const l0 = Math.cbrt(0.4122214708 * r + 0.5363325363 * g + 0.0514459929 * b), m0 = Math.cbrt(0.2119034982 * r + 0.6806995451 * g + 0.1073969566 * b), s0 = Math.cbrt(0.0883024619 * r + 0.2817188376 * g + 0.6299787005 * b);
    let L = 0.2104542553 * l0 + 0.793617785 * m0 - 0.0040720468 * s0, A = 1.9779984951 * l0 - 2.428592205 * m0 + 0.4505937099 * s0, B = 0.0259040371 * l0 + 0.7827717662 * m0 - 0.808675766 * s0;
    if (!f.pb) {
      let C = Math.sqrt(A * A + B * B), h = Math.atan2(B, A) / RD; if (h < 0) h += 360; const i = h | 0, q = h - i, j = i * 3, dh = MT[j] + (MT[j + 3] - MT[j]) * q, sm = MT[j + 1] + (MT[j + 4] - MT[j + 1]) * q, dl = MT[j + 2] + (MT[j + 5] - MT[j + 2]) * q, w = suave(0.008, 0.045, C);
      h += dh * w; C *= (1 + (sm - 1) * w) * sat * (1 + vib * (1 - lim(C / 0.18))); L += dl * lim(C / 0.1); C *= 1 - da * suave(0.82, 1, L); C *= 1 - ds * (1 - suave(0.08, 0.34, L)); A = C * Math.cos(h * RD); B = C * Math.sin(h * RD);
    }
    const ws = 1 - suave(0.18, 0.68, L), wh = suave(0.42, 0.95, L) * (1 - 0.55 * suave(0.93, 1, L)); A += 0.01 * (S[0] * ws + H[0] * wh); B += 0.01 * (S[1] * ws + H[1] * wh);
    let a = 1, x = 0, z = 1, R1 = 0, G1 = 0, B1 = 0;
    for (let v = 0; v < 10; v++) {
      const u = A * a, t = B * a, l = (L + 0.3963377774 * u + 0.2158037573 * t) ** 3, m = (L - 0.1055613458 * u - 0.0638541728 * t) ** 3, s = (L - 0.0894841775 * u - 1.291485548 * t) ** 3;
      R1 = 4.0767416621 * l - 3.3077115913 * m + 0.2309699292 * s; G1 = -1.2684380046 * l + 2.6097574011 * m - 0.3413193965 * s; B1 = -0.0041960863 * l - 0.7034186147 * m + 1.707614701 * s;
      const fora = R1 < -0.0005 || G1 < -0.0005 || B1 < -0.0005 || R1 > 1.0005 || G1 > 1.0005 || B1 > 1.0005; if (!v && !fora) break; if (!v && L > 1) L = 1; if (fora) z = a; else x = a; if (v === 8) a = x; else a = (x + z) / 2;
    }
    d[k++] = codR(R1); d[k++] = codR(G1); d[k++] = codR(B1); d[k++] = 1;
  }
  prontas.set(f.id, d); return d;
}
