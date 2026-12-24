// Coliseu (quest 20): item de lembrança e ganchos de dano. A lógica fica em server_scripts/coliseu/.
StartupEvents.registry('item', event => {
  event.create('technomedieval:amuleto_ambar')
    .displayName('Amuleto de âmbar')
    .tooltip(Text.gray('Uma pedra de âmbar riscada pelo tempo. O avô de Bram a'))
    .tooltip(Text.gray('trouxe da Grande Guerra e nunca explicou por quê.'))
    .maxStackSize(1)
    .rarity('uncommon')
  // Usada só pelo personagem do rei; o modelo 3D sai de ferramentas/desenhar_rei.py.
  event.create('technomedieval:coroa_aldric').parentModel('technomedieval:item/coroa_aldric_3d').displayName('Coroa de Aldric Vane').maxStackSize(1).rarity('epic')
})

ForgeEvents.onEvent('net.minecraftforge.event.entity.living.LivingDamageEvent', event => {
  if (global.colDano) global.colDano(event)
})
ForgeEvents.onEvent('net.minecraftforge.event.entity.living.LivingDeathEvent', event => {
  if (global.colMorte) global.colMorte(event)
})
