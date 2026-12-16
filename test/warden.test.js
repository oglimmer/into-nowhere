import {test} from 'node:test'
import assert from 'node:assert/strict'
import {Game} from '../public/game.js'

function encounter(phase){
  const g=new Game()
  g.stage=5
  g.frame=(420+phase*18)*60
  g.startPhase(phase)
  return g
}

test('the Warden leads a moving pilot, commits to the mark and fires faster each phase',()=>{
  for(const phase of [0,1,2]){
    const g=encounter(phase),b=g.boss
    for(let i=0;i<60;i++)g.tick({y:i>=45?1:0})
    const mark={...b.aim}
    assert.ok(mark.y>g.p.y+100)
    for(let i=0;i<23;i++)g.tick({y:-1})
    assert.deepEqual(b.aim,mark)
    assert.equal(g.orbs.length,0)
    g.tick()
    assert.equal(g.orbs.length,3)
    const center=g.orbs[1]
    assert.ok(Math.abs(Math.hypot(center.vx,center.vy)-(260+40*phase))<1e-6)
    assert.ok(Math.abs(Math.atan2(center.vy,center.vx)-Math.atan2(mark.y-b.y,mark.x-b.x))<1e-6)
    // The following wide burst targets the current position.
    for(let i=0;i<78-phase*12;i++)g.tick({y:i<10?1:0})
    assert.deepEqual(b.aim,{x:g.p.x,y:g.p.y})
    g.orbs=[]
    for(let i=0;i<24;i++)g.tick()
    assert.equal(g.orbs.length,5)
  }
})

test('a column needs a sideways dodge, crossed beams need both axes and hit only once at the center',()=>{
  for(const [phase,x,y,damage] of [[1,0,1,12],[1,1,0,0],[2,1,0,12],[2,0,1,12],[2,0,0,12],[2,1,1,0]]){
    const g=encounter(phase),b=g.boss
    for(let i=0;i<96;i++)g.tick()
    const beam=b.beam
    assert.equal(beam.fireAt,g.frame+60)
    const safe=g.respawnPoint()
    assert.ok(Math.abs(safe.x-beam.x)>=70)
    if(beam.cross)assert.ok(Math.abs(safe.y-beam.y)>=55)
    for(let i=0;i<59;i++)g.tick(i<18?{x,y}:{})
    assert.equal(beam.active,false)
    assert.equal(g.p.hp,50)
    g.tick()
    assert.equal(beam.active,true)
    assert.equal(g.p.hp,50-damage)
    g.p.shield=24
    for(let i=0;i<24;i++)g.tick()
    assert.equal(b.beam,null)
    assert.equal(g.p.hp,50-damage)
  }
})

test('breaking relays calls one flanking Weaver earlier in the final phase',()=>{
  for(const phase of [0,1,2]){
    const g=encounter(phase),b=g.boss
    for(let i=0;i<100;i++)g.tick()
    for(const [index,relay] of b.locks.entries()){
      g.bossHit({...relay,power:5})
      assert.equal(g.enemies.length,Number(phase+index>=2))
    }
    if(phase){
      const [hunter]=g.enemies
      assert.ok(hunter.pursuing && (g.p.x-hunter.x)*b.side>0)
    }
    g.bossHit({...b,power:28})
    assert.equal(g.enemies.length,0)
    assert.equal(g.orbs.length,0)
    assert.equal(b.beam,null)
    assert.equal(b.aim,null)
  }
})

test('the standard gun opens a path through debris but cannot clear the aimed shot behind it',()=>{
  for(const fire of [true,false]){
    const g=encounter(2)
    for(const relay of g.boss.locks)g.bossHit({...relay,power:5})
    g.bossHit({...g.boss,power:28})
    g.p.x=690;g.p.y=367
    for(let i=0;i<60;i++)g.tick({fire})
    assert.equal(g.orbs.filter(o=>o.debris).length,8)
    for(let i=0;i<120;i++)g.tick({fire})
    assert.equal(g.p.hp,fire?50:38)
    for(let i=0;i<30;i++)g.tick({fire})
    assert.equal(g.p.hp,fire?38:26)
  }
})
