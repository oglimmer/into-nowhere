// Fixed 60 Hz simulation. All coordinates are in the 1280 × 720 playfield.
export const route = [
  [0, 'Outer hull', 1, 0, '→'],
  [90, 'Riser', 0, -1, '↑'],
  [174, 'Foundry', 1, 0, '→'],
  [264, 'The descent', 0, 1, '↓'],
  [348, 'Inner sanctum', 1, 0, '→'],
  [420, 'The Warden', 1, 0, '→']
]
export const shops = [90,216,348]
export const goods = [
  ['repair','Hull repair','Restore full integrity',6,'plus'],
  ['speed','Afterburner','Move 30% faster',14,'speed'],
  ['rear','Rear gun','Fire in both directions',22,'flip'],
  ['power','Heavy rounds','Double forward damage',30,'fire'],
  ['up','Dorsal gun','Add upward fire',14,'up'],
  ['down','Ventral gun','Add downward fire',14,'down'],
  ['bomb','Bomb bay','Drop explosive charges',18,'bomb'],
  ['range','Long shot','Double forward range',14,'range'],
  ['magnet','Coin magnet','Pull in nearby coins',10,'magnet'],
  ['rapid','Rapid fire','Double gun fire rate',14,'rapid']
]
const maxHull=50
const baseFireFrames=16
export const fuseFrames=27
export const blasts={
  weaver:{trigger:72,radius:105,damage:15},
  needle:{trigger:88,radius:125,damage:20}
}
const checkpoints = [45,90,132,174,216,264,306,348,384,420]
const clamp=(x,min,max)=>Math.max(min,Math.min(x,max))
const dist=(a,b)=>Math.hypot(a.x-b.x,a.y-b.y)
const intersects=(p,r,w,h)=>p.x+w>r.x && p.x-w<r.x+r.w && p.y+h>r.y && p.y-h<r.y+r.h
const hit=(a,b,w,h)=>Math.abs(a.x-b.x)<w && Math.abs(a.y-b.y)<h
const step=1/60
const turnDistance=10
const shotRange=1280/4
export const crashFrames=54, rebuildFrames=48, shieldFrames=180
const bendDuration=3.2
const cruiseSpeed=stage=>112+stage*11
const smooth=t=>{
  const u=clamp(t,0,1)
  return u*u*(3-2*u)
}

