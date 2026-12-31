# Cabide

App que fotografa roupas, recorta cada peça, reconhece tipo, cor e estilo e monta looks por momento e clima.
Também escaneia quem vai vestir: o manequim e as roupas tomam a forma do corpo, e o app diz se cada look combina com ele.
Roda como artefato privado no Claude. Este diretório é a cópia do código: **não guarda roupa, foto nem medida de ninguém**.

| Arquivo | O que faz |
| --- | --- |
| `dados.js` | Cores, tipos de peça, momentos, climas e o guarda-roupa de exemplo |
| `motor.js` | Combina as peças: cor (OKLab), ocasião, estilo, clima e rodízio. Não chama o Claude |
| `escaner.js`, `ia/recorte.js` | Foto, pedido de reconhecimento ao Claude, recorte do fundo e leitura das cores |
| `roupa3d.js` | Desenha os modelos realistas em WebGL2: tecido, luz, costura e sombra entre as peças |
| `vestir.js` | Escolhe o modelo e o tecido de cada peça, leva a cor e a estampa da foto para ele e veste o look |
| `modelo.js` | Decide qual modelo 3D serve para cada peça |
| `pessoas.js` | Telas de quem vai vestir: foto, cadastro, leitura do corpo e análise do look e da peça |
| `medir.js` | Lê ombros, cintura e quadril no contorno da foto de corpo inteiro |
| `corpo.js`, `medidas.js` | Estimam o corpo e levam manequim e roupas para a forma dele |
| `analise.js` | Diz se a peça ou o look combina com o corpo, e o tamanho provável. Não chama o Claude |
| `m/` | Os 36 modelos, os dois manequins de vitrine e as tramas de tecido, já prontos para o app |
| `modelos/` | Geradores de `m/` (Python e C++). O app não usa esta pasta |
| `desenho.js` | Desenho plano de cada tipo, usado só em aparelho sem WebGL2 |
| `loja.js` | Lê a etiqueta e pesquisa o produto na web pelo código, pela loja ou pela foto |
| `app.js` | Telas e gravação |

Permissões do artefato: `assets`, `db`, `user`, `sample` com `images` e `webSearch`, `ui` com `claims: "all"`.
Cada pessoa grava em `data/users/<id>/lists/` (`pecas`, `looks`, `pessoas`, `ajustes/app`), área privada dela.

## Modelos realistas

Cada roupa nasceu de moldes de costura, vestidos e assentados num manequim por simulação de tecido. A luz foi calculada
por traçado de raios e gravada junto. Calçados e acessórios são malhas próprias, com a mesma luz.
Todas as peças usam o mesmo espaço, em metros, por isso um look é só a soma das peças no mesmo corpo.

Cada peça aparece de um destes jeitos (`visual`):

- `foto3d` ("Realista"): modelo com a cor exata e a estampa tiradas da foto.
- `padrao` ("Só tipo e cor"): modelo pintado só com as cores marcadas.
- `foto`: a foto recortada, nos cartões. No look, a peça continua no modelo.

A foto não muda o corte: o modelo vem do tipo, do nome e da ficha da loja (manga, modelagem, tecido).
Desenho, frase e logotipo entram no lugar em que estão na peça. Listra, xadrez, floral e bolinha viram tecido contínuo.
Nada disso é gravado: o modelo é pintado na hora, no aparelho.

Para refazer os modelos, instale `numpy scipy scikit-image pillow trimesh embreex fast-simplification` num ambiente
em `../v`, abra o pacote `anny` 0.6.2 em `../anny` (ou aponte `ANNY`), rode `corpo.py` e `manequim.py` e depois
`fila.sh` com `OPS=--sim` para simular. `relight.sh` refaz só os detalhes e a luz. A saída vai para `m/`.

## Quem vai vestir

**Foto.** O recorte do fundo roda no aparelho e devolve só o contorno. `medir.js` lê as larguras em fração da altura e
descarta a foto: ela não é gravada, enviada nem mostrada de novo. Foto cortada, de lado, com duas pessoas, com braço colado
ou com as pernas juntas é recusada com o motivo.

