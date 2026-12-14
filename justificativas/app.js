/*
 * app.js — Justificativas diárias
 *
 * A folha segue o MODELO_DE_JUSTIFICATIVA.xlsx. Cada dia é uma folha salva.
 * Aberto dentro do Claude, salva na sua conta (aparece em qualquer aparelho);
 * aberto direto no navegador ou instalado como app (celular/tablet), salva no aparelho.
 */
(() => {
  'use strict';

  /* ===================== utilidades ===================== */

  const $ = (s, el = document) => el.querySelector(s);
  const esc = v => String(v ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const norm = v => String(v ?? '').normalize('NFD').replace(/[̀-ͯ]/g, '').toUpperCase().replace(/\s+/g, ' ').trim();
  const clone = o => JSON.parse(JSON.stringify(o));
  const pad2 = n => String(n).padStart(2, '0');
  const isoDe = d => d.getFullYear() + '-' + pad2(d.getMonth() + 1) + '-' + pad2(d.getDate());
  const hoje = () => isoDe(new Date());
  const dataDe = iso => { const [a, m, d] = iso.split('-').map(Number); return new Date(a, m - 1, d); };
  const somaDias = (iso, n) => { const d = dataDe(iso); d.setDate(d.getDate() + n); return isoDe(d); };
  const br = iso => iso ? iso.slice(8, 10) + '/' + iso.slice(5, 7) + '/' + iso.slice(0, 4) : '';
  const brArq = iso => br(iso).replace(/\//g, '-');
  const plural = (n, um, varios) => n + ' ' + (n === 1 ? um : varios);
  const ISO_OK = /^\d{4}-\d{2}-\d{2}$/;
  const HORA_OK = /^\d{2}:\d{2}$/;
  const SEMANA = ['domingo', 'segunda-feira', 'terça-feira', 'quarta-feira', 'quinta-feira', 'sexta-feira', 'sábado'];
  const SEM_CURTO = ['Dom', 'Seg', 'Ter', 'Qua', 'Qui', 'Sex', 'Sáb'];
  const MESES = ['janeiro', 'fevereiro', 'março', 'abril', 'maio', 'junho', 'julho', 'agosto', 'setembro', 'outubro', 'novembro', 'dezembro'];
  const EM_CLAUDE = !!(window.claude && typeof window.claude.use === 'function');
  const MIME = { pdf: 'application/pdf', xlsx: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet', json: 'application/json' };

  const PADRAO = {
    titulo: 'JUSTIFICATIVAS PORTAL ADMINISTRADORA DE BENS',
    assinaturas: ['Enc. Eli dos Santos Silva', 'Enc. Reginaldo Rufino Pê'],
    linhasPadrao: 12,
    presets: [
      'FALTA', 'FOLGA', 'ATRASO', 'ATESTADO MÉDICO',
      'ESQUECEU DE BATER O PONTO NA ENTRADA', 'ESQUECEU DE BATER O PONTO NA SAÍDA',
      'SAÍDA ANTECIPADA', 'DECLARAÇÃO DE COMPARECIMENTO', 'SERVIÇO EXTERNO', 'AFASTADO'
    ],
    funcoes: {},
    recentes: []
  };
  const FUNCOES_COMUNS = [
    'Ajudante', 'Almoxarife', 'Armador', 'Bombeiro Civil', 'Bombeiro Hidráulico', 'Carpinteiro', 'Eletricista',
    'Encarregado', 'Impermeabilizador', 'Lixador', 'Maçariqueiro', 'Marteleteiro', 'Montador', 'Montador de Andaime',
    'Motorista', 'Operador de Munck', 'Pedreiro', 'Pintor', 'Rigger', 'Serralheiro', 'Servente', 'Soldador',
    'Técnico de Segurança', 'Vigia'
  ];

  const BASE = (window.JD_FUNCIONARIOS || []).map(([id, nome]) => ({ id: String(id), nome: String(nome) }));
  const MAPA_BASE = window.JD_FUNCOES_POR_CODIGO || {};
  // "BC#2" = código BC sem número no controle (o "#2" só deixa o código único).
  const codigoDe = id => { const m = /^[^\d#]+/.exec(id); return m ? m[0] : ''; };
  const numeroDe = id => { const m = /^[^#]*?(\d+)$/.exec(id); return m ? String(parseInt(m[1], 10)).padStart(2, '0') : ''; };
  const idVis = id => String(id).replace(/#.*$/, '');

  /* ===================== estado ===================== */

  const S = {
    store: null,
    downloads: null,
    cfg: null,
    funcs: { itens: {} },
    baseOk: false,
    dia: hoje(),
    folha: null,
    folhaOk: false,
    pararDia: null,
    aba: 'folha',
    historico: null,
    ultimoErro: null,
    desfazer: null,
    fLimite: 80,
    restaurar: null,
    reler: null
  };

  // Sempre monta um objeto novo: o que vem do armazenamento pode estar congelado.
  function normCfg(c) {
    c = c && typeof c === 'object' ? c : {};
    const funcoes = {};
    if (c.funcoes && typeof c.funcoes === 'object') for (const [k, v] of Object.entries(c.funcoes)) funcoes[String(k)] = String(v ?? '');
    return {
      titulo: typeof c.titulo === 'string' ? c.titulo : PADRAO.titulo,
      assinaturas: Array.isArray(c.assinaturas)
        ? [String(c.assinaturas[0] ?? ''), String(c.assinaturas[1] ?? '')]
        : PADRAO.assinaturas.slice(),
      linhasPadrao: Number.isFinite(parseInt(c.linhasPadrao, 10))
        ? Math.min(200, Math.max(1, parseInt(c.linhasPadrao, 10)))
        : PADRAO.linhasPadrao,
      presets: Array.isArray(c.presets) ? c.presets.map(v => String(v).trim()).filter(Boolean) : PADRAO.presets.slice(),
      funcoes,
      recentes: Array.isArray(c.recentes) ? c.recentes.map(String).filter(Boolean).slice(0, 8) : []
    };
  }
  S.cfg = normCfg(null);

  function normFuncs(f) {
    const itens = {};
    if (f && f.itens && typeof f.itens === 'object') {
      for (const [id, o] of Object.entries(f.itens)) {
        if (!o || typeof o !== 'object') continue;
        const x = {};
        for (const k of ['nome', 'num', 'funcao']) if (o[k] != null) x[k] = String(o[k]);
        if (o.oculto) x.oculto = true;
        if (o.novo) x.novo = true;
        itens[String(id)] = x;
      }
    }
    return { itens };
  }

  function normItem(it) {
    const s = v => (v == null ? '' : String(v));
    return {
      id: s(it.id), nome: s(it.nome), num: s(it.num), funcao: s(it.funcao),
      data: ISO_OK.test(it.data) ? it.data : '',
      entrada: HORA_OK.test(it.entrada) ? it.entrada : '',
      saida: HORA_OK.test(it.saida) ? it.saida : '',
      just: s(it.just)
    };
  }

  // A quantidade de linhas de uma folha fica fixa quando ela já tem linhas
  // preenchidas ou quando foi mudada com − e +; fora isso, segue os Ajustes.
  function normFolha(d, dia) {
    d = d && typeof d === 'object' ? d : {};
    const itens = Array.isArray(d.itens) ? d.itens.filter(x => x && typeof x === 'object').map(normItem) : [];
    const linhasFixas = !!d.linhasFixas;
    const salvas = parseInt(d.linhas, 10);
    const base = (itens.length || linhasFixas) && salvas > 0 ? salvas : S.cfg.linhasPadrao;
    return { data: dia, linhas: Math.min(500, Math.max(itens.length, base, 1)), itens, linhasFixas };
  }
  const segueAjustes = f => !!f && !f.itens.length && !f.linhasFixas;

  /* ===================== funcionários ===================== */

  const mapaFuncoes = () => Object.assign({}, MAPA_BASE, S.cfg.funcoes);
  let cacheLista = null;
  const invalidarLista = () => { cacheLista = null; };

  function lista() {
    if (cacheLista) return cacheLista;
    const ov = S.funcs.itens;
    const mapa = mapaFuncoes();
    const montar = (id, nomeBase, o, novo) => {
      const cod = novo ? '' : codigoDe(id);
      const nome = o.nome || nomeBase;
      const num = o.num != null ? o.num : (novo ? '' : numeroDe(id));
      const funcao = o.funcao != null ? o.funcao : (mapa[cod] || '');
      return { id, nome, num, funcao, cod, novo, oculto: !!o.oculto, chave: norm([nome, id, num, funcao].join(' ')) };
    };
    const out = BASE.map(b => montar(b.id, b.nome, ov[b.id] || {}, false));
    for (const [id, o] of Object.entries(ov)) if (o.novo && o.nome) out.push(montar(id, o.nome, o, true));
    out.sort((a, b) => a.nome.localeCompare(b.nome, 'pt-BR'));
    cacheLista = out;
    return out;
  }
  const porId = id => (id ? lista().find(f => f.id === id) : null);

  function buscar(q) {
    const termos = norm(q).split(' ').filter(Boolean);
    if (!termos.length) return [];
    const res = [];
    for (const f of lista()) {
      if (f.oculto || !termos.every(t => f.chave.includes(t))) continue;
      const n = norm(f.nome);
      let p = 0;
      if (n.startsWith(termos[0])) p -= 4;
      else if (n.split(' ').some(w => w.startsWith(termos[0]))) p -= 2;
      if (norm(f.id) === termos.join('')) p -= 10;
      res.push([p, f]);
    }
    res.sort((a, b) => a[0] - b[0] || a[1].nome.localeCompare(b[1].nome, 'pt-BR'));
    return res.slice(0, 30).map(r => r[1]);
  }

  // Muda o cadastro de uma pessoa. Guarda só o que difere da lista base.
  function alterarFunc(id, campos) {
    if (!podeMudarBase()) return false;
    const f = clone(S.funcs);
    const atual = Object.assign({}, f.itens[id] || {});
    for (const [k, v] of Object.entries(campos)) {
      if (v === undefined || v === null || v === false) delete atual[k]; else atual[k] = v;
    }
    const b = BASE.find(x => x.id === id);
    if (b) {
      if (atual.funcao != null && atual.funcao === (mapaFuncoes()[codigoDe(id)] || '')) delete atual.funcao;
      if (atual.num != null && atual.num === numeroDe(id)) delete atual.num;
      if (atual.nome != null && atual.nome === b.nome) delete atual.nome;
    }
    if (Object.keys(atual).length) f.itens[id] = atual; else delete f.itens[id];
    S.funcs = f;
    invalidarLista();
    renderDatalist();
    salvar('funcs', f);
    return true;
  }

  /* ===================== armazenamento ===================== */

  function criarLocal() {
    const P = 'jd:v1:';
    let ls = null;
    try { ls = window.localStorage; ls.setItem(P + '__t', '1'); ls.removeItem(P + '__t'); } catch (e) { ls = null; }
    const mem = new Map();
    const ler = k => { try { const v = ls ? ls.getItem(P + k) : mem.get(k); return v ? JSON.parse(v) : null; } catch (e) { return null; } };
    const gravar = (k, v) => { const t = JSON.stringify(v); if (ls) ls.setItem(P + k, t); else mem.set(k, t); };
    const apagar = k => { if (ls) ls.removeItem(P + k); else mem.delete(k); };
    const chaves = () => {
      if (!ls) return [...mem.keys()];
      const out = [];
      for (let i = 0; i < ls.length; i++) { const k = ls.key(i); if (k && k.startsWith(P)) out.push(k.slice(P.length)); }
      return out;
    };
    const ouvir = (filtro, fn) => {
      const h = e => { if (e.key && e.key.startsWith(P) && filtro(e.key.slice(P.length))) fn(); };
      window.addEventListener('storage', h);
      return () => window.removeEventListener('storage', h);
    };
    return {
      tipo: ls ? 'local' : 'memoria',
      // cb recebe só a parte que mudou: {config} ou {funcs} (as duas na primeira vez)
      ouvirBase(cb) {
        cb({ config: ler('config'), funcs: ler('funcs') }, true);
        const u1 = ouvir(k => k === 'config', () => cb({ config: ler('config') }, true));
        const u2 = ouvir(k => k === 'funcs', () => cb({ funcs: ler('funcs') }, true));
        return () => { u1(); u2(); };
      },
      async salvarConfig(c) { gravar('config', c); },
      async salvarFuncs(f) { gravar('funcs', f); },
      ouvirDia(dia, cb) {
        cb(ler('dia:' + dia), true);
        return ouvir(k => k === 'dia:' + dia, () => cb(ler('dia:' + dia), true));
      },
      async lerDia(dia) { return ler('dia:' + dia); },
      async salvarDia(dia, obj) { if (obj) gravar('dia:' + dia, obj); else apagar('dia:' + dia); },
      async listarDias() { return chaves().filter(k => k.startsWith('dia:')).map(ler).filter(Boolean); }
    };
  }

  function criarNuvem(db, uid) {
    const base = 'data/users/' + uid;
    const perfil = db.doc(base + '/perfil');
    const funcsDoc = db.doc(base + '/funcionarios');
    const dias = perfil.collection('dias');
    const falhou = e => {
      console.error(e);
      mostrarAvisoGeral('A conexão com o armazenamento da sua conta caiu. O que estiver na tela pode estar desatualizado; recarregue a página para continuar salvando.');
    };
    return {
      tipo: 'nuvem',
      ouvirBase(cb) {
        const ok = { config: false, funcs: false };
        const u1 = perfil.onSnapshot(s => {
          if (!s.metadata.fromCache) ok.config = true;
          cb({ config: s.exists ? (s.data().config || null) : null }, ok.config && ok.funcs);
        }, falhou);
        const u2 = funcsDoc.onSnapshot(s => {
          if (!s.metadata.fromCache) ok.funcs = true;
          cb({ funcs: s.exists ? s.data() : null }, ok.config && ok.funcs);
        }, falhou);
        return () => { u1(); u2(); };
      },
      salvarConfig: c => perfil.set({ config: c, atualizado: Date.now() }),
      salvarFuncs: f => funcsDoc.set(f),
      ouvirDia(dia, cb, erro) {
        return dias.doc(dia).onSnapshot(s => cb(s.exists ? s.data() : null, !s.metadata.fromCache), e => { falhou(e); erro(e); });
      },
      async lerDia(dia) { const s = await dias.doc(dia).get(); return s.exists ? s.data() : null; },
      salvarDia: (dia, obj) => (obj ? dias.doc(dia).set(obj) : dias.doc(dia).delete()),
      async listarDias() { const q = await dias.get(); return q.docs.map(d => d.data()).filter(Boolean); }
    };
  }

  // Uma gravação por vez em cada documento; se chegar outra no meio, grava só a mais nova.
  function criarFila(gravarAgora) {
    const st = new Map();
    return (chave, valor) => new Promise((res, rej) => {
      let e = st.get(chave);
      if (!e) { e = { rodando: false, tem: false, valor: undefined, espera: [] }; st.set(chave, e); }
      e.valor = valor; e.tem = true; e.espera.push({ res, rej });
      if (e.rodando) return;
      e.rodando = true;
      (async () => {
        while (e.tem) {
          const v = e.valor;
          const espera = e.espera.splice(0);
          e.tem = false;
          try { await gravarAgora(chave, v); espera.forEach(x => x.res()); } catch (err) { espera.forEach(x => x.rej(err)); }
        }
        e.rodando = false;
      })();
    });
  }

  const fila = criarFila(async (chave, v) => {
    const st = S.store;
    const tentar = () => chave === 'config' ? st.salvarConfig(v)
      : chave === 'funcs' ? st.salvarFuncs(v)
        : st.salvarDia(chave.slice(4), v);
    try {
      await tentar();
    } catch (e) {
      if (e && e.code === 'unavailable') {
        await new Promise(r => setTimeout(r, 400 + Math.random() * 900));
        await tentar();
      } else throw e;
    }
  });

  // Cada gravação leva uma marca (rev). Quando o armazenamento devolve uma
  // versão com marca nossa, a tela já está igual ou mais nova: não aplica.
  // Enquanto houver gravação pendente de um documento, o que chegar dele é
  // ignorado, porque a nossa gravação vai prevalecer.
  const meusRevs = new Set();
  const pendPorChave = new Map();
  const temPendente = chave => (pendPorChave.get(chave) || 0) > 0;
  const ehMeu = v => !!(v && typeof v.rev === 'string' && meusRevs.has(v.rev));

  let pendentes = 0;
  async function salvar(chave, valor) {
    if (!S.store) return;
    const rev = Date.now().toString(36) + Math.random().toString(36).slice(2, 8);
    meusRevs.add(rev);
    pendentes++;
    pendPorChave.set(chave, (pendPorChave.get(chave) || 0) + 1);
    mostrarEstado();
    try {
      await fila(chave, Object.assign({}, valor, { rev }));
      if (S.ultimoErro && S.ultimoErro.chave === chave) S.ultimoErro = null;
    } catch (e) {
      console.error(e);
      S.ultimoErro = { chave, valor, e };
    } finally {
      pendentes--;
      const n = pendPorChave.get(chave) - 1;
      pendPorChave.set(chave, n);
      mostrarEstado();
      if (n === 0 && S.reler && chave === 'dia:' + S.reler) reler(S.reler);
    }
  }

  // Outro aparelho mudou a folha enquanto esta gravava: confere de novo no fim.
  async function reler(dia) {
    S.reler = null;
    try {
      const doc = await S.store.lerDia(dia);
      if (S.dia === dia && S.folhaOk && !temPendente('dia:' + dia) && doc && !ehMeu(doc)) aplicarDia(dia, doc);
    } catch (e) {
      console.error(e);
    }
  }

  function textoErro(e) {
    const c = e && e.code;
    if (c === 'quota_exceeded') return 'Espaço cheio — não salvou';
    if (c === 'invalid_argument') return 'Sem permissão para salvar';
    if (c === 'revoked' || c === 'not_granted') return 'Sem acesso ao armazenamento — recarregue';
    if (e && e.name === 'QuotaExceededError') return 'Navegador sem espaço — não salvou';
    return 'Não salvou — toque para tentar de novo';
  }

  function mostrarEstado() {
    const el = $('#estado');
    let s, t;
    if (!S.store) { s = 'carregando'; t = EM_CLAUDE ? 'Conectando…' : 'Carregando…'; }
    else if (pendentes > 0) { s = 'salvando'; t = 'Salvando…'; }
    else if (S.ultimoErro) { s = 'erro'; t = textoErro(S.ultimoErro.e); }
    else if (S.store.tipo === 'nuvem') { s = 'ok'; t = 'Salvo na sua conta'; }
    else if (S.store.tipo === 'local') { s = 'ok'; t = 'Salvo neste aparelho'; }
    else { s = 'erro'; t = 'Não está salvando'; }
    el.dataset.s = s;
    el.lastElementChild.textContent = t;
    el.style.cursor = s === 'erro' && S.ultimoErro ? 'pointer' : '';
  }

  function tentarDeNovo() {
    const err = S.ultimoErro;
    if (!err) return;
    let v = err.valor;
    if (err.chave === 'config') v = S.cfg;
    else if (err.chave === 'funcs') v = S.funcs;
    else if (err.chave === 'dia:' + S.dia && S.folha) v = valorDaFolha(S.folha);
    salvar(err.chave, v);
  }

  const podeMudarBase = () => {
    if (S.store && S.baseOk) return true;
    toast('Aguarde: ainda carregando seus dados.');
    return false;
  };
  const podeEditarFolha = () => {
    if (S.store && S.folha && S.folhaOk) return true;
    toast('Aguarde: a folha ainda está carregando.');
    return false;
  };

  /* ===================== avisos ===================== */

  let toastTimer = null;
  function toast(msg, acao, fn) {
    const t = $('#toast');
    $('#toast-txt').textContent = msg;
    const b = $('#toast-acao');
    b.hidden = !acao;
    if (acao) { b.textContent = acao; b.onclick = () => { t.hidden = true; fn(); }; }
    t.hidden = false;
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => { t.hidden = true; }, acao ? 8000 : 4000);
  }
  function mostrarAvisoGeral(msg) { const el = $('#aviso-geral'); el.textContent = msg; el.hidden = false; }
  function esconderAvisoGeral() { $('#aviso-geral').hidden = true; }

  /* ===================== a folha ===================== */

  const valorDaFolha = f => ({ data: f.data, linhas: f.linhas, linhasFixas: !!f.linhasFixas, itens: f.itens, atualizado: Date.now() });

  function gravarFolha(folha, semDesfazer) {
    if (!semDesfazer) S.desfazer = { dia: S.dia, folha: clone(S.folha) };
    S.folha = folha;
    renderDia();
    renderFolha();
    salvar('dia:' + folha.data, valorDaFolha(folha));
  }

  function aplicarDia(dia, doc) {
    S.folha = normFolha(doc, dia);
    renderDia();
    renderFolha();
  }

  function desfazer() {
    const d = S.desfazer;
    if (!d || d.dia !== S.dia || !podeEditarFolha()) return;
    S.desfazer = null;
    gravarFolha(d.folha, true);
    toast('Desfeito.');
  }

  function irPara(dia) {
    if (!ISO_OK.test(dia)) return;
    if (S.pararDia) { S.pararDia(); S.pararDia = null; }
    S.dia = dia;
    S.folha = null;
    S.folhaOk = false;
    S.desfazer = null;
    renderDia();
    renderFolha();
    if (!S.store) return;
    const chave = 'dia:' + dia;
    const timer = setTimeout(() => {
      if (S.dia !== dia || S.folhaOk) return;
      mostrarAvisoGeral(S.folha
        ? 'Ainda não consegui confirmar esta folha com a sua conta: o que aparece pode estar desatualizado. Ela se atualiza sozinha quando a conexão voltar.'
        : 'Não consegui carregar esta folha ainda. Confira a internet: ela aparece sozinha assim que conectar.');
    }, 10000);
    S.pararDia = S.store.ouvirDia(dia, (doc, pronto) => {
      if (S.dia !== dia) return;
      const primeiraConfirmada = pronto && !S.folhaOk;
      if (primeiraConfirmada) { S.folhaOk = true; clearTimeout(timer); esconderAvisoGeral(); }
      if (!S.folha && !doc && !pronto) return; // nada no aparelho: espera a resposta da conta
      if (S.folha && !primeiraConfirmada) {
        if (temPendente(chave)) { if (doc && !ehMeu(doc)) S.reler = dia; return; }
        if (ehMeu(doc)) return;
      }
      aplicarDia(dia, doc);
    }, () => clearTimeout(timer));
  }

  function renderDia() {
    const d = dataDe(S.dia);
    const n = S.folha ? S.folha.itens.length : 0;
    $('#dia-num').textContent = d.getDate();
    $('#dia-sem').textContent = SEMANA[d.getDay()] + (S.dia === hoje() ? ' · hoje' : '');
    $('#dia-mes').innerHTML = esc(MESES[d.getMonth()] + ' de ' + d.getFullYear()) +
      (S.folha ? ' · <b>' + esc(plural(n, 'justificativa', 'justificativas')) + '</b>' : '');
    $('#dia-input').value = S.dia;
    const linhas = S.folha ? Math.max(S.folha.linhas, n) : S.cfg.linhasPadrao;
    $('#lin-qtd').textContent = linhas;
    $('#lin-menos').disabled = !S.folha || linhas <= Math.max(1, n);
    $('#lin-mais').disabled = !S.folha || linhas >= 500;
  }

  function renderFolha() {
    const cfg = S.cfg;
    $('#p-titulo').textContent = cfg.titulo;
    const blocos = $('#p-assin').children;
    cfg.assinaturas.forEach((a, k) => {
      blocos[k].hidden = !a.trim();
      blocos[k].querySelector('span').textContent = a.trim();
    });
    const f = S.folha;
    $('#papel').hidden = !f;
    $('#folha-carregando').hidden = !!f;
    if (!f) { $('#folha-resumo').textContent = ''; return; }
    const total = Math.max(f.linhas, f.itens.length);
    let h = '';
    for (let i = 0; i < total; i++) {
      const it = f.itens[i];
      h += it
        ? '<tr data-i="' + i + '" tabindex="0" aria-label="Linha ' + (i + 1) + ': ' + esc(it.nome) + '. Abrir para editar">' +
          '<td>' + esc(it.nome) + '</td><td>' + esc(it.num) + '</td><td>' + esc(it.funcao) + '</td><td>' + esc(br(it.data)) +
          '</td><td>' + esc(it.entrada) + '</td><td>' + esc(it.saida) + '</td><td>' + esc(it.just) + '</td></tr>'
        : '<tr class="vazia" data-i="' + i + '" tabindex="0" aria-label="Linha ' + (i + 1) + ' em branco. Abrir para preencher">' +
          '<td></td><td></td><td></td><td></td><td></td><td></td><td></td></tr>';
    }
    $('#p-linhas').innerHTML = h;
    $('#folha-resumo').textContent = f.itens.length
      ? plural(f.itens.length, 'linha preenchida', 'linhas preenchidas') + ' de ' + total
      : 'Nenhuma justificativa neste dia. Toque numa linha ou em “Adicionar justificativa”.';
    $('#btn-ordenar').disabled = f.itens.length < 2;
  }

  function mudarLinhas(delta) {
    if (!podeEditarFolha()) return;
    const f = clone(S.folha);
    const novo = f.linhas + delta;
    if (novo < Math.max(1, f.itens.length) || novo > 500) return;
    f.linhas = novo;
    f.linhasFixas = true;
    gravarFolha(f, true);
  }

  function ordenar() {
    if (!podeEditarFolha() || S.folha.itens.length < 2) return;
    const f = clone(S.folha);
    f.itens.sort((a, b) => a.nome.localeCompare(b.nome, 'pt-BR') || a.data.localeCompare(b.data));
    gravarFolha(f);
    toast('Linhas em ordem alfabética.', 'Desfazer', desfazer);
  }

  async function copiarAnterior() {
    if (!podeEditarFolha()) return;
    const dia = S.dia;
    let achou = null;
    try {
      for (let k = 1; k <= 7 && !achou; k++) {
        const d = somaDias(dia, -k);
        const doc = await S.store.lerDia(d);
        if (doc && Array.isArray(doc.itens) && doc.itens.length) achou = normFolha(doc, d);
      }
    } catch (e) {
      console.error(e);
      toast('Não consegui ler os dias anteriores.');
      return;
    }
    if (S.dia !== dia) return;
    if (!achou) { toast('Nenhuma justificativa nos 7 dias anteriores.'); return; }
    const f = clone(S.folha);
    for (const it of achou.itens) f.itens.push(Object.assign({}, it, { data: dia, entrada: '', saida: '' }));
    f.linhas = Math.max(f.linhas, f.itens.length);
    gravarFolha(f);
    toast(plural(achou.itens.length, 'linha copiada', 'linhas copiadas') + ' de ' + br(achou.data) + ', com a data desta folha.', 'Desfazer', desfazer);
  }

  /* ===================== editor da linha ===================== */

  const dlg = $('#ed');
  const ED = { i: 0, sel: null, opcoes: [], ativo: -1 };

  function abrirDialog() {
    if (dlg.open) return;
    if (typeof dlg.showModal === 'function') dlg.showModal(); else dlg.setAttribute('open', '');
  }
  function fecharDialog() {
    if (typeof dlg.close === 'function') dlg.close(); else dlg.removeAttribute('open');
  }

  // dataInicial: usada por "Salvar e adicionar outra", para manter a data escolhida.
  function abrirEditor(i, dataInicial) {
    if (!podeEditarFolha()) return;
    const it = S.folha.itens[i];
    ED.i = it ? i : S.folha.itens.length;
    $('#ed-titulo').textContent = it ? 'Linha ' + (i + 1) : 'Nova justificativa';
    $('#ed-apagar').hidden = !it;
    $('#ed-aviso').textContent = '';
    for (const id of ['#ed-ent', '#ed-sai']) $(id).classList.remove('destaque');
    if (it) {
      ED.sel = { id: it.id, nome: it.nome, novo: false };
      $('#ed-num').value = it.num;
      $('#ed-funcao').value = it.funcao;
      $('#ed-data').value = it.data || S.dia;
      $('#ed-ent').value = it.entrada;
      $('#ed-sai').value = it.saida;
      $('#ed-just').value = it.just;
    } else {
      ED.sel = null;
      for (const id of ['#ed-num', '#ed-funcao', '#ed-ent', '#ed-sai', '#ed-just']) $(id).value = '';
      $('#ed-data').value = dataInicial && ISO_OK.test(dataInicial) ? dataInicial : S.dia;
    }
    mostrarEscolhido();
    renderChipsData();
    renderPresets();
    abrirDialog();
    $('.ed-corpo').scrollTop = 0;
    if (!ED.sel) $('#ed-busca').focus();
  }

  function infoDe(sel) {
    if (sel.novo) return 'Novo funcionário: entra na lista ao salvar';
    const f = porId(sel.id);
    if (!f) return 'Não está na lista de funcionários';
    return [f.funcao, f.num ? 'N° ' + f.num : '', f.novo ? '' : idVis(f.id)].filter(Boolean).join(' · ');
  }

  function mostrarEscolhido() {
    const tem = !!ED.sel;
    $('#ed-escolhido').hidden = !tem;
    $('#ed-busca-box').hidden = tem;
    if (tem) {
      $('#ed-nome').textContent = ED.sel.nome;
      $('#ed-info').textContent = infoDe(ED.sel);
    }
    $('#ed-busca').value = '';
    fecharLista();
  }

  function fecharLista() {
    ED.opcoes = [];
    ED.ativo = -1;
    $('#ed-lista').innerHTML = '';
    $('#ed-busca').setAttribute('aria-expanded', 'false');
    $('#ed-busca').removeAttribute('aria-activedescendant');
  }

  function atualizarLista() {
    const q = $('#ed-busca').value.trim();
    const res = buscar(q);
    ED.opcoes = res.map(f => ({ tipo: 'func', f }));
    if (q.length >= 3) ED.opcoes.push({ tipo: 'novo', nome: q.toUpperCase().replace(/\s+/g, ' ') });
    ED.ativo = ED.opcoes.length ? 0 : -1;
    $('#ed-lista').innerHTML = ED.opcoes.map((op, k) => op.tipo === 'func'
      ? '<li role="option" id="op-' + k + '" data-k="' + k + '"><strong>' + esc(op.f.nome) + '</strong><small>' +
        esc([op.f.funcao || 'função não definida', op.f.num ? 'N° ' + op.f.num : '', op.f.novo ? '' : idVis(op.f.id)].filter(Boolean).join(' · ')) + '</small></li>'
      : '<li role="option" class="novo" id="op-' + k + '" data-k="' + k + '"><strong>+ Adicionar “' + esc(op.nome) +
        '” como novo funcionário</strong><small>' + (res.length ? 'Se não for nenhum dos nomes acima' : 'Ninguém com esse nome na lista') + '</small></li>'
    ).join('');
    $('#ed-busca').setAttribute('aria-expanded', ED.opcoes.length ? 'true' : 'false');
    marcarAtivo();
  }

  function marcarAtivo() {
    const itens = $('#ed-lista').children;
    for (let k = 0; k < itens.length; k++) itens[k].setAttribute('aria-selected', k === ED.ativo ? 'true' : 'false');
    if (ED.ativo >= 0 && itens[ED.ativo]) {
      $('#ed-busca').setAttribute('aria-activedescendant', itens[ED.ativo].id);
      itens[ED.ativo].scrollIntoView({ block: 'nearest' });
    } else {
      $('#ed-busca').removeAttribute('aria-activedescendant');
    }
  }

  function escolher(op) {
    if (!op) return;
    if (op.tipo === 'func') {
      ED.sel = { id: op.f.id, nome: op.f.nome, novo: false };
      $('#ed-num').value = op.f.num;
      $('#ed-funcao').value = op.f.funcao;
    } else {
      ED.sel = { id: '', nome: op.nome, novo: true };
      $('#ed-num').value = '';
      $('#ed-funcao').value = '';
    }
    mostrarEscolhido();
    checarRepetido();
    if (!$('#ed-funcao').value) $('#ed-funcao').focus();
    else ($('#ed-presets .chip') || $('#ed-just')).focus();
  }

  function checarRepetido() {
    const av = $('#ed-aviso');
    av.textContent = '';
    if (!ED.sel) return;
    const data = $('#ed-data').value;
    const k = S.folha.itens.findIndex((it, j) => j !== ED.i && it.data === data &&
      (ED.sel.id ? it.id === ED.sel.id : norm(it.nome) === norm(ED.sel.nome)));
    if (k >= 0) av.textContent = 'Atenção: ' + ED.sel.nome + ' já está na linha ' + (k + 1) + ' com a mesma data.';
  }

  function renderChipsData() {
    const v = $('#ed-data').value;
    $('#ed-datas').innerHTML = [0, 1, 2, 3].map(k => {
      const d = somaDias(S.dia, -k);
      const rot = (d === hoje() ? 'Hoje' : SEM_CURTO[dataDe(d).getDay()]) + ' ' + br(d).slice(0, 5);
      return '<button type="button" class="chip" data-data="' + d + '" aria-pressed="' + (d === v) + '">' + esc(rot) + '</button>';
    }).join('');
  }

  function renderPresets() {
    const atual = norm($('#ed-just').value);
    const presets = S.cfg.presets;
    const recentes = S.cfg.recentes.filter(r => !presets.some(p => norm(p) === norm(r))).slice(0, 6);
    const chip = (p, rec) => '<button type="button" class="chip' + (rec ? ' rec' : '') + '" data-preset="' + esc(p) +
      '" aria-pressed="' + (norm(p) === atual) + '"' + (rec ? ' title="Usada recentemente"' : '') + '>' + esc(p) + '</button>';
    $('#ed-presets').innerHTML = presets.map(p => chip(p, false)).join('') + recentes.map(p => chip(p, true)).join('');
  }

  function marcarPresets() {
    const atual = norm($('#ed-just').value);
    for (const b of $('#ed-presets').children) b.setAttribute('aria-pressed', String(norm(b.dataset.preset) === atual));
  }

  function destacar(sel) {
    const el = $(sel);
    el.classList.remove('destaque');
    void el.offsetWidth;
    el.classList.add('destaque');
  }

  function usarPreset(p) {
    $('#ed-just').value = p;
    marcarPresets();
    const n = norm(p);
    if (n.includes('ENTRADA') || n === 'ATRASO') destacar('#ed-ent');
    else if (n.includes('SAIDA')) destacar('#ed-sai');
  }

  function lembrarRecente(t) {
    const c = clone(S.cfg);
    c.recentes = [t, ...c.recentes.filter(r => norm(r) !== norm(t))].slice(0, 8);
    definirCfg(c);
  }

  function salvarLinha(outra) {
    if (!podeEditarFolha()) return;
    const av = $('#ed-aviso');
    if (!ED.sel) { av.textContent = 'Escolha o funcionário.'; $('#ed-busca').focus(); return; }
    const data = $('#ed-data').value;
    if (!ISO_OK.test(data)) { av.textContent = 'Informe a data da ocorrência.'; $('#ed-data').focus(); return; }
    const item = normItem({
      id: ED.sel.id, nome: ED.sel.nome,
      num: $('#ed-num').value.trim(), funcao: $('#ed-funcao').value.trim().replace(/\s+/g, ' '),
      data, entrada: $('#ed-ent').value, saida: $('#ed-sai').value,
      just: $('#ed-just').value.replace(/\s+/g, ' ').trim()
    });
    if (ED.sel.novo) {
      item.id = 'N' + Date.now().toString(36).toUpperCase();
      if (!alterarFunc(item.id, { novo: true, nome: item.nome, num: item.num, funcao: item.funcao })) return;
    } else {
      const f = porId(item.id);
      if (f && (f.funcao !== item.funcao || f.num !== item.num) && !alterarFunc(item.id, { funcao: item.funcao, num: item.num })) return;
    }
    if (item.just && !S.cfg.presets.some(p => norm(p) === norm(item.just)) && S.baseOk) lembrarRecente(item.just);

    const folha = clone(S.folha);
    const nova = ED.i >= folha.itens.length;
    if (nova) folha.itens.push(item); else folha.itens[ED.i] = item;
    folha.linhas = Math.max(folha.linhas, folha.itens.length);
    gravarFolha(folha);
    if (outra) {
      abrirEditor(S.folha.itens.length, data);
      toast('Linha de ' + item.nome + ' salva.');
    } else {
      fecharDialog();
      toast(nova ? 'Justificativa de ' + item.nome + ' salva.' : 'Linha ' + (ED.i + 1) + ' atualizada.');
    }
  }

  function apagarLinha() {
    if (!podeEditarFolha() || ED.i >= S.folha.itens.length) return;
    const f = clone(S.folha);
    const [rem] = f.itens.splice(ED.i, 1);
    gravarFolha(f);
    fecharDialog();
    toast('Linha de ' + rem.nome + ' apagada.', 'Desfazer', desfazer);
  }

  /* ===================== arquivos: imprimir, PDF, Excel ===================== */

  const BOTOES_ARQUIVO = ['#btn-imprimir', '#btn-pdf', '#btn-excel', '#h-excel', '#h-pdf', '#a-backup'];
  function semDownloads(motivo) {
    S.downloads = null;
    for (const id of BOTOES_ARQUIVO) {
      $(id).disabled = true;
      $(id).title = motivo || 'Baixar arquivos não está disponível nesta visualização.';
    }
  }

  function baixar(nome, dados, tipo) {
    if (EM_CLAUDE) {
      if (!S.downloads) { toast('Baixar arquivos não está disponível nesta visualização.'); return Promise.resolve(false); }
      let p; // chamado já no clique, sem esperar nada antes
      try { p = S.downloads.save({ filename: nome, data: dados }); } catch (e) { p = Promise.reject(e); }
      return p.then(() => {
        toast('Arquivo pronto: ' + nome);
        return true;
      }, e => {
        const c = e && e.code;
        if (c === 'declined') toast('Download cancelado.');
        else if (c === 'rate_limited') toast('Aguarde um instante e tente de novo.');
        else if (c === 'host_unavailable') {
          const msg = 'Este app não salva arquivos. Abra esta página no navegador ou no computador para baixar.';
          semDownloads(msg);
          toast(msg);
        } else if (c === 'bad_request' || c === 'transform_error' || c === 'too_large') toast('Não foi possível gerar este arquivo.');
        else {
          semDownloads();
          toast('Baixar arquivos não está disponível nesta visualização.');
        }
        return false;
      });
    }
    if (IOS && podeCompartilhar(tipo)) return compartilhar(nome, dados, tipo);
    const url = URL.createObjectURL(new Blob([dados], { type: tipo }));
    const a = document.createElement('a');
    a.href = url;
    a.download = nome;
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 5000);
    return Promise.resolve(true);
  }

  const tituloArquivo = dia => 'Justificativas ' + brArq(dia);

  /* ---- app instalado: enviar arquivo, instalar, funcionar sem internet ---- */

  // No iPhone/iPad o app instalado não baixa arquivos direito: lá o arquivo sai pela tela de compartilhar.
  const IOS = /iPad|iPhone|iPod/.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
  const INSTALADO = () => matchMedia('(display-mode: standalone)').matches || navigator.standalone === true;

  function podeCompartilhar(tipo) {
    try {
      return !EM_CLAUDE && !!navigator.canShare && navigator.canShare({ files: [new File(['x'], 'teste.' + (tipo === MIME.pdf ? 'pdf' : 'txt'), { type: tipo })] });
    } catch (e) { return false; }
  }

  function compartilhar(nome, dados, tipo) {
    let p;
    try { p = navigator.share({ files: [new File([dados], nome, { type: tipo })], title: nome }); } catch (e) { p = Promise.reject(e); }
    return p.then(() => true, e => {
      if (e && e.name === 'AbortError') return false; // a pessoa fechou a tela de compartilhar
      console.error(e);
      toast('Não foi possível enviar o arquivo. Tente o botão PDF.');
      return false;
    });
  }

  function enviarDia() {
    if (!S.folha) { toast('Aguarde: a folha ainda está carregando.'); return; }
    const nome = tituloArquivo(S.dia);
    compartilhar(nome + '.pdf', window.JDExport.pdf([S.folha], S.cfg, nome), MIME.pdf);
  }

  let pedidoInstalar = null;
  const CHAVE_FAIXA = 'jd:faixa-instalar-fechada';
  function renderInstalar() {
    const sec = $('#a-instalar'), txt = $('#a-instalar-txt'), btn = $('#a-instalar-btn');
    if (EM_CLAUDE) { sec.hidden = true; return; }
    sec.hidden = false;
    btn.hidden = !pedidoInstalar;
    const instalado = INSTALADO();
    let t;
    if (instalado) t = 'O app já está instalado neste aparelho. Ele abre pelo ícone "Justificativas" e funciona sem internet.';
    else if (pedidoInstalar) t = 'Instale o app para abrir pelo ícone na tela inicial, em tela cheia e sem internet.';
    else if (IOS) t = 'Para instalar no iPhone ou iPad: abra esta página no Safari, toque em Compartilhar (o quadrado com a seta para cima) e depois em "Adicionar à Tela de Início". Depois use sempre o ícone: as folhas ficam guardadas nele.';
    else t = 'Para instalar no Android: abra esta página no Chrome, toque nos três pontinhos (⋮) e depois em "Instalar app" ou "Adicionar à tela inicial". Depois use sempre o ícone.';
    txt.textContent = t;
    let fechada = false;
    try { fechada = localStorage.getItem(CHAVE_FAIXA) === '1'; } catch (e) { /* sem armazenamento */ }
    $('#faixa-instalar').hidden = instalado || fechada;
    $('#faixa-instalar-txt').textContent = t;
    $('#faixa-instalar-btn').hidden = !pedidoInstalar;
  }

  function prepararApp() {
    $('.claude-acoes').hidden = true;
    if (podeCompartilhar(MIME.pdf)) $('#btn-enviar').hidden = false;
    window.addEventListener('beforeinstallprompt', e => { e.preventDefault(); pedidoInstalar = e; renderInstalar(); });
    window.addEventListener('appinstalled', () => { pedidoInstalar = null; renderInstalar(); toast('App instalado. Abra pelo ícone "Justificativas".'); });
    const instalar = async () => {
      const e = pedidoInstalar;
      if (!e) return;
      pedidoInstalar = null;
      try { await e.prompt(); await e.userChoice; } catch (err) { console.error(err); }
      renderInstalar();
    };
    $('#a-instalar-btn').addEventListener('click', instalar);
    $('#faixa-instalar-btn').addEventListener('click', instalar);
    $('#faixa-instalar-fechar').addEventListener('click', () => {
      try { localStorage.setItem(CHAVE_FAIXA, '1'); } catch (e) { /* sem armazenamento */ }
      $('#faixa-instalar').hidden = true;
      toast('Para instalar depois, veja em Ajustes.');
    });
    renderInstalar();
    // pede ao aparelho para não apagar os dados quando faltar espaço
    if (navigator.storage && navigator.storage.persist) navigator.storage.persist().catch(() => {});
    const seguro = location.protocol === 'https:' || location.hostname === 'localhost' || location.hostname === '127.0.0.1';
    if ('serviceWorker' in navigator && seguro) {
      navigator.serviceWorker.register('sw.js').catch(e => console.error('modo sem internet indisponível', e));
    }
  }

  function exportarDia(tipo) {
    if (!S.folha) { toast('Aguarde: a folha ainda está carregando.'); return; }
    const nome = tituloArquivo(S.dia);
    const dados = tipo === 'pdf'
      ? window.JDExport.pdf([S.folha], S.cfg, nome)
      : window.JDExport.xlsx([S.folha], S.cfg, nome);
    baixar(nome + '.' + tipo, dados, MIME[tipo]);
  }

  function imprimir() {
    if (EM_CLAUDE) { exportarDia('pdf'); return; } // dentro do Claude a impressão direta é bloqueada: sai o PDF
    if (!S.folha) { toast('Aguarde: a folha ainda está carregando.'); return; }
    mostrarAba('folha');
    window.print();
  }

  let tituloAntes = '';
  window.addEventListener('beforeprint', () => { tituloAntes = document.title; document.title = tituloArquivo(S.dia); });
  window.addEventListener('afterprint', () => { if (tituloAntes) document.title = tituloAntes; });

  /* ===================== abas ===================== */

  const ABAS = ['folha', 'historico', 'funcionarios', 'ajustes'];
  function mostrarAba(nome) {
    S.aba = nome;
    for (const a of ABAS) {
      $('#t-' + a).setAttribute('aria-selected', String(a === nome));
      $('#aba-' + a).hidden = a !== nome;
    }
    $('.dia').hidden = nome !== 'folha';
    if (nome === 'historico') abrirHistorico();
    if (nome === 'funcionarios') { renderFuncionarios(); renderCodigos(); }
    if (nome === 'ajustes') renderAjustes();
  }

  /* ===================== histórico ===================== */

  async function abrirHistorico() {
    if (!$('#h-de').value) {
      const h = hoje();
      $('#h-de').value = h.slice(0, 8) + '01';
      $('#h-ate').value = h;
    }
    if (!S.store) { $('#h-dias').innerHTML = '<li class="vazio">Carregando…</li>'; return; }
    $('#h-dias').innerHTML = '<li class="vazio">Carregando…</li>';
    try {
      const docs = await S.store.listarDias();
      S.historico = docs.filter(d => d && ISO_OK.test(d.data)).map(d => normFolha(d, d.data));
    } catch (e) {
      console.error(e);
      S.historico = [];
      toast('Não foi possível carregar o histórico.');
    }
    if (S.folha && S.folhaOk) {
      S.historico = S.historico.filter(f => f.data !== S.dia);
      if (S.folha.itens.length) S.historico.push(clone(S.folha));
    }
    S.historico.sort((a, b) => b.data.localeCompare(a.data));
    renderHistorico();
  }

  function contar(lista) {
    const m = new Map();
    for (const v of lista) {
      const k = norm(v);
      const e = m.get(k);
      if (e) e.n++; else m.set(k, { rot: v, n: 1 });
    }
    return [...m.values()].sort((a, b) => b.n - a.n || a.rot.localeCompare(b.rot, 'pt-BR'));
  }

  function barras(dados) {
    if (!dados.length) return '<li class="vazio">Nada no período.</li>';
    const max = dados[0].n;
    return dados.slice(0, 8).map(d => '<li><span>' + esc(d.rot) + '</span><b>' + d.n + '</b><span class="barra"><i style="width:' +
      Math.max(2, Math.round(d.n / max * 100)) + '%"></i></span></li>').join('');
  }

  function diasDoPeriodo() {
    const de = $('#h-de').value || '0000-00-00';
    const ate = $('#h-ate').value || '9999-99-99';
    return (S.historico || []).filter(f => f.data >= de && f.data <= ate);
  }

  function renderHistorico() {
    const q = norm($('#h-busca').value);
    const dias = diasDoPeriodo();
    const linhas = [];
    for (const f of dias) for (const it of f.itens) {
      if (!q || norm([it.nome, it.just, it.funcao, it.num].join(' ')).includes(q)) linhas.push({ dia: f.data, it });
    }
    $('#h-tipos').innerHTML = barras(contar(linhas.map(l => l.it.just || '(sem justificativa)')));
    $('#h-pessoas').innerHTML = barras(contar(linhas.map(l => l.it.nome)));
    if (!linhas.length) {
      $('#h-dias').innerHTML = '<li class="vazio">' + (S.historico && S.historico.length
        ? 'Nenhuma justificativa encontrada nesse período.' : 'Ainda não há folhas salvas.') + '</li>';
      return;
    }
    const porDia = new Map();
    for (const l of linhas) { if (!porDia.has(l.dia)) porDia.set(l.dia, []); porDia.get(l.dia).push(l.it); }
    let h = '';
    for (const [dia, its] of porDia) {
      const d = dataDe(dia);
      h += '<li><div class="cab-dia"><strong>' + esc(SEM_CURTO[d.getDay()] + ', ' + br(dia)) + '</strong><span>' +
        esc(plural(its.length, 'justificativa', 'justificativas')) + '</span><button class="b leve" data-abrir="' + dia + '">Abrir folha</button></div><ul>' +
        its.map(it => {
          const horas = [it.entrada ? 'entrada ' + it.entrada : '', it.saida ? 'saída ' + it.saida : ''].filter(Boolean).join(', ');
          return '<li><em>' + esc(it.nome) + '</em> — ' + esc(it.just || 'sem justificativa') +
            (it.data && it.data !== dia ? ' <small>(ocorrência em ' + esc(br(it.data)) + ')</small>' : '') +
            (horas ? ' <small>· ' + esc(horas) + '</small>' : '') + '</li>';
        }).join('') + '</ul></li>';
    }
    $('#h-dias').innerHTML = h;
  }

  function exportarPeriodo(tipo) {
    const folhas = diasDoPeriodo().filter(f => f.itens.length).sort((a, b) => a.data.localeCompare(b.data));
    if (!folhas.length) { toast('Nenhuma folha com justificativas nesse período.'); return; }
    const de = $('#h-de').value || folhas[0].data;
    const ate = $('#h-ate').value || folhas[folhas.length - 1].data;
    const nome = 'Justificativas ' + brArq(de) + ' a ' + brArq(ate);
    const dados = tipo === 'pdf' ? window.JDExport.pdf(folhas, S.cfg, nome) : window.JDExport.xlsx(folhas, S.cfg, nome);
    baixar(nome + '.' + tipo, dados, MIME[tipo]);
  }

  /* ===================== funcionários ===================== */

  function renderDatalist() {
    const set = new Set(FUNCOES_COMUNS);
    for (const v of Object.values(mapaFuncoes())) if (v) set.add(v);
    for (const f of lista()) if (f.funcao) set.add(f.funcao);
    $('#dl-funcoes').innerHTML = [...set].sort((a, b) => a.localeCompare(b, 'pt-BR')).map(v => '<option value="' + esc(v) + '">').join('');
  }

  function renderFuncionarios() {
    const tabela = $('#f-tabela');
    if (tabela.contains(document.activeElement) && document.activeElement.tagName === 'INPUT') return;
    const q = norm($('#f-busca').value);
    const verOcultos = $('#f-ocultos').checked;
    const todos = lista();
    const ocultos = todos.filter(f => f.oculto).length;
    const vis = todos.filter(f => (verOcultos || !f.oculto) && (!q || f.chave.includes(q)));
    $('#f-total').textContent = plural(todos.length - ocultos, 'pessoa na lista', 'pessoas na lista') + (ocultos ? ' · ' + plural(ocultos, 'oculta', 'ocultas') : '');
    tabela.tBodies[0].innerHTML = vis.slice(0, S.fLimite).map(f =>
      '<tr data-id="' + esc(f.id) + '"' + (f.oculto ? ' class="oculto"' : '') + '>' +
      '<td class="cheia"><strong>' + esc(f.nome) + '</strong>' + (f.novo ? ' <small>(incluído aqui)</small>' : '') + '</td>' +
      '<td><input class="num" data-campo="num" value="' + esc(f.num) + '" aria-label="N° de ' + esc(f.nome) + '" inputmode="numeric"></td>' +
      '<td><input data-campo="funcao" list="dl-funcoes" value="' + esc(f.funcao) + '" placeholder="definir função" aria-label="Função de ' + esc(f.nome) + '"></td>' +
      '<td>' + esc(f.novo ? '—' : idVis(f.id)) + '</td>' +
      '<td><button class="b leve" data-acao="' + (f.oculto ? 'mostrar' : 'ocultar') + '">' + (f.oculto ? 'Mostrar' : 'Ocultar') + '</button></td></tr>'
    ).join('') || '<tr><td colspan="5" class="vazio">Ninguém encontrado.</td></tr>';
    $('#f-mais').innerHTML = vis.length > S.fLimite
      ? 'Mostrando ' + S.fLimite + ' de ' + vis.length + '. <button class="b leve" id="f-ver-mais">Mostrar todos</button>' : '';
  }

  function renderCodigos() {
    const tabela = $('#f-codigos');
    if (tabela.contains(document.activeElement) && document.activeElement.tagName === 'INPUT') return;
    const mapa = mapaFuncoes();
    const cont = {};
    for (const f of lista()) if (!f.novo && !f.oculto) cont[f.cod] = (cont[f.cod] || 0) + 1;
    const cods = [...new Set([...Object.keys(MAPA_BASE), ...Object.keys(cont)])]
      .sort((a, b) => (cont[b] || 0) - (cont[a] || 0) || a.localeCompare(b));
    tabela.tBodies[0].innerHTML = cods.map(c =>
      '<tr><td><strong>' + esc(c) + '</strong></td><td><input data-cod="' + esc(c) + '" list="dl-funcoes" value="' + esc(mapa[c] || '') +
      '" placeholder="definir função" aria-label="Função do código ' + esc(c) + '"></td><td>' + (cont[c] || 0) + '</td></tr>'
    ).join('');
  }

  /* ===================== ajustes ===================== */

  function definirCfg(c) {
    if (!podeMudarBase()) return false;
    S.cfg = normCfg(c);
    invalidarLista();
    renderDatalist();
    renderFolha();
    if (segueAjustes(S.folha)) { S.folha.linhas = S.cfg.linhasPadrao; renderFolha(); renderDia(); }
    salvar('config', S.cfg);
    return true;
  }

  // Redesenha a lista de opções prontas. foco = {k, sel:[seletores]} diz qual
  // controle recebe o foco depois; sem ele, o foco fica onde estava.
  function renderListaPresets(foco) {
    const ul = $('#a-presets');
    const ativo = document.activeElement;
    if (!foco && ul.contains(ativo)) {
      const li = ativo.closest('li[data-k]');
      if (li) foco = { k: +li.dataset.k, sel: [ativo.tagName === 'INPUT' ? 'input' : ativo.hasAttribute('data-remover') ? '[data-remover]' : '[data-mover="' + ativo.dataset.mover + '"]'] };
    }
    const n = S.cfg.presets.length;
    ul.innerHTML = S.cfg.presets.map((p, k) =>
      '<li data-k="' + k + '"><input value="' + esc(p) + '" aria-label="Justificativa pronta ' + (k + 1) + '">' +
      '<button class="b icone leve" data-mover="-1" aria-label="Subir ' + esc(p) + '"' + (k === 0 ? ' disabled' : '') + '>↑</button>' +
      '<button class="b icone leve" data-mover="1" aria-label="Descer ' + esc(p) + '"' + (k === n - 1 ? ' disabled' : '') + '>↓</button>' +
      '<button class="b icone perigo" data-remover aria-label="Remover ' + esc(p) + '">✕</button></li>').join('');
    if (!foco) return;
    if (!n) { $('#a-preset').focus(); return; }
    const li = ul.children[Math.max(0, Math.min(foco.k, n - 1))];
    const el = [...foco.sel, 'input'].map(s => li.querySelector(s)).find(x => x && !x.disabled);
    if (el) el.focus();
  }

  function renderAjustes() {
    const foco = document.activeElement;
    const por = (id, v) => { const el = $(id); if (el !== foco) el.value = v; };
    por('#a-titulo', S.cfg.titulo);
    por('#a-ass1', S.cfg.assinaturas[0]);
    por('#a-ass2', S.cfg.assinaturas[1]);
    por('#a-linhas', S.cfg.linhasPadrao);
    if (!($('#a-presets').contains(foco) && foco.tagName === 'INPUT')) renderListaPresets();
    const onde = !S.store ? 'Carregando…'
      : S.store.tipo === 'nuvem'
        ? 'As folhas ficam salvas na sua conta do Claude, junto desta página. Abrindo esta página com a mesma conta, no celular ou no computador, você vê as mesmas folhas. Mesmo que você compartilhe a página, só você vê os seus dados.'
        : S.store.tipo === 'local'
          ? 'As folhas ficam salvas neste aparelho, sem precisar de internet. Cada aparelho guarda as suas: o que você lança no celular não aparece no tablet. Para levar as folhas de um para o outro, baixe a cópia de segurança num deles e use "Restaurar cópia" no outro (as folhas dos mesmos dias são trocadas pelas da cópia). Se o app for desinstalado ou os dados do navegador forem apagados, as folhas vão junto: baixe a cópia de segurança de vez em quando.'
          : 'Este navegador não deixa salvar dados: as folhas somem ao fechar a página. Baixe o Excel ou a cópia de segurança antes de sair.';
    $('#a-onde').textContent = onde;
  }

  function mudarPresets(fn, foco) {
    const c = clone(S.cfg);
    fn(c.presets);
    if (definirCfg(c)) renderListaPresets(foco);
  }

  async function fazerBackup() {
    if (!S.store) return;
    let dias = [];
    try {
      dias = (await S.store.listarDias()).filter(d => d && ISO_OK.test(d.data)).map(d => normFolha(d, d.data));
    } catch (e) {
      console.error(e);
      toast('Não foi possível ler as folhas salvas.');
      return;
    }
    const obj = { app: 'justificativas-diarias', versao: 1, exportadoEm: new Date().toISOString(), config: S.cfg, funcionarios: S.funcs, dias };
    baixar('Backup justificativas ' + brArq(hoje()) + '.json', JSON.stringify(obj), MIME.json);
  }

  async function lerRestauracao(arquivo) {
    const info = $('#a-restaurar-info');
    S.restaurar = null;
    let obj = null;
    try { obj = JSON.parse(await arquivo.text()); } catch (e) { obj = null; }
    if (!obj || obj.app !== 'justificativas-diarias' || !Array.isArray(obj.dias)) {
      info.textContent = 'Este arquivo não é uma cópia de segurança deste sistema.';
      return;
    }
    const dias = obj.dias.filter(d => d && ISO_OK.test(d.data));
    S.restaurar = { obj, dias };
    info.innerHTML = 'Cópia com ' + esc(plural(dias.length, 'folha', 'folhas')) +
      '. As folhas com a mesma data são substituídas; as outras continuam como estão. ' +
      '<button class="b pri" id="a-confirmar">Restaurar agora</button>';
  }

  async function restaurar() {
    const r = S.restaurar;
    if (!r || !podeMudarBase()) return;
    S.restaurar = null;
    const info = $('#a-restaurar-info');
    info.textContent = 'Restaurando…';
    S.cfg = normCfg(r.obj.config);
    S.funcs = normFuncs(r.obj.funcionarios);
    invalidarLista();
    renderDatalist();
    salvar('config', S.cfg);
    salvar('funcs', S.funcs);
    let k = 0;
    for (const d of r.dias) {
      const f = normFolha(d, d.data);
      await salvar('dia:' + f.data, valorDaFolha(f));
      info.textContent = 'Restaurando… ' + (++k) + ' de ' + r.dias.length;
    }
    info.textContent = S.ultimoErro ? 'Parte da cópia não foi salva. Tente de novo.' : 'Cópia restaurada: ' + plural(r.dias.length, 'folha', 'folhas') + '.';
    renderAjustes();
    irPara(S.dia);
  }

  /* ===================== eventos ===================== */

  function ligarEventos() {
    for (const a of ABAS) $('#t-' + a).addEventListener('click', () => mostrarAba(a));

    $('#dia-ant').addEventListener('click', () => irPara(somaDias(S.dia, -1)));
    $('#dia-prox').addEventListener('click', () => irPara(somaDias(S.dia, 1)));
    $('#dia-hoje').addEventListener('click', () => irPara(hoje()));
    $('#dia-input').addEventListener('change', e => { if (ISO_OK.test(e.target.value)) irPara(e.target.value); });
    $('#lin-menos').addEventListener('click', () => mudarLinhas(-1));
    $('#lin-mais').addEventListener('click', () => mudarLinhas(1));
    $('#btn-imprimir').addEventListener('click', imprimir);
    $('#btn-pdf').addEventListener('click', () => exportarDia('pdf'));
    $('#btn-excel').addEventListener('click', () => exportarDia('xlsx'));
    $('#btn-enviar').addEventListener('click', enviarDia);
    $('#btn-add').addEventListener('click', () => abrirEditor(S.folha ? S.folha.itens.length : 0));
    $('#btn-add-cel').addEventListener('click', () => abrirEditor(S.folha ? S.folha.itens.length : 0));
    $('#btn-ordenar').addEventListener('click', ordenar);
    $('#btn-copiar').addEventListener('click', copiarAnterior);
    $('#estado').addEventListener('click', tentarDeNovo);

    const corpo = $('#p-linhas');
    corpo.addEventListener('click', e => { const tr = e.target.closest('tr[data-i]'); if (tr) abrirEditor(+tr.dataset.i); });
    corpo.addEventListener('keydown', e => {
      if (e.key !== 'Enter' && e.key !== ' ') return;
      const tr = e.target.closest('tr[data-i]');
      if (tr) { e.preventDefault(); abrirEditor(+tr.dataset.i); }
    });

    // editor
    const busca = $('#ed-busca');
    busca.addEventListener('input', atualizarLista);
    busca.addEventListener('keydown', e => {
      const n = ED.opcoes.length;
      if (e.key === 'ArrowDown' && n) { e.preventDefault(); ED.ativo = (ED.ativo + 1) % n; marcarAtivo(); }
      else if (e.key === 'ArrowUp' && n) { e.preventDefault(); ED.ativo = (ED.ativo - 1 + n) % n; marcarAtivo(); }
      else if (e.key === 'Enter') { e.preventDefault(); if (ED.ativo >= 0) escolher(ED.opcoes[ED.ativo]); }
    });
    $('#ed-lista').addEventListener('mousedown', e => e.preventDefault());
    $('#ed-lista').addEventListener('click', e => {
      const li = e.target.closest('li[data-k]');
      if (li) escolher(ED.opcoes[+li.dataset.k]);
    });
    $('#ed-trocar').addEventListener('click', () => {
      ED.sel = null;
      mostrarEscolhido();
      $('#ed-aviso').textContent = '';
      busca.focus();
    });
    $('#ed-datas').addEventListener('click', e => {
      const b = e.target.closest('[data-data]');
      if (!b) return;
      $('#ed-data').value = b.dataset.data;
      renderChipsData();
      checarRepetido();
    });
    $('#ed-data').addEventListener('change', () => { renderChipsData(); checarRepetido(); });
    for (const b of document.querySelectorAll('[data-limpa]')) {
      b.addEventListener('click', () => { const el = $('#' + b.dataset.limpa); el.value = ''; });
    }
    $('#ed-presets').addEventListener('click', e => {
      const b = e.target.closest('[data-preset]');
      if (b) usarPreset(b.dataset.preset);
    });
    $('#ed-just').addEventListener('input', marcarPresets);
    $('#ed-form').addEventListener('submit', e => { e.preventDefault(); salvarLinha(false); });
    $('#ed-outra').addEventListener('click', () => salvarLinha(true));
    $('#ed-apagar').addEventListener('click', apagarLinha);
    for (const b of document.querySelectorAll('[data-fechar]')) b.addEventListener('click', fecharDialog);
    dlg.addEventListener('cancel', e => {
      if (ED.opcoes.length) { e.preventDefault(); fecharLista(); }
    });

    // histórico
    for (const id of ['#h-de', '#h-ate']) $(id).addEventListener('change', renderHistorico);
    $('#h-busca').addEventListener('input', renderHistorico);
    $('#h-excel').addEventListener('click', () => exportarPeriodo('xlsx'));
    $('#h-pdf').addEventListener('click', () => exportarPeriodo('pdf'));
    $('#h-dias').addEventListener('click', e => {
      const b = e.target.closest('[data-abrir]');
      if (!b) return;
      irPara(b.dataset.abrir);
      mostrarAba('folha');
      window.scrollTo(0, 0);
    });

    // funcionários
    $('#f-novo').addEventListener('submit', e => {
      e.preventDefault();
      const nome = $('#f-nome').value.replace(/\s+/g, ' ').trim().toUpperCase();
      if (!nome) { $('#f-nome').focus(); return; }
      const id = 'N' + Date.now().toString(36).toUpperCase();
      if (!alterarFunc(id, { novo: true, nome, num: $('#f-num').value.trim(), funcao: $('#f-funcao').value.trim() })) return;
      $('#f-novo').reset();
      renderFuncionarios();
      renderCodigos();
      toast(nome + ' foi adicionado à lista.');
    });
    $('#f-busca').addEventListener('input', () => { S.fLimite = 80; renderFuncionarios(); });
    $('#f-ocultos').addEventListener('change', renderFuncionarios);
    $('#f-tabela').addEventListener('change', e => {
      const inp = e.target.closest('input[data-campo]');
      const tr = e.target.closest('tr[data-id]');
      if (!inp || !tr) return;
      if (alterarFunc(tr.dataset.id, { [inp.dataset.campo]: inp.value.replace(/\s+/g, ' ').trim() })) renderCodigos();
    });
    $('#f-tabela').addEventListener('click', e => {
      const b = e.target.closest('[data-acao]');
      const tr = e.target.closest('tr[data-id]');
      if (!b || !tr) return;
      const ocultar = b.dataset.acao === 'ocultar';
      const f = porId(tr.dataset.id);
      if (alterarFunc(tr.dataset.id, { oculto: ocultar })) {
        renderFuncionarios();
        renderCodigos();
        if (f) toast(f.nome + (ocultar ? ' não aparece mais na busca.' : ' voltou para a busca.'));
      }
    });
    $('#f-mais').addEventListener('click', e => { if (e.target.id === 'f-ver-mais') { S.fLimite = 100000; renderFuncionarios(); } });
    $('#f-codigos').addEventListener('change', e => {
      const inp = e.target.closest('input[data-cod]');
      if (!inp) return;
      const cod = inp.dataset.cod;
      const v = inp.value.replace(/\s+/g, ' ').trim();
      const c = clone(S.cfg);
      if (v === (MAPA_BASE[cod] || '')) delete c.funcoes[cod]; else c.funcoes[cod] = v;
      if (definirCfg(c)) renderFuncionarios();
    });

    // ajustes
    $('#a-titulo').addEventListener('change', e => { const c = clone(S.cfg); c.titulo = e.target.value.trim(); definirCfg(c); });
    $('#a-ass1').addEventListener('change', e => { const c = clone(S.cfg); c.assinaturas[0] = e.target.value.trim(); definirCfg(c); });
    $('#a-ass2').addEventListener('change', e => { const c = clone(S.cfg); c.assinaturas[1] = e.target.value.trim(); definirCfg(c); });
    $('#a-linhas').addEventListener('change', e => {
      const c = clone(S.cfg);
      c.linhasPadrao = e.target.value;
      if (definirCfg(c)) e.target.value = S.cfg.linhasPadrao;
    });
    $('#a-presets').addEventListener('change', e => {
      const li = e.target.closest('li[data-k]');
      if (!li || e.target.tagName !== 'INPUT') return;
      const k = +li.dataset.k;
      const v = e.target.value.replace(/\s+/g, ' ').trim();
      if (!v) {
        // texto apagado: volta o anterior; remover é com o ✕
        e.target.value = S.cfg.presets[k] || '';
        toast('Para remover uma opção, toque no ✕ ao lado dela.');
        return;
      }
      e.target.value = v;
      const c = clone(S.cfg);
      c.presets[k] = v;
      definirCfg(c);
    });
    $('#a-presets').addEventListener('click', e => {
      const li = e.target.closest('li[data-k]');
      const b = e.target.closest('button');
      if (!li || !b) return;
      const k = +li.dataset.k;
      if (b.hasAttribute('data-remover')) {
        const nome = S.cfg.presets[k];
        mudarPresets(p => p.splice(k, 1), { k, sel: ['[data-remover]'] });
        toast('Opção “' + nome + '” removida.');
      } else if (b.dataset.mover) {
        const d = +b.dataset.mover;
        const j = k + d;
        if (j < 0 || j >= S.cfg.presets.length) return;
        mudarPresets(p => { [p[k], p[j]] = [p[j], p[k]]; }, { k: j, sel: ['[data-mover="' + d + '"]', '[data-mover="' + -d + '"]'] });
      }
    });
    $('#a-novo-preset').addEventListener('submit', e => {
      e.preventDefault();
      const v = $('#a-preset').value.replace(/\s+/g, ' ').trim();
      if (!v) return;
      if (S.cfg.presets.some(p => norm(p) === norm(v))) { toast('Essa opção já existe.'); return; }
      mudarPresets(p => p.push(v));
      $('#a-preset').value = '';
    });
    $('#a-backup').addEventListener('click', fazerBackup);
    $('#a-restaurar').addEventListener('change', e => {
      const arq = e.target.files && e.target.files[0];
      e.target.value = '';
      if (arq) lerRestauracao(arq);
    });
    $('#a-restaurar-info').addEventListener('click', e => { if (e.target.id === 'a-confirmar') restaurar(); });
  }

  /* ===================== início ===================== */

  async function iniciar() {
    ligarEventos();
    if (EM_CLAUDE) {
      $('#btn-pdf').hidden = true;
      $('#btn-imprimir').textContent = 'Imprimir (PDF)';
      $('#btn-imprimir').title = 'Gera o PDF da folha para você abrir e imprimir';
    }
    renderDia();
    renderFolha();
    renderDatalist();
    mostrarEstado();

    let store = null;
    if (EM_CLAUDE) {
      const lento = setTimeout(() => mostrarAvisoGeral('Conectando ao armazenamento da sua conta… pode levar alguns segundos.'), 8000);
      const usar = n => Promise.resolve().then(() => window.claude.use(n)).catch(e => { console.error(e); return null; });
      const [db, user, downloads] = await Promise.all([usar('db'), usar('user'), usar('downloads')]);
      S.downloads = downloads;
      let uid = null;
      if (db && user) { try { uid = await user.id(); } catch (e) { uid = null; } }
      if (db && uid) { try { store = criarNuvem(db, uid); } catch (e) { console.error(e); store = null; } }
      clearTimeout(lento);
      esconderAvisoGeral();
      if (!S.downloads) semDownloads();
      if (!store) {
        store = criarLocal();
        mostrarAvisoGeral('Nesta visualização não dá para salvar na sua conta: as folhas ficam só neste navegador. Entre na sua conta do Claude para salvar na nuvem.');
      }
    } else {
      prepararApp();
      store = criarLocal();
    }
    S.store = store;
    if (store.tipo === 'memoria') mostrarAvisoGeral('Este navegador não deixa salvar dados: baixe o Excel ou a cópia de segurança antes de fechar a página.');
    mostrarEstado();

    store.ouvirBase((dados, pronto) => {
      const primeira = pronto && !S.baseOk;
      if (pronto) S.baseOk = true;
      const aplica = k => k in dados && (primeira || (!temPendente(k) && !ehMeu(dados[k])));
      let mudou = false;
      if (aplica('config')) { S.cfg = normCfg(dados.config); mudou = true; }
      if (aplica('funcs')) { S.funcs = normFuncs(dados.funcs); mudou = true; }
      if (!mudou) return;
      invalidarLista();
      renderDatalist();
      if (segueAjustes(S.folha)) S.folha.linhas = S.cfg.linhasPadrao;
      renderDia();
      renderFolha();
      if (S.aba === 'funcionarios') { renderFuncionarios(); renderCodigos(); }
      if (S.aba === 'ajustes') renderAjustes();
    });
    irPara(S.dia);
  }

  iniciar();
})();
