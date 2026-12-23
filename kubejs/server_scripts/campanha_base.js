// priority: 200
// Base da campanha: origem do reino, marcadores de objetivo e textos na tela.
// As coordenadas dos documentos valem no mundo Reino-de-Auren. Em outro mundo, a origem é o deslocamento do reino.
//   /campanha origem            mostra a origem
//   /campanha origem <x y z>    define o deslocamento (0 0 0 no Reino-de-Auren)
const CAMP_JM = Java.loadClass('journeymap.api.server.ServerAPI')
const CAMP_WPF = Java.loadClass('journeymap.api.v2.common.waypoint.WaypointFactory')
const CAMP_BP = Java.loadClass('net.minecraft.core.BlockPos')

function campOrigem(server) {
  let d = server.persistentData
  return d.contains('campanha_origem') ? [d.getCompound('campanha_origem').getInt('x'), d.getCompound('campanha_origem').getInt('y'), d.getCompound('campanha_origem').getInt('z')] : [0, 0, 0]
}
// Posição do documento -> posição neste mundo.
function campPos(server, p) {
  let o = campOrigem(server)
  return [p[0] + o[0], p[1] + o[1], p[2] + o[2]]
}

// ---- marcadores de objetivo (JourneyMap, pelo servidor)
function campMarcar(uuid, chave, nome, x, y, z, dim) {
  campDesmarcar(uuid, chave)
  let w = CAMP_WPF['createWaypoint(java.lang.String,net.minecraft.core.BlockPos,java.lang.String,java.lang.String,boolean)']('technomedieval', new CAMP_BP(x, y, z), '★ ' + nome, dim, true)
  w.setColor(0xFFC83D)
  w.setCustomData('objetivo', chave)
  CAMP_JM.INSTANCE.addPlayerWaypoint(uuid, w)
}
function campDesmarcar(uuid, chave) {
  let n = 0
  CAMP_JM.INSTANCE['getWaypoints(java.util.UUID)'](uuid).forEach(w => {
    if (w.getModId() == 'technomedieval' && w.getCustomData('objetivo') == chave) { CAMP_JM.INSTANCE.deletePlayerWaypoint(uuid, w.getGuid()); n++ }
  })
  return n
}

// ---- textos na tela
function campQuebra(texto, max) {
  let linhas = [], atual = ''
  String(texto).split(' ').forEach(p => {
    if (atual.length + p.length + 1 > max && atual.length) { linhas.push(atual); atual = p } else atual = atual.length ? atual + ' ' + p : p
  })
  if (atual.length) linhas.push(atual)
  return linhas
}
// Anúncio no alto da tela e fala solta embaixo. Também vão para o chat, para dar tempo de reler.
// A tela do jogo nunca tem menos de 320 de largura: cada linha precisa caber nisso (cerca de 6 por letra x escala).
const CAMP_LINHAS = 5
const campTextos = {}
function campTexto(jogadores, id, linhas, cor, y, escala, ticks) {
  let obj = {}
  // Uma peça por linha, para cada uma ficar centralizada sozinha.
  for (let i = 0; i < CAMP_LINHAS; i++) {
    obj[id + i] = i < linhas.length
      ? { type: 'text', text: linhas[i], color: cor, scale: escala, x: 0, y: y(i * 11 * escala), alignX: 'center', alignY: 'top', shadow: true, draw: 'ingame', visible: true }
      : { remove: true }
  }
  jogadores.forEach(p => {
    p.paint(obj)
    campTextos[String(p.uuid) + id] = p.server.tickCount + ticks
  })
}
function campDuracao(texto) { return Math.max(60, Math.floor(String(texto).length * 1.3)) }
function campChat(jogadores, quem, texto) { jogadores.forEach(p => p.tell(Text.of(quem ? '<' + quem + '> ' : '').gray().append(Text.of(texto).white()))) }
function campAnuncio(jogadores, quem, texto, npc) {
  campTexto(jogadores, 'camp_anuncio', campQuebra(texto, 34), '#FFD75E', d => 38 + d, 1.5, campDuracao(texto) + 20)
  jogadores.forEach(p => p.tell(Text.of('[' + quem + '] ').gold().append(Text.of(texto).yellow())))
  if (npc) campBalao(npc, texto, true)
}
// Com o personagem presente, a fala sai num balão na cabeça dele; quem está longe dele também lê embaixo na tela.
function campFala(jogadores, quem, texto, npc, longe) {
  if (npc) campBalao(npc, texto, longe)
  let sem = npc ? jogadores.filter(p => p.distanceToEntity(npc) > CAMP_BALAO_PERTO) : jogadores
  let linhas = campQuebra((quem ? quem + ': ' : '') + texto, 48)
  campTexto(sem, 'camp_fala', linhas, '#FFFFFF', d => '$screenH-' + (68 + linhas.length * 11 - d), 1, campDuracao(texto))
  campChat(jogadores, quem, texto)
}

