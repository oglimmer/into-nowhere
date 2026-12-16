import {test} from 'node:test'
import assert from 'node:assert/strict'
import {Game, goods, route, crashFrames, rebuildFrames, shieldFrames, blasts} from '../public/game.js'

test('horizontal movement turns the ship before firing, ignoring small corrections and vertical travel',()=>{
  const g=new Game()
  g.p.x=640
  for(let i=0;i<5;i++){
    g.tick({x:-1})
    g.tick({x:1})
  }
  g.tick({x:-1})
  g.tick({y:1})
  assert.equal(g.p.face,1)
  g.tick({x:-1,fire:true})
  assert.equal(g.p.face,-1)
  assert.ok(g.shots[0].vx<0)
  for(let i=0;i<10;i++)g.tick({y:-1})
  assert.equal(g.p.face,-1)
  for(let i=0;i<3;i++)g.tick({x:1,y:1})
  assert.equal(g.p.face,1)
  assert.ok(g.shots[0].vx<0)
})

test('standard shots travel one quarter of the screen width from the muzzle in every direction',()=>{
  for(const face of [-1,1]){
    for(const range of [false,true]){
      const g=new Game()
      g.p.face=face
      g.p.x=face===1?500:780
      g.mods={rear:true,up:true,down:true,range}
      g.player({fire:true})
      const shots=g.shots.map(q=>({q,x:q.x,y:q.y}))
      assert.equal(shots.length,4)
      for(let i=0;i<45;i++)g.projectiles()
      assert.equal(g.shots.length,0)
      for(const {q,x,y} of shots){
        const distance=Math.hypot(q.x-x,q.y-y)
        const expected=range && q.vx*face>0?640:320
        assert.ok(Math.abs(distance-expected)<1e-8)
      }
    }
  }
})

test('Rapid fire doubles the cadence of all guns and survives a checkpoint retry',()=>{
  const g=new Game()
  Object.assign(g.mods,{rear:true,up:true,down:true})
  const volleys=()=>{
    const frames=[]
    for(let i=0;i<64;i++){
      g.player({fire:true})
      if(g.shots.length){
        assert.equal(g.shots.length,4)
        frames.push(i)
        g.shots=[]
      }
    }
    return frames
  }
  assert.deepEqual(volleys(),[0,16,32,48])
  g.state='shop'
  g.coins=14
  assert.ok(g.buy(goods.findIndex(([id])=>id==='rapid')))
  assert.equal(g.coins,0)
  g.depart()
  g.retry()
  assert.deepEqual(volleys(),[0,8,16,24,32,40,48,56])
})

test('50 hull points fill the meter and coin repairs restore 8% without overfilling',()=>{
  const g=new Game()
  assert.equal(g.p.hp,50)
  assert.equal(g.integrity,100)
  g.damage(7)
  assert.equal(g.integrity,86)
  for(let i=0;i<10;i++)g.collect()
  assert.equal(g.p.hp,47)
  assert.equal(g.integrity,94)
  for(let i=0;i<10;i++)g.collect()
  assert.equal(g.p.hp,50)
  assert.equal(g.integrity,100)
})

test('manual turn and all ten store items remain functional',()=>{
  const g=new Game()
  g.tick({x:-1,fire:true})
  assert.ok(g.p.x<248 && g.shots[0].vx>0)
  g.tick({turn:true})
  assert.equal(g.p.face,-1)
  g.state='shop'
  g.p.hp=21
  assert.equal(g.buy(0),false)
  g.coins=goods.reduce((sum,item)=>sum+item[3],0)
  for(const [i] of goods.entries()){
    assert.equal(g.buy(i),true)
    assert.equal(g.buy(i),false)
  }
  assert.equal(g.p.hp,50)
  assert.equal(g.coins,0)
  g.depart()
  const x=g.p.x
  g.tick({x:1,bomb:true})
  assert.ok(g.p.x-x>7)
  assert.equal(g.shots.filter(q=>q.bomb).length,1)
  for(let i=0;i<10;i++)g.tick({fire:true,bomb:true})
  assert.equal(g.shots.filter(q=>q.bomb).length,1)
  assert.ok(g.shots.some(q=>q.power===2 && q.vx<0 && q.life>.5))
  assert.ok(g.shots.some(q=>q.vy<0))
  assert.ok(g.shots.some(q=>q.vy>0&&!q.bomb))
  assert.ok(g.shots.some(q=>q.vx>0&&q.life<.36))
})

