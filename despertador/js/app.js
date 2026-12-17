import * as som from './som.js';
import { carregarModelo, preBaixar, detectar, criarContador, OSSOS } from './pose.js';

// ---------------- estado (pequeno: cabe no localStorage compartilhado do site) ----------------
const CHAVE = 'dp:v1';
const padrao = () => ({ alarmes: [], flexoes: 10, exig: 'normal', som: 'bipe', disparos: {}, tocando: null });
let st;
try { st = { ...padrao(), ...JSON.parse(localStorage.getItem(CHAVE) || '{}') }; } catch { st = padrao(); }
const salvar = () => { try { localStorage.setItem(CHAVE, JSON.stringify(st)); } catch (e) { console.warn(e); } };

const $ = id => document.getElementById(id);
const DIAS = ['D', 'S', 'T', 'Q', 'Q', 'S', 'S'];
const DIAS_NOME = ['dom', 'seg', 'ter', 'qua', 'qui', 'sex', 'sáb'];
const dd = n => String(n).padStart(2, '0');
const hm = d => `${dd(d.getHours())}:${dd(d.getMinutes())}`;

function telas(id) {
  for (const t of ['inicio', 'dormir', 'tocando', 'flexoes']) $(t).hidden = t !== id;
}

// ---------------- agenda ----------------
function proxima(a, apos = new Date()) {
  for (let d = 0; d <= 7; d++) {
    const x = new Date(apos); x.setDate(x.getDate() + d); x.setHours(a.h, a.m, 0, 0);
    if (x > apos && (!a.dias.length || a.dias.includes(x.getDay()))) return x;
  }
  return null;
}
function recente(a, agora) {
  for (let d = 0; d <= 1; d++) {
    const x = new Date(agora); x.setDate(x.getDate() - d); x.setHours(a.h, a.m, 0, 0);
    if (x <= agora && (!a.dias.length || a.dias.includes(x.getDay()))) return x;
  }
  return null;
}
function proximoAlarme() {
  let m = null;
  for (const a of st.alarmes) if (a.ativo) { const p = proxima(a); if (p && (!m || p < m)) m = p; }
  return m;
}
function falta(d) {
  const min = Math.max(0, Math.round((d - Date.now()) / 60000)), h = Math.floor(min / 60);
  return h ? `${h} h ${dd(min % 60)} min` : `${min} min`;
}
const textoDias = a => !a.dias.length ? 'Uma vez' : a.dias.length === 7 ? 'Todos os dias'
  : a.dias.join() === '1,2,3,4,5' ? 'Seg a sex' : a.dias.join() === '0,6' ? 'Fim de semana'
  : [...a.dias].sort().map(i => DIAS_NOME[i]).join(', ');

// ---------------- tela inicial ----------------
function render() {
  const l = $('lista');
  l.innerHTML = '';
  if (!st.alarmes.length) l.innerHTML = '<div class="card sub" style="margin:0 0 12px">Nenhum alarme ainda.</div>';
  for (const a of [...st.alarmes].sort((x, y) => x.h * 60 + x.m - (y.h * 60 + y.m))) {
    const c = document.createElement('div');
    c.className = 'card alarme linha' + (a.ativo ? '' : ' off');
    const p = a.ativo && proxima(a);
    c.innerHTML = `<div class="info"><div class="hora num">${dd(a.h)}:${dd(a.m)}</div>
      <div class="dias">${textoDias(a)}${p ? ' · toca em ' + falta(p) : ''}</div></div>
      <button class="chave" role="switch" aria-checked="${a.ativo}" aria-label="Ligar alarme"></button>`;
    c.querySelector('.info').onclick = () => editar(a);
    c.querySelector('.chave').onclick = () => { a.ativo = !a.ativo; a.criado = Date.now(); salvar(); render(); };
    l.appendChild(c);
  }
  $('qtd').textContent = st.flexoes;
  $('exig').value = st.exig;
  $('som').value = st.som;
  $('armar').disabled = !st.alarmes.some(a => a.ativo);
}

$('som').innerHTML = Object.entries(som.SONS).map(([k, v]) => `<option value="${k}">${v.nome}</option>`).join('');
$('som').onchange = e => { st.som = e.target.value; salvar(); };
$('ouvir').onclick = () => som.previa(st.som).catch(() => {});
$('exig').onchange = e => { st.exig = e.target.value; salvar(); };
$('menos').onclick = () => { st.flexoes = Math.max(1, st.flexoes - 1); salvar(); render(); };
$('mais').onclick = () => { st.flexoes = Math.min(100, st.flexoes + 1); salvar(); render(); };

