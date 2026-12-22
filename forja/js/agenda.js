/*
 * Lembretes: avisos do próprio app (só enquanto ele está aberto) e envio dos blocos para a agenda do celular,
 * que é quem toca o alarme com o app fechado.
 */
import { iso, somaDias, deIso } from './calc.js';
import { esc, ico, folha, toast, bolha, temFolha } from './ui.js';
import { R, salvarCfg } from './rotina-estado.js';
import { blocosDoDia, blocoFeito, agoraMin, passivo, corBloco, iconeBloco, hm, diasTxt, dow } from './rotina-calc.js';

// ---------------- avisos do app ----------------
export const podeAvisar = () => 'Notification' in window && Notification.permission === 'granted';
/** Notificação do sistema (no Android só funciona pelo service worker). */
export async function avisar(titulo, corpo, url = './#/rotina', tag = 'forja') {
  if (!podeAvisar()) return false;
  try { const r = await navigator.serviceWorker.ready; await r.showNotification(titulo, { body: corpo, tag, icon: 'icones/icone-192.png', badge: 'icones/icone-192.png', data: { url }, vibrate: [180, 80, 180] }); return true; } catch (e) { return false; }
}
export async function ligarAvisos(liga) {
  if (liga && 'Notification' in window && Notification.permission === 'default') await Notification.requestPermission().catch(() => {});
  if (liga && !podeAvisar()) { toast('As notificações estão bloqueadas para este app no celular.', 4000); liga = false; }
  await salvarCfg({ avisos: liga });
  return liga;
}
const jaFoi = new Set();
export function armarAvisos() {
  setInterval(() => {
    if (!R.cfg.avisos) return;
    const hj = iso(), min = agoraMin();
    for (const b of blocosDoDia(hj)) {
      const k = `${hj}|${b.id}|${b.ini}`;
      if (b.ini == null || passivo(b) || jaFoi.has(k) || min < b.ini - R.cfg.antes || min > b.ini) continue;
      jaFoi.add(k);
      if (blocoFeito(b, hj)) continue;
      const falta = b.ini - min, t = falta > 0 ? `${b.t} em ${falta} min` : `Hora de: ${b.t}`;
      if (document.hidden) avisar(t, `${hm(b.ini)}${b.nota ? ' · ' + b.nota : ''}`, './#/rotina', 'bloco'); else if (!temFolha()) { toast(t, 5000); navigator.vibrate?.(120); }
    }
  }, 15000);
}

// ---------------- agenda ----------------
const BY = ['SU', 'MO', 'TU', 'WE', 'TH', 'FR', 'SA'];
const carimbo = (data, min) => { const d = min >= 1440 ? somaDias(data, 1) : data, m = min % 1440; return `${d.replace(/-/g, '')}T${String(Math.floor(m / 60)).padStart(2, '0')}${String(m % 60).padStart(2, '0')}00`; };
/** Blocos que viram evento: com horário, do dia normal, a partir de hoje e que não são só ocupação (trabalho). */
export const blocosDaAgenda = (hj = iso()) => R.blocos.filter(b => b.ini != null && !passivo(b) && (!b.modos || b.modos.includes('normal')) && (b.dias?.length ? !b.ate || b.ate >= hj : b.de >= hj)).sort((a, b) => a.ini - b.ini);
/** Primeira data em que o bloco acontece, a partir de "de". */
export function primeira(b, de = b.de) { let d = de > b.de ? de : b.de; if (b.dias?.length) for (let i = 0; i < 7 && !b.dias.includes(dow(d)); i++) d = somaDias(d, 1); return d; }
const regra = b => b.dias?.length ? `RRULE:FREQ=WEEKLY;BYDAY=${b.dias.map(d => BY[d]).join(',')}${b.ate ? `;UNTIL=${carimbo(b.ate, 1439)}` : ''}` : '';

