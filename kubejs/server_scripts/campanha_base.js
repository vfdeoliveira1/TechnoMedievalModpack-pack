// priority: 200
// Base da campanha: origem do reino, marcadores de objetivo e textos na tela.
// As coordenadas dos documentos valem no mundo Reino-de-Auren. Em outro mundo, a origem é o deslocamento do reino.
//   /campanha origem            mostra a origem
//   /campanha origem <x y z>    define o deslocamento (0 0 0 no Reino-de-Auren)
//   /campanha ir                leva ao portão da Cidade do Rei
//   /campanha ir <x y z>        leva a um lugar, nas coordenadas dos documentos
const CAMP_JM = Java.loadClass('journeymap.api.server.ServerAPI')
const CAMP_WPF = Java.loadClass('journeymap.api.v2.common.waypoint.WaypointFactory')
const CAMP_BP = Java.loadClass('net.minecraft.core.BlockPos')

const CAMP_REGIAO = Java.loadClass('tm.campanha.Regiao')

// O mod do projeto sabe onde pôs o reino neste mundo; /campanha origem <x y z> passa por cima.
function campOrigem(server) {
  let d = server.persistentData
  if (d.contains('campanha_origem')) { let o = d.getCompound('campanha_origem'); return [o.getInt('x'), o.getInt('y'), o.getInt('z')] }
  let o = CAMP_REGIAO.origem()
  return [o.getX(), o.getY(), o.getZ()]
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

// ---- balão de fala, preso na cabeça do personagem. Quatro textos flutuantes em camadas:
// fundo preto (a borda), fundo branco, a fala e a ponta (letra "v" da fonte technomedieval:balao).
const CAMP_BALAO_PERTO = 16
const CAMP_PX = 0.025            // tamanho de um pixel de texto flutuante, em blocos
const CAMP_FOLGA = 3, CAMP_BORDA = 1.5  // em pixels de texto
const CAMP_PRETO = -16777216, CAMP_BRANCO = -1
const campBaloes = {}
// Largura aproximada da linha na fonte do jogo, em pixels.
function campLargura(linha) {
  let n = 0
  String(linha).split('').forEach(c => { n += "!,.:;|i'".indexOf(c) >= 0 ? 2 : 'lí'.indexOf(c) >= 0 ? 3 : ' tI"()[]'.indexOf(c) >= 0 ? 4 : 'fk'.indexOf(c) >= 0 ? 5 : 6 })
  return n
}
function campCamada(npc, texto, fundo, sx, sy, y, z) {
  let b = npc.level.createEntity('minecraft:text_display')
  b.setPosition(npc.x, npc.y + 1.4, npc.z)
  b.mergeNbt({ text: JSON.stringify(texto), billboard: 'center', alignment: 'center', line_width: 1000, background: NBT.i(fundo), view_range: NBT.f(2), brightness: { sky: 15, block: 15 } })
  b.mergeNbt('{transformation:{translation:[0f,' + y.toFixed(4) + 'f,' + z.toFixed(4) + 'f],scale:[' + sx.toFixed(4) + 'f,' + sy.toFixed(4) + 'f,1f],left_rotation:[0f,0f,0f,1f],right_rotation:[0f,0f,0f,1f]}}')
  b.addTag('camp_balao')
  return b
}
function campBalao(npc, texto, longe) {
  let server = npc.server, dono = String(npc.uuid), e = longe ? 2 : 0.9
  campTirarBalao(dono)
  let linhas = campQuebra(texto, 30), fala = linhas.join('\n')
  let w = 1, h = linhas.length * 10 + 1
  linhas.forEach(l => { w = Math.max(w, campLargura(l) + 1) })
  let px = CAMP_PX * e, base = 1.45 + 13 * px   // a ponta termina logo acima do nome
  if (npc.getBbHeight() < 1) base -= 0.4   // deitado: o nome fica mais perto do corpo
  let frente = longe ? 1.5 : 0                  // de longe, o balão avança para não entrar na parede
  let painel = (cor, folga, z) => campCamada(npc, { text: fala, color: cor == CAMP_PRETO ? '#000000' : '#FFFFFF' }, cor, e * (w + 2 * folga) / w, e * (h + 2 * folga) / h, base - folga * px, frente + z * e)
  let pecas = [
    painel(CAMP_PRETO, CAMP_FOLGA + CAMP_BORDA, -0.03),
    painel(CAMP_BRANCO, CAMP_FOLGA, 0),
    campCamada(npc, { text: fala, color: '#202020' }, 0, e, e, base, frente + 0.03 * e),
    campCamada(npc, { text: 'v', font: 'technomedieval:balao', color: '#FFFFFF' }, 0, e * CAMP_BORDA, e * CAMP_BORDA, base - (CAMP_FOLGA + 10 * CAMP_BORDA) * px, frente + 0.02 * e)
  ]
  campBaloes[dono] = { pecas: pecas, ids: pecas.map(b => String(b.uuid)), fim: server.tickCount + campDuracao(texto) + 20 }
  pecas.forEach(b => { b.spawn(); b.startRiding(npc, true) })
}
function campTirarBalao(dono) {
  let b = campBaloes[dono]
  if (!b) return
  delete campBaloes[dono]
  b.pecas.forEach(x => x.discard())
}
// Balão que sobrou de um servidor desligado no meio da fala não volta.
EntityEvents.spawned('minecraft:text_display', event => {
  if (!event.entity.tags.contains('camp_balao')) return
  let id = String(event.entity.uuid)
  if (!Object.keys(campBaloes).some(k => campBaloes[k].ids.indexOf(id) >= 0)) event.cancel()
})
ServerEvents.tick(event => {
  let t = event.server.tickCount
  if (t % 5 != 0) return
  Object.keys(campBaloes).forEach(k => { let b = campBaloes[k]; if (t >= b.fim || b.pecas.some(x => !x.vehicle || x.vehicle.isRemoved())) campTirarBalao(k) })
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
  function ir(ctx, p) {
    let d = campPos(ctx.source.server, p)
    ctx.source.server.runCommandSilent('execute in minecraft:overworld run tp ' + ctx.source.playerOrException.username + ' ' + d[0] + '.5 ' + d[1] + ' ' + d[2] + '.5')
    return 1
  }
  event.register(C.literal('campanha').requires(s => s.hasPermission(2)).then(C.literal('ir')
    .executes(ctx => ir(ctx, [-1339, 65, 228]))
    .then(C.argument('x', A.INTEGER.create(event)).then(C.argument('y', A.INTEGER.create(event)).then(C.argument('z', A.INTEGER.create(event)).executes(ctx =>
      ir(ctx, [A.INTEGER.getResult(ctx, 'x'), A.INTEGER.getResult(ctx, 'y'), A.INTEGER.getResult(ctx, 'z')]))))))
    .then(C.literal('origem')
    .executes(ctx => { ctx.source.sendSystemMessage(Text.of('Origem do reino: ' + campOrigem(ctx.source.server).join(' '))); return 1 })
    .then(C.argument('x', A.INTEGER.create(event)).then(C.argument('y', A.INTEGER.create(event)).then(C.argument('z', A.INTEGER.create(event)).executes(ctx => {
      let n = { x: A.INTEGER.getResult(ctx, 'x'), y: A.INTEGER.getResult(ctx, 'y'), z: A.INTEGER.getResult(ctx, 'z') }
      ctx.source.server.persistentData.put('campanha_origem', n)
      ctx.source.sendSystemMessage(Text.of('Origem do reino: ' + campOrigem(ctx.source.server).join(' ')))
      return 1
    }))))))
})
