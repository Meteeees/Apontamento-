/* Dieta (calorias, macros, água), peso, medidas e a tela de Progresso. */
import { S, diaDe, salvarDia, salvarAlimento, apagarAlimento, uid, idx, tend } from './estado.js';
import { ALIMENTOS } from './alimentos.js';
import { EX, MUSCULOS } from './exercicios.js';
import * as C from './calc.js';
import { $, esc, ico, toast, folha, confirmar, anel, barra, grafLinha, grafBarras, fmtKg, fmtData, fmtDataCurta, parametros, aoAtualizar } from './ui.js';

const REFS = [['cafe', 'Café da manhã', 'sol'], ['almoco', 'Almoço', 'garfo'], ['lanche', 'Lanche', 'garfo'], ['jantar', 'Jantar', 'lua'], ['ceia', 'Ceia', 'lua']];
const norm = s => s.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
const todosAlimentos = () => [...S.alimentos.map(a => ({ ...a, meu: 1 })), ...ALIMENTOS];
const alimento = id => todosAlimentos().find(a => a.id === id);
const metasHoje = () => { const med = C.gastoMedido(S.dias); return C.metas(S.perfil, tend().at(-1)?.t, med.ok ? med.gasto : null); };
const refPadrao = () => { const h = new Date().getHours(); return h < 10 ? 'cafe' : h < 15 ? 'almoco' : h < 18 ? 'lanche' : h < 22 ? 'jantar' : 'ceia'; };

let dataSel = null;

// ======================= Dieta =======================
export function telaDieta(main) {
  dataSel = parametros().get('d') || (dataSel && dataSel <= C.iso() ? dataSel : C.iso());
  const desenhar = () => {
    const d = diaDe(dataSel), t = C.totais(d), m = metasHoje();
    const hoje = dataSel === C.iso();
    const rotData = hoje ? 'Hoje' : dataSel === C.somaDias(C.iso(), -1) ? 'Ontem' : fmtData(C.deIso(dataSel).getTime(), true);
    const ontem = diaDe(C.somaDias(dataSel, -1));
    main.innerHTML = `<div class="pag">
      <header class="topo"><h1>Dieta</h1>
        <div class="nav-data"><button class="ib s" data-a="ant" aria-label="Dia anterior">${ico('voltar')}</button><b>${esc(rotData)}</b><button class="ib s" data-a="prox" aria-label="Próximo dia" ${hoje ? 'disabled' : ''}>${ico('seta')}</button></div></header>
      <div class="duas"><div class="meia"><div class="card resumo-dieta">
        ${anel(t.k / m.kcal, { tam: 132, esp: 12, cor: t.k > m.kcal * 1.05 ? 'var(--bad)' : 'var(--acc)', html: `<b>${Math.round(t.k)}</b><small>de ${m.kcal} kcal</small>` })}
        <div class="macros">
          <p class="restam">${t.k <= m.kcal ? `Restam <b>${Math.round(m.kcal - t.k)}</b> kcal` : `<b>${Math.round(t.k - m.kcal)}</b> kcal acima`}</p>
          <div class="macro"><span>Proteína</span><span class="num">${Math.round(t.p)}/${m.prot} g</span>${barra(t.p / m.prot, 'var(--prot)')}</div>
          <div class="macro"><span>Carboidrato</span><span class="num">${Math.round(t.c)}/${m.carb} g</span>${barra(t.c / m.carb, 'var(--carb)')}</div>
          <div class="macro"><span>Gordura</span><span class="num">${Math.round(t.f)}/${m.gord} g</span>${barra(t.f / m.gord, 'var(--gord)')}</div>
        </div>
      </div>
      <div class="card agua-card">
        <div class="cab"><h3>${ico('agua')} Água</h3><span class="num">${C.fmtN((d.agua || 0) / 1000, 2)} / ${C.fmtN(m.agua / 1000, 1)} L</span></div>
        <div class="copos">${Array.from({ length: Math.max(8, Math.ceil(m.agua / 250)) }, (_, i) => `<i class="${(d.agua || 0) >= (i + 1) * 250 ? 'on' : (d.agua || 0) > i * 250 ? 'meio' : ''}"></i>`).join('')}</div>
        <div class="lin4"><button class="btn s mini-b" data-a="agua" data-ml="-250" aria-label="Tirar 250 ml">${ico('menos')}</button><button class="btn s mini-b" data-a="agua" data-ml="200">+200</button><button class="btn s mini-b" data-a="agua" data-ml="300">+300</button><button class="btn s mini-b" data-a="agua" data-ml="500">+500</button></div>
      </div>
      </div><div class="meia">${REFS.map(([ref, nome, ic]) => {
        const its = d.itens.filter(i => i.ref === ref), tk = its.reduce((a, i) => a + i.k, 0), tp = its.reduce((a, i) => a + i.p, 0);
        return `<div class="card refeicao"><div class="cab"><h3>${ico(ic)} ${nome}</h3><span class="mut peq">${its.length ? `${Math.round(tk)} kcal · ${Math.round(tp)} g prot.` : ''}</span></div>
          ${its.map(i => `<button class="item" data-a="item" data-id="${i.id}"><div class="item-t"><b>${esc(i.n)}</b><small>${esc(qtdTxt(i))}</small></div><span class="num">${Math.round(i.k)}<small> kcal</small></span></button>`).join('')}
          <button class="btn s mini-b add-ref" data-a="add" data-ref="${ref}">${ico('mais')} Adicionar</button></div>`;
      }).join('')}
      ${!d.itens.length && ontem.itens.length ? `<button class="btn s" data-a="copiar">${ico('copiar')} Repetir as refeições de ${hoje ? 'ontem' : 'do dia anterior'}</button>` : ''}
      </div></div><p class="mut peq centro">Meta: ${m.kcal} kcal (${S.perfil.objetivoPeso === 'perder' ? 'déficit para perder gordura' : S.perfil.objetivoPeso === 'ganhar' ? 'superávit para ganhar massa' : 'manutenção'}). Ajuste em ${ico('ajustes', 'pq')} Ajustes.</p>
    </div>`;
  };
  main.onclick = async e => {
    const b = e.target.closest('[data-a]');
    if (!b) return;
    const a = b.dataset.a, d = diaDe(dataSel);
    if (a === 'ant') { dataSel = C.somaDias(dataSel, -1); desenhar(); }
    if (a === 'prox' && dataSel < C.iso()) { dataSel = C.somaDias(dataSel, 1); desenhar(); }
    if (a === 'agua') { d.agua = Math.max(0, (d.agua || 0) + +b.dataset.ml); await salvarDia(d); desenhar(); }
    if (a === 'add') adicionarAlimento(dataSel, b.dataset.ref, desenhar);
    if (a === 'item') editarItem(dataSel, b.dataset.id, desenhar);
    if (a === 'copiar') {
      const ontem = diaDe(C.somaDias(dataSel, -1));
      d.itens = ontem.itens.map(i => ({ ...i, id: uid() }));
      await salvarDia(d); toast('Refeições copiadas.'); desenhar();
    }
  };
  desenhar();
  aoAtualizar(desenhar);
}

