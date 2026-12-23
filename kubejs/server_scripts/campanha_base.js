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
const campTextos = {}
function campTexto(jogadores, id, linhas, cor, y, escala, ticks) {
  let dono = {}
  jogadores.forEach(p => {
    let obj = {}
    obj[id] = { type: 'text', textLines: linhas, color: cor, scale: escala, x: 0, y: y, alignX: 'center', alignY: 'top', centered: true, shadow: true, lineSpacing: 11, draw: 'ingame', visible: true }
    p.paint(obj)
    campTextos[String(p.uuid) + id] = { id: id, fim: p.server.tickCount + ticks }
  })
}
function campDuracao(texto) { return Math.max(60, Math.floor(String(texto).length * 1.3)) }
function campAnuncio(jogadores, quem, texto) {
  campTexto(jogadores, 'camp_anuncio', campQuebra(texto, 46), '#FFD75E', 38, 1.5, campDuracao(texto) + 20)
  jogadores.forEach(p => p.tell(Text.of('[' + quem + '] ').gold().append(Text.of(texto).yellow())))
}
function campFala(jogadores, quem, texto) {
  campTexto(jogadores, 'camp_fala', campQuebra((quem ? quem + ': ' : '') + texto, 60), '#FFFFFF', '$screenH-90', 1, campDuracao(texto))
  jogadores.forEach(p => p.tell(Text.of(quem ? '<' + quem + '> ' : '').gray().append(Text.of(texto).white())))
}
ServerEvents.tick(event => {
  if (event.server.tickCount % 5 != 0) return
  event.server.players.forEach(p => {
    ['camp_anuncio', 'camp_fala'].forEach(id => {
      let t = campTextos[String(p.uuid) + id]
      if (!t || event.server.tickCount < t.fim) return
      delete campTextos[String(p.uuid) + id]
      let obj = {}
      obj[id] = { remove: true }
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
