import {route,crashFrames,rebuildFrames,shieldFrames,blasts,fuseFrames} from './game.js'

const tau=Math.PI*2
const art={}
export const loaded=Promise.all(['player','drone','heavy','turret','boss','interior','needle','weaver','pylon'].map(name=>{
  const img=art[name]=new Image()
  img.src='art/'+name+'.webp'
  return img.decode()
}))
const stars=Array.from({length:134},()=>[Math.random(),Math.random(),Math.random()])
export function titleDust(canvas,time){
  const c=canvas.getContext('2d')
  if(canvas.width!==innerWidth||canvas.height!==innerHeight){canvas.width=innerWidth;canvas.height=innerHeight}
  const {width:w,height:h}=canvas
  c.clearRect(0,0,w,h)
  for(const [x,y,z] of stars){
    c.globalAlpha=.5+.4*Math.sin(time*z*2+x*15)
    c.fillStyle=z>.82?'#ff785f':'#9ddbff'
    c.fillRect((x*w+w-(time*(1+7*z))%w)%w,(y*h+time*3*z)%h,z*1.6+.5,z*1.6+.5)
  }
  c.globalAlpha=1
}

function rect(c,x,y,w,h,color){c.fillStyle=color;c.fillRect(x,y,w,h)}
function circle(c,x,y,r,color){
  c.fillStyle=color;c.beginPath();c.arc(x,y,r,0,tau);c.fill()
}
function ring(c,x,y,r,color,width=2){
  c.lineWidth=width;c.strokeStyle=color;c.beginPath();c.arc(x,y,r,0,tau);c.stroke()
}
function glow(c,x,y,r,color){
  const grad=c.createRadialGradient(x,y,0,x,y,r)
  grad.addColorStop(0,color);grad.addColorStop(1,color.slice(0,7)+'00')
  rect(c,x-r,y-r,r*2,r*2,grad)
}
function sprite(c,img,x,y,w,h,flip=false,angle=0,flash=false){
  c.save();c.translate(x,y);c.rotate(angle)
  if(flip)c.scale(-1,1)
  if(flash)c.filter='brightness(2.4)'
  c.drawImage(art[img],-w/2,-h/2,w,h)
  c.restore()
}