test('both ends of the corridor are safe and both remaining walls deal damage',()=>{
  for(const stage of [0,1,2,3,4,5]){
    const vertical=stage===1||stage===3
    for(const direction of [-1,1]){
      for(const horizontalMove of [true,false]){
        const g=new Game()
        g.stage=stage
        const axis=horizontalMove?'x':'y'
        const open=horizontalMove!==vertical
        const min=horizontalMove?29:15
        const max=horizontalMove?1251:705
        g.p[axis]=direction<0?min:max
        g.player({[axis]:direction})
        assert.equal(g.p.hp,open?50:44)
        if(open)assert.equal(g.p[axis],direction<0?min:max)
      }
    }
  }
})

test('all four bends ease through a diagonal with continuous wall and camera motion',()=>{
  for(let stage=1;stage<=4;stage++){
    const g=new Game()
    const boundary=route[stage][0]*60
    g.stage=stage-1
    g.frame=boundary-120
    let previous=g.velocity,limits=g.limits
    for(let i=0;i<240;i++){
      const {offsetX,offsetY}=g
      g.tick()
      const {x,y}=g.velocity
      assert.ok(Math.hypot(x-previous.x,y-previous.y)<2.1)
      assert.ok(Math.hypot(x,y)>=112)
      assert.ok(Math.abs(g.offsetX-offsetX-x/60)<1e-8)
      assert.ok(Math.abs(g.offsetY-offsetY-y/60)<1e-8)
      for(const edge of ['l','r','t','b'])assert.ok(Math.abs(g.limits[edge]-limits[edge])<1.2)
      if(g.frame===boundary){
        assert.ok(Math.abs(x-Math.abs(y))<1e-8)
        assert.equal(Math.sign(y),route[stage][3]||route[stage-1][3])
      }
      previous=g.velocity
      limits=g.limits
    }
    assert.equal(g.bend,null)
    assert.equal(g.stage,stage)
  }
})

test('moving walls guide a stationary ship without damage, forced turns or jumps',()=>{
  for(let stage=1;stage<=4;stage++){
    for(const side of [-1,1]){
      const g=new Game()
      g.stage=stage-1
      g.frame=(route[stage][0]-2)*60
      if(g.path[3])g.p.y=side<0?15:705
      else g.p.x=side<0?29:1251
      for(let i=0;i<240;i++){
        const {x,y}=g.p
        g.tick()
        assert.ok(Math.hypot(g.p.x-x,g.p.y-y)<1.2)
        assert.equal(g.p.face,1)
        assert.equal(g.p.hp,50)
      }
    }
  }
})

test('steering, shots, enemies and pickups continue across the sector boundary',()=>{
  const g=new Game()
  g.frame=86*60
  g.waves()
  const drone=g.enemies[0]
  drone.x=540
  g.frame=90*60-1
  g.p.x=100
  g.p.y=110
  g.player({fire:true})
  const shot=g.shots[0],startX=shot.x
  g.drops.push({x:720,y:500,age:0})
  g.tick({x:1,y:1})
  assert.ok(g.p.x>100 && g.p.x<106 && g.p.y>110 && g.p.y<116)
  assert.ok(g.shots.includes(shot) && shot.x>startX)
  assert.ok(g.enemies.includes(drone) && drone.age>0)
  assert.ok(g.drops[0].x<720 && g.drops[0].y>500)
})

test('ordinary damage never blocks concurrent or consecutive hits',()=>{
  const g=new Game()
  assert.equal(g.p.shield,0)
  g.p.y=76
  g.tick({y:-1})
  assert.equal(g.p.hp,44)
  const shot={x:g.p.x,y:g.p.y,vx:0,vy:0}
  g.orbs=[{...shot},{...shot}]
  g.tick()
  assert.equal(g.p.hp,20)
  g.orbs=[shot]
  g.tick()
  assert.equal(g.p.hp,8)
  assert.equal(g.p.shield,0)
})

