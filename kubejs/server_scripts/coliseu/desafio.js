// priority: 50
// O desafio do coliseu (quest 20). Falas em falas.js (gerado); números de balanceamento.md.
//   /coliseu montar | desmontar     põe ou tira os personagens
//   /coliseu preparar               (teste) conclui a origem e as quests 1 a 19 de quem usa
//   /coliseu pular                  (teste) vence a luta atual
//   /coliseu estado                 mostra em que ponto está
const COL_CFG = {
  centro: [-1110, 71, -20], raioX: 34, raioZ: 24,   // arena
  contagem: 10,                                     // segundos até começar, para o grupo entrar
  vidaExtraPorJogador: 0.6, inimigosExtraPorJogador: 2,
  tetoPorGolpe: 0.03,                               // 3% da vida máxima do chefe
  escudoBram: 0.25,                                 // dano que passa pelo escudo na fase 1
  danoPesado: 16, danoGiro: 13, raioGolpe: 4.5
}
// Posições nas coordenadas do Reino-de-Auren: x, y, z, virado para
const COL_LUGARES = {
  nell: [-1045.5, 71, -17.5, -90], oswin: [-1064.5, 71, -23.5, 0], bram: [-1060.5, 71, -23.5, 0],
  jasper: [-1113.5, 78, -46.5, 0], aldric: [-1109.5, 78, -47.5, 0], guarda: [-1106.5, 78, -47.5, 0],
  tratador: [-1145.5, 71, -19.5, -90], volta: [-1062.5, 71, -17.5, 90]
}
const COL_PI = 3.141592653589793  // o Math.PI não existe no KubeJS
const COL_BASE = ['nell', 'oswin', 'bram', 'jasper', 'aldric', 'guarda', 'tratador']
const COL_Q20 = COL_QUESTS['a1/20']
const COL_Origens = Java.loadClass('tm.campanha.Origens')
const COL_Barra = Java.loadClass('net.minecraft.server.level.ServerBossEvent')
const COL_Cor = Java.loadClass('net.minecraft.world.BossEvent$BossBarColor')
const COL_Estilo = Java.loadClass('net.minecraft.world.BossEvent$BossBarOverlay')

// fase: espera, contagem, abertura, luta1, luta2, oswin, luta3, entrada, bram, rendicao, convite
let COL = { fase: 'espera' }
function colZerar() { COL = { fase: 'espera', gente: [], caidos: {}, inimigos: [], fila: [], feito: {}, onda: 0, barra: null, chefe: null, ia: {} } }
colZerar()

// ---------------------------------------------------------------- utilidades
function colPos(server, nome) { let l = COL_LUGARES[nome]; let p = campPos(server, l); return [p[0], p[1], p[2], l[3]] }
function colCentro(server) { return campPos(server, COL_CFG.centro) }
function colNivel(server) { return server.overworld() }
function colFora(server, x, z, folga) { let c = colCentro(server); return Math.pow((x - c[0]) / (COL_CFG.raioX + folga), 2) + Math.pow((z - c[2]) / (COL_CFG.raioZ + folga), 2) > 1 }
function colNaArena(p) { let c = colCentro(p.server); return p.level.dimension == 'minecraft:overworld' && Math.abs(p.y - c[1]) < 12 && !colFora(p.server, p.x, p.z, 0) }
function colJogador(server, id) { let r = null; server.players.forEach(p => { if (String(p.uuid) == id) r = p }); return r }
function colGente(server) { let r = []; COL.gente.forEach(id => { let p = colJogador(server, id); if (p) r.push(p) }); return r }
function colVivos(server) { return colGente(server).filter(p => !COL.caidos[String(p.uuid)]) }
function colParticipa(p) { return COL.fase != 'espera' && COL.gente.indexOf(String(p.uuid)) >= 0 }
function colNomes(server) { let n = colGente(server).map(p => String(p.username)); return n.length < 2 ? n.join('') : n.slice(0, -1).join(', ') + ' e ' + n[n.length - 1] }
function colTexto(server, cod) { return COL_FALAS[cod].split('{nome}').join(colNomes(server)) }
// Quem ouve: todo mundo perto do coliseu, não só quem luta.
function colPublico(server) { let c = colCentro(server); let r = []; server.players.forEach(p => { if (p.level.dimension == 'minecraft:overworld' && Math.pow(p.x - c[0], 2) + Math.pow(p.z - c[2], 2) < 75 * 75) r.push(p) }); return r }
// Quem fala -> o personagem que está no mundo agora (o de luta vem antes do parado).
const COL_VOZES = { 'Jasper Quill': ['jasper'], 'Tratador': ['tratador'], 'Nell Barrow': ['nell'], 'Oswin Tate': ['oswin_ferido', 'oswin'], 'Bram Ferro-Partido': ['bram_rendido', 'bram_luta', 'bram'] }
function colQuem(server, nome) {
  let l = COL_VOZES[nome] || []
  for (let i = 0; i < l.length; i++) { let e = colAcha(server, 'coliseu_' + l[i]); if (e) return e }
  return null
}
function colJasper(server, cod) { campAnuncio(colPublico(server), 'Jasper Quill', colTexto(server, cod), colQuem(server, 'Jasper Quill')) }
function colDiz(server, quem, cod) { campFala(colPublico(server), quem, colTexto(server, cod), colQuem(server, quem), quem == 'Tratador') }
function colUma(server, quem, cod) { if (COL.feito[cod]) return; COL.feito[cod] = true; colDiz(server, quem, cod) }
function colDepois(ticks, f) { COL.fila.push({ t: ticks, f: f }) }
function colSom(server, som, vol, tom) { let c = colCentro(server); server.runCommandSilent('playsound ' + som + ' master @a ' + c[0] + ' ' + (c[1] + 4) + ' ' + c[2] + ' ' + vol + ' ' + tom) }
function colAcha(server, tag) { let r = null; colNivel(server).getEntities().forEach(e => { if (e.tags.contains(tag) && e.isAlive()) r = e }); return r }
function colLevar(p, x, y, z, yaw) { p.teleportTo('minecraft:overworld', x, y, z, yaw, 0) }
function colCurar(p) { p.setHealth(p.maxHealth); p.extinguish(); p.potionEffects.clear(); p.foodLevel = Math.max(p.foodLevel, 16) }

