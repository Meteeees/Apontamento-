# Cabide

App que fotografa roupas, recorta cada peça, reconhece tipo, cor e estilo e monta looks por momento e clima.
Roda como artefato privado no Claude. Este diretório é a cópia do código: **não guarda roupa nem foto de ninguém**.

| Arquivo | O que faz |
| --- | --- |
| `dados.js` | Cores, tipos de peça, momentos, climas e o guarda-roupa de exemplo |
| `motor.js` | Combina as peças: cor (OKLab), ocasião, estilo, clima e rodízio. Não chama o Claude |
| `escaner.js`, `ia/recorte.js` | Foto, pedido de reconhecimento ao Claude, recorte do fundo e leitura das cores |
| `desenho.js` | Desenho de cada tipo de peça, para o que não tem foto |
| `app.js` | Telas e gravação |

Permissões do artefato: `assets`, `db`, `user`, `sample` com `images`, `ui` com `claims: "all"`.
Cada pessoa grava em `data/users/<id>/lists/` (`pecas`, `looks`, `ajustes/app`), área privada dela.

O servidor de artefatos não entrega `.onnx` (erro 415); por isso o modelo está em base64, em `ia/u2netp.b64.txt`.

## Testes

```
node --test cabide/testes/motor.test.js
python3 -m http.server 8123   # na raiz do repositório
node cabide/testes/tela.js <pasta das fotos> <pasta das capturas>
```

`tela.js` espera `varias.jpg`, `tenis-madeira.jpg` e `jeans-madeira.jpg` na pasta das fotos e simula o banco e o Claude.

## Terceiros

- U²-Net pequeno (`u2netp`), de Xuebin Qin e outros, Apache 2.0, na versão ONNX distribuída pelo rembg.
- ONNX Runtime Web 1.22.0, da Microsoft, MIT.