export class Game {
  constructor(sound=()=>{}) {
    this.sound=sound
    this.frame=this.score=this.kills=this.coins=this.collected=0
    this.stage=this.offsetX=this.offsetY=0
    this.lives=3
    this.crash=null
    this.p={x:248,y:360,face:1,hp:maxHull,shield:0,fire:0,bomb:0,turn:0,reverseDistance:0,bank:0}
    this.mods={}
    this.shop=0
    this.dockOrigin=null
    this.drops=[]
    this.state='play'
    this.flash=this.shake=this.repairUntil=0
    this.resetField()
    this.save()
    this.message('01  /  Outer hull   →')
  }
  get time(){return this.frame/60}
  get integrity(){return Math.round(100*this.p.hp/maxHull)}
  get path(){return route[this.stage]}
  get speed(){return this.stage===5?(this.boss?.gone?240:0):cruiseSpeed(this.stage)}
  // Center the arc on the sector boundary. The mission clock also drives it on retries.
  get bend(){
    const to=this.stage>0 && this.time<this.path[0]+bendDuration/2 ? this.stage : this.stage+1
    if(to>=route.length || route[to][3]===route[to-1][3])return null
    const u=.5+(this.time-route[to][0])/bendDuration
    if(u<=0 || u>=1)return null
    return {from:to-1,to,u,blend:smooth(u)}
  }
  get velocity(){
    const bend=this.bend
    if(!bend)return {x:this.path[2]*this.speed,y:this.path[3]*this.speed}
    const {from,to,blend}=bend
    // Interpolate the heading, preserving forward speed through the diagonal.
    const a=blend*Math.PI/2
    const speed=cruiseSpeed(from)*(1-blend)+cruiseSpeed(to)*blend
    const start=speed*Math.cos(a),end=speed*Math.sin(a)
    return {x:start*route[from][2]+end*route[to][2],y:start*route[from][3]+end*route[to][3]}
  }
  // The dock travels with the corridor. Its position also follows the checkpoint clock.
  get dock(){
    const index=shops.findIndex(at=>this.time>=at && this.time<at+12)
    if(index<0 || !this.dockOrigin)return null
    const x=(index===0?870:1360)-(this.offsetX-this.dockOrigin.x)
    const y=(index===0?-80:index===1?465:245)-(this.offsetY-this.dockOrigin.y)
    if(x<-120||y>850)return null
    return {x,y,id:index+1,r:57,closed:this.shop===index+1}
  }
  get limits(){
    const bend=this.bend
    if(!bend)return this.path[3] ? {l:41,r:1239,t:0,b:720} : {l:0,r:1280,t:61,b:674}
    // Open the exit first, round the outside corner, then close the trailing wall.
    const {u,from,to}=bend
    const exit=1-smooth(u/.42),outer=smooth((u-.12)/.42)
    const back=1-smooth((u-.46)/.42),inner=smooth((u-.58)/.42)
    const enteringShaft=route[to][3]!==0
    const up=(route[from][3]||route[to][3])<0
    const upper=enteringShaft?exit:outer,lower=enteringShaft?back:inner
    return {
      l:41*(enteringShaft?inner:back),r:1280-41*(enteringShaft?outer:exit),
      t:61*(up?upper:lower),b:720-46*(up?lower:upper)
    }
  }
  message(text,duration=2.4){
    this.notice=text
    this.noticeStart=this.time
    this.until=this.time+duration
  }
  resetField(){
    this.p.reverseDistance=0
    this.enemies=[]; this.shots=[]; this.orbs=[]
    this.blocks=[]; this.gates=[]; this.links=[]; this.fx=[]
    this.scheduleWaves()
  }
  scheduleWaves(){
    this.wave=this.gateCount=0
    this.nextWave=this.time+(this.dock?4:.35)
    this.nextGate=this.time+8
    this.nextTurret=this.time+(this.dock?6:3.4)
  }
  save(){
    const {frame,score,kills,coins,collected,stage,offsetX,offsetY,mods,shop,dockOrigin}=this
    this.checkpoint={frame,score,kills,coins,collected,stage,offsetX,offsetY,shop,dockOrigin,mods:{...mods}}
  }
  retry(){
    const saved=this.checkpoint
    Object.assign(this,new Game(this.sound),saved,{checkpoint:saved,mods:{...saved.mods},boss:null})
    this.resetField()
    if(this.stage===5) this.startPhase(0)
    else this.message('Checkpoint  /  '+this.path[1]+'  '+this.path[4])
  }
  canBuy([id,,,price]){
    return this.state==='shop' && this.coins>=price && (id==='repair'?this.p.hp<maxHull:!this.mods[id])
  }
  buy(index){
    const item=goods[index]
    if(!item||!this.canBuy(item)) return false
    this.coins-=item[3]
    if(item[0]==='repair') this.p.hp=maxHull
    else this.mods[item[0]]=true
    if(item[0]==='rapid')this.p.fire=Math.ceil(this.p.fire/2)
    this.sound('buy')
    return true
  }
  depart(){
    if(this.state!=='shop') return
    this.state='play'
    this.save()
    this.message(this.path[1]+'  '+this.path[4])
  }
  // Each hazard tracks its own contact. Other collisions and shots still hit immediately.
  contact(source,impact){
    if(this.p.shield || this.crash)return
    const ongoing=source.lastContact===this.frame-1
    source.lastContact=this.frame
    if(!ongoing){
      source.contactStart=this.frame
      this.damage(impact)
    }else if((this.frame-source.contactStart)%3===0){
      this.damage(1)
    }
  }
  damage(amount){
    if(this.p.shield || this.crash || this.state!=='play')return
    const p=this.p
    p.hp=Math.max(0,p.hp-amount)
    if(!p.hp){
      this.lives--
      this.crash={age:0,x:p.x,y:p.y,face:p.face}
      this.flash=.25;this.shake=.42
      this.burst(p,'#ff712c',58)
      this.burst(p,'#fff6b8',32)
      this.sound('crash')
    }else if(amount>1 || this.flash===0){
      this.shake=amount>1?.16:.06
      this.flash=amount>1?.13:.08
      this.burst(p,'#ff9944',amount>1?12:4)
      this.sound('hit')
    }
  }
  respawnPoint(){
    // Choose the closest clear patch of the current room, including during a boss phase.
    const b=this.boss
    let best={x:640,y:360},cost=Infinity
    for(let x=160;x<=1120;x+=80){
      for(let y=150;y<=570;y+=70){
        const point={x,y}
        if(this.blocks.some(rect=>intersects(point,rect,70,50)))continue
        if(this.links.some(link=>intersects(point,link,70,50)))continue
        if(b?.life && (dist(point,b)<215 || b.locks.some(n=>n.hp>0 && dist(n,point)<90)))continue
        if(b?.beam && (Math.abs(x-b.beam.x)<70 || b.beam.cross && Math.abs(y-b.beam.y)<55))continue
        const danger=this.enemies.some(e=>dist(point,e)<e.r+90) || this.orbs.some(o=>dist(point,o)<70)
        const score=dist(this.p,point)+(danger?1500:0)
        if(score<cost){best=point;cost=score}
      }
    }
    return best
  }
  recover(){
    const crash=this.crash
    crash.age++
    if(crash.age===crashFrames){
      if(!this.lives){
        this.lose('Game over')
        return
      }
      crash.target=this.respawnPoint()
      this.sound('respawn')
    }
    if(crash.age===crashFrames+rebuildFrames){
      Object.assign(this.p,crash.target,{hp:maxHull,shield:shieldFrames,fire:0,bomb:0,bank:0,turn:0,reverseDistance:0})
      this.burst(this.p,'#97faff',20)
      this.crash=null
    }
  }
  lose(reason){
    this.state='lost'
    this.reason=reason
    this.sound('lost')
  }
  burst(p,color,n){
    for(let i=0;i<n;i++){
      const angle=Math.random()*6.28, speed=30+Math.random()*240
      this.fx.push({x:p.x,y:p.y,vx:Math.cos(angle)*speed,vy:Math.sin(angle)*speed,life:.2+Math.random()*.42,color})
    }
  }
  drop(p,points){
    this.kills++; this.score+=points
    this.drops.push({x:p.x,y:p.y,age:0})
    this.burst(p,'#ff852c',22)
    this.burst(p,'#fff5b4',10)
    this.sound('explosion')
  }
  collect(){
    this.coins++; this.collected++; this.score+=25; this.sound('coin')
    if(this.collected%10===0 && this.p.hp>0 && this.p.hp<maxHull){
      this.p.hp=Math.min(maxHull,this.p.hp+maxHull*.08)
      this.burst(this.p,'#51ffc7',14)
      this.repairUntil=this.time+.8
    }
  }
  moveCoins(dx,dy){
    const magnet=this.mods.magnet
    const reach=magnet?50:5
    this.drops=this.drops.filter(c=>{
      c.age+=step
      c.x-=dx;c.y-=dy
      // Measure from the coin to the ship's hull along its horizontal center line.
      const x=clamp(c.x,this.p.x-20,this.p.x+20)-c.x
      const y=this.p.y-c.y
      const distance=Math.hypot(x,y)
      const gap=distance-22
      if(gap<=reach){
        const pull=(magnet?230:65)*step
        if(gap<=pull){this.collect();return false}
        c.x+=pull*x/distance
        c.y+=pull*y/distance
      }
      return c.x>=-12 && c.x<=1292 && c.y>=-12 && c.y<=732
    })
  }
  tick(input={}){
    if(this.state!=='play') return
    this.flash=Math.max(0,this.flash-step); this.shake=Math.max(0,this.shake-step)
    this.fx=this.fx.filter(f=>{f.x+=f.vx*step;f.y+=f.vy*step;return (f.life-=step)>0})
    // Freeze mission time and combat while the ship is out of the player's control.
    if(this.crash){this.recover();return}
    this.frame++
    const t=this.time
    if(t===480){
      if(this.boss?.gone){
        this.state='won'; this.score+=this.integrity*50; this.sound('won')
      } else this.lose('Reactor overload')
      return
    }
    const change=route.findIndex(r=>r[0]===t)
    if(change>0 || shops.includes(t)){
      if(change>0) this.stage=change
      if(shops.includes(t))this.dockOrigin={x:this.offsetX,y:this.offsetY}
      if(this.bend)this.scheduleWaves()
      else this.resetField()
      if(change===5) this.startPhase(0)
      else if(this.dock)this.message('Fly into the shop   /   One visit',3)
      else this.message(this.path[1]+'   '+this.path[4])
    }
    if(checkpoints.includes(t)) this.save()
    const turn=route[this.stage+1]
    if(shops.includes(t+4)) this.message('Shop ahead   '+(turn?.[0]===t+4?turn[4]:'→'),3.7)
    else if(turn && t===turn[0]-4) this.message(turn[0]===420?'Warning  /  Warden online':'Course change   '+turn[4],3.7)
    const velocity=this.velocity
    const dx=velocity.x*step,dy=velocity.y*step
    this.offsetX+=dx; this.offsetY+=dy
    const moved=this.player(input)
    if(this.crash)return
    this.moveCoins(dx,dy)
    const dock=this.dock
    if(dock && !dock.closed && this.state==='play' && moved && dist(this.p,dock)<=dock.r){
      this.shop=dock.id
      this.state='shop'
      this.sound('buy')
      return
    }
    if(this.boss) this.warden()
    else this.waves()
    this.barriers(dx,dy)
    this.foes(dx,dy)
    this.projectiles()
    if(this.p.shield>0)this.p.shield--
  }
  player({x=0,y=0,turn,fire,bomb}){
    const p=this.p,m=this.mods
    if(p.fire>0)p.fire--
    p.bomb-=step; p.turn=Math.max(0,p.turn-step)
    const {l,r,t,b}=this.limits
    // Moving plating gently guides the ship inward without counting as player input.
    p.x=clamp(p.x,l+29,r-29);p.y=clamp(p.y,t+15,b-15)
    const oldX=p.x,oldY=p.y
    p.bank+=(y-p.bank)*.15
    const speed=(m.speed?460:350)*step/Math.max(1,Math.hypot(x,y))
    p.x+=x*speed;p.y+=y*speed
    const wallHit=(l>0 && p.x<l+29) || (r<1280 && p.x>r-29) || (t>0 && p.y<t+15) || (b<720 && p.y>b-15)
    p.x=clamp(p.x,l+29,r-29);p.y=clamp(p.y,t+15,b-15)
    if(wallHit)this.contact(p,6)
    if(this.crash)return false
    // Measure actual horizontal travel so small corrections and stick jitter cancel out.
    p.reverseDistance=Math.max(0,p.reverseDistance-(p.x-oldX)*p.face)
    if(turn || p.reverseDistance>=turnDistance){
      p.face*=-1
      p.reverseDistance=0
      p.turn=.2
      this.sound('turn')
    }
    if(fire && p.fire<=0){
      p.fire=m.rapid?baseFireFrames/2:baseFireFrames
      this.sound('shot')
      const shoot=(a,b,power=1,range=shotRange)=>this.shots.push({x:p.x+30*a,y:p.y+14*b,vx:890*a,vy:890*b,power,life:range/890})
      shoot(p.face,0,m.power?2:1,m.range?shotRange*2:shotRange)
      if(m.rear) shoot(-p.face,0)
      if(m.up) shoot(0,-1)
      if(m.down) shoot(0,1)
    }
    if(m.bomb && bomb && p.bomb<=0){
      p.bomb=1.45
      this.shots.push({x:p.x,y:p.y+12,vx:0,vy:390,bomb:true,power:5,life:1.85})
      this.sound('turn')
    }
    return p.x!==oldX || p.y!==oldY
  }
  waves(){
    const t=this.time,s=this.stage
    const end=Math.min(route[s+1][0],shops.find(v=>v>t)??480)
    const vertical=this.path[3]
    // Wall-mounted obstacles must clear the screen before their wall retracts.
    const cornerAhead=end===route[s+1][0] && vertical!==route[s+1][3]
    const clearance=cornerAhead?(vertical?820:1380)/this.speed+bendDuration/2:0
    if(t>=this.nextWave && end-t>3){
      const w=this.wave++, group=(w+s)%5
      const count=[3,2,3,2,4][group]+(s>=3&&group===2?1:0)
      for(let i=0;i<count;i++){
        const heavy=(group===3||s>=2&&group===1)&&i===0
        const needle=!heavy && i===0 && w%4===2 && end-t>6
        const backward=vertical && (w%2===1)
        const base=vertical?200+((w*253+140)%795):[360,230,488,315,375][group]+(w>4?Math.sin(w*4.5)*50:0)
        const lane=group===2?(i-1)*62:group===4?(i%2?78:-78):i*24
        const start=(heavy?64:40)+i*109
        this.enemies.push({
          type:heavy?'heavy':needle?'needle':'drone',hp:heavy?6:2,r:heavy?38:24,age:0,
          x:vertical?base+lane:1280+start,y:vertical?(vertical===1?720+start:-start):base+lane,
          flow:vertical,face:backward?1:-1,phase:i*.7+w,
          hunter:w>2&&i===0&&(group===1||group===4),
          velocity:heavy?120:185+s*12,delay:1.65+i*.72+(w%3)*.35,
          armed:!needle && (heavy || (w>0||s>0)&&i%2===0)
        })
      }
      this.nextWave=t+[5.3,4.2,5.6,4.1,5.5][group]-s*.32
    }
    if(t>=this.nextTurret && end-t>Math.max(6,clearance)){
      const side=(this.wave+s)%2?1:-1
      this.enemies.push({type:'turret',hp:4,r:29,age:0,armed:true,delay:1.7,side,flow:vertical,
        x:vertical?640+side*566:1320,y:vertical?(vertical===1?750:-35):side>0?642:94})
      this.nextTurret=t+10.2-s*.95
    }
    if(t>=this.nextGate && end-t>Math.max(vertical?6:10,clearance)){
      const kind=['steel','bridge','steel','split'][this.gateCount++%4]
      const gate={kind,at:vertical?(vertical>0?760:-40):1320,phase:this.wave,vertical,pincer:s>=2&&this.wave%2===0}
      if(kind!=='steel'){
        gate.nodes=[-1,1].map(side=>({type:'weaver',hp:3,r:28,age:0,side,flow:vertical}))
        this.enemies.push(...gate.nodes)
        if(!s && this.gateCount===2)this.message('Break the arc   /   The survivor hunts you',3.2)
        if(!s && this.gateCount===4)this.message('Each Weaver powers one arc',3)
      }
      this.gates.push(gate)
      this.nextGate=t+13-s*1.25
    }
  }
  weave(g){
    // Work across the corridor so the same formations fit all three headings.
    const shaft=g.vertical!==0
    const point=v=>shaft?{x:v,y:g.at}:{x:g.at,y:v}
    const center=(shaft?640:365)+Math.sin(this.time*1.15+g.phase)*(shaft?132:70)
    const split=g.kind==='split'
    const gap=shaft?200:split?134:104
    const link=(a,b,nodes,pylon)=>{
      this.links.push({a,b,nodes,pylon,gate:g,
        x:Math.min(a.x,b.x)-6,y:Math.min(a.y,b.y)-6,
        w:Math.abs(a.x-b.x)+12,h:Math.abs(a.y-b.y)+12})
    }
    for(const node of g.nodes){
      Object.assign(node,point(center+gap*node.side))
      if(split && node.hp>0){
        const wall=shaft?(node.side<0?41:1239):(node.side<0?61:674)
        link(node,point(wall),[node],true)
      }
    }
    if(!split && g.nodes.every(n=>n.hp>0))link(g.nodes[0],g.nodes[1],g.nodes,false)
  }
  barriers(dx,dy){
    this.blocks=[];this.links=[]
    this.gates=this.gates.filter(g=>{
      g.at-=g.vertical?dy:dx
      if(g.at < -60 || g.at>(g.vertical?780:1340)){
        if(g.nodes)this.enemies=this.enemies.filter(e=>!g.nodes.includes(e))
        return false
      }
      if(g.nodes){
        this.weave(g)
        return true
      }
      const shift=Math.sin(this.time*1.34+g.phase)*(g.pincer?.45:1)
      const pulse=g.pincer?Math.sin(this.time*2.7)*44:0
      const width=56
      if(g.vertical){
        const pos=640+shift*263
        const gap=180+pulse
        this.blocks.push({x:0,y:g.at-28,w:pos-gap,h:width},{x:pos+gap,y:g.at-28,w:1280-gap-pos,h:width})
      }else{
        const pos=359+shift*145,gap=125-this.stage*7+pulse
        this.blocks.push({x:g.at-28,y:0,w:width,h:pos-gap},{x:g.at-28,y:pos+gap,w:width,h:720-pos-gap})
      }
      if(this.blocks.slice(-2).some(block=>intersects(this.p,block,25,13)))this.contact(g,7)
      return true
    })
  }
  volley(e,speed,count,spread,target=this.p){
    const a=Math.atan2(target.y-e.y,target.x-e.x)
    for(let i=0;i<count;i++){
      const angle=a+(i-(count-1)/2)*spread
      this.orbs.push({x:e.x,y:e.y,vx:speed*Math.cos(angle),vy:speed*Math.sin(angle)})
    }
    this.sound('enemy')
  }
  needle(e){
    if(!e.lock){
      // Commit to one straight line. The pilot has a full second to leave it.
      const x=this.p.x-e.x,y=this.p.y-e.y
      const angle=Math.atan2(y,x)
      e.lock={x:this.p.x,y:this.p.y,angle,launch:this.frame+60}
      this.sound('lock')
      if(!this.stage && this.wave===3)this.message('Needle locked   /   Dodge wide to avoid the blast',2.2)
    }
    if(this.frame>=e.lock.launch){
      if(this.frame===e.lock.launch)this.sound('dash')
      e.x+=Math.cos(e.lock.angle)*480*step
      e.y+=Math.sin(e.lock.angle)*480*step
      if(dist(e,this.p)<=blasts.needle.trigger)this.arm(e)
    }
  }
  arm(e){
    e.fuse=fuseFrames
    this.sound('fuse')
  }
  detonate(e){
    const {damage,radius}=blasts[e.type]
    this.burst(e,'#f660ff',60)
    this.burst(e,'#fff6bc',24)
    this.sound('explosion')
    if(dist(e,this.p)<=radius)this.damage(damage)
  }
  pursue(e){
    const distance=dist(e,this.p)
    if(distance>blasts.weaver.trigger){
      const move=215*step/distance
      e.x+=(this.p.x-e.x)*move
      e.y+=(this.p.y-e.y)*move
    }else this.arm(e)
  }
  foes(dx,dy){
    this.enemies=this.enemies.filter(e=>{
      e.age+=step
      // Armed ships stay still and targetable until the warning circle fills.
      if(e.fuse){
        if(--e.fuse>0)return true
        this.detonate(e)
        return false
      }
      if(e.pursuing){
        this.pursue(e)
        return true
      }
      if(e.type==='needle' && e.age>=1){
        this.needle(e)
        if(e.fuse)return true
        if(e.x>1340 || e.y < -60 || e.y>780)return false
      }else if(e.type==='turret'){
        e.x-=dx;e.y-=dy
      }else if(e.type!=='weaver'){
        const steer=e.flow?this.p.x-e.x:this.p.y-e.y
        const sway=e.hunter && e.age>1 ? clamp(steer*1.7,-95,95)*step : Math.cos(e.phase+2.2*e.age)*83*step
        if(e.flow){e.y-=e.flow*e.velocity*step*.78;e.x+=sway}
        else {e.x-=e.velocity*step;e.y+=sway}
      }
      if(e.type!=='weaver' && (e.x<-60||e.flow===1&&e.y<-50||e.flow===-1&&e.y>780))return false
      if(e.armed && (e.delay-=step)<=0 && e.x<1250&&e.y>50&&e.y<675){
        if(dist(e,this.p)>135) this.volley(e,167+this.stage*10,e.type==='heavy'?3:1,.3)
        e.delay=e.type==='turret'?2.65:3.75
      }
      if(hit(e,this.p,e.r+20,e.r*.64+12)) this.contact(e,7)
      return true
    })
  }
  breakArc(emitter){
    const link=this.links.find(l=>l.nodes.includes(emitter))
    if(!link)return
    // Release the other ship from either formation, including its wall tether.
    const gate=link.gate
    this.gates=this.gates.filter(g=>g!==gate)
    this.links=this.links.filter(l=>l.gate!==gate)
    const survivor=gate.nodes.find(n=>n!==emitter && n.hp>0)
    if(survivor)survivor.pursuing=true
    this.orbs=this.orbs.filter(o=>{
      if(!intersects(o,link,80,80))return true
      this.burst(o,'#efc5ff',8)
      return false
    })
    const {a,b}=link
    for(let i=0;i<=12;i++){
      this.burst({x:a.x+(b.x-a.x)*i/12,y:a.y+(b.y-a.y)*i/12},'#da94ff',5)
    }
    this.sound('snap')
  }
  hurtEnemy(e,power){
    if(e.hp<=0)return
    e.hp-=power;e.blink=this.time+.08
    if(e.hp<=0){
      if(e.type==='weaver')this.breakArc(e)
      this.drop(e,e.type==='drone'?100:300)
    }
    else this.burst(e,'#ffd181',4)
  }
  projectiles(){
    const {b}=this.limits
    this.shots=this.shots.filter(q=>{
      const travelTime=Math.min(step,q.life)
      q.x+=q.vx*travelTime;q.y+=q.vy*travelTime;q.life-=travelTime
      const target=this.enemies.find(e=>e.hp>0 && hit(e,q,e.r+7,e.r*.68+5))
      const wall=this.blocks.some(r=>intersects(q,r,5,4)) ||
        this.links.some(link=>!link.nodes.includes(target) && intersects(q,link,5,4))
      const shard=this.boss?.life===0 && this.orbs.find(o=>o.debris && hit(o,q,25,27))
      if(q.bomb){
        if(target||wall||shard||(b<720 && q.y>=b-8)||q.life<=0||this.bossHit(q)){
          this.burst(q,'#ffc549',42)
          this.enemies.forEach(e=>{if(dist(q,e)<140)this.hurtEnemy(e,5)})
          this.orbs=this.orbs.filter(o=>dist(o,q)>140)
          this.sound('explosion')
          return false
        }
      }else{
        if(wall){this.burst(q,'#56eaff',3);return false}
        if(target){this.hurtEnemy(target,q.power);return false}
        if(shard){
          this.burst(shard,'#ffb041',12)
          this.orbs=this.orbs.filter(o=>o!==shard)
          this.sound('explosion')
          return false
        }
        if(this.bossHit(q))return false
      }
      return q.life>0&&q.x>0&&q.x<1280&&q.y>0&&q.y<720
    })
    this.enemies=this.enemies.filter(e=>e.hp>0)
    for(const link of this.links){
      if(intersects(this.p,link,25,13) && !link.nodes.some(n=>n.lastContact===this.frame))this.contact(link.gate,7)
    }
    this.orbs=this.orbs.filter(o=>{
      o.x+=o.vx*step;o.y+=o.vy*step
      if(o.debris?hit(o,this.p,36,25):hit(o,this.p,25,14)){this.damage(12);return false}
      return o.x>0&&o.x<1280&&o.y>5&&o.y<715&&!this.blocks.some(r=>intersects(o,r,5,5))
    })
  }
  startPhase(phase){
    const side=phase===1?-1:1
    this.p.x=640-side*260; this.p.y=360
    this.p.reverseDistance=0
    this.boss={phase,side,x:640+side*398,y:360,life:28,age:0,
      delay:60,volleys:0,vx:0,vy:0,lastX:this.p.x,lastY:this.p.y,nextBeam:this.frame+96,
      locks:[-1,1].map(n=>({x:640+side*235,y:360+n*145,hp:5,n}))}
    this.orbs=[]; this.shots=[]
    this.message(['The Warden   /   Destroy both relays','Face left   ←   Dodge columns sideways','Face right   →   Dodge diagonally'][phase],2.5)
    this.sound('alarm')
  }
  wardenFire(b){
    // Sample actual travel over several frames. Reversing after lock fools the lead.
    b.vx+=((this.p.x-b.lastX)*60-b.vx)*.15
    b.vy+=((this.p.y-b.lastY)*60-b.vy)*.15
    b.lastX=this.p.x;b.lastY=this.p.y
    if(--b.delay>0)return
    if(!b.aim){
      const lead=b.volleys%2===0?.45:0
      b.aim={x:clamp(this.p.x+b.vx*lead,29,1251),y:clamp(this.p.y+b.vy*lead,76,659)}
      b.delay=24
      this.sound('lock')
    }else{
      this.volley(b,260+40*b.phase,b.volleys%2===0?3:5,.32,b.aim)
      b.aim=null
      b.volleys++
      b.delay=78-b.phase*12
    }
  }
  wardenBeam(b){
    if(this.frame>=b.nextBeam){
      b.beam={x:this.p.x,y:this.p.y,cross:b.phase===2,active:false,fireAt:this.frame+60}
      b.nextBeam=this.frame+(b.phase===2?210:246)
      this.sound('fuse')
    }
    const beam=b.beam
    if(!beam)return
    if(this.frame>=beam.fireAt+24){b.beam=null;return}
    if(this.frame===beam.fireAt){
      beam.active=true
      this.sound('dash')
    }
    if(beam.active && (Math.abs(this.p.x-beam.x)<40 || beam.cross && Math.abs(this.p.y-beam.y)<30))this.contact(beam,12)
  }
  collapse(b){
    if(this.frame<b.nextDebris)return
    // Always give the pilot room to react, even when hugging the entry edge.
    const side=this.p.x>1000?-1:this.p.x<280?1:b.side
    const x=640+side*639,vx=-side*(330+30*b.phase)
    if(b.wave%2===0){
      const gap=[2,7,4,8][b.wave/2%4]
      for(let row=0;row<11;row++){
        if(Math.abs(row-gap)>1)this.orbs.push({x,y:97+row*54,vx,vy:0,debris:true})
      }
    }else this.orbs.push({x,y:this.p.y,vx,vy:0})
    b.wave++
    b.nextDebris=this.frame+60-b.phase*6
  }
  warden(){
    const b=this.boss
    b.age+=step
    if(b.life<=0){
      if(!b.gone && this.time>=420+18*(b.phase+1)) this.startPhase(b.phase+1)
      else this.collapse(b)
      return
    }
    b.x=640+b.side*(346+52*Math.cos(b.age*(1.4+b.phase*.35)))
    b.y=360+Math.sin(b.age*(1.15+b.phase*.23))*93
    for(const node of b.locks){
      node.x=b.x-b.side*(168+node.n*21*Math.sin(b.age*2))
      node.y=b.y+node.n*(142+Math.sin(b.age*2.4)*23)
      if(node.hp>0 && dist(node,this.p)<44) this.contact(node,7)
    }
    if(dist(this.p,b)<153) this.contact(b,7)
    this.wardenFire(b)
    if(b.phase>0)this.wardenBeam(b)
  }
  bossHit(q){
    const b=this.boss
    if(!b||b.life<=0) return false
    for(const node of b.locks){
      if(node.hp>0 && dist(node,q)<34){
        node.hp-=q.power
        this.burst(q,'#ffcb78',5)
        if(node.hp<=0){
          this.drop(node,500)
          const shielded=b.locks.some(n=>n.hp>0)
          if((b.phase===1 && !shielded) || (b.phase===2 && shielded)){
            const x=640-b.side*610
            this.enemies.push({type:'weaver',hp:3,r:28,age:0,pursuing:true,x,y:360})
            this.message('Weaver inbound   /   Shoot or evade',1.8)
          }
        }
        return true
      }
    }
    if(b.locks.some(n=>n.hp>0)){
      if(dist(q,b)>169) return false
      this.burst(q,'#ff5256',4)
      return true
    }
    if(dist(q,b)>60) return false
    b.life=Math.max(0,b.life-q.power)
    this.burst(q,'#ffb041',7)
    b.blink=this.time+.08
    if(!b.life){
      this.shake=.5
      this.orbs=[]
      this.burst(b,'#ff7b32',115)
      b.gone=b.phase===2
      b.aim=b.beam=null
      this.enemies=[]
      b.wave=0
      b.nextDebris=this.frame+60
      if(b.gone){this.drop(b,5000);this.message('Escape   /   Shoot debris and dodge red fire',4)}
      else {this.sound('explosion');this.message('Shoot debris   /   Dodge red fire')}
    }
    return true
  }
}
