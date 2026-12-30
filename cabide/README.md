# Cabide

App que fotografa roupas, recorta cada peça, reconhece tipo, cor e estilo e monta looks por momento e clima.
Roda como artefato privado no Claude. Este diretório é a cópia do código: **não guarda roupa nem foto de ninguém**.

| Arquivo | O que faz |
| --- | --- |
| `dados.js` | Cores, tipos de peça, momentos, climas e o guarda-roupa de exemplo |
| `motor.js` | Combina as peças: cor (OKLab), ocasião, estilo, clima e rodízio. Não chama o Claude |
| `escaner.js`, `ia/recorte.js` | Foto, pedido de reconhecimento ao Claude, recorte do fundo e leitura das cores |
| `roupa3d.js` | Desenha os modelos realistas em WebGL2: tecido, luz, costura e sombra entre as peças |
| `vestir.js` | Escolhe o modelo e o tecido de cada peça, leva a cor e a estampa da foto para ele e veste o look |
| `m/` | Os 36 modelos, os dois manequins de vitrine e as tramas de tecido, já prontos para o app |
| `modelos/` | Geradores de `m/` (Python e C++). O app não usa esta pasta |
| `desenho.js` | Desenho plano de cada tipo, usado só em aparelho sem WebGL2 |
| `loja.js` | Lê a etiqueta e pesquisa o produto na web pelo código, pela loja ou pela foto |
| `app.js` | Telas e gravação |

Permissões do artefato: `assets`, `db`, `user`, `sample` com `images` e `webSearch`, `ui` com `claims: "all"`.
Cada pessoa grava em `data/users/<id>/lists/` (`pecas`, `looks`, `ajustes/app`), área privada dela.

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

## Loja

Os dados ficam em `ficha`, dentro da peça: marca, código, cor oficial, tamanho, modelagem, tecido e medidas.
A página não abre sites de fora, então a foto oficial entra pela mão da pessoa, em "Trocar foto".
Texto vindo da web só entra escapado, e só passam valores das listas de `dados.js`.

## Servidor

O servidor de artefatos não entrega `.onnx` (erro 415); por isso o modelo está em base64, em `ia/u2netp.b64.txt`.

## Testes

```
node --test cabide/testes/motor.test.js cabide/testes/loja.test.js
python3 -m http.server 8123   # na raiz do repositório
node cabide/testes/tela.js <pasta das fotos> <pasta das capturas> [fluxo|telas]
```

`tela.js` espera `varias.jpg`, `tenis-madeira.jpg` e `jeans-madeira.jpg` na pasta das fotos, simula o banco e o Claude e desenha o WebGL no processador.

## Terceiros

- U²-Net pequeno (`u2netp`), de Xuebin Qin e outros, Apache 2.0, na versão ONNX distribuída pelo rembg.
- ONNX Runtime Web 1.22.0, da Microsoft, MIT.
- Malha base do MakeHuman, CC0, usada como manequim. Veio do pacote `anny` 0.6.2, Apache 2.0. As roupas são próprias.