test('contact drains integrity until separation and re-entry damages immediately',()=>{
  const g=new Game()
  const enemy={type:'turret',hp:4,r:29,age:0,x:g.p.x+30,y:g.p.y}
  g.enemies=[enemy]
  g.tick()
  assert.equal(g.p.hp,43)
  for(let i=0;i<30;i++)g.tick()
  assert.equal(g.p.hp,33)
  for(let i=0;i<10;i++)g.tick({y:1})
  const separated=g.p.hp
  for(let i=0;i<6;i++)g.tick()
  assert.equal(g.p.hp,separated)
  enemy.x=g.p.x
  enemy.y=g.p.y
  g.tick()
  assert.equal(g.p.hp,separated-7)
})

test('only respawns grant protection and the third crash ends the run',()=>{
  const g=new Game()
  g.mods.rear=true
  g.coins=12
  assert.equal(g.lives,3)
  for(const lives of [2,1,0]){
    const time=g.time
    g.damage(100)
    g.damage(100)
    assert.equal(g.lives,lives)
    assert.equal(g.p.hp,0)
    assert.equal(g.crash.age,0)
    for(let i=0;i<crashFrames;i++)g.tick({fire:true})
    assert.equal(g.shots.length,0)
    assert.equal(g.time,time)
    if(!lives)break
    assert.ok(g.crash.target)
    for(let i=0;i<rebuildFrames;i++)g.tick()
    assert.equal(g.crash,null)
    assert.equal(g.time,time)
    assert.equal(g.p.hp,50)
    assert.equal(g.p.shield,180)
    assert.equal(g.mods.rear,true)
    assert.equal(g.coins,12)
    for(let i=0;i<shieldFrames;i++){
      g.damage(12)
      g.tick()
    }
    assert.equal(g.p.hp,50)
    assert.equal(g.p.shield,0)
    g.damage(12)
    assert.equal(g.p.hp,38)
  }
  assert.equal(g.state,'lost')
  assert.equal(g.reason,'Game over')
  g.retry()
  assert.equal(g.lives,3)
  assert.equal(g.crash,null)
  assert.equal(g.p.shield,0)
})

test('respawn avoids the crash hazard and preserves Warden progress',()=>{
  const g=new Game()
  g.frame=420*60-1
  g.tick()
  assert.equal(g.p.shield,0)
  g.boss.locks[0].hp=0
  Object.assign(g.p,{x:g.boss.x,y:g.boss.y,hp:7})
  g.tick()
  assert.equal(g.lives,2)
  for(let i=0;i<crashFrames+rebuildFrames;i++)g.tick()
  assert.ok(Math.hypot(g.p.x-g.boss.x,g.p.y-g.boss.y)>153)
  assert.equal(g.boss.locks[0].hp,0)
  assert.equal(g.p.shield,shieldFrames)
})

test('one coin per enemy and no duplicate rewards on checkpoint retry',()=>{
  const g=new Game()
  const enemy={x:400,y:360,hp:1,type:'drone'}
  g.hurtEnemy(enemy,2);g.hurtEnemy(enemy,1)
  assert.equal(g.drops.length,1)
  for(let i=0;i<200;i++)g.tick()
  assert.equal(g.coins,1)
  g.state='shop'
  g.coins=50
  g.buy(3)
  g.depart()
  assert.equal(g.p.shield,0)
  const coins=g.coins
  g.collect()
  g.lives=1
  g.damage(100)
  for(let i=0;i<crashFrames;i++)g.tick()
  assert.equal(g.state,'lost')
  g.retry()
  assert.equal(g.p.hp,50)
  assert.equal(g.coins,coins)
  assert.equal(g.mods.power,true)
  assert.equal(g.kills,1)
})

test('distant coins scroll away without homing or being awarded at transitions',()=>{
  const g=new Game()
  g.drops.push({x:720,y:500,age:0})
  for(let i=0;i<180;i++)g.tick()
  assert.ok(Math.abs(g.drops[0].x-384)<.001)
  assert.equal(g.drops[0].y,500)
  g.frame=90*60-1
  g.tick()
  assert.equal(g.coins,0)
  assert.equal(g.drops.length,1)
  for(let i=0;i<150;i++)g.tick()
  assert.equal(g.drops.length,0)
  assert.equal(g.coins,0)
})