// Cache a strip of hull plating. Local +y points into the corridor.
let plating
function buildPlate(){
  plating=document.createElement('canvas')
  plating.width=384;plating.height=62
  const c=plating.getContext('2d')
  rect(c,0,0,384,62,'#03060a')
  c.drawImage(art.interior,302,80,540,119,0,0,384,60)
  rect(c,0,0,384,62,'#070d1688')
  for(let i=0;i<384;i+=96){
    const g=c.createLinearGradient(0,14,0,62)
    for(const [t,col] of [[0,'#050810'],[.47,'#364654'],[.51,'#0c1421'],[.89,'#1c2a36'],[1,'#577687']])g.addColorStop(t,col)
    c.beginPath();c.moveTo(i+1,36);c.lineTo(i+13,17);c.lineTo(i+82,17);c.lineTo(i+94,36);c.lineTo(i+94,61);c.lineTo(i+1,61);c.closePath()
    c.fillStyle=g;c.fill()
    rect(c,i+4,42,87,11,'#060b10')
    for(let k=0;k<8;k++)rect(c,i+9+k*10,44,6,6,'#162736')
    if(i%192===0){
      rect(c,i+23,45,46,3,'#ec3327');glow(c,i+46,46,32,'#ff26006e')
      rect(c,i+30,45,32,1,'#ffb194')
    }
    for(const n of [10,86]){circle(c,i+n,36,3,'#080e16');circle(c,i+n,35,1,'#98aabb')}
    rect(c,i+3,59,90,1,'#90adbb')
  }
}
function wall(c,x,y,angle,length,depth,offset){
  c.save();c.translate(x,y);c.rotate(angle)
  for(let i=-384-offset%384;i<length;i+=384)c.drawImage(plating,i,0,385,depth)
  c.restore()
}
const tints=[[2,9,21,116],[12,6,37,129],[40,8,13,133],[6,27,24,140],[33,4,27,138],[33,1,11,163]]
function courseLights(c,bend){
  const [, ,dx,dy]=route[bend.to]
  c.save()
  c.translate(640,360)
  c.rotate(Math.atan2(dy,dx))
  c.strokeStyle='#8cffff'
  c.lineWidth=4
  c.shadowColor='#12d9ff'
  c.shadowBlur=10
  const fade=Math.sin(Math.PI*bend.u)**2
  for(const side of [-1,1]){
    const y=side*(dx?163:344)
    for(let i=0;i<3;i++){
      const x=(dx?475:214)+i*21
      c.globalAlpha=fade*(.6+.4*Math.cos(17*bend.u-i*1.35))
      c.beginPath()
      c.moveTo(x,y-13);c.lineTo(x+10,y);c.lineTo(x,y+13)
      c.stroke()
    }
  }
  c.restore()
}
function scenery(c,g){
  const {offsetX:x,offsetY:y}=g
  // Mirror the painted chambers at the seams, with three scrolling depths.
  const ox=x*.22,oy=y*.22
  for(let i=Math.floor(ox/1280);i<=Math.floor(ox/1280)+1;i++){
    for(let j=Math.floor(oy/720);j<=Math.floor(oy/720)+1;j++){
      c.save();c.translate(i*1280-ox+640,j*720-oy+360)
      c.scale(i%2?-1:1,j%2?-1:1);c.drawImage(art.interior,-641,-361,1282,722);c.restore()
    }
  }
  const bend=g.bend
  const [red,green,blue,alpha]=bend
    ?tints[bend.from].map((v,i)=>v+(tints[bend.to][i]-v)*bend.blend)
    :tints[g.stage]
  rect(c,0,0,1280,720,'rgba('+[red,green,blue,alpha/255].join(',')+')')
  for(const [a,b,z] of stars){
    const u=((a*1280-x*(.3+z*.5))%1280+1280)%1280,v=((b*720-y*(.3+z*.5))%720+720)%720
    rect(c,u,v,1+z*2,1.4,z>.75?'#ff834888':'#96d4fd55')
  }
  const {l,r,t,b}=g.limits
  if(!plating)buildPlate()
  // Slide full-size panels past the viewport edge so they never stretch.
  if(t)wall(c,0,t-61,0,1280,61,x)
  if(b<720)wall(c,1280,b+46,Math.PI,1280,46,-x)
  if(l)wall(c,l-41,720,-Math.PI/2,720,41,-y)
  if(r<1280)wall(c,r+41,0,Math.PI/2,720,41,y)
  if(bend)courseLights(c,bend)
  for(const block of g.blocks){
    const vertical=block.w===56, reverse=vertical?block.y>0:block.x>0
    const length=vertical?block.h:block.w
    c.save()
    c.translate(block.x+block.w/2,block.y+block.h/2)
    c.rotate((vertical?0:-Math.PI/2)+(reverse?Math.PI:0))
    c.translate(-28,-length/2)
    c.beginPath();c.rect(0,0,56,length);c.clip()
    wall(c,0,length,-Math.PI/2,length,56,0)
    rect(c,4,0,5,length,'#607687');rect(c,47,0,5,length,'#607687')
    rect(c,12,0,32,length,'#05080b99')
    for(let i=length-44;i>=0;i-=30)rect(c,22,i,12,17,'#cc3c2a')
    rect(c,0,length-24,56,24,'#1e1218')
    for(let i=1;i<47;i+=12){
      c.save();c.translate(i,length-23);c.transform(1,0,.4,1,0,0)
      rect(c,0,0,6,16,'#ffac34');c.restore()
    }
    rect(c,0,length-6,56,6,'#ff4935');rect(c,0,length-4,56,2,'#fffada')
    c.restore()
  }
}
function drawDock(c,dock,time){
  const {x,y,r,closed}=dock
  const light=closed?'#939fa9':'#62fff3'
  const pulse=.5+.5*Math.sin(time*5)
  c.save()
  c.translate(x,y)
  if(!closed) glow(c,0,0,138,'#00ffe544')

  // Ribbed steel airlock with a rotating guide ring around the entrance.
  const steel=c.createLinearGradient(0,-90,0,90)
  for(const [offset,color] of [[0,'#def5ff'],[.11,'#627b8c'],[.35,'#253346'],[.56,'#09131f'],[.85,'#506276'],[1,'#182130']])
    steel.addColorStop(offset,color)
  circle(c,0,0,89,'#02060c')
  ring(c,0,0,79,steel,15)
  ring(c,0,0,68,'#526b79',3)
  for(let i=0;i<32;i++){
    c.save()
    c.rotate(tau*i/32)
    rect(c,-2,-86,4,13,'#0c1826')
    if(i%4===2){
      rect(c,-6,-93,12,22,'#06101c')
      rect(c,-4,-91,8,17,'#5d768a')
      circle(c,0,-82,3,'#0e1e2b')
    }
    if(!closed&&i%4!==0) rect(c,-4,-69,8,3,light)
    c.restore()
  }
  for(const sign of [-1,1]){
    c.save();c.scale(sign,1)
    rect(c,74,-34,29,68,'#030916')
    rect(c,77,-31,23,62,steel)
    rect(c,79,-24,18,48,'#04141f')
    for(let i=-18;i<21;i+=9)rect(c,82,i-2,12,4,light)
    if(!closed) glow(c,89,0,32,'#10fff460')
    c.restore()
  }
  circle(c,0,0,r+6,'#03141e')
  if(closed){
    c.save()
    c.beginPath();c.arc(0,0,r,0,tau);c.clip()
    for(let i=-60;i<60;i+=12){
      rect(c,-60,i,120,10,'#293948')
      rect(c,-60,i,120,2,'#536275')
    }
    rect(c,-60,-14,120,28,'#0c141d')
    c.textAlign='center';c.font='bold 17px monospace';c.fillStyle='#ffb559'
    c.fillText('CLOSED',0,6)
    c.restore()
  }else{
    glow(c,0,0,64,'#00879092')
    ring(c,0,0,r,'#25eeda',3)
    c.save();c.rotate(time*.6)
    c.setLineDash([24,Math.PI*(r+5)/4-24])
    ring(c,0,0,r+5,'#cffffc',3)
    c.restore()
    for(const sign of [-1,1]){
      c.save();c.scale(sign,1);c.translate(39-pulse*5,0)
      c.beginPath();c.moveTo(6,-11);c.lineTo(-4,0);c.lineTo(6,11)
      c.strokeStyle=light;c.lineWidth=4;c.stroke()
      c.restore()
    }
    glow(c,0,0,32,'#ffb334b0')
    circle(c,0,0,18,'#ffb525')
    ring(c,0,0,18,'#fff1a7',3);ring(c,0,0,13,'#b76716',2)
    rect(c,-3,-9,6,18,'#fff8c4')
  }
  c.beginPath()
  c.moveTo(-54,-108);c.lineTo(54,-108);c.lineTo(54,-82)
  c.lineTo(45,-73);c.lineTo(-45,-73);c.lineTo(-54,-82);c.closePath()
  c.fillStyle='#04121e';c.fill();c.strokeStyle=light;c.lineWidth=2;c.stroke()
  c.textAlign='center';c.font='bold 25px monospace';c.fillStyle=light
  c.fillText('SHOP',0,-82)
  c.restore()
}
function plasmaLane(c,length,beam,frame){
  const charge=1-Math.max(0,beam.fireAt-frame)/60
  rect(c,0,-18,length,36,beam.active?'#ff3206e8':'#ff264740')
  for(const sign of [-1,1]){
    rect(c,0,sign*18-1,length,2,'#ff553b')
    if(!beam.active){
      for(let x=0;x<length;x+=64){
        const y=sign*(19+(1-charge)*19)
        c.beginPath();c.moveTo(x-7,y+sign*7);c.lineTo(x,y);c.lineTo(x+7,y+sign*7)
        c.strokeStyle='#ff9473';c.lineWidth=2;c.stroke()
      }
    }
  }
  if(beam.active)rect(c,0,-8,length,16,'#fff9bf')
  else{
    const fill=length*charge/2
    rect(c,0,-2,fill,4,'#ffb080')
    rect(c,length-fill,-2,fill,4,'#ffb080')
  }
}
function drawWarden(c,g){
  const b=g.boss
  if(!b||b.life<=0)return
  const locked=b.locks.some(n=>n.hp>0)
  c.save()
  c.globalAlpha=Math.min(1,b.age*2)
  sprite(c,'boss',b.x,b.y,336,336,false,Math.sin(b.age)*.085,b.blink>g.time)
  if(locked){
    circle(c,b.x,b.y,170,'#fb273229');ring(c,b.x,b.y,171,'#ff453c99',4)
    for(const n of b.locks){
      if(n.hp<=0)continue
      c.beginPath();c.moveTo(b.x,b.y);c.lineTo(n.x,n.y);c.strokeStyle='#ff5139';c.lineWidth=2;c.stroke()
      sprite(c,'boss',n.x,n.y,70,70,false,g.time)
      ring(c,n.x,n.y,31,'#ffbc42',3)
      glow(c,n.x,n.y,30,'#ff9b0cea')
      rect(c,n.x-22,n.y-46,n.hp*9,4,'#ffcc6c')
    }
  }else{
    glow(c,b.x,b.y,92,'#ff3d15ef')
    ring(c,b.x,b.y,52+Math.sin(g.time*10)*6,'#ffdb93')
  }
  if(b.beam){
    c.save()
    c.translate(b.beam.x,61);c.rotate(Math.PI/2)
    plasmaLane(c,613,b.beam,g.frame)
    c.restore()
    if(b.beam.cross){
      c.save();c.translate(0,b.beam.y)
      plasmaLane(c,1280,b.beam,g.frame)
      c.restore()
    }
  }
  if(b.aim){
    const {x,y}=b.aim
    glow(c,b.x,b.y,80-b.delay*2,'#ff4415ef')
    circle(c,b.x,b.y,25-b.delay*.85,'#fff2c3')
    c.setLineDash([12,10])
    c.beginPath();c.moveTo(b.x,b.y);c.lineTo(x,y)
    c.strokeStyle='#ff8856';c.lineWidth=2;c.stroke()
    c.setLineDash([])
    c.translate(x,y)
    const r=26+b.delay
    ring(c,0,0,r,'#ff6a46',2)
    for(let i=0;i<4;i++){
      c.rotate(Math.PI/2)
      rect(c,-2,r-7,4,14,'#fff4c2')
    }
  }
  c.restore()
}
function drawShard(c,o,t){
  c.save()
  c.translate(o.x,o.y)
  c.scale(-Math.sign(o.vx),1)
  glow(c,0,0,35,'#ff6502a8')
  for(let i=-1;i<=1;i++)rect(c,0,i*9-1,36+10*Math.sin(t*16+i*7+o.y),2,'#ffa33580')
  c.rotate(t*2.7+o.y)
  c.beginPath();c.moveTo(-20,-6);c.lineTo(-4,-19);c.lineTo(13,-14)
  c.lineTo(19,5);c.lineTo(3,19);c.lineTo(-16,11);c.closePath()
  c.fillStyle='#542623';c.fill()
  c.strokeStyle='#ffc15b';c.lineWidth=3;c.stroke()
  c.beginPath();c.moveTo(-20,-6);c.lineTo(2,-3);c.lineTo(13,-14);c.lineTo(3,19);c.closePath()
  c.fillStyle='#ea592a';c.fill()
  rect(c,-4,-5,9,10,'#fff3ad')
  c.restore()
}
function drawShield(c,x,y,charge,time,scale=1){
  c.save()
  c.translate(x,y)
  c.scale(scale,scale)
  const field=c.createRadialGradient(0,0,10,0,0,53)
  field.addColorStop(0,'#31ccff00')
  field.addColorStop(.8,'#2fbfff28')
  field.addColorStop(1,'#72faffac')
  circle(c,0,0,52,field)
  ring(c,0,0,52,'#82eaff',1.5)
  c.strokeStyle='#cfffff'
  c.lineWidth=3
  c.beginPath();c.arc(0,0,57,-Math.PI/2,tau*charge-Math.PI/2);c.stroke()
  c.rotate(time*2)
  c.setLineDash([12,12])
  ring(c,0,0,47,'#59eaff95',2)
  c.restore()
}

