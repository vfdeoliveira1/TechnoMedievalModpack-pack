// Placar PROVISÓRIO da campanha, até existir a árvore de habilidades. Os áureos são do mod do projeto (/aureos).
// pontos_hab: pontos de habilidade a converter na árvore.
ServerEvents.loaded(event => {
  const server = event.server
  server.runCommandSilent('scoreboard objectives add pontos_hab dummy {"text":"Pontos de habilidade","color":"aqua"}')
})
