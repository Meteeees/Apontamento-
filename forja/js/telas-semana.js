/* Rotina › Semana: os blocos de segunda a domingo em uma grade de horas (time blocking). Segure e arraste para mudar. */
import { iso, somaDias, deIso } from './calc.js';
import { $, esc, ico, toastAcao, escolher, parametros, temFolha, aoAtualizar } from './ui.js';
import { R, salvarBloco, apagarBloco, passarMarcas } from './rotina-estado.js';
import * as K from './rotina-calc.js';
import { folhaBloco, editarBloco, aplicarMudanca } from './telas-rotina.js';
import { exportarAgenda } from './agenda.js';

const { hm, durTxt } = K, PX = 0.92; // altura de um minuto

export function telaSemana(main) {
  let seg = K.segunda(/^\d{4}-\d{2}-\d{2}$/.test(parametros().get('d') || '') ? parametros().get('d') : iso()), h0 = 0, h1 = 0;

  const desenhar = rolar => {
    const dias = K.semanaDe(seg), hj = iso(), r = K.resumoSemana(seg), por = dias.map(d => K.blocosDoDia(d)), com = por.flat().filter(b => b.ini != null);
    // o sono da noite fica de fora da altura: só o começo aparece
    h0 = Math.floor(Math.min(480, ...com.map(b => b.ini)) / 60) * 60;
    h1 = Math.ceil(Math.max(1140, ...com.map(b => b.cat === 'sono' ? b.ini + 30 : Math.min(1440, b.ini + b.dur))) / 60) * 60;
    const horas = Array.from({ length: (h1 - h0) / 60 + 1 }, (_, i) => h0 + i * 60), min = K.agoraMin();
    const bloco = (b, d) => {
      const alt = Math.max(16, (Math.min(b.ini + Math.max(b.dur, 15), h1) - b.ini) * PX - 2), feito = d <= hj && K.blocoFeito(b, d);
      return `<button class="gb ${K.passivo(b) ? 'pas' : ''} ${feito ? 'ok' : ''} ${alt < 30 ? 'min' : ''}" data-b="${b.id}" data-d="${d}" style="--c:${K.corBloco(b)};top:${((b.ini - h0) * PX).toFixed(1)}px;height:${alt.toFixed(1)}px" aria-label="${esc(b.t)}, ${K.DIAS_NOME[K.dow(d)]}, ${hm(b.ini)}, ${durTxt(b.dur)}${feito ? ', feito' : ''}">${ico(feito ? 'check' : K.iconeBloco(b))}${alt >= 44 ? `<span>${esc(b.t)}</span>` : ''}</button>`;
    };
    const soltos = dias.map((d, i) => por[i].filter(b => b.ini == null));
    const mats = [...R.materias.map(m => [m.id, m.n, m.cor]), ['mista', 'Mista (questões, revisão)', '#9887ef']].map(([id, n, cor]) => ({ n, cor, plano: r.planoMat[id] || 0, min: r.porMat[id] || 0 })).filter(x => x.plano || x.min);
    const d1 = deIso(dias[0]), d7 = deIso(dias[6]), mesmo = d1.getMonth() === d7.getMonth(), mes = d => d.toLocaleDateString('pt-BR', { month: 'short' }).replace('.', '');
    main.innerHTML = `<div class="larga pag sem-p"><header class="topo"><div class="topo-t"><div class="mut peq">${K.segunda(hj) === seg ? 'Esta semana' : K.segunda(hj) < seg ? 'Semana futura' : 'Semana passada'}</div><h1>${d1.getDate()}${mesmo ? '' : ' ' + mes(d1)} a ${d7.getDate()} ${mes(d7)}</h1></div>
        <button class="ib" data-a="ant" aria-label="Semana anterior">${ico('voltar')}</button><button class="ib" data-a="prox" aria-label="Próxima semana">${ico('seta')}</button></header>
      <div class="gs-cab"><span></span>${dias.map((d, i) => `<a href="#/rotina?d=${d}" class="${d === hj ? 'hj' : ''}"><small>${K.DIAS_CURTO[K.dow(d)]}</small><b>${+d.slice(8)}</b><i>${K.estudoDia(d).plano ? durTxt(K.estudoDia(d).plano) : '–'}</i>${soltos[i].length ? `<em title="${esc(soltos[i].map(b => b.t).join(', '))}">+${soltos[i].length}</em>` : ''}</a>`).join('')}</div>
      <div class="gs" style="height:${(h1 - h0) * PX}px"><div class="gs-h">${horas.slice(0, -1).map(h => `<span style="top:${(h - h0) * PX}px">${h / 60}h</span>`).join('')}</div>
        ${dias.map((d, i) => `<div class="gs-d ${d === hj ? 'hj' : ''}" data-dia="${d}">${por[i].filter(b => b.ini != null).map(b => bloco(b, d)).join('')}${d === hj && min >= h0 && min <= h1 ? `<i class="gs-agora" style="top:${(min - h0) * PX}px"></i>` : ''}</div>`).join('')}</div>
      <p class="mut peq centro">Toque em um espaço vazio para criar. Segure um bloco e arraste para mudar de hora ou de dia.</p>
      <div class="card"><div class="cab"><h3>Estudo da semana</h3><b class="num">${durTxt(r.plano)}</b></div>
        ${mats.map(m => `<div class="mt-l"><span><i style="--c:${m.cor}"></i>${esc(m.n)}</span><small class="num">${m.min ? `${durTxt(m.min)} de ` : ''}${durTxt(m.plano)}</small><div class="barra"><i style="width:${Math.min(100, m.plano ? m.min / m.plano * 100 : 100).toFixed(0)}%;background:${m.cor}"></i></div></div>`).join('') || '<p class="mut peq">Nenhum bloco de estudo nesta semana.</p>'}</div>
      <div class="lin2"><button class="btn s" data-a="novo">${ico('mais')} Novo bloco</button><button class="btn s" data-a="ics">${ico('calendario')} Mandar para a agenda</button></div></div>`;
    if (rolar) { const alvo = Math.max(0, $('.gs', main).offsetTop + (Math.min(...com.map(b => b.ini), 1440) - h0) * PX - 160); if (alvo > 40 && K.segunda(hj) === seg && min > h0 + 360) scrollTo(0, Math.max(0, $('.gs', main).offsetTop + (min - h0) * PX - innerHeight / 2)); }
  };
  desenhar(true);
  aoAtualizar(() => desenhar());

  // ---- arrastar ----
  let arr = null, espera = null, ignorar = false;
  const solta = () => { clearTimeout(espera); espera = null; if (arr) { arr.el.classList.remove('voa'); arr.guia?.remove(); document.body.classList.remove('arrastando'); } arr = null; };
  const prende = e => { if (arr) e.preventDefault(); };
  main.addEventListener('touchmove', prende, { passive: false });
  main.onpointerdown = e => {
    const el = e.target.closest('.gb');
    ignorar = false;
    if (!el) return;
    const x0 = e.clientX, y0 = e.clientY, id = e.pointerId;
    espera = setTimeout(() => {
      const b = K.blocosDoDia(el.dataset.d).find(b => b.id === el.dataset.b);
      if (!b) return;
      navigator.vibrate?.(15);
      arr = { el, b, d: el.dataset.d, y0, sy: scrollY, cx: x0, cy: y0, ini: b.ini, dia: el.dataset.d };
      arr.guia = document.createElement('div'); arr.guia.className = 'gs-guia'; document.body.append(arr.guia);
      el.classList.add('voa'); document.body.classList.add('arrastando');
      ignorar = true; acompanha(); requestAnimationFrame(rolaBorda);
    }, 380);
    main._p = [x0, y0];
  };
  const move = e => {
    if (!arr) { if (espera && main._p && Math.hypot(e.clientX - main._p[0], e.clientY - main._p[1]) > 10) { clearTimeout(espera); espera = null; } return; }
    arr.cx = e.clientX; arr.cy = e.clientY; arr.mexeu = true;
    acompanha();
  };
  /** Leva o bloco para o dia e a hora que estão debaixo do dedo. */
  const acompanha = () => {
    const col = [...main.querySelectorAll('.gs-d')].find(c => { const r = c.getBoundingClientRect(); return arr.cx >= r.left && arr.cx < r.right; });
    if (col) arr.dia = col.dataset.dia;
    const dy = (arr.cy - arr.y0 + scrollY - arr.sy) / PX; // só trocou de dia: a hora fica igual, mesmo quebrada
    arr.ini = Math.abs(dy) < 10 ? arr.b.ini : Math.max(h0, Math.min(1425, Math.round((arr.b.ini + dy) / 15) * 15));
    const de = main.querySelector(`.gs-d[data-dia="${arr.d}"]`).getBoundingClientRect(), para = (col || main.querySelector(`.gs-d[data-dia="${arr.dia}"]`)).getBoundingClientRect();
    arr.el.style.transform = `translate(${para.left - de.left}px, ${(arr.ini - arr.b.ini) * PX}px)`;
    arr.guia.textContent = `${K.DIAS_CURTO[K.dow(arr.dia)]} ${hm(arr.ini)}`;
    arr.guia.style.left = `${Math.max(8, Math.min(innerWidth - 90, para.left - 10))}px`; arr.guia.style.top = `${Math.max(60, arr.el.getBoundingClientRect().top - 34)}px`;
  };
  /** Dedo perto da borda: a página rola sozinha. */
  const rolaBorda = () => {
    if (!arr) return;
    const v = !arr.mexeu ? 0 : arr.cy < 130 ? -7 : arr.cy > innerHeight - 110 ? 7 : 0, y = scrollY;
    if (v) { scrollBy(0, v); if (scrollY !== y) acompanha(); }
    requestAnimationFrame(rolaBorda);
  };
  main.oncontextmenu = e => { if (e.target.closest('.gb')) e.preventDefault(); };
  main.onpointermove = move;
  main.onpointercancel = () => { solta(); desenhar(); };
  main.onpointerup = async () => {
    if (!arr) { clearTimeout(espera); espera = null; return; }
    const { b, d, dia, ini } = arr;
    solta();
    if (dia === d && ini === b.ini) { desenhar(); return; }
    await mover(b, d, dia, ini);
  };
  async function mover(b, d, dia, ini) {
    const o = R.blocos.find(x => x.id === b.id), antes = structuredClone(R.blocos), trocas = [];
    // "toda semana" começa na primeira vez que ainda não passou nem foi feita, para não mexer no histórico
    let p = 0; while (p < 371 && (somaDias(d, p) < iso() || K.blocoFeito(o, somaDias(d, p)))) p += 7;
    const d0 = somaDias(d, p), aPartir = p ? `, a partir de ${+d0.slice(8)}/${+d0.slice(5, 7)}` : '';
    const q = K.repete(o) ? await escolher(`${b.t}: ${K.DIAS_NOME[K.dow(dia)]} às ${hm(ini)}`, [{ id: 'so', n: 'Só nesta semana', ic: 'calendario' }, { id: 'todos', n: 'Toda semana', ic: 'semana', d: p ? `Começa em ${+d0.slice(8)}/${+d0.slice(5, 7)}: o que já passou fica.` : 'Vale daqui em diante.' }]) : 'unico';
    if (!q) { desenhar(); return; }
    if (q === 'unico') await salvarBloco({ ...o, ini, de: dia });
    else if (dia === d) { const n = await aplicarMudanca(o, { ...o, ...(q === 'so' ? o.exc?.[d] || {} : {}), ini }, q === 'so' ? d : d0, q === 'so' ? 'so' : 'frente'); if (n) trocas.push([o.id, n.id, d0]); }
    else if (q === 'so') { const { id, exc, dias, ate, ...r } = { ...o, ...(o.exc?.[d] || {}) }; await salvarBloco({ ...o, exc: { ...o.exc, [d]: 0 } }); await salvarBloco({ ...r, pai: o.pai || o.id, ini, de: dia, dias: null }); }
    else {
      // tira o dia antigo da regra e cria outra no dia novo
      const { id, exc, ate, ...r } = o, resto = o.dias.filter(x => x !== K.dow(d)), pai = o.pai || o.id, de = d0 > o.de ? d0 : o.de, novoDia = somaDias(dia, p);
      if (d0 > o.de) await salvarBloco({ ...o, ate: somaDias(d0, -1) }); else await apagarBloco(o.id);
      if (resto.length) { const n = await salvarBloco({ ...r, pai, de, ate, dias: resto, exc: Object.fromEntries(Object.entries(exc || {}).filter(([k]) => k >= de)) }); await passarMarcas(o.id, n.id, de); trocas.push([o.id, n.id, de]); }
      await salvarBloco({ ...r, pai, ini, de: novoDia > iso() ? novoDia : iso(), ate, dias: [K.dow(dia)] });
    }
    desenhar();
    toastAcao(`${b.t} vai para ${K.DIAS_NOME[K.dow(dia)]} às ${hm(ini)}${q === 'todos' ? aPartir : ''}.`, 'Desfazer', async () => {
      for (const [velho, novo, desde] of trocas) await passarMarcas(novo, velho, desde);
      for (const x of [...R.blocos]) if (!antes.some(a => a.id === x.id)) await apagarBloco(x.id);
      for (const a of antes) if (JSON.stringify(a) !== JSON.stringify(R.blocos.find(x => x.id === a.id))) await salvarBloco(a);
      desenhar();
    });
  }

  main.onclick = e => {
    if (ignorar) { ignorar = false; return; }
    const a = e.target.closest('[data-a]')?.dataset.a;
    if (a === 'ant' || a === 'prox') { seg = somaDias(seg, a === 'ant' ? -7 : 7); desenhar(); return; }
    if (a === 'novo') { editarBloco(null, iso() >= seg && iso() <= somaDias(seg, 6) ? iso() : seg, { ini: 480, depois: desenhar }); return; }
    if (a === 'ics') { exportarAgenda(); return; }
    const g = e.target.closest('.gb');
    if (g) { folhaBloco(K.blocosDoDia(g.dataset.d).find(b => b.id === g.dataset.b), g.dataset.d, desenhar); return; }
    const col = e.target.closest('.gs-d');
    if (col) { const ini = h0 + Math.floor((e.clientY - col.getBoundingClientRect().top) / PX / 30) * 30; editarBloco(null, col.dataset.dia, { ini, dur: 60, depois: desenhar }); }
  };
  const t = setInterval(() => { if (!document.hidden && !temFolha() && !arr) { const i = $('.gs-agora', main); if (i) i.style.top = `${(K.agoraMin() - h0) * PX}px`; } }, 30000);
  return () => { clearInterval(t); solta(); main.removeEventListener('touchmove', prende); };
}