**Corpo.** `corpo.js` junta o que houver, cada dado com a sua precisão: altura, peso, idade, larguras da foto e fita métrica.
O resultado são 14 ou 15 "alavancas" (peso, músculo, ombro, cintura, quadril...). Cada uma é um campo no espaço, e o manequim
e as roupas passam pelos mesmos campos, por isso a peça acompanha o corpo sem atravessar.
A relação entre altura, peso, idade e medidas foi calibrada com dados públicos de 507 adultos (`bdims`) e de 252 homens
(`fat`). São amostras dos Estados Unidos, não do Brasil: **é uma estimativa**, e a fita métrica sempre vale mais.

**Análise.** `analise.js` soma regras de proporção (linha do corpo, comprimento da perna, ombro e quadril, cintura, volume,
cor perto do rosto, tamanho da etiqueta). São convenções de moda, não medidas de beleza: cada ponto aparece com o motivo, e a
nota entra na escolha dos looks com peso menor que cor e momento. A idade só melhora a estimativa do corpo; nunca tira roupa.
O tamanho provável usa a média das tabelas de lojas do Brasil, e cada marca tem a sua.

**Limites de propósito.** Só adultos: abaixo de 18 anos o app guarda apenas o nome, sem medir nem analisar. O manequim não tem
rosto nem tenta parecer com a pessoa. "Pedir análise do Claude" envia as medidas e a imagem do manequim, sem nome nem foto.

Para refazer o corpo: `pessoa.py m`, `pessoa.py f` e `ajuste.py`, que explica onde baixar as duas tabelas. Só os coeficientes
entram no repositório, nunca os dados das pessoas.

## Loja

Os dados ficam em `ficha`, dentro da peça: marca, código, cor oficial, tamanho, modelagem, tecido e medidas.
A página não abre sites de fora, então a foto oficial entra pela mão da pessoa, em "Trocar foto".
Texto vindo da web só entra escapado, e só passam valores das listas de `dados.js`.

## Servidor

O servidor de artefatos não entrega `.onnx` (erro 415); por isso o modelo está em base64, em `ia/u2netp.b64.txt`.

## Testes

```
node --test cabide/testes/*.test.js
python3 -m http.server 8123   # na raiz do repositório
node cabide/testes/tela.js <pasta das fotos> <pasta das capturas> [fluxo|telas]
node cabide/testes/pessoa.js <pasta das capturas> [foto|dados|analise|sem3d|largas]
```

`tela.js` espera `varias.jpg`, `tenis-madeira.jpg` e `jeans-madeira.jpg` na pasta das fotos, simula o banco e o Claude e desenha o WebGL no processador.
`pessoa.js` cria a própria foto de corpo inteiro com o manequim vestido; nenhuma foto de pessoa fica no repositório.

## Terceiros

- U²-Net pequeno (`u2netp`), de Xuebin Qin e outros, Apache 2.0, na versão ONNX distribuída pelo rembg.
- ONNX Runtime Web 1.22.0, da Microsoft, MIT.
- Malha base do MakeHuman, CC0, usada como manequim. Veio do pacote `anny` 0.6.2, Apache 2.0. As roupas são próprias.
- Medidas usadas na calibração: G. Heinz, L. J. Peterson, R. W. Johnson e C. J. Kerk, "Exploring Relationships in Body Dimensions", Journal of Statistics Education 11(2), 2003 (`bdims`); R. W. Johnson, "Fitting Percentage of Body Fat to Simple Body Measurements", Journal of Statistics Education 4(1), 1996 (`fat`).
- Tamanhos: média das [tabelas de medidas reunidas pela Nuvemshop](https://www.nuvemshop.com.br/blog/tabela-de-medidas/).
- Convenções de proporção: [A Gazeta](https://www.agazeta.com.br/hz/moda-e-beleza/conheca-seu-biotipo-e-veja-dicas-para-se-vestir-com-mais-seguranca-0822), [Diário do Grande ABC](https://www.dgabc.com.br/Noticia/4340489/truques-que-mudam-a-silhueta) e [Tribuna de Minas](https://tribunademinas.com.br/acervo/aartedevestir/17-07-2020/ocorpoidealeoseu.html?amp=1).