function drawCrash(c,crash){
  const progress=crash.age/crashFrames
  if(progress<1){
    c.save()
    c.translate(crash.x,crash.y)
    c.scale(crash.face,1)
    // Break the hull into spinning fragments, each cut from the player's sprite.
    const edge=[[-48,-25],[-20,-25],[14,-25],[48,-25],[48,11],[48,25],[7,25],[-26,25],[-48,25],[-48,-4]]
    const spread=1-Math.pow(1-progress,3)
    for(let i=0;i<edge.length;i++){
      const [ax,ay]=edge[i],[bx,by]=edge[(i+1)%edge.length]
      const x=(ax+bx)/3,y=(ay+by)/3
      c.save()
      c.globalAlpha=1-progress*progress
      c.translate(x*(1+spread*3.4),y*(1+spread*5))
      c.rotate(progress*(i%2?1:-1)*(3+i*.65))
      c.translate(-x,-y)
      c.beginPath();c.moveTo(0,0);c.lineTo(ax,ay);c.lineTo(bx,by);c.closePath();c.clip()
      sprite(c,'player',0,0,96,50)
      c.restore()
    }
    c.globalAlpha=1-progress
    ring(c,0,0,12+125*spread,'#ffb766',4*(1-progress))
    for(let i=0;i<11;i++){
      const angle=i*2.4,r=(14+i*6)*spread
      const x=Math.cos(angle)*r,y=Math.sin(angle)*r
      glow(c,x,y,48+30*progress,'#362e33dd')
      glow(c,x,y,38*(1-progress),'#ff5417ff')
    }
    glow(c,0,0,130*(1-progress),'#ff9126ff')
    glow(c,0,0,85*(1-progress),'#fffdddff')
    c.restore()
  }else if(crash.target){
    const q=(crash.age-crashFrames)/rebuildFrames
    const {x,y}=crash.target
    c.save()
    c.translate(x,y)
    c.scale(crash.face,1)
    const scan=-52+104*Math.min(1,q*1.45)
    const flare=Math.sin(Math.PI*q)
    glow(c,0,0,125,'#1cc5ff84')
    c.save()
    c.beginPath();c.rect(-52,-28,scan+52,56);c.clip()
    sprite(c,'player',0,0,96,50,false,0,q<.7)
    c.restore()
    c.globalAlpha=flare
    glow(c,scan,0,46,'#69ffffdf')
    rect(c,scan-1,-31,2,62,'#daffff')
    for(let i=0;i<12;i++){
      const a=i*tau/12+q
      const radius=50+90*(1-q)**2
      c.save();c.rotate(a)
      rect(c,radius,-1,8+14*(1-q),2,'#91faff');c.restore()
    }
    c.restore()
    if(q>.45)drawShield(c,x,y,1,q,1-(1-q)**3/.55**3)
  }
}

