/*
 * Alimentos comuns no Brasil, por 100 g (ou 100 ml quando l = 1).
 * Valores aproximados, baseados na Tabela TACO (Unicamp) e, na falta dela, na tabela do USDA.
 * k = kcal, p = proteína, c = carboidrato, f = gordura (g). u = medidas caseiras [rótulo, gramas].
 */
export const ALIMENTOS = [
  // Arroz, massas, pães e raízes
  { id: 'arroz', n: 'Arroz branco cozido', k: 128, p: 2.5, c: 28.1, f: 0.2, u: [['colher de sopa cheia', 25], ['escumadeira', 90]] },
  { id: 'arroz-integral', n: 'Arroz integral cozido', k: 124, p: 2.6, c: 25.8, f: 1.0, u: [['colher de sopa cheia', 25], ['escumadeira', 90]] },
  { id: 'feijao', n: 'Feijão carioca cozido', k: 76, p: 4.8, c: 13.6, f: 0.5, u: [['concha', 100]] },
  { id: 'feijao-preto', n: 'Feijão preto cozido', k: 77, p: 4.5, c: 14.0, f: 0.5, u: [['concha', 100]] },
  { id: 'macarrao', n: 'Macarrão cozido', k: 157, p: 5.8, c: 30.9, f: 0.9, u: [['escumadeira', 110], ['prato raso', 200]] },
  { id: 'pao-frances', n: 'Pão francês', k: 300, p: 8.0, c: 58.6, f: 3.1, u: [['unidade', 50]] },
  { id: 'pao-forma', n: 'Pão de forma integral', k: 253, p: 9.4, c: 49.9, f: 3.7, u: [['fatia', 25]] },
  { id: 'pao-queijo', n: 'Pão de queijo', k: 363, p: 5.1, c: 34.2, f: 24.6, u: [['unidade média', 30]] },
  { id: 'tapioca', n: 'Tapioca (goma)', k: 240, p: 0, c: 59.0, f: 0, u: [['colher de sopa', 15], ['tapioca média', 60]] },
  { id: 'crepioca', n: 'Crepioca (1 ovo + 2 colheres de goma)', k: 181, p: 8.4, c: 22.5, f: 6.0, u: [['unidade', 80]] },
  { id: 'cuscuz', n: 'Cuscuz de milho cozido', k: 113, p: 2.2, c: 25.3, f: 0.7, u: [['porção', 150]] },
  { id: 'aveia', n: 'Aveia em flocos', k: 394, p: 13.9, c: 66.6, f: 8.5, u: [['colher de sopa', 15]] },
  { id: 'granola', n: 'Granola', k: 420, p: 10.0, c: 66.0, f: 13.0, u: [['colher de sopa', 12]] },
  { id: 'batata-doce', n: 'Batata-doce cozida', k: 77, p: 0.6, c: 18.4, f: 0.1, u: [['unidade média', 150]] },
  { id: 'batata', n: 'Batata inglesa cozida', k: 52, p: 1.2, c: 11.9, f: 0, u: [['unidade média', 130]] },
  { id: 'mandioca', n: 'Mandioca (aipim) cozida', k: 125, p: 0.6, c: 30.1, f: 0.3, u: [['pedaço', 100]] },
  { id: 'milho', n: 'Milho verde cozido', k: 96, p: 3.4, c: 21.0, f: 1.5, u: [['espiga (grãos)', 100], ['colher de sopa', 20]] },
  { id: 'farofa', n: 'Farinha de mandioca torrada', k: 365, p: 1.2, c: 89.2, f: 0.3, u: [['colher de sopa', 16]] },
  { id: 'cream-cracker', n: 'Biscoito cream cracker', k: 432, p: 10.1, c: 68.7, f: 14.4, u: [['unidade', 7]] },
  { id: 'bolo', n: 'Bolo caseiro simples', k: 330, p: 5.5, c: 55.0, f: 10.0, u: [['fatia', 60]] },
  { id: 'grao-de-bico', n: 'Grão-de-bico cozido', k: 164, p: 8.9, c: 27.4, f: 2.6, u: [['colher de sopa', 22]] },
  { id: 'lentilha', n: 'Lentilha cozida', k: 93, p: 6.3, c: 16.3, f: 0.5, u: [['concha', 100]] },

  // Carnes, ovos, peixes e laticínios
  { id: 'frango', n: 'Peito de frango grelhado', k: 159, p: 32.0, c: 0, f: 2.5, u: [['filé médio', 120]] },
  { id: 'frango-cozido', n: 'Frango desfiado (peito cozido)', k: 163, p: 31.5, c: 0, f: 3.2, u: [['colher de sopa', 25]] },
  { id: 'frango-coxa', n: 'Coxa de frango assada sem pele', k: 179, p: 24.8, c: 0, f: 8.2, u: [['unidade', 100]] },
  { id: 'patinho', n: 'Patinho grelhado', k: 219, p: 35.9, c: 0, f: 7.3, u: [['bife', 120]] },
  { id: 'carne-moida', n: 'Carne moída refogada', k: 212, p: 26.7, c: 0, f: 10.9, u: [['colher de sopa', 25]] },
  { id: 'alcatra', n: 'Alcatra grelhada', k: 241, p: 31.9, c: 0, f: 11.6, u: [['bife', 120]] },
  { id: 'picanha', n: 'Picanha grelhada', k: 289, p: 26.4, c: 0, f: 19.5, u: [['fatia', 100]] },
  { id: 'lombo', n: 'Lombo de porco assado', k: 210, p: 35.7, c: 0, f: 6.4, u: [['fatia', 100]] },
  { id: 'linguica', n: 'Linguiça toscana grelhada', k: 296, p: 23.2, c: 0, f: 21.3, u: [['gomo', 80]] },
  { id: 'ovo', n: 'Ovo cozido', k: 146, p: 13.3, c: 0.6, f: 9.5, u: [['unidade', 50]] },
  { id: 'ovo-frito', n: 'Ovo frito', k: 240, p: 15.6, c: 1.2, f: 18.6, u: [['unidade', 50]] },
  { id: 'omelete', n: 'Omelete', k: 154, p: 10.6, c: 0.6, f: 11.7, u: [['de 2 ovos', 120]] },
  { id: 'clara', n: 'Clara de ovo', k: 59, p: 13.4, c: 0, f: 0.1, u: [['clara', 33]] },
  { id: 'tilapia', n: 'Tilápia grelhada', k: 128, p: 26.2, c: 0, f: 2.7, u: [['filé', 120]] },
  { id: 'salmao', n: 'Salmão grelhado', k: 206, p: 22.1, c: 0, f: 12.4, u: [['posta', 120]] },
  { id: 'atum', n: 'Atum em lata (em água)', k: 116, p: 25.5, c: 0, f: 0.8, u: [['lata drenada', 120]] },
  { id: 'sardinha', n: 'Sardinha em lata (óleo)', k: 285, p: 15.9, c: 0, f: 24.0, u: [['unidade', 25]] },
  { id: 'peito-peru', n: 'Peito de peru fatiado', k: 100, p: 18.0, c: 3.0, f: 1.5, u: [['fatia', 15]] },
  { id: 'presunto', n: 'Presunto cozido', k: 94, p: 14.3, c: 2.1, f: 2.7, u: [['fatia', 15]] },
  { id: 'mussarela', n: 'Queijo muçarela', k: 330, p: 22.6, c: 3.0, f: 25.2, u: [['fatia', 20]] },
  { id: 'minas', n: 'Queijo minas frescal', k: 264, p: 17.4, c: 3.2, f: 20.2, u: [['fatia', 30]] },
  { id: 'cottage', n: 'Queijo cottage', k: 98, p: 11.1, c: 3.4, f: 4.3, u: [['colher de sopa', 30]] },
  { id: 'requeijao', n: 'Requeijão cremoso', k: 257, p: 9.6, c: 2.4, f: 23.4, u: [['colher de sopa', 30]] },
  { id: 'whey', n: 'Whey protein', k: 400, p: 78.0, c: 8.0, f: 6.0, u: [['scoop', 30]] },
  { id: 'iogurte', n: 'Iogurte natural integral', k: 51, p: 4.1, c: 1.9, f: 3.0, u: [['pote', 170]] },
  { id: 'iogurte-grego', n: 'Iogurte grego (adoçado)', k: 125, p: 5.5, c: 14.0, f: 5.5, u: [['pote', 100]] },
  { id: 'iogurte-proteico', n: 'Iogurte proteico', k: 61, p: 9.4, c: 4.0, f: 0.6, u: [['pote', 160]] },
  { id: 'leite', n: 'Leite integral', k: 61, p: 3.2, c: 4.7, f: 3.3, l: 1, u: [['copo', 200]] },
  { id: 'leite-desnatado', n: 'Leite desnatado', k: 35, p: 3.4, c: 4.9, f: 0.2, l: 1, u: [['copo', 200]] },

  // Frutas
  { id: 'banana', n: 'Banana prata', k: 98, p: 1.3, c: 26.0, f: 0.1, u: [['unidade', 70]] },
  { id: 'banana-nanica', n: 'Banana nanica', k: 92, p: 1.4, c: 23.8, f: 0.1, u: [['unidade', 100]] },
  { id: 'maca', n: 'Maçã', k: 56, p: 0.3, c: 15.2, f: 0, u: [['unidade', 130]] },
  { id: 'mamao', n: 'Mamão papaia', k: 40, p: 0.5, c: 10.4, f: 0.1, u: [['meia unidade', 150]] },
  { id: 'laranja', n: 'Laranja pera', k: 37, p: 1.0, c: 8.9, f: 0.1, u: [['unidade', 140]] },
  { id: 'abacate', n: 'Abacate', k: 96, p: 1.2, c: 6.0, f: 8.4, u: [['colher de sopa', 30]] },
  { id: 'manga', n: 'Manga', k: 72, p: 0.4, c: 19.4, f: 0.2, u: [['fatia', 100]] },
  { id: 'morango', n: 'Morango', k: 30, p: 0.9, c: 6.8, f: 0.3, u: [['unidade', 12]] },
  { id: 'uva', n: 'Uva', k: 53, p: 0.7, c: 13.6, f: 0.2, u: [['cacho pequeno', 100]] },
  { id: 'melancia', n: 'Melancia', k: 33, p: 0.9, c: 8.1, f: 0, u: [['fatia', 200]] },
  { id: 'abacaxi', n: 'Abacaxi', k: 48, p: 0.9, c: 12.3, f: 0.1, u: [['fatia', 75]] },
  { id: 'acai', n: 'Açaí na tigela (com xarope de guaraná)', k: 110, p: 0.7, c: 21.5, f: 3.7, u: [['copo 300 ml', 300], ['copo 500 ml', 500]] },

  // Verduras e legumes
  { id: 'salada', n: 'Salada verde (alface, tomate, pepino)', k: 15, p: 1.0, c: 3.0, f: 0.2, u: [['prato', 100]] },
  { id: 'alface', n: 'Alface', k: 11, p: 1.3, c: 1.7, f: 0.2, u: [['prato', 50]] },
  { id: 'tomate', n: 'Tomate', k: 15, p: 1.1, c: 3.1, f: 0.2, u: [['unidade', 100]] },
  { id: 'brocolis', n: 'Brócolis cozido', k: 25, p: 2.1, c: 4.4, f: 0.5, u: [['xícara', 90]] },
  { id: 'cenoura', n: 'Cenoura crua', k: 34, p: 1.3, c: 7.7, f: 0.2, u: [['unidade', 100]] },
  { id: 'abobrinha', n: 'Abobrinha cozida', k: 15, p: 1.1, c: 3.0, f: 0.2, u: [['xícara', 100]] },

  // Gorduras e castanhas
  { id: 'azeite', n: 'Azeite de oliva', k: 884, p: 0, c: 0, f: 100, u: [['colher de sopa', 12]] },
  { id: 'manteiga', n: 'Manteiga', k: 726, p: 0.4, c: 0.1, f: 82.4, u: [['colher de chá', 5]] },
  { id: 'pasta-amendoim', n: 'Pasta de amendoim integral', k: 593, p: 25.0, c: 20.0, f: 50.0, u: [['colher de sopa', 15]] },
  { id: 'amendoim', n: 'Amendoim torrado', k: 606, p: 22.5, c: 18.7, f: 54.0, u: [['punhado', 30]] },
  { id: 'castanha-para', n: 'Castanha-do-pará', k: 643, p: 14.5, c: 15.1, f: 63.5, u: [['unidade', 4]] },
  { id: 'castanha-caju', n: 'Castanha de caju', k: 570, p: 18.5, c: 29.1, f: 46.3, u: [['punhado', 30]] },

  // Doces, bebidas e lanches
  { id: 'mel', n: 'Mel', k: 309, p: 0, c: 84.0, f: 0, u: [['colher de sopa', 20]] },
  { id: 'acucar', n: 'Açúcar', k: 387, p: 0, c: 99.5, f: 0, u: [['colher de chá', 5]] },
  { id: 'chocolate', n: 'Chocolate ao leite', k: 540, p: 7.2, c: 59.6, f: 30.3, u: [['quadradinho', 8], ['barra', 90]] },
  { id: 'barra-proteina', n: 'Barra de proteína', k: 380, p: 33.0, c: 35.0, f: 12.0, u: [['unidade', 45]] },
  { id: 'barra-cereal', n: 'Barra de cereal', k: 360, p: 4.0, c: 70.0, f: 7.0, u: [['unidade', 25]] },
  { id: 'cafe', n: 'Café sem açúcar', k: 2, p: 0.1, c: 0.3, f: 0, l: 1, u: [['xícara', 50]] },
  { id: 'suco-laranja', n: 'Suco de laranja natural', k: 33, p: 0.7, c: 7.6, f: 0.1, l: 1, u: [['copo', 200]] },
  { id: 'refri', n: 'Refrigerante (cola)', k: 41, p: 0, c: 10.6, f: 0, l: 1, u: [['lata', 350]] },
  { id: 'refri-zero', n: 'Refrigerante zero', k: 0, p: 0, c: 0, f: 0, l: 1, u: [['lata', 350]] },
  { id: 'cerveja', n: 'Cerveja', k: 41, p: 0.3, c: 3.3, f: 0, l: 1, u: [['lata', 350]] },

  // Pratos prontos
  { id: 'feijoada', n: 'Feijoada', k: 117, p: 8.7, c: 11.6, f: 6.5, u: [['concha', 150]] },
  { id: 'strogonoff', n: 'Strogonoff de frango', k: 157, p: 17.4, c: 3.0, f: 8.0, u: [['colher de servir', 60]] },
  { id: 'pizza', n: 'Pizza de muçarela', k: 266, p: 11.4, c: 33.3, f: 9.7, u: [['fatia', 110]] },
  { id: 'hamburguer', n: 'Hambúrguer (sanduíche)', k: 260, p: 14.0, c: 25.0, f: 11.0, u: [['unidade', 150]] },
  { id: 'coxinha', n: 'Coxinha frita', k: 280, p: 9.0, c: 30.0, f: 13.0, u: [['unidade', 80]] }
];

/** Refeições do dia: [id, nome, ícone], e a de agora. */
export const REFS = [['cafe', 'Café da manhã', 'sol'], ['almoco', 'Almoço', 'garfo'], ['lanche', 'Lanche', 'garfo'], ['jantar', 'Jantar', 'lua'], ['ceia', 'Ceia', 'lua']];
export const refPadrao = () => { const h = new Date().getHours(); return h < 10 ? 'cafe' : h < 15 ? 'almoco' : h < 18 ? 'lanche' : h < 22 ? 'jantar' : 'ceia'; };
