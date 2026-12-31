/* A mira: transforma "vire para lá" num ponto do mundo e leva a pessoa até ele.
   E é o estado que vive entre um quadro e outro (meta, cand2, fim, usadas, dica, nota). Sem DOM, para dar para testar. */
import { pontuar } from './enquadre.js';
import { volta } from './sensores.js';

export const MIRA = new Set(['mira_esq', 'mira_dir', 'mira_cima', 'mira_baixo', 'centro', 'ceu_bonito', 'ceu_vazio', 'topo_cortado', 'corta_esq', 'corta_dir']);
const G = 180 / Math.PI;
/** Um fotógrafo escolhe um ponto e leva você até ele. O alvo fica preso a uma direção do mundo; só muda se outro bem melhor insistir, e some quando você chega. */
export function prender(E, av, c, v, q, s, op, t) {
  if (op.fixo || !s.temSensor || s.yaw == null || Math.abs(s.pitch) > 60) { E.meta = E.cand2 = null; return; }
  const L = s.frontal ? -1 : 1, lim = (a, m) => Math.max(-m, Math.min(m, a)), cx = q.x + q.w / 2, cy = q.y + q.h / 2, dic = av.dicas.find(d => MIRA.has(d.id)), al = av.alvo;
  const dir = (x, y) => ({ yaw: volta(s.yaw + L * Math.atan((x - 0.5) * 2 * s.tanH) * G), pitch: s.pitch - Math.atan((y - 0.5) * 2 * s.tanV) * G }), aqui = dir(cx, cy), pos = d => ({ x: 0.5 + L * Math.tan(lim(volta(d.yaw - s.yaw), 70) / G) / (2 * s.tanH), y: 0.5 - Math.tan(lim(d.pitch - s.pitch, 70) / G) / (2 * s.tanV) }), entre = (a, b) => Math.hypot(volta(a.yaw - b.yaw) * Math.cos(a.pitch / G), a.pitch - b.pitch);
  let n = al && dic ? { ...dir(al.x, al.y), ganho: dic.ganho, id: dic.id, livre: !!al.livre, dx: al.x - cx, dy: al.y - cy, tipo: c.tipo } : null, m = E.meta;
  if (n && !E.meta && n.ganho < (E.nota >= 80 ? 0.11 : 0.045)) n = null; // quadro bom só merece mudança que compense
  // recém-chegado: não manda voltar pelo mesmo caminho por uma melhora pequena
  const f = E.fim; if (f && n && !m && t - f.t < 12000 && entre(f, aqui) < 25) {
    const k = (n.dx * f.dx + n.dy * f.dy) / (Math.hypot(n.dx, n.dy) * Math.hypot(f.dx, f.dy) + 1e-6);
    if (k < -0.3 && entre(f, aqui) > 4) n = { ...n, yaw: f.yaw, pitch: f.pitch }; // passou do ponto: volta para ele, sem inventar outro
    else if (n.ganho < (k > 0.5 && !n.livre ? 0 : k < -0.3 ? 0.2 : 0.1) || (k < -0.3 && t - (E.usadas[n.id] ?? -1e9) < 20000)) n = null; // sobe, desce, sobe: uma vez só
  }
  const fim = () => { if (E.dica && MIRA.has(E.dica.id)) E.dica = null; E.fim = { ...aqui, dx: m.dx, dy: m.dy, t }; E.usadas[m.id] = t; m = E.meta = null; };
  if (m && (m.tipo !== c.tipo || entre(m, s) > 45)) m = E.meta = null;
  if (m) {
    const p = pos(m); if (Math.abs(p.x - cx) < 0.035 && Math.abs(p.y - cy) < 0.035) fim();
    else {
      const bom = n && (!m.livre || pontuar({ x: p.x - q.w / 2, y: p.y - q.h / 2, w: q.w, h: q.h }, c, v, q.escala).nota > q.nota + 0.012), longe = n ? entre(n, m) : 0; // o lugar prometido continua valendo a pena, visto daqui?
      if (bom) m.tSem = 0; else if (t - (m.tSem ||= t) > 600) fim();
      if (m && n) { if (longe > 7) { if (n.ganho > m.ganho * 1.4) { if (t - (m.tOutro ||= t) > 900) m = E.meta = n; } else m.tOutro = 0; } else { m.yaw = volta(m.yaw + volta(n.yaw - m.yaw) * 0.12); m.pitch += (n.pitch - m.pitch) * 0.12; m.ganho += (n.ganho - m.ganho) * 0.3; m.tOutro = 0; } }
    }
  } else if (n) { // só promete um ponto depois de vê-lo firme por um instante
    const k = E.cand2; if (k && entre(k, n) < 9) { k.yaw = volta(k.yaw + volta(n.yaw - k.yaw) * 0.4); k.pitch += (n.pitch - k.pitch) * 0.4; if (t - k.t > 320) { m = E.meta = { ...n, yaw: k.yaw, pitch: k.pitch }; E.cand2 = null; } } else E.cand2 = { yaw: n.yaw, pitch: n.pitch, t };
  } else E.cand2 = null;
  av.dicas = av.dicas.filter(d => !MIRA.has(d.id)); av.alvo = null; if (!m) return;
  const p = pos(m), dx = p.x - cx, dy = p.y - cy, h = Math.abs(dx) * op.prop, w = Math.abs(dy); if (m.deLado == null || (m.deLado ? w > h * 1.6 : h > w * 1.6)) m.deLado = h > w;
  const id = m.deLado ? (m.id === 'centro' || (m.id === 'corta_dir' && dx > 0) || (m.id === 'corta_esq' && dx < 0) ? m.id : dx > 0 ? 'mira_dir' : 'mira_esq') : dy < 0 ? (m.id === 'ceu_bonito' || m.id === 'topo_cortado' ? m.id : 'mira_cima') : m.id === 'ceu_vazio' ? m.id : 'mira_baixo';
  av.alvo = { x: p.x, y: p.y, dx, dy }; av.dicas.push({ id, ganho: m.ganho, seta: m.deLado ? (dx > 0 ? 'dir' : 'esq') : dy < 0 ? 'cima' : 'baixo' }); av.dicas.sort((a, b) => b.ganho - a.ganho);
}
