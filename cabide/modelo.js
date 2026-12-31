'use strict';
// Qual modelo realista cada peça usa, pelo tipo, pelo nome e pela ficha da loja. Vale para desenhar e para analisar o corpo.
{
  const sem = s => String(s || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase(), texto = p => sem([p.nome, p.ficha?.produto, p.ficha?.tecido].filter(Boolean).join(' '));
  function modeloDe(p) {
    const f = p.ficha || {}, n = texto(p), tem = r => r.test(n), larga = f.modelagem === 'larga' || f.modelagem === 'oversized', esporte = !!p.estilos?.includes('esportivo') && !p.estilos.includes('social'), jeans = ['jeans', 'jeansescuro'].includes(p.cores[0]?.id) || tem(/jeans|denim/);
    switch (p.tipo) {
      case 'camiseta': return f.manga === 'sem' || tem(/regata|sem manga/) ? 'regata' : f.manga === 'longa' || tem(/manga (longa|comprida)|segunda pele/) ? 'camisetalonga' : larga || tem(/oversized|boxy/) ? 'camisetaover' : f.modelagem === 'justa' || tem(/baby ?look|slim|cropped/) ? 'camisetajusta' : 'camiseta';
      case 'camisa': return f.manga === 'curta' || f.manga === 'sem' || tem(/manga curta/) ? 'camisacurta' : 'camisa';
      case 'calca': return tem(/moletom|jogger|agasalho|tactel|legging/) ? 'jogger' : larga || tem(/pantalona|wide|pantacourt|cargo larga/) ? 'calcalarga' : p.estilos?.includes('social') && !p.estilos.includes('casual') || p.formal >= 3.6 || tem(/social|alfaiataria/) ? 'social' : 'calca';
      case 'jeans': return larga || tem(/wide|pantalona|baggy|mom|flare/) ? 'jeanslargo' : 'jeans';
      case 'short': return jeans || tem(/bermuda|sarja|alfaiataria|cargo/) ? 'bermuda' : esporte || p.formal <= 1 || tem(/treino|corrida|tactel|praia|banho|moletom|elastico/) ? 'short' : 'bermuda';
      case 'jaqueta': return tem(/sobretudo|trench|casaco de la|overcoat/) ? 'blazer' : jeans && !tem(/couro|nylon|puffer|corta/) ? 'jaquetajeans' : 'jaqueta';
      case 'tenis': return p.estilos?.[0] === 'esportivo' || p.formal <= 1 || tem(/corrida|running|treino|academia|caminhada/) ? 'corrida' : 'tenis';
      case 'bolsa': return tem(/mochila/) ? 'mochila' : 'bolsa';
      case 'joia': return tem(/pulseira|bracelete/) ? 'pulseira' : 'corrente';
      default: return p.tipo;
    }
  }
  // a parte de cima fica para dentro da calça ou da saia?
  function porDentro(l) {
    if (!l.cima || !l.baixo) return false; const c = modeloDe(l.cima), b = modeloDe(l.baixo); if (/^(moletom|sueter)$/.test(c)) return false; if (b === 'saia') return true; if (b === 'short' || b === 'jogger') return false;
    return (l.acc || []).some(p => p.tipo === 'cinto') || /^camisa(curta)?$/.test(c) && (b === 'social' || !!l.camada && modeloDe(l.camada) === 'blazer');
  }
  const Modelo = { de: modeloDe, porDentro, texto };
  if (typeof module !== 'undefined') module.exports = Modelo; else window.Modelo = Modelo;
}