// ---------------------------------------------------------------- personagens
function colTirar(server, nome) { colNivel(server).getEntities().forEach(e => { if (e.tags.contains('coliseu_' + nome)) e.discard() }) }
function colPor(server, nome, x, y, z, yaw) {
  colTirar(server, nome)
  server.runCommandSilent('easy_npc preset import_new data easy_npc:preset/humanoid/coliseu_' + nome + '.npc.snbt ' + x.toFixed(2) + ' ' + y.toFixed(2) + ' ' + z.toFixed(2))
  let e = colAcha(server, 'coliseu_' + nome)
  if (e) { e.setPositionAndRotation(x, y, z, yaw, 0); e.setYHeadRot(yaw); e.setYBodyRot(yaw) }
  return e
}
function colPorBase(server, nome) { let p = colPos(server, nome); return colPor(server, nome, p[0], p[1], p[2], p[3]) }
function colMontar(server) { COL_BASE.forEach(n => colPorBase(server, n)); server.persistentData.putBoolean('coliseu_montado', true) }
function colLimparLuta(server) {
  colNivel(server).getEntities().forEach(e => { if (e.tags.contains('coliseu_luta')) e.discard() })
  if (COL.barra) COL.barra.removeAllPlayers()
}
function colBarra(server, e, nome, cor) {
  if (COL.barra) COL.barra.removeAllPlayers()
  COL.barra = new COL_Barra(Text.of(nome), cor, COL_Estilo.NOTCHED_10)
  COL.chefe = e
}

// ---------------------------------------------------------------- inimigos
function colInimigo(server, tipo, nbt, i, total) {
  let c = colCentro(server)
  let e = colNivel(server).createEntity(tipo)
  let ang = COL_PI + (i - (total - 1) / 2) * 0.16
  e.setPosition(c[0] + Math.cos(ang) * (COL_CFG.raioX - 5), c[1], c[2] + Math.sin(ang) * (COL_CFG.raioZ - 5))
  if (nbt) e.mergeNbt(nbt)
  e.addTag('coliseu_luta')
  e.setPersistenceRequired()
  e.spawn()
  COL.inimigos.push(e)
  return e
}
const COL_SEM_LOOT = '"DeathLootTable":"minecraft:empty","ArmorDropChances":[0f,0f,0f,0f],"HandDropChances":[0f,0f]'
function colEquipado(mao, cabeca, peito) {
  let it = i => i ? '{id:"' + i + '",Count:1b}' : '{}'
  return '{' + COL_SEM_LOOT + ',HandItems:[' + it(mao) + ',{}],ArmorItems:[{},{},' + it(peito) + ',' + it(cabeca) + ']}'
}
function colOnda(server, lista) {
  // O último da lista se repete para cada jogador a mais.
  let extra = (COL.gente.length - 1) * COL_CFG.inimigosExtraPorJogador
  for (let k = 0; k < extra; k++) lista.push(lista[k % lista.length])
  lista.forEach((d, i) => colInimigo(server, d[0], d[1], i, lista.length))
}
const COL_Z1 = ['minecraft:zombie', colEquipado('minecraft:iron_sword', 'minecraft:chainmail_helmet', null)]
const COL_Z2 = ['minecraft:zombie', colEquipado('minecraft:iron_axe', 'minecraft:iron_helmet', 'minecraft:iron_chestplate')]
const COL_E1 = ['minecraft:skeleton', colEquipado('minecraft:bow', 'minecraft:chainmail_helmet', null)]
const COL_E2 = ['minecraft:skeleton', colEquipado('minecraft:bow', 'minecraft:iron_helmet', 'minecraft:chainmail_chestplate')]
const COL_FERA = '{"DeathLootTable":"minecraft:empty"}'
const COL_ONDAS = {
  luta1: [[COL_Z1, COL_Z1, COL_Z1, COL_Z1, COL_E1, COL_E1], [COL_Z2, COL_Z2, COL_Z2, COL_E2, COL_E2, COL_E2]],
  luta2: [[['alexsmobs:komodo_dragon', COL_FERA], ['alexsmobs:komodo_dragon', COL_FERA], ['alexsmobs:komodo_dragon', COL_FERA]],
    [['alexsmobs:tiger', COL_FERA], ['alexsmobs:tiger', COL_FERA], ['alexsmobs:grizzly_bear', COL_FERA]]]
}
function colRestam() { COL.inimigos = COL.inimigos.filter(e => e.isAlive() && !e.isRemoved()); return COL.inimigos.length }

// ---------------------------------------------------------------- etapas
function colComecar(server) {
  COL.fase = 'abertura'
  let c = colCentro(server)
  colGente(server).forEach((p, i) => { colCurar(p); campDesmarcar(p.uuid, 'coliseu') })
  colJasper(server, '5.1')
  colSom(server, 'minecraft:item.goat_horn.sound.0', 4, 1)
  colDepois(110, () => colJasper(server, '5.2'))
  colDepois(200, () => colLuta(server, 'luta1', '5.3'))
}
function colLuta(server, nome, cod) {
  COL.fase = nome; COL.onda = 0; COL.pausa = true
  colJasper(server, cod)
  if (nome == 'luta2') colDepois(60, () => colDiz(server, 'Tratador', '5.6'))
  colDepois(80, () => { colOnda(server, COL_ONDAS[nome][0].slice()); COL.pausa = false })
}
function colOndaVencida(server) {
  let ondas = COL_ONDAS[COL.fase]
  COL.onda++; COL.pausa = true
  if (COL.onda < ondas.length) { colDepois(60, () => { colOnda(server, ondas[COL.onda].slice()); COL.pausa = false }); return }
  if (COL.fase == 'luta1') { colJasper(server, '5.4'); colDepois(140, () => colLuta(server, 'luta2', '5.5')) }
  else { 
    // O Jasper chama o Oswin; é por isso que ele entra na arena.
    colJasper(server, '5.7')
    colDepois(90, () => colJasper(server, '5.7b'))
    colDepois(190, () => colOswin(server))
  }
}