const qtdTxt = i => `${C.fmtN(i.q, 2)} ${i.u}${i.u !== 'g' && i.u !== 'ml' && i.g ? ` (${C.fmtN(i.g, 0)} g)` : ''} · ${C.fmtN(i.p, 1)} g prot.`;

function recentes() {
  const vistos = new Map();
  const dias = Object.values(S.dias).sort((a, b) => (a.id < b.id ? 1 : -1));
  for (const d of dias) {
    for (const i of [...d.itens].reverse()) {
      const k = i.aid || 'r:' + i.n;
      if (!vistos.has(k)) vistos.set(k, i);
      if (vistos.size >= 25) break;
    }
    if (vistos.size >= 25) break;
  }
  return [...vistos.values()];
}

function calcItem(a, q, u) {
  const un = (a.u || []).find(x => x[0] === u);
  const g = un ? q * un[1] : q;
  const f = g / 100;
  return { g, k: a.k * f, p: a.p * f, c: a.c * f, f: a.f * f };
}

function adicionarAlimento(dataId, ref, depois) {
  let aba = recentes().length ? 'recentes' : 'todos', busca = '';
  const f = folha(`<div id="alPasso1"><h3 class="ft">Adicionar alimento</h3>
      <label class="busca">${ico('busca')}<input id="alBusca" placeholder="Buscar alimento" autocomplete="off"></label>
      <div class="seg" id="alAbas"><button data-ab="recentes">Recentes</button><button data-ab="todos">Todos</button><button data-ab="meus">Meus</button></div>
      <div class="lista-ex" id="alLista"></div>
      <div class="lin2"><button class="btn s" data-a="rapida">${ico('raio')} Adição rápida</button><button class="btn s" data-a="criar">${ico('mais')} Criar alimento</button></div></div>
    <div id="alPasso2" hidden></div>`, { classe: 'alta' });
  const el = f.el, lista = el.querySelector('#alLista');
  const desenhar = () => {
    el.querySelectorAll('#alAbas button').forEach(b => b.classList.toggle('on', b.dataset.ab === (busca ? '' : aba)));
    const q = norm(busca).split(/\s+/).filter(Boolean);
    let itens;
    if (q.length) {
      // nome que começa com a busca vem primeiro, depois palavra que começa com ela, depois o resto
      const nota = a => { const n = norm(a.n); return n.startsWith(q[0]) ? 0 : (' ' + n).includes(' ' + q[0]) ? 1 : 2; };
      itens = todosAlimentos().filter(a => q.every(w => norm(a.n).includes(w))).map(a => ({ a, o: nota(a) })).sort((x, y) => x.o - y.o);
    }
    else if (aba === 'recentes') itens = recentes().map(i => ({ a: i.aid ? alimento(i.aid) : null, ult: i })).filter(x => x.a || x.ult);
    else if (aba === 'meus') itens = S.alimentos.map(a => ({ a: { ...a, meu: 1 } }));
    else itens = ALIMENTOS.map(a => ({ a }));
    lista.innerHTML = itens.map(({ a, ult }) => a
      ? `<button class="item" data-id="${a.id}" ${ult ? `data-q="${ult.q}" data-u="${esc(ult.u)}"` : ''}><div class="item-t"><b>${esc(a.n)}${a.meu ? ' <span class="tag-meu">meu</span>' : ''}</b><small>${ult ? esc(qtdTxt(ult)) : `${Math.round(a.k)} kcal · ${C.fmtN(a.p, 1)} g prot. em 100 ${a.l ? 'ml' : 'g'}`}</small></div>${ico('mais')}</button>`
      : `<button class="item" data-rapida="${esc(JSON.stringify(ult))}"><div class="item-t"><b>${esc(ult.n)}</b><small>${Math.round(ult.k)} kcal · ${C.fmtN(ult.p, 1)} g prot.</small></div>${ico('mais')}</button>`).join('')
      || `<p class="mut centro">${aba === 'meus' && !q.length ? 'Você ainda não criou alimentos.' : 'Nada encontrado. Use “Criar alimento” para cadastrar.'}</p>`;
  };
  const passo2 = (a, q0, u0) => {
    const unids = [[a.l ? 'ml' : 'g', 1], ...(a.u || [])];
    const u = u0 && unids.some(x => x[0] === u0) ? u0 : (a.u?.[0]?.[0] || unids[0][0]);
    const q = q0 || (u === 'g' || u === 'ml' ? 100 : 1);
    const p2 = el.querySelector('#alPasso2');
    el.querySelector('#alPasso1').hidden = true;
    p2.hidden = false;
    p2.innerHTML = `<h3 class="ft">${esc(a.n)}</h3>
      <div class="lin2"><label class="campo"><span>Quantidade</span><input id="alQ" inputmode="decimal" value="${C.fmtN(q, 2)}"></label>
      <label class="campo"><span>Medida</span><select id="alU">${unids.map(([n, g]) => `<option value="${esc(n)}" ${n === u ? 'selected' : ''}>${esc(n)}${g !== 1 ? ` (${g} ${a.l ? 'ml' : 'g'})` : ''}</option>`).join('')}</select></label></div>
      <div class="chips" id="alMult">${[0.5, 1, 1.5, 2, 3].map(x => `<button class="chip" data-m="${x}">${C.fmtN(x, 1)}×</button>`).join('')}</div>
      <div class="calc-al" id="alCalc"></div>
      <label class="campo"><span>Refeição</span><select id="alRef">${REFS.map(([k, n]) => `<option value="${k}" ${k === ref ? 'selected' : ''}>${n}</option>`).join('')}</select></label>
      <div class="lin2"><button class="btn s" id="alVoltar">${ico('voltar')} Voltar</button><button class="btn p" id="alOk">${ico('check')} Adicionar</button></div>`;
    const calc = () => {
      const r = calcItem(a, C.num(p2.querySelector('#alQ').value) || 0, p2.querySelector('#alU').value);
      p2.querySelector('#alCalc').innerHTML = `<div><b>${Math.round(r.k)}</b><small>kcal</small></div><div><b>${C.fmtN(r.p, 1)}</b><small>prot. (g)</small></div><div><b>${C.fmtN(r.c, 1)}</b><small>carbo (g)</small></div><div><b>${C.fmtN(r.f, 1)}</b><small>gord. (g)</small></div>`;
    };
    p2.oninput = calc; p2.onchange = calc; calc();
    p2.querySelector('#alMult').onclick = e => {
      const b = e.target.closest('[data-m]');
      if (b) { p2.querySelector('#alQ').value = C.fmtN((p2.querySelector('#alU').value === 'g' || p2.querySelector('#alU').value === 'ml' ? 100 : 1) * +b.dataset.m, 2); calc(); }
    };
    p2.querySelector('#alVoltar').onclick = () => { p2.hidden = true; el.querySelector('#alPasso1').hidden = false; };
    p2.querySelector('#alOk').onclick = async () => {
      const qq = C.num(p2.querySelector('#alQ').value), uu = p2.querySelector('#alU').value;
      if (!(qq > 0)) return toast('Informe a quantidade.');
      const r = calcItem(a, qq, uu), d = diaDe(dataId);
      d.itens = [...d.itens, { id: uid(), ref: p2.querySelector('#alRef').value, n: a.n, aid: a.id, q: qq, u: uu, ...r }];
      await salvarDia(d);
      f.fechar();
      toast(`${a.n}: ${Math.round(r.k)} kcal adicionadas.`);
      depois();
    };
    setTimeout(() => p2.querySelector('#alQ').select(), 100);
  };
  el.querySelector('#alBusca').oninput = e => { busca = e.target.value; desenhar(); };
  el.querySelector('#alAbas').onclick = e => { const b = e.target.closest('[data-ab]'); if (b) { aba = b.dataset.ab; busca = ''; el.querySelector('#alBusca').value = ''; desenhar(); } };
  lista.onclick = async e => {
    const b = e.target.closest('[data-id],[data-rapida]');
    if (!b) return;
    if (b.dataset.rapida) {
      const r = JSON.parse(b.dataset.rapida), d = diaDe(dataId);
      d.itens = [...d.itens, { ...r, id: uid(), ref }];
      await salvarDia(d); f.fechar(); toast('Adicionado.'); depois();
      return;
    }
    const a = alimento(b.dataset.id);
    if (a) passo2(a, b.dataset.q ? +b.dataset.q : 0, b.dataset.u);
  };
  el.querySelector('[data-a="rapida"]').onclick = () => {
    const p2 = el.querySelector('#alPasso2');
    el.querySelector('#alPasso1').hidden = true; p2.hidden = false;
    p2.innerHTML = `<h3 class="ft">Adição rápida</h3><p class="mut peq">Para quando você já sabe os números (rótulo, restaurante).</p>
      <label class="campo"><span>Nome (opcional)</span><input id="rqN" placeholder="Ex.: Marmita do almoço"></label>
      <div class="lin2"><label class="campo"><span>Calorias</span><input id="rqK" inputmode="decimal"></label><label class="campo"><span>Proteína (g)</span><input id="rqP" inputmode="decimal"></label></div>
      <div class="lin2"><label class="campo"><span>Carboidrato (g)</span><input id="rqC" inputmode="decimal"></label><label class="campo"><span>Gordura (g)</span><input id="rqF" inputmode="decimal"></label></div>
      <label class="campo"><span>Refeição</span><select id="rqR">${REFS.map(([k, n]) => `<option value="${k}" ${k === ref ? 'selected' : ''}>${n}</option>`).join('')}</select></label>
      <div class="lin2"><button class="btn s" id="rqV">${ico('voltar')} Voltar</button><button class="btn p" id="rqOk">${ico('check')} Adicionar</button></div>`;
    p2.querySelector('#rqV').onclick = () => { p2.hidden = true; el.querySelector('#alPasso1').hidden = false; };
    p2.querySelector('#rqOk').onclick = async () => {
      const v = id => C.num(p2.querySelector(id).value) || 0;
      const k = v('#rqK'), p = v('#rqP');
      if (!(k > 0) && !(p > 0)) return toast('Informe pelo menos as calorias.');
      const c = v('#rqC'), fat = v('#rqF'), d = diaDe(dataId);
      d.itens = [...d.itens, { id: uid(), ref: p2.querySelector('#rqR').value, n: p2.querySelector('#rqN').value.trim() || 'Adição rápida', q: 1, u: 'porção', g: 0, k: k || p * 4 + c * 4 + fat * 9, p, c, f: fat }];
      await salvarDia(d); f.fechar(); toast('Adicionado.'); depois();
    };
  };
  el.querySelector('[data-a="criar"]').onclick = () => {
    const p2 = el.querySelector('#alPasso2');
    el.querySelector('#alPasso1').hidden = true; p2.hidden = false;
    p2.innerHTML = `<h3 class="ft">Criar alimento</h3><p class="mut peq">Copie do rótulo: os valores são por porção.</p>
      <label class="campo"><span>Nome</span><input id="caN" placeholder="Ex.: Pão de queijo da padaria" value="${esc(busca)}"></label>
      <div class="lin2"><label class="campo"><span>Porção (g ou ml)</span><input id="caG" inputmode="decimal" value="100"></label><label class="campo"><span>Nome da porção</span><input id="caU" placeholder="Ex.: unidade, fatia"></label></div>
      <div class="lin2"><label class="campo"><span>Calorias</span><input id="caK" inputmode="decimal"></label><label class="campo"><span>Proteína (g)</span><input id="caP" inputmode="decimal"></label></div>
      <div class="lin2"><label class="campo"><span>Carboidrato (g)</span><input id="caC" inputmode="decimal"></label><label class="campo"><span>Gordura (g)</span><input id="caF" inputmode="decimal"></label></div>
      <label class="tog"><input type="checkbox" id="caL"><span>É líquido (medido em ml)</span></label>
      <div class="lin2"><button class="btn s" id="caV">${ico('voltar')} Voltar</button><button class="btn p" id="caOk">${ico('check')} Salvar</button></div>`;
    p2.querySelector('#caV').onclick = () => { p2.hidden = true; el.querySelector('#alPasso1').hidden = false; };
    p2.querySelector('#caOk').onclick = async () => {
      const v = id => C.num(p2.querySelector(id).value) || 0;
      const n = p2.querySelector('#caN').value.trim(), g = v('#caG');
      if (!n) return toast('Dê um nome ao alimento.');
      if (!(g > 0)) return toast('Informe o tamanho da porção.');
      const fator = 100 / g, un = p2.querySelector('#caU').value.trim();
      const a = { id: 'a-' + uid(), n, k: v('#caK') * fator, p: v('#caP') * fator, c: v('#caC') * fator, f: v('#caF') * fator, l: p2.querySelector('#caL').checked ? 1 : 0, u: un ? [[un, g]] : [] };
      await salvarAlimento(a);
      toast('Alimento salvo em Meus.');
      passo2({ ...a, meu: 1 }, un ? 1 : g, un || undefined);
    };
  };
  desenhar();
}