// ---------------- editar alarme ----------------
let editando = null, diasSel = [];
function editar(a) {
  editando = a;
  diasSel = a ? [...a.dias] : [1, 2, 3, 4, 5];
  $('hora').value = a ? `${dd(a.h)}:${dd(a.m)}` : '06:00';
  $('excluir').hidden = !a;
  pintarDias();
  $('dlgAlarme').showModal();
}
function pintarDias() {
  $('diasel').innerHTML = DIAS.map((d, i) => `<button aria-pressed="${diasSel.includes(i)}" data-i="${i}">${d}</button>`).join('');
  $('diasTxt').textContent = textoDias({ dias: diasSel }) + (diasSel.length ? '' : ' (desliga depois de tocar)');
}
$('diasel').onclick = e => {
  const i = +e.target.dataset.i;
  if (Number.isNaN(i)) return;
  diasSel = diasSel.includes(i) ? diasSel.filter(x => x !== i) : [...diasSel, i].sort();
  pintarDias();
};
$('novo').onclick = () => editar(null);
$('salvar').onclick = () => {
  const [h, m] = ($('hora').value || '06:00').split(':').map(Number);
  const a = editando || { id: Date.now().toString(36) };
  Object.assign(a, { h, m, dias: diasSel, ativo: true, criado: Date.now() });
  if (!editando) st.alarmes.push(a);
  salvar(); $('dlgAlarme').close(); render();
};
$('excluir').onclick = () => { st.alarmes = st.alarmes.filter(a => a !== editando); salvar(); $('dlgAlarme').close(); render(); };

// ---------------- armar / dormir ----------------
let armado = false, trava = null, tEscuro = null;
async function pedirTrava() {
  try { if ('wakeLock' in navigator && !document.hidden) trava = await navigator.wakeLock.request('screen'); } catch { trava = null; }
}
function escurecerDepois() {
  $('dormir').classList.remove('escuro');
  clearTimeout(tEscuro);
  tEscuro = setTimeout(() => $('dormir').classList.add('escuro'), 15000);
}
$('dormir').onclick = escurecerDepois;

const armarSom = () => { const p = proximoAlarme(); return som.manterVivo('Despertador armado', p ? `Alarme às ${hm(p)}` : ''); };
som.quandoPausar(() => {
  if ($('dormir').hidden) return;
  $('estadoDormir').textContent = '⚠️ Outro app pausou o despertador. Toque em "Rearmar" para ele não falhar.';
  $('rearmar').hidden = false;
});
$('rearmar').onclick = async () => {
  try { await armarSom(); $('rearmar').hidden = true; $('estadoDormir').textContent = 'Rearmado. Boa noite!'; } catch (e) { console.warn(e); }
};

$('armar').onclick = async () => {
  try { await armarSom(); } catch (e) { console.warn('áudio', e); }
  $('rearmar').hidden = true;
  armado = true;
  telas('dormir'); escurecerDepois(); pedirTrava(); tique();
  const est = $('estadoDormir');
  if ('Notification' in window && Notification.permission === 'default') Notification.requestPermission().catch(() => {});
  // Deixa a câmera liberada e a IA baixada agora, para funcionar de manhã mesmo sem internet.
  try {
    const s = await navigator.mediaDevices.getUserMedia({ video: true });
    s.getTracks().forEach(t => t.stop());
  } catch { est.textContent = '⚠️ A câmera não foi liberada. De manhã o app vai pedir de novo.'; }
  if (!est.textContent) {
    est.textContent = 'Preparando a IA…';
    try {
      await preBaixar(p => { est.textContent = `Baixando a IA para funcionar offline… ${Math.round(p * 100)}%`; });
      est.textContent = 'Tudo pronto. Deixe o app aberto e o celular carregando. Boa noite!';
    } catch (e) { console.warn(e); est.textContent = '⚠️ Não consegui baixar a IA agora (sem internet?). De manhã ela tenta de novo.'; }
  }
};
$('desarmar').onclick = () => {
  armado = false; som.parar();
  try { trava?.release(); } catch { /* */ } trava = null;
  telas('inicio'); render();
};
document.addEventListener('visibilitychange', () => {
  if (!document.hidden) {
    if (!$('dormir').hidden || !$('tocando').hidden || !$('flexoes').hidden) pedirTrava();
    tique();
  }
});

// ---------------- relógio e disparo ----------------
function tique() {
  const agora = new Date();
  $('relDormir').textContent = $('relTocando').textContent = hm(agora);
  if (!$('dormir').hidden) {
    const p = proximoAlarme();
    $('proxDormir').textContent = p ? `Alarme às ${hm(p)} · em ${falta(p)}` : 'Nenhum alarme ligado';
  }
  if (st.tocando) return;
  for (const a of st.alarmes) {
    if (!a.ativo) continue;
    const r = recente(a, agora);
    if (r && agora - r < 60 * 60000 && r.getTime() > (a.criado || 0) && st.disparos[a.id] !== r.getTime()) {
      st.disparos[a.id] = r.getTime();
      if (!a.dias.length) a.ativo = false;
      disparar(a);
      return;
    }
  }
}
setInterval(tique, 1000);