test('the magnet extends a tiny pull just beyond contact to a limited local radius',()=>{
  const g=new Game()
  const coin=dy=>({x:g.p.x,y:g.p.y+dy,age:0})
  g.drops=[coin(27),coin(28),coin(72),coin(73)]
  g.moveCoins(0,0)
  assert.ok(g.drops[0].y<g.p.y+27)
  assert.equal(g.drops[1].y,g.p.y+28)
  g.coins=10
  g.state='shop'
  assert.equal(g.buy(goods.findIndex(([id])=>id==='magnet')),true)
  assert.equal(g.coins,0)
  g.depart()
  for(let i=0;i<30;i++)g.moveCoins(0,0)
  assert.equal(g.coins,3)
  assert.equal(g.drops.length,1)
  assert.equal(g.drops[0].y,g.p.y+73)
})

test('a dock can scroll past an idle ship without opening',()=>{
  const g=new Game()
  g.frame=90*60-1
  g.p.x=870
  for(let i=0;i<480;i++){
    g.tick()
    assert.equal(g.state,'play')
  }
  assert.equal(g.shop,0)
  assert.equal(g.dock,null)
})

test('flying into a dock opens it once, including after checkpoint retry',()=>{
  const g=new Game()
  g.frame=90*60-1
  g.tick()
  assert.equal(g.state,'play')
  for(let i=0;i<240 && g.state==='play';i++)g.tick(pilot(g))
  assert.equal(g.state,'shop')
  assert.equal(g.shop,1)
  g.depart()
  assert.equal(g.dock.closed,true)
  for(let i=0;i<12;i++)g.tick({y:1})
  assert.equal(g.state,'play')
  g.retry()
  assert.equal(g.dock.closed,true)
  g.p.x=g.dock.x;g.p.y=g.dock.y
  g.tick({x:1})
  assert.equal(g.state,'play')
})

test('Warden shield absorbs shots and a missed deadline loses the run',()=>{
  const g=new Game()
  g.frame=420*60-1
  g.tick()
  const b=g.boss
  g.bossHit({x:b.x,y:b.y,power:3})
  assert.equal(b.life,28)
  for(const relay of b.locks)g.bossHit({...relay,power:5})
  g.bossHit({x:b.x,y:b.y,power:3})
  assert.equal(b.life,25)
  g.frame=480*60-1
  g.tick()
  assert.equal(g.state,'lost')
  assert.equal(g.reason,'Reactor overload')
  g.retry()
  assert.equal(g.time,420)
  assert.equal(g.boss.life,28)
})