function drawArc(c,{a,b,pylon},t){
  const length=Math.hypot(b.x-a.x,b.y-a.y)
  c.save()
  c.translate(a.x,a.y)
  c.rotate(Math.atan2(b.y-a.y,b.x-a.x))
  const halo=c.createLinearGradient(0,-29,0,29)
  for(const [offset,color] of [[0,'#8316fe00'],[.5,'#b52bffcc'],[1,'#8316fe00']])halo.addColorStop(offset,color)
  rect(c,0,-29,length,58,halo)
  for(const side of [-1,1]){
    c.beginPath()
    c.moveTo(0,0)
    for(let d=8;d<length;d+=8){
      const y=5*Math.sin(d*.06-t*14)+3*Math.sin(d*.59+t*31)
      c.lineTo(d,side*y)
    }
    c.lineTo(length,0)
    c.lineWidth=5;c.strokeStyle='#c13bff';c.stroke()
    c.lineWidth=2;c.strokeStyle='#ffedff';c.stroke()
  }
  for(let d=(t*170)%66;d<length;d+=66){
    glow(c,d,0,15,'#fff4ffcf')
    circle(c,d,0,2,'white')
  }
  if(pylon)sprite(c,'pylon',length,0,78,56,false,-Math.PI/2)
  c.restore()
}

