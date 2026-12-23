// Placares PROVISÓRIOS da campanha (até o mod do projeto ter a moeda virtual e a árvore própria).
// aureos: moeda do reino ganha nas quests. pontos_hab: pontos de habilidade a converter na árvore.
ServerEvents.loaded(event => {
  const server = event.server
  server.runCommandSilent('scoreboard objectives add aureos dummy {"text":"Áureos","color":"gold"}')
  server.runCommandSilent('scoreboard objectives add pontos_hab dummy {"text":"Pontos de habilidade","color":"aqua"}')
})