/** Linha de iCalendar com no máximo 75 bytes, sem partir letras acentuadas. */
function dobra(l) {
  const enc = new TextEncoder(); let out = '', n = 0;
  for (const c of l) { const t = enc.encode(c).length; if (n + t > 73) { out += '\r\n '; n = 1; } out += c; n += t; }
  return out;
}
const txt = s => String(s || '').replace(/\\/g, '\\\\').replace(/;/g, '\\;').replace(/,/g, '\\,').replace(/\r?\n/g, '\\n');
export function gerarIcs(blocos = blocosDaAgenda(), antes = R.cfg.antes) {
  const agora = new Date().toISOString().replace(/[-:]|\.\d+/g, ''), L = ['BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//Forja//Rotina//PT-BR', 'CALSCALE:GREGORIAN', 'X-WR-CALNAME:Rotina (Forja)'];
  const evento = (b, data, extra) => { L.push('BEGIN:VEVENT', `UID:${b.id}@forja`, `DTSTAMP:${agora}`, `DTSTART:${carimbo(data, b.ini)}`, `DTEND:${carimbo(data, b.ini + Math.max(b.dur, 5))}`, `SUMMARY:${txt(b.t)}`, ...(b.nota ? [`DESCRIPTION:${txt(b.nota)}`] : []), ...extra, 'BEGIN:VALARM', 'ACTION:DISPLAY', `DESCRIPTION:${txt(b.t)}`, `TRIGGER:-PT${antes}M`, 'END:VALARM', 'END:VEVENT'); };
  for (const b of blocos) {
    const d = primeira(b), ex = Object.entries(b.exc || {}).filter(([k]) => b.dias?.length && b.dias.includes(dow(k)));
    evento(b, d, [regra(b), ...ex.filter(([, v]) => v === 0).map(([k]) => `EXDATE:${carimbo(k, b.ini)}`)].filter(Boolean));
    for (const [k, v] of ex) if (v) evento({ ...b, ...v }, k, [`RECURRENCE-ID:${carimbo(k, b.ini)}`]);
  }
  L.push('END:VCALENDAR');
  return L.map(dobra).join('\r\n') + '\r\n';
}
/** Link que abre o Google Agenda com o evento preenchido (a pessoa confirma lá). */
export function linkGoogle(b) {
  const d = primeira(b, iso()), p = new URLSearchParams({ action: 'TEMPLATE', text: b.t, dates: `${carimbo(d, b.ini)}/${carimbo(d, b.ini + Math.max(b.dur, 5))}`, details: b.nota || '' });
  if (b.dias?.length) p.set('recur', regra(b));
  return `https://calendar.google.com/calendar/render?${p}`;
}
export function baixar(nome, conteudo, tipo) {
  const a = document.createElement('a');
  a.href = URL.createObjectURL(new Blob([conteudo], { type: tipo })); a.download = nome;
  document.body.append(a); a.click(); a.remove();
  setTimeout(() => URL.revokeObjectURL(a.href), 4000);
}
export function exportarAgenda() {
  const bs = blocosDaAgenda();
  if (!bs.length) { toast('Nenhum bloco com horário para mandar.'); return; }
  const f = folha(`<h3 class="ft">Mandar para a agenda</h3><p class="mut peq">A agenda do celular toca o lembrete mesmo com o Forja fechado (${R.cfg.antes} min antes no arquivo).</p>
    <button class="btn p" data-m="ics">${ico('baixar')} Baixar todos em um arquivo (.ics)</button>
    <p class="mut peq">No Google Agenda, o arquivo entra pelo computador: calendar.google.com, Configurações, Importar. Algumas agendas de celular abrem o arquivo direto.</p>
    <h4>Ou um por um, pelo celular</h4><p class="mut peq">Abre o Google Agenda com tudo preenchido: é só salvar.</p>
    ${bs.map(b => `<a class="item" href="${esc(linkGoogle(b))}" target="_blank" rel="noopener">${bolha(iconeBloco(b), corBloco(b), 'p')}<span class="item-t"><b>${esc(b.t)}</b><small>${b.dias?.length ? diasTxt(b.dias) : deIso(b.de).toLocaleDateString('pt-BR')} · ${hm(b.ini)}</small></span>${ico('calendario')}</a>`).join('')}`, { classe: 'alta' });
  f.el.querySelector('[data-m=ics]').onclick = () => { baixar('rotina-forja.ics', gerarIcs(bs), 'text/calendar'); toast('Arquivo salvo em Downloads.'); };
}