function editarItem(dataId, id, depois) {
  const d = diaDe(dataId), it = d.itens.find(i => i.id === id);
  if (!it) return;
  const a = it.aid ? alimento(it.aid) : null;
  const f = folha(`<h3 class="ft">${esc(it.n)}</h3>
    ${a ? `<div class="lin2"><label class="campo"><span>Quantidade</span><input id="eiQ" inputmode="decimal" value="${C.fmtN(it.q, 2)}"></label>
      <label class="campo"><span>Medida</span><select id="eiU">${[[a.l ? 'ml' : 'g', 1], ...(a.u || [])].map(([n]) => `<option ${n === it.u ? 'selected' : ''}>${esc(n)}</option>`).join('')}</select></label></div>`
      : `<p class="mut">${Math.round(it.k)} kcal · ${C.fmtN(it.p, 1)} g de proteína</p>`}
    <label class="campo"><span>Refeição</span><select id="eiR">${REFS.map(([k, n]) => `<option value="${k}" ${k === it.ref ? 'selected' : ''}>${n}</option>`).join('')}</select></label>
    ${a && a.meu ? `<button class="btn perigo-s" data-a="apagar-al">${ico('lixo')} Apagar "${esc(a.n)}" dos meus alimentos</button>` : ''}
    <div class="lin2"><button class="btn perigo-s" data-a="tirar">${ico('lixo')} Remover</button><button class="btn p" data-a="ok">${ico('check')} Salvar</button></div>`);
  f.el.onclick = async e => {
    const b = e.target.closest('[data-a]');
    if (!b) return;
    if (b.dataset.a === 'tirar') d.itens = d.itens.filter(i => i.id !== id);
    if (b.dataset.a === 'apagar-al') { if (!await confirmar(`Apagar "${a.n}" dos seus alimentos?`, { ok: 'Apagar', perigo: true, detalhe: 'O que você já registrou continua no histórico.' })) return; await apagarAlimento(a.id); f.fechar(); depois(); return; }
    if (b.dataset.a === 'ok') {
      it.ref = f.el.querySelector('#eiR').value;
      if (a) {
        const q = C.num(f.el.querySelector('#eiQ').value);
        if (!(q > 0)) return toast('Informe a quantidade.');
        Object.assign(it, { q, u: f.el.querySelector('#eiU').value }, calcItem(a, q, f.el.querySelector('#eiU').value));
      }
    }
    d.itens = [...d.itens];
    await salvarDia(d);
    f.fechar();
    depois();
  };
}

