/*
 * exportar.js — gera o PDF (para imprimir) e o Excel da folha de justificativas
 * no mesmo formato do MODELO_DE_JUSTIFICATIVA.xlsx (aba Planilha1).
 * Não usa bibliotecas externas: funciona sem internet.
 *
 *   JDExport.pdf(folhas, cfg)  → Uint8Array (arquivo .pdf)
 *   JDExport.xlsx(folhas, cfg) → Uint8Array (arquivo .xlsx)
 *
 *   folhas: [{ data: 'AAAA-MM-DD', linhas: 12,
 *              itens: [{ nome, num, funcao, data, entrada, saida, just }] }]
 *   cfg:    { titulo, assinaturas: [esquerda, direita] }
 *
 * Cada folha vira uma página (ou mais, se tiver muitas linhas) no PDF
 * e uma aba no Excel.
 */
(function () {
  'use strict';

  /* ===================== geometria do modelo ===================== */

  // Larguras das colunas A..H em caracteres, como no Excel do modelo.
  // A coluna H só leva o fim da linha da segunda assinatura.
  const COL_CH = [42.44140625, 6.5546875, 20.6640625, 12.109375, 9.109375, 6.5546875, 49.6640625, 8.43];
  const COL_PT = COL_CH.map(w => Math.trunc(w * 7 + 5) * 0.75);
  const X = [0];
  COL_PT.forEach((w, i) => X.push(X[i] + w));
  const LARG_TABELA = X[7]; // colunas A..G

  // Alturas das linhas do modelo, em pontos.
  const ALT = { titulo: 16.2, vazio: 15.6, cabecalho: 15.75, linha: 15.6, antesAssin: 21, linhaAssin: 14.4, nomeAssin: 21 };
  const CABECALHO = ['NOME', 'N°', 'FUNÇÃO', 'DATA', 'ENTRADA', 'SAIDA', 'JUSTIFICATIVA'];
  const COLS = ['A', 'B', 'C', 'D', 'E', 'F', 'G', 'H'];
  const TEXTO_LIVRE = [true, false, true, false, false, false, true]; // colunas que quebram linha

  // A4 deitado, margens do modelo (0,25" nas laterais, 0,75" em cima e embaixo),
  // "ajustar a 1 página de largura" como no Excel.
  const PAG = { w: 841.89, h: 595.28, esq: 18, dir: 18, topo: 54, base: 54 };
  const ESCALA = (PAG.w - PAG.esq - PAG.dir) / X[8];
  const UTIL = (PAG.h - PAG.topo - PAG.base) / ESCALA;
  const ESTREITA = 0.86; // Aptos Narrow ≈ Helvetica comprimida
  const FINA = 0.75;     // borda fina do Excel
  const MEDIA = 1.5;     // borda média (caixa do título)
  const RECUO_ASSIN = '        '; // o modelo começa as assinaturas com 8 espaços

  const dataBR = iso => {
    if (!iso) return '';
    const [a, m, d] = String(iso).split('-');
    return d + '/' + m + '/' + a;
  };

  function celulasDaFolha(folha) {
    const itens = folha.itens || [];
    const n = Math.max(folha.linhas || 0, itens.length);
    const out = [];
    for (let i = 0; i < n; i++) {
      const it = itens[i];
      out.push(it
        ? [it.nome || '', it.num || '', it.funcao || '', dataBR(it.data), it.entrada || '', it.saida || '', it.just || '']
        : ['', '', '', '', '', '', '']);
    }
    return out;
  }

  /* ===================== texto: Windows-1252 e larguras ===================== */

  // Larguras da Helvetica e Helvetica-Bold (mesmas métricas da Arial), códigos 32..255.
  const W_HELV = [278,278,355,556,556,889,667,191,333,333,389,584,278,333,278,278,556,556,556,556,556,556,556,556,556,556,278,278,584,584,584,556,1015,667,667,722,722,667,611,778,722,278,500,667,556,833,722,778,667,778,722,667,611,722,667,944,667,667,611,278,278,278,469,556,333,556,556,500,556,556,278,556,556,222,222,500,222,833,556,556,556,556,333,500,278,556,500,722,500,500,500,334,260,334,584,761,556,0,222,556,333,1000,556,556,333,1000,667,333,1000,0,611,0,0,222,222,333,333,350,556,1000,333,1000,500,333,944,0,500,667,278,333,556,556,556,556,260,556,333,737,370,556,584,333,737,333,400,584,333,333,333,556,537,278,333,333,365,556,834,834,834,611,667,667,667,667,667,667,1000,722,667,667,667,667,278,278,278,278,722,722,778,778,778,778,778,584,778,722,722,722,722,667,667,611,556,556,556,556,556,556,889,500,556,556,556,556,278,278,278,278,556,556,556,556,556,556,556,584,611,556,556,556,556,500,556,500];
  const W_HELVB = [278,333,474,556,556,889,722,238,333,333,389,584,278,333,278,278,556,556,556,556,556,556,556,556,556,556,333,333,584,584,584,611,975,722,722,722,722,667,611,778,722,278,556,722,611,833,722,778,667,778,722,667,611,722,667,944,667,667,611,333,278,333,584,556,333,556,611,556,611,556,333,611,611,278,278,556,278,889,611,611,611,611,389,556,333,611,556,778,556,556,500,389,280,389,584,761,556,0,278,556,500,1000,556,556,333,1000,667,333,1000,0,611,0,0,278,278,500,500,350,556,1000,333,1000,556,333,944,0,500,667,278,333,556,556,556,556,280,556,333,737,370,556,584,333,737,333,400,584,333,333,333,611,556,278,333,333,365,556,834,834,834,611,722,722,722,722,722,722,1000,722,667,667,667,667,278,278,278,278,722,722,778,778,778,778,778,584,778,722,722,722,722,667,667,611,556,556,556,556,556,556,889,556,556,556,556,556,278,278,278,278,611,611,611,611,611,611,611,584,611,611,611,611,611,556,611,556];
  const EXTRA_1252 = {
    0x20AC: 0x80, 0x201A: 0x82, 0x0192: 0x83, 0x201E: 0x84, 0x2026: 0x85, 0x2020: 0x86, 0x2021: 0x87,
    0x02C6: 0x88, 0x2030: 0x89, 0x0160: 0x8A, 0x2039: 0x8B, 0x0152: 0x8C, 0x017D: 0x8E, 0x2018: 0x91,
    0x2019: 0x92, 0x201C: 0x93, 0x201D: 0x94, 0x2022: 0x95, 0x2013: 0x96, 0x2014: 0x97, 0x02DC: 0x98,
    0x2122: 0x99, 0x0161: 0x9A, 0x203A: 0x9B, 0x0153: 0x9C, 0x017E: 0x9E, 0x0178: 0x9F
  };

  function cp1252(str) {
    const out = [];
    for (const ch of String(str).normalize('NFC')) {
      const u = ch.codePointAt(0);
      if ((u >= 32 && u < 127) || (u >= 160 && u <= 255)) out.push(u);
      else if (EXTRA_1252[u]) out.push(EXTRA_1252[u]);
      else if (u === 9 || u === 10 || u === 13) out.push(32);
      else out.push(63); // "?" para o que a fonte padrão do PDF não tem
    }
    return out;
  }

  function largura(str, tam, negrito, comp) {
    const W = negrito ? W_HELVB : W_HELV;
    let s = 0;
    for (const c of cp1252(str)) s += W[c - 32] || 556;
    return (s * tam / 1000) * (comp || 1);
  }

  function quebrar(str, tam, negrito, comp, max) {
    const palavras = String(str).split(/\s+/).filter(Boolean);
    const linhas = [];
    let atual = '';
    for (const p of palavras) {
      const tentativa = atual ? atual + ' ' + p : p;
      if (largura(tentativa, tam, negrito, comp) <= max) { atual = tentativa; continue; }
      if (atual) linhas.push(atual);
      if (largura(p, tam, negrito, comp) <= max) { atual = p; continue; }
      let pedaco = '';
      for (const ch of p) {
        if (pedaco && largura(pedaco + ch, tam, negrito, comp) > max) { linhas.push(pedaco); pedaco = ch; } else pedaco += ch;
      }
      atual = pedaco;
    }
    if (atual) linhas.push(atual);
    return linhas.length ? linhas : [''];
  }

  /* ===================== PDF ===================== */

  const n2 = v => String(Math.round(v * 100) / 100);

  function strPdf(str) {
    let s = '(';
    for (const c of cp1252(str)) {
      if (c === 40 || c === 41 || c === 92) s += '\\';
      s += String.fromCharCode(c);
    }
    return s + ')';
  }

  // Coordenadas em pontos da planilha, com y crescendo para baixo a partir do topo útil.
  function texto(pg, x, yBase, str, tam, negrito, comp) {
    pg.push('BT /' + (negrito ? 'F2' : 'F1') + ' ' + n2(tam) + ' Tf ' + n2((comp || 1) * 100) + ' Tz 1 0 0 1 ' +
      n2(x) + ' ' + n2(-yBase) + ' Tm ' + strPdf(str) + ' Tj ET');
  }
  function linha(pg, x1, y1, x2, y2, esp) {
    pg.push(n2(esp) + ' w ' + n2(x1) + ' ' + n2(-y1) + ' m ' + n2(x2) + ' ' + n2(-y2) + ' l S');
  }
  function retangulo(pg, x, y, w, h, esp) {
    pg.push(n2(esp) + ' w ' + n2(x) + ' ' + n2(-y - h) + ' ' + n2(w) + ' ' + n2(h) + ' re S');
  }

  const PAD = 2.25;
  const ALT_LINHA_TEXTO = 1.15;

  // Linhas de texto de uma célula: quebra nas colunas de texto, reduz a fonte nas estreitas.
  function layoutCelula(col, str, tam, negrito, comp) {
    const max = COL_PT[col] - 2 * PAD;
    if (!str) return { linhas: [], tam };
    if (TEXTO_LIVRE[col] && !negrito) return { linhas: quebrar(str, tam, negrito, comp, max), tam };
    let t = tam;
    while (t > 5 && largura(str, t, negrito, comp) > max) t -= 0.25;
    return { linhas: [str], tam: t };
  }

  function celula(pg, col, y, h, lay, negrito, comp) {
    const lh = lay.tam * ALT_LINHA_TEXTO;
    const bloco = lay.linhas.length * lh;
    let centro = y + (h - bloco) / 2 + lh / 2;
    for (const l of lay.linhas) {
      const w = largura(l, lay.tam, negrito, comp);
      texto(pg, X[col] + (COL_PT[col] - w) / 2, centro + lay.tam * 0.36, l, lay.tam, negrito, comp);
      centro += lh;
    }
  }

  function desenharCabecalho(pg, y) {
    for (let c = 0; c < 7; c++) {
      retangulo(pg, X[c], y, COL_PT[c], ALT.cabecalho, FINA);
      celula(pg, c, y, ALT.cabecalho, layoutCelula(c, CABECALHO[c], 12, true, ESTREITA), true, ESTREITA);
    }
    return y + ALT.cabecalho;
  }

  function desenharFolha(folha, cfg, paginas) {
    let pg = [];
    paginas.push(pg);
    let y = 0;

    retangulo(pg, 0, y, LARG_TABELA, ALT.titulo, MEDIA);
    const titulo = String(cfg.titulo || '').trim();
    if (titulo) {
      let t = 12;
      while (t > 6 && largura(titulo, t, true, ESTREITA) > LARG_TABELA - 8) t -= 0.25;
      texto(pg, (LARG_TABELA - largura(titulo, t, true, ESTREITA)) / 2, y + ALT.titulo / 2 + t * 0.36, titulo, t, true, ESTREITA);
    }
    y += ALT.titulo + ALT.vazio;
    y = desenharCabecalho(pg, y);

    for (const cels of celulasDaFolha(folha)) {
      const lays = cels.map((v, c) => layoutCelula(c, v, 10, false, 1));
      const h = Math.max(ALT.linha, ...lays.map(l => l.linhas.length * l.tam * ALT_LINHA_TEXTO + 3));
      if (y + h > UTIL) {
        pg = [];
        paginas.push(pg);
        y = desenharCabecalho(pg, 0);
      }
      for (let c = 0; c < 7; c++) {
        retangulo(pg, X[c], y, COL_PT[c], h, FINA);
        celula(pg, c, y, h, lays[c], false, 1);
      }
      y += h;
    }

    const assin = (cfg.assinaturas || []).map(s => String(s || '').trim());
    if (assin[0] || assin[1]) {
      if (y + ALT.antesAssin + ALT.linhaAssin + ALT.nomeAssin > UTIL) {
        pg = [];
        paginas.push(pg);
        y = 0;
      }
      y += ALT.antesAssin + ALT.linhaAssin;
      if (assin[0]) linha(pg, X[0], y, X[1], y, FINA);
      if (assin[1]) linha(pg, X[6], y, X[8], y, FINA);
      const recuo = largura(RECUO_ASSIN, 16, false, ESTREITA);
      const base = y + ALT.nomeAssin - 4.5;
      if (assin[0]) texto(pg, X[0] + recuo, base, assin[0], 16, false, ESTREITA);
      if (assin[1]) texto(pg, X[6] + recuo, base, assin[1], 16, false, ESTREITA);
    }
  }

  function carimboPdf() {
    const d = new Date();
    const p = v => String(v).padStart(2, '0');
    return d.getFullYear() + p(d.getMonth() + 1) + p(d.getDate()) + p(d.getHours()) + p(d.getMinutes()) + p(d.getSeconds());
  }

  function montarPdf(paginas, tituloDoc) {
    const objs = [];
    const add = s => { objs.push(s); return objs.length; };
    const catalogo = add('');
    const raiz = add('');
    const f1 = add('<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica /Encoding /WinAnsiEncoding >>');
    const f2 = add('<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica-Bold /Encoding /WinAnsiEncoding >>');
    const kids = [];
    for (const pg of paginas) {
      const conteudo = 'q ' + n2(ESCALA) + ' 0 0 ' + n2(ESCALA) + ' ' + n2(PAG.esq) + ' ' + n2(PAG.h - PAG.topo) +
        ' cm 0 G 0 g 0 J 0 j\n' + pg.join('\n') + '\nQ';
      const c = add('<< /Length ' + conteudo.length + ' >>\nstream\n' + conteudo + '\nendstream');
      kids.push(add('<< /Type /Page /Parent ' + raiz + ' 0 R /MediaBox [0 0 ' + PAG.w + ' ' + PAG.h + '] ' +
        '/Resources << /Font << /F1 ' + f1 + ' 0 R /F2 ' + f2 + ' 0 R >> >> /Contents ' + c + ' 0 R >>'));
    }
    objs[catalogo - 1] = '<< /Type /Catalog /Pages ' + raiz + ' 0 R >>';
    objs[raiz - 1] = '<< /Type /Pages /Kids [' + kids.map(k => k + ' 0 R').join(' ') + '] /Count ' + kids.length + ' >>';
    const info = add('<< /Title ' + strPdf(tituloDoc) + ' /Producer (Justificativas diarias) /CreationDate (D:' + carimboPdf() + ') >>');

    let out = '%PDF-1.4\n%\xE2\xE3\xCF\xD3\n';
    const offs = [];
    objs.forEach((o, i) => { offs.push(out.length); out += (i + 1) + ' 0 obj\n' + o + '\nendobj\n'; });
    const xref = out.length;
    out += 'xref\n0 ' + (objs.length + 1) + '\n0000000000 65535 f \n' +
      offs.map(o => String(o).padStart(10, '0') + ' 00000 n \n').join('');
    out += 'trailer\n<< /Size ' + (objs.length + 1) + ' /Root ' + catalogo + ' 0 R /Info ' + info + ' 0 R >>\nstartxref\n' + xref + '\n%%EOF\n';
    const u8 = new Uint8Array(out.length);
    for (let i = 0; i < out.length; i++) u8[i] = out.charCodeAt(i) & 255;
    return u8;
  }

  function pdf(folhas, cfg, tituloDoc) {
    const paginas = [];
    for (const f of folhas) desenharFolha(f, cfg || {}, paginas);
    return montarPdf(paginas, tituloDoc || 'Justificativas');
  }

  /* ===================== ZIP (sem compressão) ===================== */

  const CRC_TAB = (() => {
    const t = new Uint32Array(256);
    for (let n = 0; n < 256; n++) {
      let c = n;
      for (let k = 0; k < 8; k++) c = c & 1 ? 0xEDB88320 ^ (c >>> 1) : c >>> 1;
      t[n] = c >>> 0;
    }
    return t;
  })();
  function crc32(u8) {
    let c = 0xFFFFFFFF;
    for (let i = 0; i < u8.length; i++) c = CRC_TAB[(c ^ u8[i]) & 0xFF] ^ (c >>> 8);
    return (c ^ 0xFFFFFFFF) >>> 0;
  }
  function juntar(partes) {
    const n = partes.reduce((s, a) => s + a.length, 0);
    const out = new Uint8Array(n);
    let p = 0;
    for (const a of partes) { out.set(a, p); p += a.length; }
    return out;
  }
  function zip(arquivos) {
    const enc = new TextEncoder();
    const agora = new Date();
    const hora = (agora.getHours() << 11) | (agora.getMinutes() << 5) | Math.floor(agora.getSeconds() / 2);
    const dia = ((agora.getFullYear() - 1980) << 9) | ((agora.getMonth() + 1) << 5) | agora.getDate();
    const locais = [];
    const central = [];
    let pos = 0;
    for (const a of arquivos) {
      const nome = enc.encode(a.name);
      const dados = a.data;
      const crc = crc32(dados);
      const h = new DataView(new ArrayBuffer(30));
      h.setUint32(0, 0x04034b50, true); h.setUint16(4, 20, true); h.setUint16(6, 0x0800, true);
      h.setUint16(8, 0, true); h.setUint16(10, hora, true); h.setUint16(12, dia, true);
      h.setUint32(14, crc, true); h.setUint32(18, dados.length, true); h.setUint32(22, dados.length, true);
      h.setUint16(26, nome.length, true); h.setUint16(28, 0, true);
      locais.push(new Uint8Array(h.buffer), nome, dados);
      const c = new DataView(new ArrayBuffer(46));
      c.setUint32(0, 0x02014b50, true); c.setUint16(4, 20, true); c.setUint16(6, 20, true);
      c.setUint16(8, 0x0800, true); c.setUint16(10, 0, true); c.setUint16(12, hora, true);
      c.setUint16(14, dia, true); c.setUint32(16, crc, true); c.setUint32(20, dados.length, true);
      c.setUint32(24, dados.length, true); c.setUint16(28, nome.length, true);
      c.setUint32(42, pos, true);
      central.push(new Uint8Array(c.buffer), nome);
      pos += 30 + nome.length + dados.length;
    }
    const tamCentral = central.reduce((s, a) => s + a.length, 0);
    const fim = new DataView(new ArrayBuffer(22));
    fim.setUint32(0, 0x06054b50, true);
    fim.setUint16(8, arquivos.length, true); fim.setUint16(10, arquivos.length, true);
    fim.setUint32(12, tamCentral, true); fim.setUint32(16, pos, true);
    return juntar([...locais, ...central, new Uint8Array(fim.buffer)]);
  }

  /* ===================== Excel (.xlsx) ===================== */

  const xmlEsc = s => String(s)
    .replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F]/g, '')
    .replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));

  function serialData(iso) {
    const [a, m, d] = String(iso).split('-').map(Number);
    return (Date.UTC(a, m - 1, d) - Date.UTC(1899, 11, 30)) / 86400000;
  }
  function serialHora(hhmm) {
    const [h, m] = String(hhmm).split(':').map(Number);
    return (h * 60 + m) / 1440; // precisão total: arredondar faria 15:30 aparecer como 15:29
  }

  function planilha(folha, cfg, selecionada) {
    const S = window.JD_MODELO_XLSX.xf;
    const txt = (ref, s, v) => (v === '' || v == null)
      ? '<c r="' + ref + '" s="' + s + '"/>'
      : '<c r="' + ref + '" s="' + s + '" t="inlineStr"><is><t xml:space="preserve">' + xmlEsc(v) + '</t></is></c>';
    const num = (ref, s, v) => (v == null)
      ? '<c r="' + ref + '" s="' + s + '"/>'
      : '<c r="' + ref + '" s="' + s + '"><v>' + v + '</v></c>';
    const L = [];
    L.push('<row r="1" spans="1:7" ht="16.2" customHeight="1" thickBot="1">' + txt('A1', S.titulo, String(cfg.titulo || '').trim()) +
      '<c r="B1" s="' + S.tituloB + '"/><c r="C1" s="' + S.tituloMeio + '"/><c r="D1" s="' + S.tituloMeioC + '"/>' +
      '<c r="E1" s="' + S.tituloMeio + '"/><c r="F1" s="' + S.tituloMeioC + '"/><c r="G1" s="' + S.tituloFim + '"/></row>');
    L.push('<row r="2" spans="1:7" ht="15.6" customHeight="1"/>');
    L.push('<row r="3" spans="1:7" ht="15.75" customHeight="1">' +
      CABECALHO.map((h, c) => txt(COLS[c] + '3', c === 1 ? S.cabecalhoNum : S.cabecalho, h)).join('') + '</row>');

    let r = 4;
    const itens = folha.itens || [];
    const total = Math.max(folha.linhas || 0, itens.length);
    for (let i = 0; i < total; i++, r++) {
      const it = itens[i] || {};
      const qtd = [[0, it.nome], [2, it.funcao], [6, it.just]]
        .map(([c, v]) => v ? quebrar(v, 10, false, 1, COL_PT[c] - 6).length : 1);
      const linhasTexto = Math.max(...qtd);
      const st = linhasTexto > 1 ? S.quebra : S.texto;
      const ht = linhasTexto > 1 ? Math.ceil(linhasTexto * 12.75 + 3) : 15.6;
      L.push('<row r="' + r + '" spans="1:7" ht="' + ht + '" customHeight="1">' +
        txt('A' + r, st, it.nome || '') +
        txt('B' + r, S.numero, it.num || '') +
        txt('C' + r, st, it.funcao || '') +
        num('D' + r, S.data, it.data ? serialData(it.data) : null) +
        num('E' + r, S.hora, it.entrada ? serialHora(it.entrada) : null) +
        num('F' + r, S.hora, it.saida ? serialHora(it.saida) : null) +
        txt('G' + r, st, it.just || '') + '</row>');
    }

    const a = (cfg.assinaturas || []).map(s => String(s || '').trim());
    L.push('<row r="' + r + '" spans="1:7" ht="21" customHeight="1"/>');
    r++;
    if (a[0] || a[1]) {
      L.push('<row r="' + r + '" spans="1:8">' +
        (a[0] ? '<c r="A' + r + '" s="' + S.linhaAssinatura + '"/>' : '') +
        (a[1] ? '<c r="G' + r + '" s="' + S.linhaAssinatura + '"/><c r="H' + r + '" s="' + S.linhaAssinatura + '"/>' : '') + '</row>');
      r++;
      L.push('<row r="' + r + '" spans="1:8" ht="21" customHeight="1">' +
        (a[0] ? txt('A' + r, S.nomeAssinatura, RECUO_ASSIN + a[0]) : '') +
        (a[1] ? txt('G' + r, S.nomeAssinatura, RECUO_ASSIN + a[1]) : '') + '</row>');
    } else {
      r--;
    }

    return '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>\n' +
      '<worksheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships">' +
      '<sheetPr><pageSetUpPr fitToPage="1"/></sheetPr>' +
      '<dimension ref="A1:H' + r + '"/>' +
      '<sheetViews><sheetView ' + (selecionada ? 'tabSelected="1" ' : '') + 'zoomScale="122" zoomScaleNormal="122" workbookViewId="0"><selection activeCell="A4" sqref="A4"/></sheetView></sheetViews>' +
      '<sheetFormatPr defaultRowHeight="14.4"/>' +
      '<cols>' +
      '<col min="1" max="1" width="42.44140625" customWidth="1"/>' +
      '<col min="2" max="2" width="6.5546875" style="16" customWidth="1"/>' +
      '<col min="3" max="3" width="20.6640625" customWidth="1"/>' +
      '<col min="4" max="4" width="12.109375" style="10" customWidth="1"/>' +
      '<col min="5" max="5" width="9.109375" customWidth="1"/>' +
      '<col min="6" max="6" width="6.5546875" style="10" customWidth="1"/>' +
      '<col min="7" max="7" width="49.6640625" customWidth="1"/>' +
      '</cols>' +
      '<sheetData>' + L.join('') + '</sheetData>' +
      '<mergeCells count="1"><mergeCell ref="A1:G1"/></mergeCells>' +
      '<pageMargins left="0.25" right="0.25" top="0.75" bottom="0.75" header="0.3" footer="0.3"/>' +
      '<pageSetup paperSize="9" scale="93" fitToHeight="0" orientation="landscape"/>' +
      '</worksheet>';
  }

  function nomesDasAbas(folhas) {
    const usados = new Set();
    return folhas.map(f => {
      const base = (dataBR(f.data).replace(/\//g, '-') || 'Folha').slice(0, 26);
      let nome = base;
      let k = 2;
      while (usados.has(nome.toLowerCase())) nome = base + ' (' + (k++) + ')';
      usados.add(nome.toLowerCase());
      return nome;
    });
  }

  function xlsx(folhas, cfg, tituloDoc) {
    const M = window.JD_MODELO_XLSX;
    const enc = new TextEncoder();
    const abas = nomesDasAbas(folhas);
    const agora = new Date().toISOString().replace(/\.\d+Z$/, 'Z');
    const NS_REL = 'http://schemas.openxmlformats.org/officeDocument/2006/relationships';
    const CT = 'application/vnd.openxmlformats-officedocument.spreadsheetml';
    const cab = '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>\n';

    const tipos = cab + '<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types">' +
      '<Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/>' +
      '<Default Extension="xml" ContentType="application/xml"/>' +
      '<Override PartName="/xl/workbook.xml" ContentType="' + CT + '.sheet.main+xml"/>' +
      abas.map((_, i) => '<Override PartName="/xl/worksheets/sheet' + (i + 1) + '.xml" ContentType="' + CT + '.worksheet+xml"/>').join('') +
      '<Override PartName="/xl/theme/theme1.xml" ContentType="application/vnd.openxmlformats-officedocument.theme+xml"/>' +
      '<Override PartName="/xl/styles.xml" ContentType="' + CT + '.styles+xml"/>' +
      '<Override PartName="/docProps/core.xml" ContentType="application/vnd.openxmlformats-package.core-properties+xml"/>' +
      '</Types>';
    const rels = cab + '<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">' +
      '<Relationship Id="rId1" Type="' + NS_REL + '/officeDocument" Target="xl/workbook.xml"/>' +
      '<Relationship Id="rId2" Type="http://schemas.openxmlformats.org/package/2006/relationships/metadata/core-properties" Target="docProps/core.xml"/>' +
      '</Relationships>';
    const core = cab + '<cp:coreProperties xmlns:cp="http://schemas.openxmlformats.org/package/2006/metadata/core-properties" ' +
      'xmlns:dc="http://purl.org/dc/elements/1.1/" xmlns:dcterms="http://purl.org/dc/terms/" ' +
      'xmlns:dcmitype="http://purl.org/dc/dcmitype/" xmlns:xsi="http://www.w3.org/2001/XMLSchema-instance">' +
      '<dc:title>' + xmlEsc(tituloDoc || 'Justificativas') + '</dc:title><dc:creator>Justificativas diárias</dc:creator>' +
      '<dcterms:created xsi:type="dcterms:W3CDTF">' + agora + '</dcterms:created>' +
      '<dcterms:modified xsi:type="dcterms:W3CDTF">' + agora + '</dcterms:modified></cp:coreProperties>';
    const livro = cab + '<workbook xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main" xmlns:r="' + NS_REL + '">' +
      '<bookViews><workbookView xWindow="0" yWindow="0" windowWidth="23256" windowHeight="12456" activeTab="0"/></bookViews><sheets>' +
      abas.map((n, i) => '<sheet name="' + xmlEsc(n) + '" sheetId="' + (i + 1) + '" r:id="rId' + (i + 1) + '"/>').join('') +
      '</sheets><calcPr calcId="191028"/></workbook>';
    const livroRels = cab + '<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">' +
      abas.map((_, i) => '<Relationship Id="rId' + (i + 1) + '" Type="' + NS_REL + '/worksheet" Target="worksheets/sheet' + (i + 1) + '.xml"/>').join('') +
      '<Relationship Id="rId' + (abas.length + 1) + '" Type="' + NS_REL + '/styles" Target="styles.xml"/>' +
      '<Relationship Id="rId' + (abas.length + 2) + '" Type="' + NS_REL + '/theme" Target="theme/theme1.xml"/>' +
      '</Relationships>';

    const arquivos = [
      { name: '[Content_Types].xml', data: enc.encode(tipos) },
      { name: '_rels/.rels', data: enc.encode(rels) },
      { name: 'docProps/core.xml', data: enc.encode(core) },
      { name: 'xl/workbook.xml', data: enc.encode(livro) },
      { name: 'xl/_rels/workbook.xml.rels', data: enc.encode(livroRels) },
      { name: 'xl/styles.xml', data: enc.encode(M.styles) },
      { name: 'xl/theme/theme1.xml', data: enc.encode(M.theme) }
    ];
    folhas.forEach((f, i) => arquivos.push({
      name: 'xl/worksheets/sheet' + (i + 1) + '.xml',
      data: enc.encode(planilha(f, cfg || {}, i === 0))
    }));
    return zip(arquivos);
  }

  window.JDExport = { pdf, xlsx, largura, quebrar, geometria: { COL_PT, X, ALT, ESCALA } };
})();