// ---- balão de fala: um texto flutuante preso na cabeça do personagem
const CAMP_BALAO_PERTO = 16
const campBaloes = {}
function campBalao(npc, texto, longe) {
  let server = npc.server, dono = String(npc.uuid), esc = longe ? '2.2f' : '0.9f'
  campTirarBalao(dono)
  let b = npc.level.createEntity('minecraft:text_display')
  b.setPosition(npc.x, npc.y + 1.4, npc.z)
  b.mergeNbt({
    text: JSON.stringify({ text: ' ' + texto + ' ', color: '#202020' }), billboard: 'center', alignment: 'center',
    line_width: 170, background: NBT.i(-353703433), see_through: NBT.b(longe ? 1 : 0), view_range: NBT.f(2), brightness: { sky: 15, block: 15 }
  })
  b.mergeNbt('{transformation:{translation:[0f,1.35f,0f],scale:[' + esc + ',' + esc + ',' + esc + '],left_rotation:[0f,0f,0f,1f],right_rotation:[0f,0f,0f,1f]}}')
  b.addTag('camp_balao')
  campBaloes[dono] = { e: b, id: String(b.uuid), fim: server.tickCount + campDuracao(texto) + 20 }
  b.spawn()
  b.startRiding(npc, true)
  return b
}
function campTirarBalao(dono) {
  let b = campBaloes[dono]
  if (!b) return
  delete campBaloes[dono]
  b.e.discard()
}
// Balão que sobrou de um servidor desligado no meio da fala não volta.
EntityEvents.spawned('minecraft:text_display', event => {
  if (!event.entity.tags.contains('camp_balao')) return
  let id = String(event.entity.uuid)
  if (!Object.keys(campBaloes).some(k => campBaloes[k].id == id)) event.cancel()
})
ServerEvents.tick(event => {
  let t = event.server.tickCount
  if (t % 5 != 0) return
  Object.keys(campBaloes).forEach(k => { let b = campBaloes[k]; if (t >= b.fim || !b.e.vehicle || b.e.vehicle.isRemoved()) campTirarBalao(k) })
  event.server.players.forEach(p => {
    ['camp_anuncio', 'camp_fala'].forEach(id => {
      let fim = campTextos[String(p.uuid) + id]
      if (!fim || t < fim) return
      delete campTextos[String(p.uuid) + id]
      let obj = {}
      for (let i = 0; i < CAMP_LINHAS; i++) obj[id + i] = { remove: true }
      p.paint(obj)
    })
  })
})

// ---- quests. Conclui pela tarefa, no caminho normal, para os avisos do FTB Quests saírem completos.
function campConcluir(p, id) {
  let d = FTBQuests.getServerDataFromPlayer(p)
  if (d.isCompleted(id)) return true
  if (!d.canStartQuest(id)) return false
  let q = FTBQuests.getObject(p.level, id)
  q.getTasks().forEach(t => d.data.setProgress(t, t.getMaxProgress()))
  return d.isCompleted(id)
}

ServerEvents.commandRegistry(event => {
  const C = event.commands
  const A = event.arguments
  event.register(C.literal('campanha').requires(s => s.hasPermission(2)).then(C.literal('origem')
    .executes(ctx => { ctx.source.sendSystemMessage(Text.of('Origem do reino: ' + campOrigem(ctx.source.server).join(' '))); return 1 })
    .then(C.argument('x', A.INTEGER.create(event)).then(C.argument('y', A.INTEGER.create(event)).then(C.argument('z', A.INTEGER.create(event)).executes(ctx => {
      let n = { x: A.INTEGER.getResult(ctx, 'x'), y: A.INTEGER.getResult(ctx, 'y'), z: A.INTEGER.getResult(ctx, 'z') }
      ctx.source.server.persistentData.put('campanha_origem', n)
      ctx.source.sendSystemMessage(Text.of('Origem do reino: ' + campOrigem(ctx.source.server).join(' ')))
      return 1
    }))))))
})
