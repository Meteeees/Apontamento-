/*
 * Opa Forja: um segundo ícone que abre já ouvindo ("Ok Google, abrir Opa Forja"). Não tem dados próprios: usa o banco e os módulos do
 * Forja (../forja/js), e o que se diz aqui aparece lá. Nada no endereço executa comando: só a fala ou o texto da pessoa.
 */
import * as DB from '../forja/js/db.js';
import { S, carregar, lerTreino } from '../forja/js/estado.js';
import { carregarRotina, lerRotina, temRotina, esquecer } from '../forja/js/rotina-estado.js';
import { carregarFinancas, lerFinancas, temFinancas, esquecerF } from '../forja/js/fin-estado.js';
import { iniciar, ligarTela, sincronizar } from '../forja/js/sincronia.js';
import { atualizarAvisos } from '../forja/js/avisos.js';
import { painelVoz } from '../forja/js/telas-voz.js';
import { ico } from '../forja/js/ui.js';

const el = document.getElementById('opa'), FORJA = '../forja/';
const instalado = matchMedia('(display-mode: standalone)').matches;
/** O widget da tela inicial chama com #ouvir: se o toque cair numa aba, e não no ícone instalado, também abre ouvindo. Um link numa página da internet não consegue isso. */
const chamado = () => { const s = location.hash === '#ouvir' && !/^https?:/.test(document.referrer); if (location.hash) history.replaceState(null, '', location.pathname); return s; };
const veio = chamado();
let painel = null, bip = null, saiu = 0, mexeu = false;

/** Relê o banco inteiro: o Forja (ou outro aparelho) pode ter gravado enquanto este ficou parado. */
async function reler() {
  for (;;) { // se algo for gravado aqui durante a leitura, lê de novo
    const g = DB.gravacoes, l = await Promise.all([lerTreino(), lerRotina(), lerFinancas()]);
    if (g === DB.gravacoes) { l.forEach(f => f()); break; }
  }
  DB.trocaFeita(); esquecer(); esquecerF();
}
ligarTela({ ocupada: () => !!painel?.trabalhando(), mudou: reler });

/** O que aparece antes da primeira frase. */
function inicio() {
  const vazio = !S.perfil && !temRotina() && !temFinancas();
  const abre = vazio ? `<article class="vz-k"><b>Comece pelo Forja</b><p class="mut">O Opa Forja usa os dados dele. ${instalado ? 'Abra o Forja neste aparelho e deixe suas contas e hábitos prontos.' : 'Se o seu Forja já tem dados e aqui aparece vazio, eles estão em outro navegador, como o Chrome: abra por lá.'}</p><a class="btn p" href="${FORJA}" target="_blank" rel="noopener">Abrir o Forja</a></article>` : '';
  if (instalado) return abre;
  return `${abre}<article class="vz-k"><b>Coloque o Opa Forja na tela inicial</b><p class="mut">Pelo ícone, ele abre já ouvindo. Também dá para chamar: “Ok Google, abrir Opa Forja”.</p>${bip ? `<button type="button" class="btn p" data-opa="instalar">${ico('baixar')} Instalar</button>` : '<p class="mut">No Chrome, toque nos três pontinhos, em “Adicionar à tela inicial” e em “Instalar”. Se não aparecer, escolha antes abrir no Chrome.</p>'}</article>`;
}
addEventListener('beforeinstallprompt', e => { e.preventDefault(); bip = e; painel?.redesenhar(); });
addEventListener('appinstalled', () => { bip = null; painel?.redesenhar(); });
el.addEventListener('click', async e => {
  if (!e.target.closest('[data-opa=instalar]') || !bip) return;
  bip.prompt();
  try { await bip.userChoice; } catch (x) { /* desistiu */ }
  bip = null; painel.redesenhar();
});

// carimbo: o Forja que estava dormindo relê o banco ao voltar (js/app.js)
addEventListener('fj-menus', () => { mexeu = true; DB.kvSalvar('app_opa', Date.now()).catch(() => {}); });
document.addEventListener('visibilitychange', async () => {
  if (document.hidden) { saiu = Date.now(); if (mexeu) { mexeu = false; atualizarAvisos({ combina: false }); } return; }
  if (!painel || Date.now() - saiu < 1200) return; // só uma piscada: a barra de avisos, por exemplo
  await reler().catch(() => {});
  painel.recomecar(5 * 6e4);
  if (instalado) painel.ouvir();
});

addEventListener('hashchange', () => { if (chamado()) painel?.ouvir(); }); // já estava aberto quando o widget chamou

(async () => {
  try {
    await iniciar(); // antes de tudo: dali em diante cada gravação já é anotada
    await Promise.all([carregar(), carregarRotina(), carregarFinancas()]);
  } catch (e) {
    el.innerHTML = '<h1>Não consegui abrir os dados.</h1><p class="mut">Feche e abra de novo.</p>';
    return;
  }
  painel = painelVoz(el, {
    ja: instalado || veio, atraso: 700, inicio, fora: true, link: h => FORJA + h,
    topo: `<h1><img src="icones/icone.svg" alt=""> Opa Forja</h1><a class="ib s" href="${FORJA}" target="_blank" rel="noopener" aria-label="Abrir o Forja">${ico('hoje')}</a>`
  });
  sincronizar({ todas: true });
  window.OPA_ABRIU = true;
  if ('serviceWorker' in navigator && window.isSecureContext) navigator.serviceWorker.register('sw.js').catch(() => {});
})();