// O momento do Oswin: obrigatório. Ele entra correndo pelo portão dos guerreiros (leste);
// a grade do outro lado cede, e a fera o derruba. Os tempos combinam com a cutscene coliseu_oswin.
const COL_OSWIN = { ponto: [6, 5], deOswin: [39, 0], deFera: [-37, 0], fera: 50, queda: 130 }
function colAndar(e, c, de, ate, parte) {
  let dx = ate[0] - de[0], dz = ate[1] - de[1], yaw = Math.atan2(-dx, dz) * 180 / COL_PI
  e.setPositionAndRotation(c[0] + de[0] + dx * parte, c[1], c[2] + de[1] + dz * parte, yaw, 0)
  e.setYHeadRot(yaw); e.setYBodyRot(yaw)
}
function colOswin(server) {
  COL.fase = 'oswin'; COL.pausa = true; COL.ajuda = 0; COL.salvo = false; COL.oswinCaiu = false
  let c = colCentro(server), K = COL_OSWIN
  let o = colAcha(server, 'coliseu_oswin') || colPorBase(server, 'oswin')
  if (o) { o.setNoAi(true); colAndar(o, c, K.deOswin, K.ponto, 0) }
  colSom(server, 'minecraft:block.iron_door.open', 3, 1)
  colCena(server, 'coliseu_oswin', -2, -10, 0)
  let f = null, chegada = [K.ponto[0] - 1.8, K.ponto[1]]
  // Função à parte: num laço do KubeJS, todos os passos ficariam com o último valor de k.
  let passo = k => colDepois(k, () => {
    if (o) colAndar(o, c, K.deOswin, K.ponto, k / K.queda)
    if (f && k > K.fera) colAndar(f, c, K.deFera, chegada, (k - K.fera) / (K.queda - K.fera))
  })
  for (let k = 1; k < K.queda; k++) passo(k)
  colDepois(K.fera, () => {
    f = colInimigo(server, 'alexsmobs:grizzly_bear', COL_FERA, 0, 1)
    COL.inimigos = []
    f.setNoAi(true); f.setInvulnerable(true); f.setGlowing(true)
    colAndar(f, c, K.deFera, chegada, 0)
    colSom(server, 'minecraft:entity.zombie.break_wooden_door', 3, 0.6)
    colSom(server, 'minecraft:entity.polar_bear.warning', 3, 0.8)
    server.runCommandSilent('particle minecraft:poof ' + (c[0] - 35) + ' ' + (c[1] + 1) + ' ' + c[2] + ' 0.5 1 1 0.05 40 force')
  })
  colDepois(K.queda, () => {
    colTirar(server, 'oswin')
    // Deitado, a posição dele é a da cabeça; meio bloco para o lado deixa o corpo no meio do ponto.
    let caido = colPor(server, 'oswin_ferido', c[0] + K.ponto[0], c[1], c[2] + K.ponto[1] + 0.5, 90)
    if (caido) caido.setPose('sleeping')
    colSom(server, 'minecraft:entity.player.attack.knockback', 3, 0.7)
    server.runCommandSilent('particle minecraft:cloud ' + (c[0] + K.ponto[0]) + ' ' + (c[1] + 0.3) + ' ' + (c[2] + K.ponto[1]) + ' 0.6 0.1 0.6 0.05 25 force')
  })
  colDepois(colTicksCena('coliseu_oswin'), () => {
    f.setInvulnerable(false); f.setNoAi(false)
    COL.inimigos = [f]
    COL.pausa = false; COL.oswinCaiu = true
    colDiz(server, 'Oswin Tate', '5.8')
    colDepois(70, () => colJasper(server, '5.9'))
    colDepois(140, () => { if (!COL.salvo) colDiz(server, 'Oswin Tate', '5.10') })
    colVivos(server).forEach(p => campMarcar(p.uuid, 'oswin', 'Ajude Oswin', Math.floor(c[0] + K.ponto[0]), c[1], Math.floor(c[2] + K.ponto[1]), 'minecraft:overworld'))
  })
}
function colOswinTick(server) {
  if (COL.salvo || !COL.oswinCaiu) return
  let c = colCentro(server), restam = colRestam(), perto = false
  colVivos(server).forEach(p => {
    p.setStatusMessage(Text.of('Ajude Oswin').gold())
    if (Math.pow(p.x - (c[0] + COL_OSWIN.ponto[0]), 2) + Math.pow(p.z - (c[2] + COL_OSWIN.ponto[1]), 2) < 9) perto = true
  })
  // Derrotada a fera, basta ficar ao lado dele por 2 segundos.
  COL.ajuda = restam == 0 && perto ? COL.ajuda + 1 : 0
  if (COL.ajuda >= 4) colOswinSalvo(server)
}
// Salvo, ele volta mancando até a sala dos guerreiros, pelo portão por onde entrou, sem sumir da vista de ninguém.
const COL_SAIDA = { inicio: 60, fim: 330, portao: [[36, 0], [44, 0]] }
// Abre a porta de ferro do portão e guarda quais estavam fechadas, para fechar só essas depois.
let COL_PORTAS = []
function colPorta(server, abrir) {
  let n = colNivel(server), c = colCentro(server)
  if (abrir) {
    for (let x = 40; x <= 43; x++) for (let z = -2; z <= 1; z++) {
      let b = n.getBlock(Math.floor(c[0]) + x, c[1], Math.floor(c[2]) + z)
      if (b.id == 'minecraft:iron_door' && String(b.properties.open) == 'false') COL_PORTAS.push([b.x, b.y, b.z])
    }
  }
  // O bloco é lido de novo a cada vez: o KubeJS guarda o estado antigo.
  COL_PORTAS.forEach(q => { let b = n.getBlock(q[0], q[1], q[2]); if (b.id == 'minecraft:iron_door') b.blockState.block.setOpen(null, n, b.blockState, b.pos, abrir) })
  if (!abrir) COL_PORTAS = []
}
function colOswinSai(server, o) {
  let c = colCentro(server), b = colPos(server, 'oswin'), S = COL_SAIDA, dur = S.fim - S.inicio
  let rota = [COL_OSWIN.ponto].concat(S.portao, [[b[0] - c[0], b[2] - c[2]]]), soma = [0]
  for (let i = 1; i < rota.length; i++) soma.push(soma[i - 1] + Math.sqrt(Math.pow(rota[i][0] - rota[i - 1][0], 2) + Math.pow(rota[i][1] - rota[i - 1][1], 2)))
  let total = soma[soma.length - 1]
  let passo = k => colDepois(S.inicio + k, () => {
    if (o.isRemoved()) return
    // O seno alterna passo longo e passo curto: é o que faz ele mancar.
    let d = Math.max(0, Math.min(total, total * (k + 1.4 * Math.sin(k * 0.5)) / dur)), i = 1
    while (i < rota.length - 1 && soma[i] < d) i++
    colAndar(o, c, rota[i - 1], rota[i], (d - soma[i - 1]) / (soma[i] - soma[i - 1]))
  })
  for (let k = 1; k < dur; k++) passo(k)
  colDepois(S.inicio + 205, () => colPorta(server, true))
  colDepois(S.fim, () => { colPorta(server, false); colPorBase(server, 'oswin') })
}
function colOswinSalvo(server) {
  COL.salvo = true
  let c = colCentro(server)
  colTirar(server, 'oswin_ferido')
  let o = colPor(server, 'oswin', c[0] + COL_OSWIN.ponto[0], c[1], c[2] + COL_OSWIN.ponto[1], 90)
  if (o) { o.setNoAi(true); colOswinSai(server, o) }
  colGente(server).forEach(p => campDesmarcar(p.uuid, 'oswin'))
  colDiz(server, 'Oswin Tate', '5.12')
  // As tochas esperam ele se afastar; ele chega à sala antes de o Carrasco ser anunciado.
  colDepois(160, () => {
    colCena(server, 'coliseu_tochas', 0, 0, -90)
    for (let k = 1; k < 9; k++) colDepois(20 + k * 4, () => colTochas(server))
  })
  colDepois(160 + colTicksCena('coliseu_tochas'), () => {
    // A torcida grita o nome três vezes; em grupo, um nome de cada.
    let n = colGente(server).map(p => String(p.username))
    campFala(colPublico(server), null, n.length > 1 ? n.join('! ') + '!' : colTexto(server, '5.14'))
  })
  colDepois(250 + colTicksCena('coliseu_tochas'), () => colCarrasco(server))
}
// 5.13: as chamas das lanternas se inclinam na direção do jogador.
function colTochas(server) {
  let c = colCentro(server), alvo = colVivos(server)[0]
  if (!alvo) return
  for (let k = 0; k < 28; k++) {
    let a = 2 * COL_PI * k / 28, x = c[0] + Math.cos(a) * (COL_CFG.raioX + 1.5), z = c[2] + Math.sin(a) * (COL_CFG.raioZ + 1.5), y = c[1] + 6.3
    let dx = alvo.x - x, dy = alvo.y + 1 - y, dz = alvo.z - z, d = Math.sqrt(dx * dx + dy * dy + dz * dz)
    server.runCommandSilent('particle minecraft:flame ' + x.toFixed(2) + ' ' + y.toFixed(2) + ' ' + z.toFixed(2) + ' ' + (dx / d).toFixed(3) + ' ' + (dy / d).toFixed(3) + ' ' + (dz / d).toFixed(3) + ' 0.35 0 force')
  }
}
function colTicksCena(nome) { return Math.ceil(COL_CENAS[nome] * 20) + 10 }
function colCena(server, nome, dx, dz, yaw) {
  let c = colCentro(server)
  colVivos(server).forEach((p, i) => { colLevar(p, c[0] + dx, c[1], c[2] + dz + i * 0.3, yaw); server.runCommandSilent('icinematics play ' + nome + ' ' + p.username) })
  COL.protegidoAte = server.tickCount + colTicksCena(nome)
}