function drawNeedle(c,e,g){
  const lock=e.lock
  const angle=lock?lock.angle:e.flow?-e.flow*Math.PI/2:Math.PI
  c.save()
  c.translate(e.x,e.y);c.rotate(angle)
  if(e.fuse){
    glow(c,0,0,56+12*Math.sin(g.time*32),'#ff401edd')
  }else if(lock && g.frame<lock.launch){
    const remaining=(lock.launch-g.frame)/60
    const target=Math.hypot(e.x-lock.x,e.y-lock.y)
    rect(c,0,-12,1500,24,'#cb3aff27')
    c.setLineDash([17,9]);c.lineDashOffset=-g.time*110
    c.beginPath();c.moveTo(0,0);c.lineTo(1500,0)
    c.lineWidth=2;c.strokeStyle='#f9b4ff';c.stroke()
    c.setLineDash([])
    ring(c,target,0,20+remaining*40,'#ed92ff',2)
    for(const sign of [-1,1]){
      rect(c,target-1,sign*25-6,2,12,'white')
      rect(c,target+sign*25-6,-1,12,2,'white')
    }
    glow(c,0,0,85-remaining*40,'#d72cffe0')
  }else{
    const length=lock?142:44
    const trail=c.createLinearGradient(-length,0,-12,0)
    trail.addColorStop(0,'#ab22ff00');trail.addColorStop(.82,'#e344ff');trail.addColorStop(1,'#fff6ff')
    for(const y of [-6,6])rect(c,-length,y-2,length-12,4,trail)
  }
  sprite(c,'needle',0,0,108,41,false,Math.PI,e.blink>g.time)
  c.restore()
}

