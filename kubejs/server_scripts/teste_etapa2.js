// TESTE da etapa 2 (não vai para o pack dos amigos).
// /tmteste npc | chefe | cutscene | quest | limpar   e   /objetivo marcar|remover
const T2_QUEST = '35088F2E4CA14E3C'
const T2_CHEFE = 'technomedieval:teste_chefe'
const T2_JM = Java.loadClass('journeymap.api.server.ServerAPI')
const T2_WPF = Java.loadClass('journeymap.api.v2.common.waypoint.WaypointFactory')
const T2_BP = Java.loadClass('net.minecraft.core.BlockPos')
const T2_BAR = Java.loadClass('net.minecraft.server.level.ServerBossEvent')
const T2_COR = Java.loadClass('net.minecraft.world.BossEvent$BossBarColor')
const T2_ESTILO = Java.loadClass('net.minecraft.world.BossEvent$BossBarOverlay')
const T2_Jogador = Java.loadClass('net.minecraft.world.entity.player.Player')
const t2Barras = {}

// Marcadores de objetivo: o modId separa os nossos dos marcadores do jogador.
function t2Marcar(uuid, chave, nome, x, y, z, dim) {
  t2Remover(uuid, chave)
  let w = T2_WPF['createWaypoint(java.lang.String,net.minecraft.core.BlockPos,java.lang.String,java.lang.String,boolean)']('technomedieval', new T2_BP(x, y, z), '★ ' + nome, dim, true)
  w.setColor(0xFFC83D)
  w.setCustomData('objetivo', chave)
  T2_JM.INSTANCE.addPlayerWaypoint(uuid, w)
}
function t2Remover(uuid, chave) {
  let n = 0
  T2_JM.INSTANCE['getWaypoints(java.util.UUID)'](uuid).forEach(w => {
    if (w.getModId() == 'technomedieval' && w.getCustomData('objetivo') == chave) { T2_JM.INSTANCE.deletePlayerWaypoint(uuid, w.getGuid()); n++ }
  })
  return n
}

function t2Chefe(level, x, y, z) {
  let e = level.createEntity(T2_CHEFE)
  e.setPosition(x, y, z)
  e.setCustomName(Text.of('[TESTE] Chefe').gold())
  e.addTag('tm_chefe')
  e.spawn()
  return e
}

EntityJSEvents.addGoalSelectors(T2_CHEFE, e => {
  e.floatSwim(0)
  e.meleeAttack(1, 1.1, true)
  e.randomStroll(5, 0.8, 60, false)
  e.lookAtEntity(6, T2_Jogador, 16, 1, false)
})
EntityJSEvents.addGoals(T2_CHEFE, e => {
  e.hurtByTarget(1, [], false, [])
  e.nearestAttackableTarget(2, T2_Jogador, 5, true, false, t => true)
})

// Barra de vida e segunda fase com metade da vida.
ServerEvents.tick(event => {
  if (event.server.tickCount % 5 != 0) return
  let vivos = {}
  event.server.getAllLevels().forEach(l => l.getEntities().forEach(e => {
    if (!e.tags.contains('tm_chefe') || !e.isAlive()) return
    let id = String(e.uuid)
    vivos[id] = true
    let b = t2Barras[id]
    if (!b) { b = new T2_BAR(e.getDisplayName(), T2_COR.YELLOW, T2_ESTILO.NOTCHED_10); t2Barras[id] = b }
    b.setProgress(Math.max(0, e.health / e.maxHealth))
    b.removeAllPlayers()
    l.getPlayers().forEach(p => { if (p.distanceToEntity(e) < 40) b.addPlayer(p) })
    if (!e.tags.contains('fase2') && e.health <= e.maxHealth / 2) {
      e.addTag('fase2')
      b.setColor(T2_COR.RED)
      e.potionEffects.add('minecraft:speed', 20 * 600, 1)
      e.potionEffects.add('minecraft:strength', 20 * 600, 0)
      e.setCustomName(Text.of('[TESTE] Chefe: fase 2').red())
      b.setName(e.getDisplayName())
      console.info('TESTE2 fase 2 com vida ' + e.health)
    }
  }))
  Object.keys(t2Barras).forEach(id => { if (!vivos[id]) { t2Barras[id].removeAllPlayers(); delete t2Barras[id] } })
})
EntityEvents.death(T2_CHEFE, event => {
  console.info('TESTE2 chefe morreu')
  event.server.players.forEach(p => { if (t2Remover(p.uuid, 'chefe')) p.tell(Text.of('[TESTE] O marcador do chefe foi removido.').green()) })
})