// Luta 3
function colChefe(server, nome, x, z, yaw) {
  let c = colCentro(server)
  let e = colPor(server, nome, c[0] + x, c[1], c[2] + z, yaw)
  if (!e) { console.error('Coliseu: ' + nome + ' não apareceu'); return null }
  let vida = e.maxHealth * (1 + COL_CFG.vidaExtraPorJogador * (COL.gente.length - 1))
  e.setMaxHealth(vida); e.setHealth(e.maxHealth)
  // O jogo limita a vida a 1024: o que passar disso vira resistência.
  COL.fator = vida / e.maxHealth
  COL.inimigos.push(e)
  return e
}
function colCarrasco(server) {
  COL.fase = 'luta3'; COL.pausa = true; COL.ia = { t: 0 }
  colJasper(server, '5.15')
  colDepois(60, () => {
    let e = colChefe(server, 'carrasco', -26, 0, -90)
    e.setNoAi(true)
    colSom(server, 'minecraft:entity.ravager.roar', 3, 0.7)
    colBarra(server, e, 'O Carrasco da Arena', COL_Cor.RED)
    // 5.16: aponta o machado, sem dizer nada.
    colDepois(20, () => server.runCommandSilent('particle minecraft:sweep_attack ' + (e.x + 1.2) + ' ' + (e.y + 1.4) + ' ' + e.z + ' 0 0 0 0 1 force'))
    colDepois(50, () => { e.setNoAi(false); COL.pausa = false })
  })
}