// ======================= peso e medidas =======================
export function pedirPeso(depois, dataId = C.iso()) {
  const atual = diaDe(dataId).peso || tend().at(-1)?.kg || S.perfil.peso;
  const f = folha(`<h3 class="ft">Peso de ${dataId === C.iso() ? 'hoje' : fmtData(C.deIso(dataId).getTime())}</h3>
    <div class="peso-in"><button class="ib" data-d="-0.1" aria-label="Menos 100 g">${ico('menos')}</button><input id="pzV" inputmode="decimal" value="${C.fmtN(atual, 1)}"><span>kg</span><button class="ib" data-d="0.1" aria-label="Mais 100 g">${ico('mais')}</button></div>
    <p class="mut peq centro">Pese-se de manhã, em jejum e depois do banheiro, para comparar dias parecidos.</p>
    <button class="btn p" id="pzOk">${ico('check')} Salvar</button>`);
  const inp = f.el.querySelector('#pzV');
  f.el.onclick = async e => {
    const b = e.target.closest('[data-d]');
    if (b) { inp.value = C.fmtN(Math.max(20, (C.num(inp.value) || atual) + +b.dataset.d), 1); return; }
    if (e.target.closest('#pzOk')) {
      const v = C.num(inp.value);
      if (!(v >= 25 && v <= 350)) return toast('Peso inválido.');
      const d = diaDe(dataId);
      d.peso = Math.round(v * 100) / 100;
      await salvarDia(d);
      f.fechar();
      toast('Peso registrado.');
      depois?.();
    }
  };
}

