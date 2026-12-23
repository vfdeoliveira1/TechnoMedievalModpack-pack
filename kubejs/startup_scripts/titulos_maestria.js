// Título da aba Maestria antes do nome no chat. A quest dá a tag titulo_*; vale o título mais alto.
const TITULOS_MAESTRIA = [
  ['titulo_lenda', 'Lenda de Auren', 'gold'],
  ['titulo_especialista', 'Especialista de Auren', 'light_purple'],
  ['titulo_artifice', 'Artífice de Auren', 'aqua'],
  ['titulo_aprendiz', 'Aprendiz de Auren', 'green']
]

ForgeEvents.onEvent('net.minecraftforge.event.entity.player.PlayerEvent$NameFormat', event => {
  const tags = event.getEntity().getTags()
  const t = TITULOS_MAESTRIA.find(x => tags.contains(x[0]))
  if (!t) return
  event.setDisplayname(Component.literal('[' + t[1] + '] ').color(t[2]).append(Component.empty().color('white').append(event.getDisplayname())))
})