// Bram
function colBram(server) {
  COL.fase = 'entrada'; COL.pausa = true
  colJasper(server, '6.1')
  colTirar(server, 'bram')
  colDepois(90, () => {
    colVivos(server).forEach(p => colCurar(p))
    let e = colChefe(server, 'bram_luta', -10, 0, -90)
    e.setNoAi(true)
    colCena(server, 'coliseu_bram', 12, 0, 90)
    colDepois(colTicksCena('coliseu_bram'), () => {
      colBarra(server, e, 'Bram Ferro-Partido', COL_Cor.YELLOW)
      e.setNoAi(false)
      COL.fase = 'bram'; COL.pausa = false; COL.ia = { t: 0, fase: 1, cansado: 0 }
    })
  })
}
function colRendicao(server) {
  if (COL.fase != 'bram') return
  COL.fase = 'rendicao'; COL.pausa = true; COL.fila = []; COL.prontos = {}
  let e = COL.chefe, c = colCentro(server)
  let x = e.x, z = e.z
  if (COL.barra) COL.barra.removeAllPlayers()
  COL.barra = null
  colLimparLuta(server)
  COL.inimigos = []
  colPor(server, 'bram_rendido', x, c[1], z, -90)
  // Quem caiu volta para a arena: o grupo vence junto.
  colGente(server).forEach((p, i) => { if (COL.caidos[String(p.uuid)]) colLevar(p, c[0] + 6, c[1], c[2] + 3 + i, 90); p.potionEffects.clear() })
  COL.caidos = {}
  colDepois(50, () => { colDialogoTodos(server, 'bram_rendido', 'rendicao') })
  COL.limite = 20 * 120
}
function colDialogo(p, nome, rotulo) {
  let e = colAcha(p.server, 'coliseu_' + nome)
  if (e) p.server.runCommandSilent('easy_npc dialog open ' + e.uuid + ' ' + p.username + ' ' + rotulo)
}
function colDialogoTodos(server, nome, rotulo) { colGente(server).forEach(p => colDialogo(p, nome, rotulo)) }
function colTodosProntos(server) { return colGente(server).every(p => COL.prontos[String(p.uuid)]) }
function colAmuleto(p) {
  if (!colParticipa(p) || COL.feito['amuleto' + p.uuid]) return
  COL.feito['amuleto' + p.uuid] = true
  p.give('technomedieval:amuleto_ambar')
}
function colConvite(server) {
  COL.fase = 'convite'; COL.prontos = {}; COL.fila = []; COL.limite = 20 * 180
  colGente(server).forEach(p => colAmuleto(p))
  colJasper(server, '6.17')
  colDepois(110, () => {
    let c = colCentro(server), alvo = colVivos(server)[0] || colGente(server)[0]
    if (!alvo) return
    let lado = alvo.x < c[0] ? 1 : -1
    colPor(server, 'aldric', alvo.x + lado * 3, c[1], alvo.z, lado > 0 ? 90 : -90)
    colPor(server, 'guarda', alvo.x + lado * 5, c[1], alvo.z + 1.5, lado > 0 ? 90 : -90)
    colDialogoTodos(server, 'guarda', 'convite')
  })
}
function colFim(server) {
  let gente = colGente(server)
  gente.forEach(p => {
    let ok = campConcluir(p, COL_Q20)
    p.removeTag('coliseu_inscrito')
    console.info('Coliseu: ' + p.username + ' venceu; quest 20 concluida=' + ok)
    if (!ok) p.tell(Text.of('A quest 20 não pôde ser concluída: falta alguma quest anterior.').red())
  })
  colLimparLuta(server)
  colZerar()
  colMontar(server)
}

// ---------------------------------------------------------------- queda e recomeço
function colCair(p) {
  let server = p.server, id = String(p.uuid)
  if (COL.caidos[id]) return
  COL.caidos[id] = true
  let contraBram = COL.fase == 'bram'
  colCurar(p)
  let v = colPos(server, 'volta')
  colLevar(p, v[0], v[1], v[2], v[3])
  campDesmarcar(p.uuid, 'oswin')
  let op = [['Nell Barrow', '5.18'], ['Nell Barrow', '5.19'], ['Oswin Tate', '5.20']]
  if (contraBram) op.push(['Bram Ferro-Partido', '5.21'])
  let f = op[Math.floor(Math.random() * op.length)]
  server.scheduleInTicks(30, () => campFala([p], f[0], COL_FALAS[f[1]], colQuem(server, f[0]), false))
}
function colRecomecar(server) {
  colPorta(server, false)
  colLimparLuta(server)
  colGente(server).forEach(p => campDesmarcar(p.uuid, 'oswin'))
  colZerar()
  colMontar(server)
}