const MEDIDAS = [['cintura', 'Cintura'], ['abdomen', 'Abdômen'], ['quadril', 'Quadril'], ['peito', 'Peito'], ['braco', 'Braço'], ['coxa', 'Coxa'], ['pescoco', 'Pescoço']];
function pedirMedidas(depois) {
  const ult = ultimasMedidas();
  const f = folha(`<h3 class="ft">Medidas de hoje (cm)</h3><p class="mut peq">Meça sempre no mesmo lugar, de manhã. Cintura na altura do umbigo; pescoço logo abaixo do pomo de adão.</p>
    <div class="grade-medidas">${MEDIDAS.map(([k, n]) => `<label class="campo"><span>${n}</span><input data-k="${k}" inputmode="decimal" placeholder="${ult[k] ? C.fmtN(ult[k].v, 1) : ''}"></label>`).join('')}</div>
    <button class="btn p" id="mdOk">${ico('check')} Salvar</button>`);
  f.el.querySelector('#mdOk').onclick = async () => {
    const md = {};
    f.el.querySelectorAll('[data-k]').forEach(i => { const v = C.num(i.value); if (v > 0) md[i.dataset.k] = v; });
    if (!Object.keys(md).length) return toast('Preencha pelo menos uma medida.');
    const d = diaDe(C.iso());
    d.medidas = { ...(d.medidas || {}), ...md };
    await salvarDia(d);
    f.fechar(); toast('Medidas salvas.'); depois();
  };
}
function ultimasMedidas() {
  const out = {};
  for (const d of Object.values(S.dias).sort((a, b) => (a.id < b.id ? -1 : 1))) {
    for (const [k, v] of Object.entries(d.medidas || {})) { out[k] = { v, id: d.id, ant: out[k]?.v }; }
  }
  return out;
}

