# Despertador de Flexões

PWA que só para de tocar depois que a câmera conta as flexões configuradas.

- Contagem: MediaPipe Pose (modelo lite, mesmos arquivos de `../forja/ia/`), com o celular no chão, de lado.
  Só conta se o corpo estiver em prancha e reto, e o cotovelo fizer o ciclo esticado → dobrado → esticado com o ombro descendo.
- Web não agenda alarme com o app fechado: "Armar e dormir" toca um áudio quase mudo em loop (mantém a página viva)
  e pede para manter a tela ligada; na hora, o mesmo áudio vira o alarme.
- Fechar e reabrir o app não desliga: o estado "tocando" fica salvo.
- Dados: `localStorage` chave `dp:v1` (poucos bytes). Caches: `dp-` (IA em `dp-ia-<versão>`, ou reaproveita a do Forja).
- A cada mudança, troque `VERSAO` em `sw.js`.
