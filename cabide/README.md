# Cabide

App que fotografa roupas, recorta cada peça, reconhece tipo, cor e estilo e monta looks por momento e clima.
Roda como artefato privado no Claude. Este diretório é a cópia do código: **não guarda roupa nem foto de ninguém**.

| Arquivo | O que faz |
| --- | --- |
| `dados.js` | Cores, tipos de peça, momentos, climas e o guarda-roupa de exemplo |
| `motor.js` | Combina as peças: cor (OKLab), ocasião, estilo, clima e rodízio. Não chama o Claude |
| `escaner.js`, `ia/recorte.js` | Foto, pedido de reconhecimento ao Claude, recorte do fundo e leitura das cores |
| `modelo3d.js` | Modelo 3D pixelado: infla a silhueta em cubos, pinta com a foto e gira. Canvas comum, sem WebGL |
| `desenho.js` | Molde de cada tipo de peça, base do 3D quando não há foto recortada |
| `loja.js` | Lê a etiqueta e pesquisa o produto na web pelo código, pela loja ou pela foto |
| `app.js` | Telas e gravação |

Permissões do artefato: `assets`, `db`, `user`, `sample` com `images` e `webSearch`, `ui` com `claims: "all"`.
Cada pessoa grava em `data/users/<id>/lists/` (`pecas`, `looks`, `ajustes/app`), área privada dela.

## Modelo 3D

Cada peça aparece de um destes jeitos (`visual`): `foto3d`, feito com a foto recortada; `padrao`, molde do tipo pintado com as cores; `foto`.
Sem recorte, ou com a roupa vestida em alguém, vale o `padrao`. O modelo é refeito na hora e nunca é gravado.
A primeira cor da peça é o tom exato: a foto é levada até ele sem perder dobra nem estampa.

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

`tela.js` espera `varias.jpg`, `tenis-madeira.jpg` e `jeans-madeira.jpg` na pasta das fotos e simula o banco e o Claude.

## Terceiros

- U²-Net pequeno (`u2netp`), de Xuebin Qin e outros, Apache 2.0, na versão ONNX distribuída pelo rembg.
- ONNX Runtime Web 1.22.0, da Microsoft, MIT.