// ======================= Progresso =======================
let abaProg = 'corpo', faixaPeso = 90, exGraf = null;
export function telaProgresso(main) {
  const desenhar = () => {
    main.innerHTML = `<div class="pag"><header class="topo"><h1>Progresso</h1><span></span></header>
      <div class="seg" id="pgAba"><button data-ab="corpo" class="${abaProg === 'corpo' ? 'on' : ''}">Corpo e dieta</button><button data-ab="treino" class="${abaProg === 'treino' ? 'on' : ''}">Treino</button><button data-ab="ia" class="${abaProg === 'ia' ? 'on' : ''}">IA</button></div>
      ${abaProg === 'corpo' ? progCorpo() : abaProg === 'treino' ? progTreino() : progIA()}</div>`;
  };
  main.onclick = e => {
    const b = e.target.closest('[data-ab],[data-a],[data-fx]');
    if (!b) return;
    if (b.dataset.ab) { abaProg = b.dataset.ab; desenhar(); }
    if (b.dataset.fx) { faixaPeso = +b.dataset.fx; desenhar(); }
    if (b.dataset.a === 'peso') pedirPeso(desenhar);
    if (b.dataset.a === 'medidas') pedirMedidas(desenhar);
  };
  main.onchange = e => { if (e.target.id === 'pgEx') { exGraf = e.target.value; desenhar(); } };
  desenhar();
  aoAtualizar(desenhar);
}

