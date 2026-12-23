// Atualiza o nome no chat quando o jogador ganha um título (confere a cada 5 segundos).
PlayerEvents.tick(event => {
  const player = event.player
  if (player.age % 100 != 0) return
  const atual = ['lenda', 'especialista', 'artifice', 'aprendiz'].find(x => player.tags.contains('titulo_' + x)) || ''
  if (player.persistentData.getString('titulo_maestria') == atual) return
  player.persistentData.putString('titulo_maestria', atual)
  player.refreshDisplayName()
})