// Golpe fatal não mata quem está no desafio; chefes têm teto por golpe; Bram se rende.
global.colDano = event => {
  if (COL.fase == 'espera') return
  let e = event.getEntity()
  if (e.isPlayer()) {
    if (!colParticipa(e) || COL.caidos[String(e.uuid)]) return
    if (COL.pausa || (COL.protegidoAte && e.server.tickCount < COL.protegidoAte)) { event.setCanceled(true); return }
    if (COL.fase == 'bram' && COL.ia.fase == 1 && event.getSource().getActual() == COL.chefe) colUma(e.server, 'Bram Ferro-Partido', '6.6')
    if (event.getAmount() >= e.health) { event.setCanceled(true); colCair(e) }
    return
  }
  if (!e.tags.contains('coliseu_chefe')) return
  let v = Math.min(event.getAmount() / (COL.fator || 1), e.maxHealth * COL_CFG.tetoPorGolpe)
  if (COL.fase == 'bram') {
    let autor = event.getSource().getActual()
    if (COL.ia.fase == 1 && autor && COL.ia.cansado <= 0 && colDeFrente(e, autor)) {
      v = v * COL_CFG.escudoBram
      e.server.runCommandSilent('playsound minecraft:item.shield.block master @a ' + e.x + ' ' + e.y + ' ' + e.z + ' 1 0.8')
      colUma(e.server, 'Bram Ferro-Partido', '6.5')
    }
    if (v >= e.health - 1) { event.setCanceled(true); e.setHealth(1); colRendicao(e.server); return }
  }
  event.setAmount(v)
}
// Rede de segurança: golpes que matam sem passar pelo dano (execução, /kill).
global.colMorte = event => {
  if (COL.fase == 'espera') return
  let e = event.getEntity()
  if (e.isPlayer()) {
    if (colParticipa(e) && !COL.caidos[String(e.uuid)]) { event.setCanceled(true); colCair(e) }
  } else if (e.tags.contains('coliseu_bram_luta') && COL.fase == 'bram') {
    event.setCanceled(true); e.setHealth(1); colRendicao(e.server)
  }
}
function colDeFrente(e, outro) {
  let a = e.getYHeadRot() * COL_PI / 180, dx = outro.x - e.x, dz = outro.z - e.z, d = Math.sqrt(dx * dx + dz * dz)
  return d < 0.1 || (-Math.sin(a) * dx + Math.cos(a) * dz) / d > 0.3
}

// ---------------------------------------------------------------- comportamento dos chefes (a cada 5 ticks)
function colAlvo(server, e) {
  let r = null, m = 1e9
  colVivos(server).forEach(p => { let d = p.distanceToEntitySqr(e); if (d < m && !p.creative && !p.spectator) { m = d; r = p } })
  return r
}
function colArea(server, e, raio, dano, frente) {
  colVivos(server).forEach(p => {
    if (p.distanceToEntity(e) > raio || (frente && !colDeFrente(e, p))) return
    p.attack(p.damageSources().mobAttack(e), dano)
    p.potionEffects.add('attributeslib:grievous', 100, 0)
  })
}
function colAnel(server, e, raio, particula) {
  for (let k = 0; k < 16; k++) server.runCommandSilent('particle ' + particula + ' ' + (e.x + Math.cos(k * COL_PI / 8) * raio).toFixed(2) + ' ' + (e.y + 0.2).toFixed(2) + ' ' + (e.z + Math.sin(k * COL_PI / 8) * raio).toFixed(2) + ' 0 0 0 0 1 force')
}
// Golpe com aviso: para, mostra o alcance e bate.
function colGolpe(server, e, raio, dano, frente, aviso) {
  let ia = COL.ia
  ia.ocupado = true
  e.potionEffects.add('minecraft:slowness', aviso, 5, false, false)
  colAnel(server, e, raio, 'minecraft:crit')
  colDepois(aviso, () => {
    ia.ocupado = false
    if (!e.isAlive()) return
    server.runCommandSilent('particle minecraft:sweep_attack ' + e.x + ' ' + (e.y + 1) + ' ' + e.z + ' 1.5 0.2 1.5 0 10 force')
    server.runCommandSilent('playsound minecraft:entity.player.attack.sweep master @a ' + e.x + ' ' + e.y + ' ' + e.z + ' 2 0.6')
    e.swing()
    colArea(server, e, raio, dano, frente)
  })
}
function colChefeTick(server) {
  let e = COL.chefe, ia = COL.ia
  if (!e || COL.pausa || !e.isAlive()) return
  ia.t += 5
  let alvo = colAlvo(server, e)
  if (alvo) e.setTarget(alvo)
  if (COL.barra) {
    COL.barra.setProgress(Math.max(0, Math.min(1, e.health / e.maxHealth)))
    colPublico(server).forEach(p => COL.barra.addPlayer(p))
  }
  if (!alvo) return
  let perto = alvo.distanceToEntity(e)
  if (COL.fase == 'luta3') {
    if (!ia.ocupado && ia.t >= 100 && perto < 5) { ia.t = 0; colGolpe(server, e, COL_CFG.raioGolpe, COL_CFG.danoPesado, true, 20) }
    return
  }
  if (COL.fase != 'bram') return
  let v = e.health / e.maxHealth
  if (ia.cansado > 0) ia.cansado -= 5
  if (ia.fase == 1 && v <= 0.6) {
    ia.fase = 2; ia.t = 0
    colUma(server, 'Bram Ferro-Partido', '6.7')
    e.setItemSlot('offhand', 'minecraft:air')
    server.runCommandSilent('playsound minecraft:item.shield.break master @a ' + e.x + ' ' + e.y + ' ' + e.z + ' 2 0.7')
    e.potionEffects.add('minecraft:speed', 20 * 3600, 0, false, false)
    colDepois(240, () => { if (COL.fase == 'bram') colUma(server, 'Bram Ferro-Partido', '6.8') })
  }
  if (ia.fase == 2 && v <= 0.25) {
    ia.fase = 3; ia.t = 0; ia.pocao = 0
    colUma(server, 'Bram Ferro-Partido', '6.9')
    e.potionEffects.add('minecraft:speed', 20 * 3600, 1, false, false)
    COL.barra.setColor(COL_Cor.RED)
    colDepois(240, () => { if (COL.fase == 'bram') colUma(server, 'Bram Ferro-Partido', '6.10') })
  }
  if (ia.fase == 3) {
    ia.pocao += 5
    if (ia.pocao >= 100) { ia.pocao = 0; colPocao(server, alvo) }
  }
  if (ia.ocupado) return
  if (ia.fase == 1) {
    // Golpe pesado e lento; depois dele o escudo fica baixo por 2 segundos.
    if (ia.t >= 110 && perto < 5) { ia.t = 0; colGolpe(server, e, COL_CFG.raioGolpe, COL_CFG.danoPesado, true, 25); ia.cansado = 65 }
  } else if (ia.t >= (ia.fase == 2 ? 70 : 50)) {
    ia.t = 0
    if (perto > 5) {
      let dx = alvo.x - e.x, dz = alvo.z - e.z, d = Math.sqrt(dx * dx + dz * dz)
      server.runCommandSilent('particle minecraft:cloud ' + e.x + ' ' + e.y + ' ' + e.z + ' 0.3 0.1 0.3 0.05 12 force')
      e.setDeltaMovement(new Vec3d(dx / d * 1.5, 0.25, dz / d * 1.5))
      e.hurtMarked = true
    } else colGolpe(server, e, COL_CFG.raioGolpe, COL_CFG.danoGiro, false, 15)
  }
}
// Fase 3: a torcida joga poções na direção do jogador.
function colPocao(server, alvo) {
  let tipo = ['minecraft:harming', 'minecraft:slowness', 'minecraft:weakness'][Math.floor(Math.random() * 3)]
  let c = colCentro(server), a = Math.random() * 2 * COL_PI
  let e = colNivel(server).createEntity('minecraft:potion')
  let x = alvo.x + Math.cos(a) * 8, y = c[1] + 9, z = alvo.z + Math.sin(a) * 8
  e.mergeNbt('{Item:{id:"minecraft:splash_potion",Count:1b,tag:{Potion:"' + tipo + '"}}}')
  e.setPosition(x, y, z)
  e.setDeltaMovement(new Vec3d((alvo.x - x) / 16, 0, (alvo.z - z) / 16))
  e.addTag('coliseu_luta')
  e.spawn()
}