let vibra = null;
async function disparar(a) {
  fecharCamera();
  st.tocando = { id: a?.id || null, desde: Date.now() };
  salvar();
  telas('tocando');
  $('metaTocando').textContent = st.flexoes;
  pedirTrava();
  let somOk = true;
  try { await som.tocar(st.som); $('toque').hidden = true; }
  catch { somOk = false; $('toque').hidden = false; } // sem toque prévio o navegador bloqueia o som: pede um toque
  clearInterval(vibra);
  vibra = setInterval(() => navigator.vibrate?.([700, 300, 700]), 2000);
  // Com a tela apagada, ou se o som foi bloqueado, a notificação do sistema toca e vibra também.
  if ((document.hidden || !somOk) && 'serviceWorker' in navigator && 'Notification' in window && Notification.permission === 'granted') {
    try {
      const reg = await navigator.serviceWorker.ready;
      await reg.showNotification('⏰ Hora de acordar!', { body: `Faça ${st.flexoes} flexões para desligar.`, tag: 'dp-alarme', requireInteraction: true, renotify: true, vibrate: [700, 300, 700, 300, 700] });
    } catch (e) { console.warn(e); }
  }
}
$('toque').onclick = async () => {
  try { await som.tocar(st.som); $('toque').hidden = true; } catch { /* tenta no próximo toque */ }
};

function desligar() {
  st.tocando = null; salvar();
  clearInterval(vibra); navigator.vibrate?.(0);
  som.parar(); som.bipeRep(true);
  navigator.serviceWorker?.ready.then(r => r.getNotifications({ tag: 'dp-alarme' })).then(ns => ns.forEach(n => n.close())).catch(() => {});
  armado = false;
  try { trava?.release(); } catch { /* */ } trava = null;
}

// ---------------- flexões ----------------
let fluxo = null, rodando = false, teste = false, tDesistir = null;
$('comecar').onclick = () => abrirFlexoes(false);
$('testar').onclick = () => abrirFlexoes(true);
$('sairTeste').onclick = () => { fecharCamera(); telas('inicio'); render(); };

async function abrirFlexoes(ehTeste) {
  teste = ehTeste;
  telas('flexoes');
  // Válvula de segurança: se em 5 min a IA não contar (luz ruim, câmera estranha), libera a frase.
  clearTimeout(tDesistir); $('desistir').hidden = true;
  if (!teste) tDesistir = setTimeout(() => { $('desistir').hidden = false; }, 5 * 60000);
  $('sairTeste').hidden = !teste;
  $('de').textContent = st.flexoes; $('cont').textContent = '0';
  $('carga').hidden = false; $('cargaBarra').style.width = '0';
  $('cargaTxt').textContent = 'Abrindo a câmera…';
  const video = $('video');
  try {
    fluxo = await navigator.mediaDevices.getUserMedia({ video: { facingMode: 'user', width: { ideal: 640 }, height: { ideal: 480 } }, audio: false });
    video.srcObject = fluxo; await video.play();
  } catch (e) {
    console.warn(e);
    return semCamera('Não consegui abrir a câmera (permissão negada?).');
  }
  $('cargaTxt').textContent = 'Carregando a IA…';
  try {
    await carregarModelo(p => { $('cargaBarra').style.width = Math.round(p * 100) + '%'; });
  } catch (e) {
    console.warn(e);
    return semCamera('Não consegui carregar a IA (sem internet na primeira vez?).');
  }
  $('carga').hidden = true;
  laço(criarContador(st.exig === 'rigida'));
}

function semCamera(msg) {
  fecharCamera();
  if (teste) { telas('inicio'); alert(msg); return; }
  telas('tocando');
  $('semCamera').hidden = false;
  $('semCamera').innerHTML = `${msg}<br><button class="btn peq" id="usarFrase" style="margin-top:10px">Desligar digitando uma frase</button>`;
  $('usarFrase').onclick = abrirFrase;
}

function fecharCamera() {
  rodando = false;
  clearTimeout(tDesistir); $('desistir').hidden = true;
  fluxo?.getTracks().forEach(t => t.stop()); fluxo = null;
}