function drawPlayer(c,g){
  if(g.crash){drawCrash(c,g.crash);return}
  const p=g.p,t=g.time
  c.save()
  c.translate(p.x,p.y);c.scale(p.face,1)
  c.rotate(p.bank*.15)
  const len=51+Math.sin(t*73)*11
  glow(c,-35,1,44,'#13caffdb')
  const plume=c.createLinearGradient(-34-len,0,-34,0)
  plume.addColorStop(0,'#008aff00');plume.addColorStop(.7,'#05c5ff');plume.addColorStop(1,'#fff')
  c.beginPath();c.moveTo(-32,-7);c.lineTo(-34-len,1);c.lineTo(-32,8);c.fillStyle=plume;c.fill()
  sprite(c,'player',0,0,96,50*(1-.65*Math.sin(p.turn*15.7)))
  c.restore()
  if(p.shield>0)drawShield(c,p.x,p.y,p.shield/shieldFrames,t)
  if(g.repairUntil>t){
    c.fillStyle='#73ffd5';c.font='bold 17px monospace'
    c.fillText('REPAIR',p.x-29,p.y-63+(g.repairUntil-t)*27)
  }
}
export function draw(canvas,g,shake){
  const c=canvas.getContext('2d')
  const t=g.time
  c.save()
  if(shake&&g.shake>0)c.translate(g.shake*(Math.random()-.5)*35,g.shake*(Math.random()-.5)*35)
  scenery(c,g)
  const dock=g.dock
  if(dock)drawDock(c,dock,t)
  drawWarden(c,g)
  for(const link of g.links)drawArc(c,link,t)
  for(const e of g.enemies){
    if(e.fuse){
      const {radius}=blasts[e.type]
      const progress=1-e.fuse/fuseFrames
      circle(c,e.x,e.y,radius,'#ff27393d')
      ring(c,e.x,e.y,radius,'#ff5555',3)
      ring(c,e.x,e.y,radius*progress,'#ffe899',2)
    }
    if(e.type==='needle'){drawNeedle(c,e,g);continue}
    if(e.type==='weaver'){
      if(e.pursuing && !e.fuse){
        const angle=Math.atan2(g.p.y-e.y,g.p.x-e.x)
        for(let i=1;i<=5;i++)glow(c,e.x-i*10*Math.cos(angle),e.y-i*10*Math.sin(angle),32-i*3,'#ff47227a')
      }
      glow(c,e.x,e.y,66,e.pursuing?'#ff3e1fee':'#bb22faac')
      sprite(c,'weaver',e.x,e.y,82,73,false,e.pursuing?t*5:.14*Math.sin(t*3)*e.side,e.blink>t)
      glow(c,e.x,e.y,e.pursuing?34+8*Math.sin(t*32):19+6*Math.sin(t*9),e.pursuing?'#ff521bff':'#f2b1ffab')
      continue
    }
    const turret=e.type==='turret'
    const w=turret?82:e.type==='heavy'?116:84
    const angle=turret?(e.flow?-e.side*Math.PI/2:e.side===1?0:Math.PI):.09*Math.cos(e.age*2)
    if(!turret){
      glow(c,e.x,e.y,w*.63,e.hunter?'#ff7b057d':'#fa152052')
      glow(c,e.x-w*.36*e.face,e.y,23,'#ff422092')
    }
    sprite(c,e.type,e.x,e.y,w,turret?w:w*.6,e.face===1,angle,e.blink>t)
    if(!turret)glow(c,e.x+w*.14*e.face,e.y,13,e.hunter?'#ffb900e9':'#ff301ed9')
    if(e.armed && e.delay<.53)glow(c,e.x,e.y,38,'#ff4612dc')
  }
  for(const q of g.shots){
    c.save();c.translate(q.x,q.y)
    if(q.bomb){
      glow(c,0,0,29,'#57d3ffb2');circle(c,0,0,8,'#114b6d');ring(c,0,0,8,'#fff')
    }else{
      c.rotate(Math.atan2(q.vy,q.vx))
      glow(c,0,0,22,'#1bb8ffb5')
      rect(c,-18,-3,32,6,'#04cfff');rect(c,-13,-1.5,26,3,'#efffff')
    }
    c.restore()
  }
  for(const o of g.orbs){
    if(o.debris){drawShard(c,o,t);continue}
    glow(c,o.x,o.y,24,'#ff2020ed')
    circle(c,o.x,o.y,8,'#ff3725');circle(c,o.x,o.y,5,'#ffb235');circle(c,o.x,o.y,3,'white')
  }
  for(const d of g.drops){
    glow(c,d.x,d.y,30,'#ffbd34bd')
    c.save();c.translate(d.x,d.y);c.scale(.65+.35*Math.cos(d.age*8),1)
    circle(c,0,0,12,'#ffb525');ring(c,0,0,12,'#ffe690');ring(c,0,0,8,'#bb5a0e')
    rect(c,-2,-5,4,10,'#fff8a0');c.restore()
  }
  drawPlayer(c,g)
  for(const f of g.fx){
    c.globalAlpha=Math.min(1,f.life*4)
    rect(c,f.x,f.y,2+f.life*6,1+f.life*5,f.color)
  }
  c.restore()
  if(g.flash)rect(c,0,0,1280,720,'rgba(255,24,0,'+g.flash+')')
}