// ---------------------------------------------------------------- relógio
function colFila() {
  if (!COL.fila.length) return
  let agora = [], resto = []
  COL.fila.forEach(x => { x.t--; if (x.t <= 0) agora.push(x); else resto.push(x) })
  COL.fila = resto
  let atual = COL
  agora.forEach(x => { if (COL === atual) x.f() })
}
function colPodeLutar(p) { return p.tags.contains('coliseu_inscrito') && !p.spectator }
function colEspera(server) {
  server.players.forEach(p => {
    if (!colNaArena(p) || p.creative || p.spectator) return
    if (colPodeLutar(p)) { if (COL.fase == 'espera') { COL.fase = 'contagem'; COL.conta = COL_CFG.contagem * 2 } }
  })
  if (COL.fase != 'contagem') return
  let dentro = []
  server.players.forEach(p => { if (colNaArena(p) && colPodeLutar(p)) dentro.push(p) })
  if (!dentro.length) { COL.fase = 'espera'; return }
  COL.conta--
  dentro.forEach(p => p.setStatusMessage(Text.of('O desafio começa em ' + Math.ceil(COL.conta / 2) + ' s').gold()))
  if (COL.conta <= 0) { COL.gente = dentro.map(p => String(p.uuid)); colComecar(server) }
}
function colGuarda(server) {
  let c = colCentro(server)
  let dentroDe = (x, z) => { let a = Math.atan2((z - c[2]) / COL_CFG.raioZ, (x - c[0]) / COL_CFG.raioX); return [c[0] + Math.cos(a) * (COL_CFG.raioX - 3), c[2] + Math.sin(a) * (COL_CFG.raioZ - 3)] }
  colVivos(server).forEach(p => { if (!colNaArena(p)) { let d = dentroDe(p.x, p.z); colLevar(p, d[0], c[1], d[1], p.yaw) } })
  COL.inimigos.forEach(e => { if (e.isAlive() && colFora(server, e.x, e.z, 1)) { let d = dentroDe(e.x, e.z); e.setPosition(d[0], c[1], d[1]) } })
  // Quem não está lutando (ou já caiu) espera na sala dos guerreiros.
  let v = colPos(server, 'volta')
  server.players.forEach(p => {
    if (!colNaArena(p) || p.creative || p.spectator || (colParticipa(p) && !COL.caidos[String(p.uuid)])) return
    if (COL.fase == 'convite' || COL.fase == 'rendicao') return
    colLevar(p, v[0], v[1], v[2], v[3])
    p.setStatusMessage(Text.of('Aguarde o fim do desafio').gold())
  })
}
ServerEvents.tick(event => {
  let server = event.server, t = server.tickCount
  colFila()
  if (t % 5 == 0 && (COL.fase == 'luta3' || COL.fase == 'bram')) colChefeTick(server)
  if (t % 10 != 0) return
  if (COL.fase == 'espera' || COL.fase == 'contagem') {
    if (server.persistentData.getBoolean('coliseu_montado')) colEspera(server)
    return
  }
  colGuarda(server)
  if (!colVivos(server).length) { colRecomecar(server); return }
  if (COL.fase == 'rendicao' || COL.fase == 'convite') {
    COL.limite -= 10
    if (!colTodosProntos(server) && COL.limite > 0) return
    if (COL.fase == 'rendicao') colConvite(server); else colFim(server)
    return
  }
  if (COL.fase == 'oswin') { colMirar(server); colOswinTick(server); return }
  if (COL.pausa) return
  colMirar(server)
  if (COL.fase == 'luta1' || COL.fase == 'luta2') { if (!colRestam()) colOndaVencida(server) }
  else if (COL.fase == 'luta3' && !colRestam()) {
    COL.pausa = true; COL.fase = 'vitoria3'
    if (COL.barra) COL.barra.removeAllPlayers()
    colJasper(server, '5.17')
    colDepois(120, () => colBram(server))
  }
})
function colMirar(server) { COL.inimigos.forEach(e => { if (e.isAlive() && e != COL.chefe) { let a = colAlvo(server, e); if (a) e.setTarget(a) } }) }