// Quest concluída. Pelo comando do FTB Quests (NPC, script) o mod avisa só a TAREFA, não a quest;
// pelo caminho normal avisa as duas. Por isso ouvimos tudo e conferimos a quest no tick seguinte.
const t2AoConcluir = {}
const t2Avisadas = {}
t2AoConcluir[T2_QUEST] = jogadores => {
  console.info('TESTE2 o KubeJS viu a quest concluida')
  jogadores.forEach(p => {
    p.tell(Text.of('[TESTE] O script viu a quest concluída. Veja o marcador no mapa.').gold())
    t2Marcar(p.uuid, 'chefe', 'Teste: chefe', p.blockX + 40, p.blockY, p.blockZ, String(p.level.dimension))
  })
}
FTBQuestsEvents.completed(event => {
  let obj = event.object
  let quest = obj.getQuest ? obj.getQuest() : obj
  let id = String(quest.getCodeString())
  if (!t2AoConcluir[id]) return
  let td = event.event.getData()
  let jogadores = event.onlineMembers
  let chave = String(td.getTeamId()) + id
  if (t2Avisadas[chave]) return
  t2Avisadas[chave] = true
  event.server.scheduleInTicks(1, () => {
    delete t2Avisadas[chave]
    if (td.isCompleted(quest)) t2AoConcluir[id](jogadores)
  })
})

ServerEvents.commandRegistry(event => {
  const C = event.commands
  const A = event.arguments
  const op = s => s.hasPermission(2)
  const sub = (nome, f) => C.literal(nome).executes(ctx => { f(ctx.source.player, ctx.source.server); return 1 })
  event.register(C.literal('tmteste').requires(op)
    .then(sub('npc', p => p.server.runCommand('easy_npc preset import_new data easy_npc:preset/humanoid/teste_etapa2.npc.snbt ' + (p.blockX + 2) + ' ' + p.blockY + ' ' + p.blockZ)))
    .then(sub('chefe', p => t2Chefe(p.level, p.x + 8, p.y, p.z)))
    .then(sub('cutscene', p => p.server.runCommand('icinematics play teste_etapa2 ' + p.username)))
    .then(sub('quest', p => FTBQuests.getServerDataFromPlayer(p).complete(T2_QUEST)))
    .then(sub('limpar', p => {
      FTBQuests.getServerDataFromPlayer(p).reset(T2_QUEST)
      t2Remover(p.uuid, 'chefe')
      p.server.runCommandSilent('kill @e[type=' + T2_CHEFE + ']')
    })))
  event.register(C.literal('objetivo').requires(op)
    .then(C.literal('marcar').then(C.argument('jogadores', A.PLAYERS.create(event)).then(C.argument('chave', A.WORD.create(event))
      .then(C.argument('pos', A.BLOCK_POS.create(event)).then(C.argument('nome', A.GREEDY_STRING.create(event)).executes(ctx => {
        let pos = A.BLOCK_POS.getResult(ctx, 'pos')
        A.PLAYERS.getResult(ctx, 'jogadores').forEach(p => t2Marcar(p.uuid, A.WORD.getResult(ctx, 'chave'), A.GREEDY_STRING.getResult(ctx, 'nome'), pos.x, pos.y, pos.z, String(p.level.dimension)))
        return 1
      }))))))
    .then(C.literal('remover').then(C.argument('jogadores', A.PLAYERS.create(event)).then(C.argument('chave', A.WORD.create(event)).executes(ctx => {
      A.PLAYERS.getResult(ctx, 'jogadores').forEach(p => t2Remover(p.uuid, A.WORD.getResult(ctx, 'chave')))
      return 1
    })))))
})