function laço(contar) {
  const video = $('video'), cv = $('tela'), g = cv.getContext('2d');
  let ultimaRep = performance.now(), ultimoVideo = -1, erros = 0;
  rodando = true;
  const quadro = () => {
    if (!rodando) return;
    requestAnimationFrame(quadro);
    if (video.readyState < 2 || video.currentTime === ultimoVideo) return;
    ultimoVideo = video.currentTime;
    const w = video.videoWidth, h = video.videoHeight;
    if (cv.width !== w) { cv.width = w; cv.height = h; }
    let r;
    try { r = contar(detectar(video), w, h); erros = 0; }
    catch (e) { if (++erros === 60) { console.warn(e); semCamera('A IA parou de funcionar.'); } return; }
    g.clearRect(0, 0, w, h);
    if (r.pts) {
      g.lineWidth = Math.max(4, w / 120); g.lineCap = 'round';
      g.strokeStyle = r.ok ? '#3ccf7e' : '#ffcc33';
      for (const [a, b] of OSSOS) { g.beginPath(); g.moveTo(r.pts[a].x, r.pts[a].y); g.lineTo(r.pts[b].x, r.pts[b].y); g.stroke(); }
      g.fillStyle = '#fff';
      for (const p of r.pts) { g.beginPath(); g.arc(p.x, p.y, g.lineWidth, 0, 7); g.fill(); }
    }
    $('cont').textContent = r.reps;
    $('dica').textContent = r.dica || (r.ok ? 'Boa! Continue.' : '');
    const t = performance.now();
    if (r.nova) {
      ultimaRep = t;
      som.bipeRep(r.reps >= st.flexoes);
      navigator.vibrate?.(60);
      if (!teste && som.estado() === 'alarme') som.volume(0.25); // abaixa enquanto você está fazendo
    }
    if (!teste && som.estado() === 'alarme' && t - ultimaRep > 20000) { som.volume(1); ultimaRep = t; }
    if (r.reps >= st.flexoes) concluir();
  };
  requestAnimationFrame(quadro);
}

function concluir() {
  fecharCamera();
  if (!teste) desligar();
  else som.bipeRep(true);
  $('carga').hidden = false;
  $('cargaBarra').parentElement.hidden = true;
  $('cargaTxt').innerHTML = `<span class="fim" style="font-size:34px">${teste ? 'Funcionou! 💪' : 'Bom dia! ☀️'}</span><br><span style="font-weight:400;color:#9aa1ad">${st.flexoes} flexões feitas. ${teste ? '' : 'Alarme desligado.'}</span>`;
  setTimeout(() => {
    $('cargaBarra').parentElement.hidden = false;
    telas('inicio'); render();
  }, 3500);
}

// ---------------- desligar sem câmera (último recurso) ----------------
const FRASES = ['eu estou acordado e vou levantar agora', 'hoje eu levanto sem enrolar na cama', 'flexao amanha sem desculpa nenhuma'];
function abrirFrase() {
  $('frase').textContent = FRASES[Math.floor(Math.random() * FRASES.length)];
  $('fraseIn').value = ''; $('fraseErro').textContent = '';
  $('dlgFrase').showModal();
}
$('fraseIn').onpaste = e => e.preventDefault();
$('fraseOk').onclick = () => {
  if ($('fraseIn').value.trim().toLowerCase() === $('frase').textContent) { $('dlgFrase').close(); desligar(); telas('inicio'); render(); }
  else $('fraseErro').textContent = 'Não confere. Digite de novo.';
};
$('dlgFrase').addEventListener('cancel', e => e.preventDefault());
$('fraseVoltar').onclick = () => { $('dlgFrase').close(); telas('tocando'); };
$('desistir').onclick = () => { fecharCamera(); telas('tocando'); abrirFrase(); };

// ---------------- instalar ----------------
let pedidoInstalar = null;
addEventListener('beforeinstallprompt', e => {
  e.preventDefault(); pedidoInstalar = e;
  const av = $('avisoInstalar');
  av.hidden = false;
  av.innerHTML = 'Instale o app para abrir em tela cheia, direto da tela inicial. <button class="btn peq" id="instalar" style="margin-top:8px;background:#ffcc33;color:#1d1600">Instalar</button>';
  $('instalar').onclick = async () => { pedidoInstalar.prompt(); await pedidoInstalar.userChoice; av.hidden = true; };
});
if (/iphone|ipad/i.test(navigator.userAgent) && !navigator.standalone) {
  const av = $('avisoInstalar'); av.hidden = false;
  av.textContent = 'Para instalar: toque em Compartilhar e depois em "Adicionar à Tela de Início". No iPhone o som pode não tocar com a tela bloqueada: deixe a tela ligada.';
}
if ('serviceWorker' in navigator) navigator.serviceWorker.register('sw.js').catch(e => console.warn('SW', e));

// ---------------- início ----------------
render();
if (st.tocando) disparar(st.alarmes.find(a => a.id === st.tocando.id)); // fechar o app não desliga o alarme
else telas('inicio');