// Quem sai do jogo ou volta no meio não fica preso na arena.
PlayerEvents.loggedOut(event => { if (colParticipa(event.player)) COL.caidos[String(event.player.uuid)] = true })
PlayerEvents.loggedIn(event => {
  let p = event.player
  if (p.tags.contains('coliseu_inscrito') && colNaArena(p) && (COL.fase != 'espera')) { let v = colPos(p.server, 'volta'); colLevar(p, v[0], v[1], v[2], v[3]) }
})
// Sobras de uma luta interrompida (servidor reiniciado).
EntityEvents.spawned(event => {
  let e = event.entity
  if (COL.fase == 'espera' && e.tags.contains('coliseu_luta')) event.cancel()
})

// ---------------------------------------------------------------- conversa e comandos
function colFalar(p, nome) {
  let d = FTBQuests.getServerDataFromPlayer(p)
  let venceu = d.isCompleted(COL_Q20)
  if (nome == 'bram_rendido') { if (COL.fase == 'rendicao') colDialogo(p, nome, 'rendicao'); return }
  if (nome == 'aldric' || nome == 'guarda') { if (COL.fase == 'convite' && colParticipa(p)) colDialogo(p, nome, 'convite'); return }
  if (nome == 'nell') {
    if (venceu) { colDialogo(p, 'nell', 'depois'); return }
    if (p.tags.contains('coliseu_inscrito')) { colDialogo(p, 'nell', 'inscrito'); return }
    // [FALTA FALA: Nell recusa quem ainda não chegou à quest 20]
    if (!d.canStartQuest(COL_Q20)) { p.setStatusMessage(Text.of('A quest "Vença o desafio no coliseu" ainda não foi liberada').red()); return }
    colDialogo(p, 'nell', 'inscricao'); return
  }
  if (nome == 'jasper') { if (venceu) colDialogo(p, nome, 'depois'); return }
  if (nome == 'oswin' || nome == 'bram') { if (COL.fase == 'espera' || !colParticipa(p) || COL.caidos[String(p.uuid)]) colDialogo(p, nome, venceu ? 'depois' : 'antes') }
}
function colOrigem(p) {
  // A tag é de cada jogador; a quest, do grupo inteiro.
  let r = COL_Origens.de(p)
  if (r) return String(r)
  let d = FTBQuests.getServerDataFromPlayer(p)
  Object.keys(COL_QUESTS).forEach(k => { if (k.indexOf('origem/') > 0 && d.isCompleted(COL_QUESTS[k])) r = k.split('/')[2] })
  return r
}
function colEvento(p, ev) {
  if (ev == 'inscrito') {
    p.addTag('coliseu_inscrito')
    let c = colCentro(p.server)
    campMarcar(p.uuid, 'coliseu', 'Arena do coliseu', c[0] + 28, c[1], c[2], 'minecraft:overworld')
  } else if (ev == 'amuleto' && COL.fase == 'rendicao') colAmuleto(p)
  else if ((ev == 'rendicao_fim' && COL.fase == 'rendicao') || (ev == 'convite_fim' && COL.fase == 'convite')) COL.prontos[String(p.uuid)] = true
}
// Teste: conclui uma origem e as quests 1 a 19, na ordem.
function colPreparar(p) {
  campConcluir(p, COL_QUESTS['a1/01'])
  if (!colOrigem(p)) campConcluir(p, COL_QUESTS['a1/origem/escudeiro'])
  for (let i = 2; i < 20; i++) {
    if (i == 17) campConcluir(p, COL_QUESTS['a1/17a'])
    campConcluir(p, COL_QUESTS['a1/' + (i < 10 ? '0' : '') + i])
  }
  return FTBQuests.getServerDataFromPlayer(p).canStartQuest(COL_Q20)
}
function colPular(server) {
  if (COL.fase == 'bram') { COL.pausa = false; colRendicao(server); return }
  COL.inimigos.forEach(e => e.discard())
}
ServerEvents.commandRegistry(event => {
  const C = event.commands
  const A = event.arguments
  const sub = (nome, f) => C.literal(nome).executes(ctx => { f(ctx); return 1 })
  const diz = (ctx, m) => ctx.source.sendSystemMessage(Text.of(m))
  const comJogador = (nome, arg, f) => C.literal(nome).then(C.argument('jogador', A.PLAYER.create(event)).then(C.argument(arg, A.WORD.create(event)).executes(ctx => {
    f(A.PLAYER.getResult(ctx, 'jogador'), String(A.WORD.getResult(ctx, arg)))
    return 1
  })))
  event.register(C.literal('coliseu').requires(s => s.hasPermission(2))
    .then(sub('montar', ctx => { colLimparLuta(ctx.source.server); colZerar(); colMontar(ctx.source.server); diz(ctx, 'Coliseu montado.') }))
    .then(sub('desmontar', ctx => { let s = ctx.source.server; colLimparLuta(s); colZerar(); COL_BASE.forEach(n => colTirar(s, n)); s.persistentData.putBoolean('coliseu_montado', false); diz(ctx, 'Coliseu desmontado.') }))
    .then(sub('preparar', ctx => diz(ctx, colPreparar(ctx.source.player) ? 'Quest 20 liberada.' : 'A quest 20 continua bloqueada.')))
    .then(sub('pular', ctx => colPular(ctx.source.server)))
    .then(sub('estado', ctx => diz(ctx, 'fase ' + COL.fase + ', onda ' + COL.onda + ', inimigos ' + COL.inimigos.length + ', lutadores ' + COL.gente.length)))
    .then(comJogador('falar', 'npc', (p, n) => colFalar(p, n)))
    .then(comJogador('evento', 'evento', (p, ev) => colEvento(p, ev)))
    .then(comJogador('dialogo', 'rotulo', (p, r) => { let o = colOrigem(p); if (r == 'convite_rei') p.server.scheduleInTicks(2, () => { if (COL.fase == 'convite') colDialogo(p, 'aldric', 'convite') }); if (r == 'nell_origem') p.server.scheduleInTicks(2, () => colDialogo(p, 'nell', o ? 'origem_' + o : 'corpo')) })))
})
