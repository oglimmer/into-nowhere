import {test} from 'node:test'
import assert from 'node:assert/strict'
import {Game,route,fuseFrames} from '../public/game.js'

// Isolate a scheduled gate, without spawning other waves over the test flight.
function encounter(stage,gateCount){
  const g=new Game()
  g.stage=stage
  g.frame=(route[stage][0]+15)*60
  g.resetField()
  g.nextWave=g.nextTurret=Infinity
  g.gateCount=gateCount
  g.nextGate=g.time
  g.waves()
  g.gates[0].at=g.path[3]?360:640
  g.barriers(0,0)
  return g
}

test('either Weaver can break the bridge and clear only nearby fire',()=>{
  for(const side of [0,1]){
    const g=encounter(0,1)
    const [link]=g.links
    assert.equal(g.links.length,1)
    const target=link.nodes[side]
    const y=(link.a.y+link.b.y)/2
    const shot=y=>({x:626,y,vx:890,vy:0,life:1,power:1})
    g.shots=[shot(y),shot(target.y),shot(target.y)]
    g.projectiles()
    assert.equal(g.shots.length,0)
    assert.equal(target.hp,1)
    assert.equal(g.links.length,1)
    const far={x:810,y,vx:0,vy:0}
    g.orbs=[{x:700,y,vx:0,vy:0},far]
    g.shots=[shot(target.y)]
    g.projectiles()
    assert.deepEqual(g.orbs,[far])
    assert.equal(g.links.length,0)
    assert.equal(g.drops.length,1)
    g.tick()
    assert.equal(g.links.length,0)
    assert.equal(g.enemies.length,1)
    g.hurtEnemy(g.enemies[0],3)
    assert.equal(g.drops.length,2)
  }
})

test('crossing a live arc causes continuous contact damage and respects the respawn shield',()=>{
  const g=encounter(0,1)
  g.p.x=640
  g.p.y=365
  const safe=g.respawnPoint()
  assert.ok(Math.abs(safe.x-640)>70 || Math.abs(safe.y-365)>180)
  g.p.shield=1
  g.tick()
  assert.equal(g.p.hp,50)
  g.tick()
  assert.equal(g.p.hp,43)
  for(let i=0;i<9;i++)g.tick()
  assert.equal(g.p.hp,40)
  for(let i=0;i<12;i++)g.tick({x:1})
  const hp=g.p.hp
  for(let i=0;i<12;i++)g.tick()
  assert.equal(g.p.hp,hp)
})

test('split arcs leave a moving gap and detach the survivor in all headings',()=>{
  for(const stage of [0,1,3]){
    const g=encounter(stage,3)
    const [a,b]=g.links
    const axis=g.path[3]?'x':'y'
    assert.equal(a.b[axis],g.path[3]?41:61)
    assert.equal(b.b[axis],g.path[3]?1239:674)
    const start=a.a[axis]
    g.p.x=(a.a.x+b.a.x)/2
    g.p.y=(a.a.y+b.a.y)/2
    g.tick()
    assert.notEqual(a.a[axis],start)
    assert.equal(g.p.hp,50)
    g.hurtEnemy(a.a,3)
    const distance=()=>Math.hypot(b.a.x-g.p.x,b.a.y-g.p.y)
    const before=distance()
    g.tick()
    assert.equal(g.links.length,0)
    assert.ok(b.a.pursuing && distance()<before)
    for(let i=0;i<400;i++)g.tick()
    assert.equal(g.p.hp,35)
    assert.equal(g.kills,1)
    assert.equal(g.enemies.length,0)
    assert.equal(g.gates.length,0)
    assert.equal(g.links.length,0)
  }
})

test('a chasing Weaver warns before detonating and can be dodged or shot down',()=>{
  for(const action of ['stay','dodge','shoot','shield']){
    const g=encounter(0,1)
    const [target,survivor]=g.gates[0].nodes
    g.p.y=survivor.y
    g.hurtEnemy(target,3)
    for(let i=0;i<120 && !survivor.fuse;i++)g.tick()
    assert.equal(survivor.fuse,fuseFrames)
    assert.equal(g.p.hp,50)
    if(action==='shield')g.p.shield=fuseFrames
    if(action==='shoot')g.hurtEnemy(survivor,3)
    for(let i=0;i<fuseFrames-1;i++)g.tick({x:action==='dodge'?-1:0})
    assert.equal(g.p.hp,50)
    g.tick()
    assert.equal(g.p.hp,action==='stay'?35:50)
    assert.equal(g.enemies.length,0)
    assert.equal(g.kills,action==='shoot'?2:1)
    assert.equal(g.drops.length+g.collected,g.kills)
  }
})

test('a Needle locks once, gives one second of warning and dashes past a dodging pilot',()=>{
  const sounds=[]
  const g=new Game(event=>sounds.push(event))
  g.wave=2
  g.nextWave=0
  g.tick()
  const e=g.enemies.find(e=>e.type==='needle')
  assert.ok(e)
  g.enemies=[e]
  g.nextWave=g.nextTurret=Infinity
  for(let i=0;i<65 && !e.lock;i++)g.tick()
  const {x,y}=e
  assert.equal(e.lock.launch,g.frame+60)
  assert.equal(e.lock.y,g.p.y)
  const targetY=g.p.y
  for(let i=0;i<59;i++)g.tick({y:i<25?1:0})
  assert.equal(e.x,x)
  assert.equal(e.y,y)
  assert.equal(e.lock.y,targetY)
  g.tick()
  assert.ok(e.x<x)
  assert.deepEqual(sounds,['lock','dash'])
  for(let i=0;i<160;i++)g.tick()
  assert.equal(g.p.hp,50)
  assert.equal(g.enemies.length,0)
  assert.equal(g.orbs.length,0)
})

test('a close Needle pass stops for one warning and blasts farther and harder than a Weaver',()=>{
  for(const action of ['stay','edge','escape','shoot','shield']){
    const sounds=[]
    const g=new Game(event=>sounds.push(event))
    g.nextWave=g.nextTurret=g.nextGate=Infinity
    // The pilot has moved 80 pixels off the locked line, clear of the ship itself.
    const e={type:'needle',age:2,hp:2,r:24,x:g.p.x+120,y:g.p.y-80,lock:{angle:Math.PI,launch:1}}
    g.enemies=[e]
    for(let i=0;i<16 && !e.fuse;i++)g.tick()
    assert.equal(e.fuse,fuseFrames)
    assert.deepEqual(sounds,['dash','fuse'])
    const {x,y}=e
    if(action==='edge' || action==='escape'){
      g.p.x=x
      g.p.y=y+(action==='edge'?125:126)
    }
    if(action==='shoot')g.hurtEnemy(e,2)
    if(action==='shield')g.p.shield=fuseFrames
    for(let i=1;i<fuseFrames;i++)g.tick()
    assert.equal(e.x,x)
    assert.equal(e.y,y)
    assert.equal(g.p.hp,50)
    g.tick()
    assert.equal(g.p.hp,action==='stay'||action==='edge'?30:50)
    assert.equal(g.enemies.length,0)
    assert.equal(g.kills,action==='shoot'?1:0)
    assert.equal(g.drops.length,g.kills)
    assert.equal(sounds.filter(event=>event==='explosion').length,1)
  }
})
