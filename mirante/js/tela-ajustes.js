/* Ajustes e diagnóstico. */
import { el, ic, entrar, voltar, aviso, chave } from './ui.js';
import { pref, gravar } from './pref.js';
import { coisa, espaco, listar } from './banco.js';
import { claridade, emPe, somada } from './captura.js';
import { abrirCinquenta } from './tela-cinquenta.js';

const VERSAO = '2027-01-01b'; // a mesma do sw.js, o teste confere
const tela = (nome, app, ...f) => { const corpo = el('div.tela-corpo', {}, f), r = el('section.tela', { 'aria-label': nome }, el('header.tela-topo', {}, el('button.icone', { 'aria-label': 'Voltar', html: ic('voltar'), onclick: () => voltar() }), el('h1', {}, nome)), corpo); document.body.append(r); entrar(() => { r.remove(); app.retomar(); }); return corpo; };

export function abrirAjustes(app) {
  const c = (n, f, k) => chave(n, f, pref[k], v => gravar({ [k]: v })), pasta = el('div', { style: 'padding:14px 0;border-bottom:1px solid var(--linha)' });
  const mostraPasta = async () => { const h = await coisa('pasta').catch(() => null), da = 'showDirectoryPicker' in window; pasta.replaceChildren(el('b', {}, 'Onde salvar'), el('p.apoio', {}, h ? `Na pasta ${h.name}.` : 'Em Downloads, que a Galeria mostra no álbum Download.'), da ? el('div.linha-botoes', {}, el('button.botao', { onclick: async () => { try { const p = await window.showDirectoryPicker({ mode: 'readwrite', startIn: 'pictures' }); await coisa('pasta', p); mostraPasta(); } catch (e) { if (e.name !== 'AbortError') aviso('O Android não liberou essa pasta. Crie uma dentro de Pictures e escolha ela.'); } } }, h ? 'Trocar pasta' : 'Escolher pasta'), h ? el('button.botao', { onclick: async () => { await coisa('pasta', null); mostraPasta(); } }, 'Usar Downloads') : '') : ''); }; mostraPasta();
  const corpo = tela('Ajustes', app, el('h3', {}, 'Fotógrafo'), c('Enquadrar sozinho', 'Aproxima e recorta até o melhor quadro. Desligado, a foto sai como a lente vê.', 'enquadra'), c('Disparar na hora certa', 'Quando a nota passa de 80 e a mão está firme.', 'dispara'), c('Linha de nível', 'Fica dourada quando o celular está reto.', 'nivel'), c('Grade de terços', '', 'grade'),
    el('h3', { style: 'margin-top:22px' }, 'Fotos'), pasta, el('div', { style: 'padding:14px 0;border-bottom:1px solid var(--linha)' }, el('b', {}, 'Fotos de 50 MP'), el('p.apoio', {}, 'Tiradas na câmera da Samsung e reveladas aqui.'), el('div.linha-botoes', {}, el('button.botao', { onclick: () => abrirCinquenta(app) }, 'Como usar os 50 MP'))), c('Salvar cada foto sozinho', 'Já revelada, assim que sai. Melhor com uma pasta escolhida.', 'salva'), c('Selfie como no espelho', 'Sai do jeito que aparece no visor.', 'espelho'), el('h3', { style: 'margin-top:22px' }, 'Aparelho'), c('Som do obturador', '', 'som'), c('Vibrar', 'Avisa que o quadro está pronto sem você olhar.', 'vibra'),
    el('div.linha-botoes', {}, el('button.botao', { onclick: () => abrirDiagnostico(app) }, 'Diagnóstico da câmera')), el('p.apoio', { style: 'margin-top:18px' }, 'O reconhecimento usa o MediaPipe, do Google, rodando dentro do celular. Nenhuma foto sai daqui sem você mandar.'), el('p.apoio', {}, `Versão ${VERSAO}`)); return corpo;
}