function progCorpo() {
  const p = S.perfil, tnd = tend(), ult = tnd.at(-1), ritmo = C.ritmo(tnd), med = C.gastoMedido(S.dias), m = metasHoje();
  const lim = faixaPeso ? C.numDia(C.iso()) - faixaPeso : -Infinity;
  const vis = tnd.filter(x => x.n >= lim);
  let eta = '';
  if (ult && p.metaPeso && ritmo && Math.abs(ritmo) > 0.02 && Math.sign(p.metaPeso - ult.t) === Math.sign(ritmo)) {
    const sem = (p.metaPeso - ult.t) / ritmo;
    if (sem > 0 && sem < 260) eta = `No ritmo atual, chega a ${fmtKg(p.metaPeso)} kg em cerca de ${Math.ceil(sem)} semana${Math.ceil(sem) > 1 ? 's' : ''}.`;
  }
  const md = ultimasMedidas();
  const bf = C.gorduraMarinha(p.sexo, p.altura, md.cintura?.v || md.abdomen?.v, md.pescoco?.v, md.quadril?.v);
  const ult14 = Array.from({ length: 14 }, (_, i) => C.somaDias(C.iso(), i - 13));
  const kcal14 = ult14.map(id => Math.round(C.totais(S.dias[id]).k));
  return `
    <div class="card">
      <div class="cab"><h3>${ico('balanca')} Peso</h3><button class="btn s mini-b" data-a="peso">${ico('mais')} Registrar</button></div>
      ${ult ? `<div class="lin-num"><b class="grande">${fmtKg(ult.t)}</b><span>kg de tendência</span></div>
        <p class="mut peq">Última pesagem: ${fmtKg(ult.kg)} kg (${fmtDataCurta(C.deIso(ult.id).getTime())})${ritmo != null ? ` · ${ritmo > 0 ? '+' : ''}${C.fmtN(ritmo, 2)} kg por semana` : ''}${p.metaPeso ? ` · meta ${fmtKg(p.metaPeso)} kg` : ''}</p>
        ${eta ? `<p class="ok-txt peq">${ico('raio', 'pq')} ${eta}</p>` : ''}
        <div class="chips">${[[30, '30 dias'], [90, '3 meses'], [365, '1 ano'], [0, 'Tudo']].map(([v, n]) => `<button class="chip ${faixaPeso === v ? 'on' : ''}" data-fx="${v}">${n}</button>`).join('')}</div>
        ${grafLinha({ pontos: vis.map(x => ({ x: C.deIso(x.id).getTime(), y: x.kg })), linha: vis.length > 1 ? vis.map(x => ({ x: C.deIso(x.id).getTime(), y: x.t })) : null })}
        <p class="mut peq">Bolinhas: pesagens. Linha: tendência (tira o vaivém de água e sal).</p>`
        : '<p class="mut">Registre seu peso para ver o gráfico.</p>'}
    </div>
    <div class="card"><h3>${ico('fogo')} Gasto calórico real</h3>
      ${med.ok ? `<div class="lin-num"><b class="grande">${med.gasto}</b><span>kcal por dia</span></div>
        <p class="mut peq">Pelas últimas 4 semanas: você comeu em média ${med.media} kcal e seu peso variou ${med.kgSemana > 0 ? '+' : ''}${C.fmtN(med.kgSemana, 2)} kg/semana. A fórmula estimava ${m.formula} kcal.${p.usarMedido ? ' Suas metas já usam esse valor.' : ' Dá para usar esse valor nas metas em Ajustes.'}</p>`
        : `<p class="mut peq">Calculo seu gasto real (como os apps de dieta adaptativos) quando houver 4 semanas de registros. Faltam ${med.faltamDias} dia(s) com refeições anotadas e ${med.faltamPesos} pesagem(ns).</p>`}
    </div>
    <div class="card"><h3>Calorias nos últimos 14 dias</h3>
      ${grafBarras({ valores: kcal14, rotulos: ult14.map(id => C.deIso(id).getDate()), faixa: [m.kcal * 0.95, m.kcal * 1.05], fmt: v => C.fmtN(v / 1000, 1) + 'k' })}
      <p class="mut peq">Faixa verde: sua meta (${m.kcal} kcal) ± 5%.</p></div>
    <div class="card"><div class="cab"><h3>${ico('regua')} Medidas</h3><button class="btn s mini-b" data-a="medidas">${ico('mais')} Registrar</button></div>
      ${Object.keys(md).length ? `<div class="tab-medidas">${MEDIDAS.filter(([k]) => md[k]).map(([k, n]) => `<div><span>${n}</span><b>${C.fmtN(md[k].v, 1)} cm</b>${md[k].ant ? `<small class="${md[k].v - md[k].ant > 0 ? '' : 'ok-txt'}">${md[k].v - md[k].ant > 0 ? '+' : ''}${C.fmtN(md[k].v - md[k].ant, 1)}</small>` : '<small></small>'}</div>`).join('')}</div>` : '<p class="mut peq">Cintura, braço, coxa… As medidas mostram mudanças que a balança esconde.</p>'}
      ${bf ? `<p class="peq">Gordura corporal estimada (método da Marinha dos EUA): <b>${C.fmtN(bf, 1)}%</b></p>` : `<p class="mut peq">Com cintura, pescoço${p.sexo === 'f' ? ' e quadril' : ''} eu estimo seu percentual de gordura.</p>`}
    </div>`;
}

