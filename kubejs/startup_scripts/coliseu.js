// Coliseu (quest 20): item de lembrança e ganchos de dano. A lógica fica em server_scripts/coliseu/.
StartupEvents.registry('item', event => {
  event.create('technomedieval:amuleto_ambar')
    .displayName('Amuleto de âmbar')
    .tooltip(Text.gray('Uma pedra de âmbar riscada pelo tempo. O avô de Bram a'))
    .tooltip(Text.gray('trouxe da Grande Guerra e nunca explicou por quê.'))
    .maxStackSize(1)
    .rarity('uncommon')
})

ForgeEvents.onEvent('net.minecraftforge.event.entity.living.LivingDamageEvent', event => {
  if (global.colDano) global.colDano(event)
})
ForgeEvents.onEvent('net.minecraftforge.event.entity.living.LivingDeathEvent', event => {
  if (global.colMorte) global.colMorte(event)
})