/** Detalhe no tamanho de um pixel comparado com o dobro dele: 0,5 é foto só ampliada, 1 ou mais é detalhe de verdade (ou grão). k: amplia o centro antes de medir. */
const finura = (b, k = 1) => {
  const n = 768, x = new OffscreenCanvas(n, n).getContext('2d', { willReadFrequently: true }); x.imageSmoothingQuality = 'high'; x.drawImage(b, (b.width - n / k) / 2, (b.height - n / k) / 2, n / k, n / k, 0, 0, n, n); const d = x.getImageData(0, 0, n, n).data, Y = new Float32Array(n * n); for (let i = 0; i < Y.length; i++) Y[i] = 0.3 * d[i * 4] + 0.59 * d[i * 4 + 1] + 0.11 * d[i * 4 + 2];
  const oitava = (Y, n) => { const h = n >> 1, M = new Float32Array(h * h); let s = 0; for (let j = 0; j < h; j++) for (let i = 0; i < h; i++) { const a = j * 2 * n + i * 2, q = [Y[a], Y[a + 1], Y[a + n], Y[a + n + 1]], m = (q[0] + q[1] + q[2] + q[3]) / 4; M[j * h + i] = m; for (const v of q) s += (v - m) ** 2; } return [Math.sqrt(s / n / n), M, h]; }, [a, M, h] = oitava(Y, n); return (a / (oitava(M, h)[0] || 1)).toFixed(2);
};
const limpa = o => { try { return JSON.stringify(o, (k, v) => /deviceId|groupId/.test(k) ? undefined : v && typeof v === 'object' && 'max' in v && 'min' in v ? `${v.min}..${v.max}${v.step ? ' de ' + v.step : ''}` : v); } catch { return String(o); } };
/** Conta o que o navegador deixou o app usar neste celular. Serve para acertar o app sem ter o aparelho na mão. */
export function abrirDiagnostico(app) {
  const { cam, sens, olho } = app, txt = el('pre.tecnico', {}, 'Lendo'), L = [], poe = (...x) => { L.push(x.join(' ')); txt.textContent = L.join('\n'); };
  const vozes = () => (globalThis.speechSynthesis?.getVoices() || []).filter(v => /^pt/i.test(v.lang)).length, copia = el('button.botao', { onclick: async () => { try { await navigator.clipboard.writeText(L.join('\n')); aviso('Copiado'); } catch { aviso('Selecione o texto e copie.'); } } }, 'Copiar');
  tela('Diagnóstico', app, el('p.apoio', { style: 'margin-bottom:12px' }, 'Aponte para algo com detalhe, toque em Testar e espere uns 30 segundos nesta tela. Depois copie o texto e me mande. Não tem foto nem localização.'), el('div.linha-botoes', { style: 'margin:0 0 14px' }, el('button.principal', { onclick: e => testar(e.currentTarget) }, 'Testar'), copia), txt); basico();
  async function basico() {
    poe('Mirante', VERSAO, new Date().toLocaleString('pt-BR')); poe(navigator.userAgent); poe(`tela ${innerWidth}x${innerHeight} @${devicePixelRatio} memória ${navigator.deviceMemory || '?'} GB núcleos ${navigator.hardwareConcurrency}`); poe('app instalado:', matchMedia('(display-mode: standalone)').matches ? 'sim' : 'não');
    poe('câmeras:', cam.cams.map(c => `${c.n}${c.frente ? 'F' : c.tras ? 'T' : '?'}`).join(' ') || 'ligue a câmera antes'); poe('nomes:', cam.cams.map(c => c.nome).join(' | ')); poe('vídeo:', `${cam.v.videoWidth}x${cam.v.videoHeight}`, limpa(cam.conf)); poe('pode:', limpa(cam.cap)); poe('foto:', limpa(cam.pc)); poe('última foto:', limpa(cam.diario.foto));
    poe('sensores:', sens.tem ? `inclinação ${sens.pitch.toFixed(0)} tombo ${sens.roll.toFixed(0)} direção ${sens.temYaw ? sens.yaw.toFixed(0) : 'não'}` : 'não'); poe('olho:', [...olho.modelos].join(' ') || 'não', `${Math.round(olho.ms || 0)} ms por quadro`, olho.falhas.length ? 'falhou: ' + olho.falhas.join(' ') : '', olho.erro || ''); const g = app.visor?.R?.gl, d = g?.getExtension('WEBGL_debug_renderer_info'); poe('placa:', g ? g.getParameter(d ? d.UNMASKED_RENDERER_WEBGL : g.RENDERER) : 'não', 'escala', (app.visor?.escala || 0).toFixed(2), 'meia precisão', app.visor?.R?.fx ? 'sim' : 'não', 'textura', g?.getParameter(g.MAX_TEXTURE_SIZE) || '?');
    const u = (await listar().catch(() => [])).sort((a, b) => b.id - a.id)[0]; if (u) poe('última do rolo:', `${u.ow}x${u.oh}`, limpa({ modo: u.modo, origem: u.origem, n: u.n, luz: u.cena?.luz?.tipo, corte: u.corte, fundo: u.fundo, aj: u.aj, capta: u.capta })); const e = await espaco(); poe('espaço:', `${(e.usado / 1e6).toFixed(0)} de ${(e.total / 1e9).toFixed(1)} GB`); poe('pasta direta:', 'showDirectoryPicker' in window ? 'sim' : 'não', 'compartilhar:', navigator.canShare?.({ files: [new File([''], 'a.jpg', { type: 'image/jpeg' })] }) ? 'sim' : 'não', 'voz:', vozes());
  }
  async function testar(b) {
    b.disabled = copia.disabled = true; b.textContent = 'Testando'; const { conferir } = await import('./camera.js'), dorme = ms => new Promise(o => setTimeout(o, ms)), luz = x => 'luz ' + claridade(x).toFixed(4);
    const etapa = async (nome, f, ms = 9000) => { // cada passo tem prazo: se um travar, os outros seguem
      const t = performance.now(); let ok = true; try { const r = await Promise.race([f(), new Promise((_, n) => setTimeout(() => n(new Error(`passou de ${ms / 1000} s`)), ms))]); poe(`${nome}:`, ...[r].flat(), `em ${Math.round(performance.now() - t)} ms`); } catch (e) { ok = false; poe(`${nome}: falhou`, e.name, e.message); }
      txt.scrollIntoView({ block: 'end' }); return ok;
    };
    const foto = async () => { const r = await cam.foto(), l = luz(r.bitmap), c = conferir(r.bitmap, cam.v); r.bitmap.close(); return [limpa(cam.diario.foto), `vídeo ${cam.v.videoWidth}x${cam.v.videoHeight}`, 'confere', limpa(c), l]; };
    poe('--- teste'); if (await etapa('câmera', async () => { if (!cam.aberta || cam.uw || cam.frontal) await cam.abrir({}); await cam.automatica(); return luz(cam.v); }, 12000)) {
      await etapa('principal', foto, 17000);
      await etapa('automático', async () => { await dorme(500); return [cam.contando ? `${await cam.tempoAgora()} ms` : 'tempo desconhecido', `um quadro a cada ${Math.round(await cam.ritmo())} ms`, luz(cam.v)]; });
      await etapa('exposição -0.7', async () => { const v = await cam.ev(-0.7); await dorme(600); const l = luz(cam.v); await cam.ev(0); return ['ficou', v, l]; });
      if (cam.cap.exposureMode?.includes('manual')) {
        for (const [ms, iso] of [[8.3, 800], [33.3, 800], [100, 800], [100, 3200]]) await etapa(`${ms} ms ISO ${iso}`, async () => { const r = await cam.manual(ms, iso); await dorme(900); const c = cam.conf; return [r ? 'aceitou' : 'recusou', c.exposureMode, c.exposureTime, c.iso, `quadro a cada ${Math.round(await cam.ritmo())} ms`, luz(cam.v)]; });
        await etapa('foto com 100 ms', foto, 17000); await etapa('voltou', async () => { await cam.automatica(); await dorme(900); return [cam.conf.exposureMode, luz(cam.v)]; });
      }
      if (cam.cap.zoom?.max >= 2) { // no zoom de 2x a Samsung usa os pixels do sensor de 50 MP ou só amplia?
        await etapa('zoom 2', async () => { const a = await cam.foto(), n = [finura(a.bitmap), finura(a.bitmap, 2)]; a.bitmap.close(); await cam.por({ zoom: 2 }); await dorme(700); const b = await cam.foto(), t = `${b.bitmap.width}x${b.bitmap.height}`; n.push(finura(b.bitmap)); b.bitmap.close(); return [t, `detalhe normal ${n[0]} ampliado ${n[1]} com zoom ${n[2]}`]; }, 30000);
        await cam.por({ zoom: 1 }); await dorme(500);
      }
      await etapa('foco no ponto', () => cam.focar(0.5, 0.5)); await etapa('noite', async () => { const nota = {}, n = await somada({ cam, olho: null, visao: null }, emPe(cam.v, 0, false, 480), nota); if (!n) return ['não saiu', limpa(nota)]; const t = `${n.bitmap.width}x${n.bitmap.height} ${n.origem} de ${n.n}`; n.bitmap.close(); return [t, limpa(nota)]; }, 30000);
    }
    if (cam.temUw) { if (await etapa('13 mm abriu', () => cam.abrir({ uw: true }), 12000)) await etapa('13 mm', foto, 17000); await etapa('principal de volta', () => cam.abrir({}), 12000); }
    await etapa('voz', async () => { for (let i = 0; i < 8 && !vozes(); i++) await dorme(200); return vozes(); }); poe('fim'); b.disabled = copia.disabled = false; b.textContent = 'Testar'; txt.scrollIntoView({ block: 'end' }); aviso('Teste pronto. Toque em Copiar.');
  }
}