function progTreino() {
  const ts = S.treinos;
  if (!ts.length) return `<div class="card vazio-card">${ico('treino')}<p class="mut">Seus gráficos de treino aparecem depois do primeiro treino finalizado.</p><a class="btn p" href="#/treino/gerar">${ico('raio')} Montar treino</a></div>`;
  const d0 = new Date(); d0.setHours(0, 0, 0, 0);
  const seg = new Date(d0); seg.setDate(d0.getDate() - ((d0.getDay() + 6) % 7) - 7 * 11);
  const feitos = new Set(ts.map(t => C.iso(new Date(t.inicio))));
  const semanas = Array.from({ length: 12 }, (_, w) => Array.from({ length: 7 }, (_, k) => { const d = new Date(seg); d.setDate(seg.getDate() + w * 7 + k); return { id: C.iso(d), fut: d > d0 }; }));
  const porSemana = semanas.map(s => s.filter(x => feitos.has(x.id)).length).slice(-8);
  const ss = C.seriesSemana(ts);
  const ix = idx();
  const recs = Object.entries(ix).map(([id, s]) => ({ id, r: C.recordes(s) })).filter(x => EX[x.id] && x.r.e1rm > 0).sort((a, b) => b.r.e1rm - a.r.e1rm).slice(0, 8);
  const comHist = Object.keys(ix).filter(id => EX[id]).sort((a, b) => ix[b].length - ix[a].length);
  if (!exGraf || !ix[exGraf]) exGraf = comHist[0];
  const ses = ix[exGraf] || [];
  const usaKg = ses.some(s => s.kgMax > 0);
  return `
    <div class="card"><h3>${ico('calendario')} Frequência (12 semanas)</h3>
      <div class="calor">${semanas.map(s => `<div>${s.map(x => `<i class="${feitos.has(x.id) ? 'on' : ''} ${x.fut ? 'fut' : ''}" title="${x.id}"></i>`).join('')}</div>`).join('')}</div>
      <p class="mut peq">${ts.length} treinos no total · ${C.sequencia(ts)} semana(s) seguidas com 2+ treinos</p></div>
    <div class="card"><h3>Treinos por semana</h3>${grafBarras({ valores: porSemana, rotulos: porSemana.map((_, i) => i === 7 ? 'atual' : `-${7 - i}`), faixa: [S.perfil.diasSemana, S.perfil.diasSemana] })}</div>
    <div class="card"><h3>Séries por músculo (7 dias)</h3><p class="mut peq">Para hipertrofia, algo entre 10 e 20 séries por semana costuma funcionar bem.</p>
      <div class="vol-musc">${Object.entries(ss).sort((a, b) => b[1] - a[1]).map(([m, v]) => `<div><span>${esc(MUSCULOS[m].n)}</span><div class="vm-barra"><i style="width:${Math.min(100, v / 25 * 100)}%;background:${v >= 10 && v <= 20 ? 'var(--ok)' : v > 20 ? 'var(--warn)' : 'var(--acc)'}"></i><s style="left:40%"></s><s style="left:80%"></s></div><b>${C.fmtN(v, 1)}</b></div>`).join('')}</div></div>
    ${recs.length ? `<div class="card"><h3>${ico('trofeu')} Recordes (1RM estimado)</h3>${recs.map(x => `<a class="item" href="#/ex/${x.id}?aba=hist"><div class="item-t"><b>${esc(EX[x.id].n)}</b><small>maior carga ${fmtKg(x.r.kg)} kg · ${fmtDataCurta(x.r.t.e1rm)}</small></div><span class="num">${fmtKg(Math.round(x.r.e1rm * 2) / 2)} kg</span></a>`).join('')}</div>` : ''}
    <div class="card"><h3>Evolução por exercício</h3>
      <label class="campo"><select id="pgEx">${comHist.map(id => `<option value="${id}" ${id === exGraf ? 'selected' : ''}>${esc(EX[id].n)} (${ix[id].length})</option>`).join('')}</select></label>
      ${grafLinha({ pontos: [...ses].reverse().map(s => ({ x: s.t, y: usaKg ? s.e1rm : s.repsMax })), fmtY: v => C.fmtN(v, 0), area: true })}
      <p class="mut peq">${usaKg ? '1RM estimado (fórmula de Epley) da melhor série de cada treino.' : 'Máximo de repetições em cada treino.'}</p></div>`;
}

function progIA() {
  const as = S.analises;
  if (!as.length) return `<div class="card vazio-card">${ico('ia')}<p class="mut">As análises do Corretor de IA ficam guardadas aqui (só os números, nunca o vídeo).</p><a class="btn p" href="#/ia">${ico('ia')} Abrir o corretor</a></div>`;
  return `<div class="card">${as.map(a => `<a class="item" href="#/ia/r/${a.id}"><div class="nota-ia ${a.nota >= 85 ? 'boa' : a.nota >= 65 ? 'media' : 'ruim'}">${a.nota}</div><div class="item-t"><b>${esc(a.nome)}</b><small>${fmtData(a.data, true)} · ${a.iso ? `${a.reps} s` : `${a.reps} repetições`} · ${a.modo === 'video' ? 'vídeo' : 'ao vivo'}</small></div>${ico('seta')}</a>`).join('')}</div>`;
}