// Fly the level without using the manual turn shortcut.
function pilot(g){
  const c={fire:true,bomb:true}
  const b=g.boss,p=g.p
  const e=b?b.locks.find(l=>l.hp>0)??b:g.enemies.filter(e=>e.x>p.x).sort((a,b)=>a.x-b.x)[0]
  const move=d=>Math.abs(d)>6?Math.sign(d):0
  const dock=g.dock
  if(dock && !dock.closed)return {x:move(dock.x-p.x),y:move(dock.y-p.y)}
  if(b && !b.life){
    // Shoot through the amber shards and dodge the red shots between waves.
    const threat=g.orbs.find(o=>!o.debris && Math.abs(o.x-p.x)<125 && Math.abs(o.y-p.y)<35)
    if(threat)c.y=threat.y<360?1:-1
    if(p.face!==b.side)c.x=b.side
    return c
  }
  if(!b){
    // Aim for nearby targets and coins, then steer around approaching hazards.
    const vertical=g.path[3], [block,other]=g.blocks
    const coin=g.drops.find(d=>Math.hypot(d.x-p.x,d.y-p.y)<165)
    let tx=coin?.x??570,ty=coin?.y??e?.y??360
    if(block && Math.abs(vertical?block.y-p.y:block.x-p.x)<225){
      if(vertical)tx=(block.w+other.x)/2
      else ty=(block.h+other.y)/2
    }
    const hazards=g.orbs.map(o=>({...o,w:40,h:30}))
    for(const enemy of g.enemies){
      let vx=-g.velocity.x,vy=-g.velocity.y,size=enemy.r+32
      if(enemy.fuse){
        vx=vy=0
        size=blasts[enemy.type].radius+10
      }else if(enemy.pursuing){
        size=blasts.weaver.radius+10
      }else if(enemy.lock){
        size=blasts.needle.trigger+10
        vx=480*Math.cos(enemy.lock.angle)
        vy=480*Math.sin(enemy.lock.angle)
      }else if(enemy.velocity){
        vx=vertical?0:-enemy.velocity
        vy=-vertical*enemy.velocity*.78
      }
      hazards.push({x:enemy.x,y:enemy.y,vx,vy,w:size,h:size})
    }
    for(const r of [...g.blocks,...g.links]){
      hazards.push({x:r.x+r.w/2,y:r.y+r.h/2,vx:-g.velocity.x,vy:-g.velocity.y,w:r.w/2+45,h:r.h/2+35})
    }
    // Compare the nine stick directions over the next third of a second.
    let best=Infinity
    for(const x of [-1,0,1])for(const y of [-1,0,1]){
      const speed=(g.mods.speed?460:350)/Math.max(1,Math.hypot(x,y))
      let cost=Math.abs(p.x+30*x-tx)+Math.abs(p.y+30*y-ty)
      for(const dt of [.1,.2,.3]){
        const px=p.x+speed*x*dt,py=p.y+speed*y*dt
        if(px<105||px>1175||py<110||py>620)cost+=1000
        for(const h of hazards){
          const gap=Math.max(Math.abs(px-h.x-dt*h.vx)-h.w,Math.abs(py-h.y-dt*h.vy)-h.h)
          if(gap<12)cost+=(12-gap)*8
        }
      }
      if(cost<best){best=cost;c.x=x;c.y=y}
    }
    return c
  }
  // Keep the eye in range without turning away each time it advances.
  let tx=640+b.side*55,ty=e.y
  const beam=b.beam
  if(beam && beam.fireAt-g.frame<33){
    if(Math.abs(tx-beam.x)<65)tx=beam.x-b.side*78
    if(beam.cross && Math.abs(ty-beam.y)<55)ty=beam.y+(beam.y<360?68:-68)
  }
  c.x=move(tx-p.x)
  if(!c.x && p.face!==b.side && !beam)c.x=b.side
  c.y=move(ty-p.y)
  const danger=g.orbs.find(o=>Math.abs(o.x-p.x)<110&&Math.abs(o.y-p.y)<38)
  if(danger)c.y=p.y<140?1:p.y>588?-1:(p.y>=danger.y?1:-1)
  return c
}

test('beat the Warden with movement turns and the standard gun alone',()=>{
  const g=new Game()
  g.frame=420*60-1
  g.tick()
  while(g.state==='play')g.tick(pilot(g))
  assert.equal(g.state,'won')
})

test('complete all 28,800 frames including three shops and three boss phases',ctx=>{
  let seed=2345
  ctx.mock.method(Math,'random',()=>((seed=seed*16807%2147483647)/2147483647))
  const g=new Game(),directions=new Set(),docks=[],phases=new Set()
  for(let i=0;i<480*60;i++){
    assert.equal(g.state,'play','pilot stopped at '+g.time)
    if(g.crash){
      for(let j=0;j<crashFrames+rebuildFrames;j++)g.tick()
      assert.equal(g.state,'play','no lives left at '+g.time)
      assert.equal(g.crash,null)
    }
    g.tick(pilot(g))
    const {l,r,t,b}=g.limits
    const vertical=g.path[3]!==0
    if(!g.bend){
      assert.equal(l===0 && r===1280,!vertical)
      assert.equal(t===0 && b===720,vertical)
    }else{
      assert.equal(g.gates.length,0)
      assert.ok(!g.enemies.some(e=>e.type==='turret'))
    }
    directions.add(g.stage+' '+(vertical?(g.path[3]<0?'up':'down'):'right'))
    if(g.boss)phases.add(g.boss.phase)
    if(g.state==='shop'){
      const time=g.time
      docks.push(g.shop)
      g.tick({fire:true})
      assert.equal(g.time,time)
      for(const i of [0,9,8,7,3,2,4,5,1,6])g.buy(i)
      g.depart()
    }
  }
  assert.deepEqual([...directions],['0 right','1 up','2 right','3 down','4 right','5 right'])
  assert.deepEqual(docks,[1,2,3])
  assert.ok(g.mods.magnet)
  assert.deepEqual([...phases],[0,1,2])
  assert.equal(g.state,'won')
  assert.equal(g.time,480)
  assert.ok(g.collected>0 && g.collected<g.kills)
})
