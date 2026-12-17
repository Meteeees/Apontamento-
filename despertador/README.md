# Despertador de Flexões

PWA que só para de tocar depois que a câmera conta as flexões configuradas.

- Contagem: MediaPipe Pose (modelo lite, mesmos arquivos de `../forja/ia/`), com o celular no chão, de lado.
  Só conta se o corpo estiver em prancha e reto, e o cotovelo fizer o ciclo esticado → dobrado → esticado com o ombro descendo.
- Web não agenda alarme com o app fechado: "Armar e dormir" toca em loop 10 s de 25 Hz bem baixinho (-51 dBFS:
  inaudível, mas acima do limite de silêncio do Chrome, -72 dBFS, para a página não ser congelada) e pede para
  manter a tela ligada; na hora, o mesmo elemento de áudio vira o alarme. Os botões de mídia não pausam.
- À noite só baixa os arquivos da IA para o cache; o detector é criado de manhã (evita perder a GPU após horas em segundo plano).
- Válvula de segurança: se a câmera falhar, ou após 5 min sem completar, dá para desligar digitando uma frase.
- Fechar e reabrir o app não desliga: o estado "tocando" fica salvo.
- Dados: `localStorage` chave `dp:v1` (poucos bytes). Caches: `dp-` (IA em `dp-ia-<versão>`, ou reaproveita a do Forja).
- A cada mudança, troque `VERSAO` em `sw.js`.
