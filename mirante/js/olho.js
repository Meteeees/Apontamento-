/* Ponte com o olho (olho-worker.js): manda quadros, recebe a visão e responde pedidos avulsos. */
export class Olho {
  constructor() { this.espera = new Map(); this.id = 0; this.ocupado = false; this.pronto = false; this.modelos = new Set(); this.falhas = []; this.progresso = 0; this.aoVer = this.aoMudar = () => {}; this.nascer(); }
  nascer() {
    const w = this.w = new Worker(new URL('./olho-worker.js', import.meta.url), { type: 'module' }); this.t0 = 0;
    w.onmessage = e => {
      const m = e.data; if (w !== this.w) return;
      if (m.t === 'progresso') { this.progresso = m.v; this.aoMudar(); } else if (m.t === 'pronto') { this.modelos.add(m.nome); this.aoMudar(); } else if (m.t === 'olho') { this.pronto = true; this.falhas = m.falhas; this.progresso = 1; this.aoMudar(); }
      else if (m.t === 'visao') { this.ocupado = false; this.ms = m.ms; if (m.id === this.ultimo) this.aoVer(m); }
      else if (m.t === 'erro' && m.de === 'quadro') { this.ocupado = false; } else if (m.t === 'erro' && m.de === 'iniciar') { this.erro = m.msg; this.aoMudar(); }
      else if (m.id != null) { const p = this.espera.get(m.id); this.espera.delete(m.id); if (p) m.t === 'erro' ? p[1](new Error(m.msg)) : p[0](m); }
    };
    w.onerror = e => { this.erro = e.message || 'o olho não abriu'; this.ocupado = false; this.aoMudar(); };
  }
  iniciar() { this.erro = null; this.w.postMessage({ t: 'iniciar' }); }
  zerar(leve) { this.ultimo = null; this.w.postMessage({ t: 'zerar', leve }); }
  /** Manda um quadro ao vivo; o próximo só vai quando este voltar. */
  quadro(b, sens, op) { this.ocupado = true; this.t0 = performance.now(); this.ultimo = ++this.id; this.w.postMessage({ t: 'quadro', id: this.ultimo, b, sens, op }, [b]); }
  /** Travou por muito tempo: recomeça com um olho novo. */
  vigiar() { if (this.ocupado && performance.now() - this.t0 > 9000) { this.w.terminate(); for (const p of this.espera.values()) p[1](new Error('o olho reiniciou')); this.espera.clear(); this.ocupado = false; this.pronto = false; this.modelos.clear(); this.nascer(); this.iniciar(); } }
  pedir(m, passa, ms = 15000) { return new Promise((o, n) => { const id = ++this.id, t = setTimeout(() => { this.espera.delete(id); n(new Error('o olho demorou demais')); }, ms); this.espera.set(id, [r => { clearTimeout(t); o(r); }, e => { clearTimeout(t); n(e); }]); this.w.postMessage({ ...m, id }, passa); }); }
  foto(b, sens, op) { return this.pedir({ t: 'foto', b, sens, op }, [b], 60000); }
  escolher(bs, foco) { return this.pedir({ t: 'escolher', bs, foco }, bs).then(r => r.r); }
  mascara(b) { return this.pedir({ t: 'mascara', b }, [b], 30000); }
}
