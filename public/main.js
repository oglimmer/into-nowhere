import {Game, goods} from './game.js'
import {draw, titleDust, loaded} from './render.js'
import {enableAudio, sound, mix, music} from './audio.js'
import {menuDirection, shopNeighbor} from './navigation.js'

const $=id=>document.getElementById(id)
const paths={
  play:'<path fill="currentColor" d="M5 3 21 12 5 21Z"/>',
  pad:'<path d="M7 5h10q4 0 5 11 0 6-5-1H7q-5 7-5 1Q3 5 7 5Z"/><path d="M6 10h4M8 8v4M15 11h.3M18 9h.3"/>',
  gear:'<circle cx="12" cy="12" r="3.5"/><path d="M10 2h4l.5 2.5 2 .9 2.2-1.3 2.7 3-1.5 2.2.7 1.8 2.1.9-.5 3.9-2.6.1-1.1 1.6.8 2.4-3.5 1.7-1.8-1.9h-3.5l-1.9 1.9L5 20l.8-2.5-1.2-1.6-2.6-.2-.5-3.8 2.2-.9.7-1.8L3 7l2.8-3 2.1 1.4 1.8-.9Z"/>',
  cup:'<path d="M6 3h12v5q0 7-6 7T6 8ZM6 5H2q0 7 5 7M18 5h4q0 7-5 7M12 15v5M7 21h10"/>',
  expand:'<path d="M4 10V4h6m4 0h6v6m0 4v6h-6m-4 0H4v-6"/>',
  shrink:'<path d="M10 4v6H4m16 0h-6V4m0 16v-6h6M4 14h6v6"/>',
  volume:'<path d="M3 9h4l5-5v16l-5-5H3ZM16 8q4 4 0 8M19 5q6 7 0 14"/>',
  mute:'<path d="M3 9h4l5-5v16l-5-5H3ZM16 9l6 6m-6 0 6-6"/>',
  pause:'<path stroke-width="4" d="M8 5v14m8-14v14"/>',
  close:'<path d="M5 5l14 14m0-14L5 19"/>',
  flip:'<path d="M2 12h20M8 6l-6 6 6 6m8-12 6 6-6 6"/>',
  fire:'<circle cx="12" cy="12" r="8"/><path d="M2 12h6m8 0h6M12 2v6m0 8v6"/>',
  rapid:'<path d="M3 6h13l5 3H8M3 12h11l5 3H6M3 18h9l5 3H5"/>',
  up:'<path d="M5 11l7-7 7 7m-14 8 7-7 7 7"/>',
  down:'<path d="M5 5l7 7 7-7m-14 8 7 7 7-7"/>',
  bomb:'<circle cx="10" cy="14" r="7"/><path d="M13 7l3-3 4 4-3 3m1-5 4-4M6 14q0-3 3-4"/>',
  range:'<path d="M2 9h9M6 15h5M9 12h13m-6-6 6 6-6 6"/>',
  speed:'<path d="M4 5l7 7-7 7m9-14 7 7-7 7"/>',
  magnet:'<path d="M4 3v10a8 8 0 0 0 16 0V3h-5v10a3 3 0 0 1-6 0V3ZM4 8h5m6 0h5"/>',
  plus:'<path d="M9 3h6v6h6v6h-6v6H9v-6H3V9h6Z"/>'
}
const icon=name=>'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.85" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">'+paths[name]+'</svg>'
document.querySelectorAll('[data-icon]').forEach(node=>node.innerHTML=icon(node.dataset.icon))
const prefs={shake:!matchMedia('(prefers-reduced-motion: reduce)').matches,auto:false,best:0}
try{
  const saved=JSON.parse(localStorage.getItem('intoNowhere')||'{}')
  Object.assign(prefs,saved.prefs)
  Object.assign(mix,saved.mix)
}catch{}
const storePrefs=()=>{try{localStorage.setItem('intoNowhere',JSON.stringify({prefs,mix}))}catch{}}
const fmt=n=>String(n).padStart(6,'0')
const timer=t=>String(Math.floor(t/60)).padStart(2,'0')+':'+String(Math.floor(t%60)).padStart(2,'0')
const setText=(id,text)=>{if($(id).textContent!==String(text))$(id).textContent=text}
let game,mode='home',returnTo='home',touchMode=navigator.maxTouchPoints>0
let keys=new Set(),turned=false,tapped=false,touchInput={},pad={},lastButtons=[],navIndex=-1
let lastDirection=null
let ready=false,waiting=false
loaded.then(()=>{ready=true;if(waiting)start()}).catch(()=>{
  $('start').textContent='Reload to retry'
  $('start').onclick=()=>location.reload()
})
function updateAudio(){
  $('audio').innerHTML=icon(mix.muted?'mute':'volume')
  $('audio').setAttribute('aria-label',mix.muted?'Unmute audio':'Mute audio')
}
function resetInputs(){
  keys.clear();turned=false;tapped=false;touchInput={}
  $('stick').firstElementChild.style.transform=''
}
function show(next){
  mode=next
  resetInputs()
  navIndex=-1
  document.querySelectorAll('.selected').forEach(e=>e.classList.remove('selected'))
  const home=!game
  $('app').classList.toggle('play',!home)
  $('cover').hidden=$('dust').hidden=$('home').hidden=$('record').hidden=!home
  $('arena').hidden=home
  $('overlay').hidden=mode==='home'||mode==='play'
  $('tools').hidden=!$('overlay').hidden
  $('pause').hidden=mode!=='play'
  $('touch').hidden=mode!=='play'||!touchMode
  $('bomb').hidden=!game?.mods.bomb
  $('home').inert=mode!=='home'
  $('best').textContent=fmt(prefs.best)
  $('panel').className=mode
  $('panel').scrollTop=0
  document.activeElement?.blur()
  if(game) $('equipment').innerHTML=goods.filter(([id])=>game.mods[id]).map(item=>icon(item[4])).join('')
}
function home(){
  game=null;waiting=false
  show('home')
}
function start(){
  enableAudio()
  if(!ready){waiting=true;$('start').innerHTML='Launching…';return}
  $('start').innerHTML='<span>'+icon('play')+'</span>Start game'
  game=new Game(sound)
  sound('turn')
  show('play')
}
function menuButton(id,text,primary=false){
  return '<button class="menu '+(primary?'primary':'')+'" id="'+id+'">'+(primary?icon('play'):'')+text+'</button>'
}
function heading(name,tag=''){
  return (tag?'<div class="kicker">'+tag+'</div>':'')+'<h2 id="heading">'+name+'</h2>'
}
const closeButton='<button class="close" id="close" aria-label="Close">'+icon('close')+'</button>'
function pause(){
  show('pause')
  $('panel').innerHTML=heading('Paused','Level 01   /   '+game.path[1])+menuButton('resume','Resume',true)+menuButton('guide','Controls')+menuButton('options','Settings')+menuButton('quit','End run')
  $('resume').onclick=()=>show('play')
  $('guide').onclick=()=>controls()
  $('options').onclick=()=>settings()
  $('quit').onclick=()=>{
    show('confirm')
    $('panel').innerHTML=heading('End this run?')+'<p>You will lose your checkpoint.</p>'+menuButton('cancel','Keep playing',true)+menuButton('exit','End run')
    $('cancel').onclick=pause
    $('exit').onclick=()=>{record();home()}
  }
}
function back(){
  if(mode==='play')pause()
  else if(mode==='pause')show('play')
  else if(mode==='confirm'||(['controls','settings'].includes(mode)&&returnTo==='pause'))pause()
  else if(['controls','settings','lost','won'].includes(mode))home()
}
const schemes=[
  ['WASD / Arrows','Space / Z','X / Shift','B / C','Esc / P'],
  ['Left stick / D-pad','A / RT','X / LB','B / RB','Start'],
  ['Drag left stick','Hold crosshair','Double arrow','Bomb icon','Pause icon']
]
function controls(which=touchMode?2:0){
  if(mode!=='controls')returnTo=mode
  show('controls')
  $('panel').innerHTML=heading('Controls')+closeButton+
    '<div class="tabs">'+['Keyboard','Gamepad','Touch'].map((name,i)=>'<button class="tab '+(i===which?'active':'')+'">'+name+'</button>').join('')+'</div>'+
    ['Move and turn','Fire','Turn in place','Drop bomb','Pause'].map((name,i)=>'<div class="line">'+name+'<b>'+schemes[which][i]+'</b></div>').join('')+
    '<p>Fly left or right to turn. Shots travel a quarter of the screen width. Long Shot doubles forward range.</p>'+
    '<p>You have three lives. Break contact to stop taking damage. Each respawn gives you a three-second shield.</p>'+
    '<p>Fly over coins to collect them. Every 10 repair 8% integrity. The Coin Magnet attracts nearby coins.</p>'+
    '<p>Fly into the glowing ring marked SHOP to dock. Each of the three shops admits you once.</p>'+
    '<p>Destroy the Warden and escape before the eight-minute countdown ends.</p>'
  $('close').onclick=back
  document.querySelectorAll('.tab').forEach((el,i)=>el.onclick=()=>controls(i))
}
function settings(){
  if(mode!=='settings')returnTo=mode
  show('settings')
  const rows=[['Master audio',mix,'muted'],['Music',mix,'music'],['Music volume',mix,'musicVolume'],['Sound effects',mix,'effects'],['Effects volume',mix,'effectsVolume'],['Screen shake',prefs,'shake'],['Auto-fire',prefs,'auto']]
  $('panel').innerHTML=heading('Settings')+closeButton+rows.map(([name,obj,id])=>{
    if(typeof obj[id]==='number')return '<button class="row">'+name+'<span class="value">'+Math.round(obj[id]*100)+'%</span></button>'
    const checked=id==='muted'?!obj[id]:obj[id]
    return '<button class="row" aria-pressed="'+checked+'">'+name+'<span class="value">'+(checked?'On':'Off')+'</span></button>'
  }).join('')
  $('close').onclick=back
  document.querySelectorAll('.row').forEach((el,i)=>el.onclick=step=>{
    const [,obj,id]=rows[i]
    // Volume rows: left/right step by 10%, a click or tap cycles up and wraps to 0.
    if(typeof obj[id]==='number')obj[id]=typeof step==='number'?Math.min(1,Math.max(0,Math.round(obj[id]*10+step)/10)):obj[id]>=1?0:Math.round(obj[id]*10+1)/10
    else obj[id]=!obj[id]
    storePrefs();enableAudio();updateAudio()
    const keyboard=navIndex
    settings()
    if(keyboard>=0)select(keyboard)
  })
}
function shop(index=0){
  if(mode!=='shop')show('shop')
  const scroll=$('panel').scrollTop
  $('panel').innerHTML=heading('Supply dock','Shop 0'+game.shop+' / 03')+
    '<div class="shophead">Integrity '+game.integrity+'% <span class="gold"><i></i>'+game.coins+'</span></div>'+
    '<div class="dockNote">This dock closes when you launch.</div>'+
    '<div class="grid">'+goods.map(item=>{
      const [id,name,desc,price,symbol]=item
      const label=game.mods[id]?'Fitted':id==='repair'&&game.integrity===100?'Full':'<i></i>'+price
      return '<button class="item" '+(game.canBuy(item)?'':'disabled')+'>'+icon(symbol)+'<span><b>'+name+'</b><small>'+desc+'</small></span><strong class="price">'+label+'</strong></button>'
    }).join('')+menuButton('depart','Launch',true)+'</div>'
  document.querySelectorAll('.item').forEach((el,i)=>el.onclick=()=>{if(game.buy(i))shop(i)})
  $('depart').onclick=()=>{game.depart();show('play')}
  $('panel').scrollTop=scroll
  actions().forEach((el,i)=>el.onfocus=()=>select(i))
  select(index)
}
function record(){
  prefs.best=Math.max(prefs.best,game.score)
  storePrefs()
}
function end(){
  const won=game.state==='won'
  record()
  show(game.state)
  $('panel').innerHTML=heading(won?'Escaped':game.reason,won?'Level 01 complete':'Signal lost')+
    '<div class="line">Score <b>'+fmt(game.score)+'</b></div><div class="line">Time flown <b>'+timer(game.time)+'</b></div><div class="line">Kills / Coins <b>'+game.kills+' / '+game.collected+'</b></div>'+
    (won?'':'<p>Retry from '+timer(game.checkpoint.frame/60)+' with three lives and your saved loadout.'+(game.boss?' Break both gold relays, then hit the eye. Turn when the Warden switches sides.':'')+'</p>')+
    menuButton('retry',won?'Play again':'Retry checkpoint',true)+menuButton('exit','Main menu')
  $('retry').onclick=()=>{if(won) start();else {game.retry();show('play')}}
  $('exit').onclick=home
}
function hud(){
  const g=game,b=g.boss
  const {x,y}=g.velocity
  $('headingArrow').style.transform='rotate('+Math.atan2(y,x)+'rad)'
  $('hud').style.setProperty('--shade',g.limits.t/61)
  setText('hp',g.integrity+'%')
  setText('lives',g.lives)
  $('ships').classList.toggle('last',g.lives===1)
  $('bar').style.width=g.integrity+'%'
  $('bar').style.background=g.integrity<30?'var(--red)':''
  setText('coins',g.coins);setText('score',fmt(g.score))
  setText('sector','01  /  '+(b?.gone?'Escape':g.path[1]))
  setText('clock',timer(Math.ceil(480-g.time)))
  if(g.crash){
    setText('notice',g.crash.target?'Respawning   /   '+(g.lives===1?'Last life':'2 lives left'):'Hull breached')
    $('notice').style.opacity=1
  }else{
    setText('notice',g.time<g.until?g.notice:'')
    if(g.time<g.until)$('notice').style.opacity=Math.min(1,(g.time-g.noticeStart)/.2,(g.until-g.time)/.35)
  }
  const hints=touchMode?'Drag to move and turn   /   Hold crosshair to fire':lastButtons.length?'Stick to move and turn   /   A to fire':'WASD to move and turn   /   Space to fire'
  $('hint').hidden=g.time>7
  setText('hint',hints)
  $('bossHud').hidden=!b||b.gone
  if(b&&!b.gone){
    const count=b.locks.filter(n=>n.hp>0).length
    setText('orders','Phase '+(b.phase+1)+' / 3   •   '+(!b.life?'Shoot debris or fly through the gap':count?'Break relays  '+(2-count)+'/2':'Shoot the eye'))
    $('bossBar').style.width=(2-b.phase+b.life/28)*100/3+'%'
  }
  $('bomb').style.opacity=g.p.bomb>0?.3:.85
}
$('start').onclick=start
$('pause').onclick=pause
$('controls').onclick=()=>controls()
$('settings').onclick=()=>settings()
$('audio').onclick=()=>{mix.muted=!mix.muted;enableAudio();storePrefs();updateAudio()}
$('screen').hidden=!document.fullscreenEnabled
$('screen').onclick=async()=>{
  try{
    if(document.fullscreenElement)await document.exitFullscreen()
    else await document.documentElement.requestFullscreen()
  }catch{$('screen').hidden=true}
}
document.addEventListener('fullscreenchange',()=>{
  $('screen').innerHTML=icon(document.fullscreenElement?'shrink':'expand')
  $('screen').setAttribute('aria-label',document.fullscreenElement?'Exit fullscreen':'Enter fullscreen')
})
document.addEventListener('click',e=>{
  if(e.target.closest('button')){enableAudio();sound('ui')}
},true)
$('overlay').onclick=e=>{if(e.target===$('overlay')&&['settings','controls'].includes(mode))back()}

// The shop cursor can inspect any tile, but only enabled buttons can be activated.
function actions(){
  if(mode==='shop')return [...$('panel').querySelectorAll('.grid button')]
  const root=mode==='home'?$('home'):$('panel')
  return [...root.querySelectorAll('button:not(:disabled)')]
}
function select(index){
  const buttons=actions()
  if(!buttons.length)return
  navIndex=(index+buttons.length)%buttons.length
  if(mode==='shop' && document.activeElement!==buttons[navIndex])document.activeElement?.blur()
  buttons.forEach((b,i)=>b.classList.toggle('selected',i===navIndex))
  buttons[navIndex].scrollIntoView({block:'nearest'})
}
let launchColumn=0
function navigate(dir){
  if(dir==='back')return back()
  if(mode==='play')return
  const buttons=actions()
  if(dir==='go'){
    const el=navIndex<0?buttons[0]:buttons[navIndex]
    if(el && !el.disabled)el.click()
  }else if(mode==='shop'){
    // Read the live layout so rotating a phone also changes the navigation.
    const columns=buttons[0].offsetTop===buttons[1].offsetTop?2:1
    const next=shopNeighbor(navIndex,dir,columns,buttons.length,launchColumn)
    if(next===buttons.length-1 && next!==navIndex)launchColumn=navIndex%columns
    select(next)
  }else if(mode==='settings'&&(dir==='left'||dir==='right')&&buttons[navIndex]?.textContent.includes('volume')){
    buttons[navIndex].onclick(dir==='left'?-1:1)
  }else{
    const delta=dir==='up'||dir==='left'?-1:1
    select(navIndex<0?(delta<0?-1:0):navIndex+delta)
  }
}
const turnKeys=['ShiftLeft','ShiftRight','KeyX']
window.addEventListener('keydown',e=>{
  if(e.metaKey||e.ctrlKey||e.altKey||e.code==='Tab')return
  const k=e.code
  if((e.key==='Enter'||k==='Space')&&document.activeElement?.tagName==='BUTTON'&&mode!=='play')return
  if(!['ArrowUp','ArrowDown','ArrowLeft','ArrowRight','Escape','KeyP','KeyW','KeyS','KeyA','KeyD','Space','Enter','KeyZ','KeyC','KeyB',...turnKeys].includes(k))return
  e.preventDefault()
  if(e.repeat)return
  enableAudio()
  if(k==='Escape'||k==='KeyP')return back()
  if(mode!=='play'){
    if(k==='Enter'||k==='Space')navigate('go')
    if(k==='ArrowUp'||k==='KeyW')navigate('up')
    if(k==='ArrowDown'||k==='KeyS')navigate('down')
    if(k==='ArrowLeft'||k==='KeyA')navigate('left')
    if(k==='ArrowRight'||k==='KeyD')navigate('right')
    return
  }
  keys.add(k)
  if(turnKeys.includes(k))turned=true
  if(['Space','KeyZ'].includes(k))tapped=true
})
window.addEventListener('keyup',e=>keys.delete(e.code))
function suspend(){resetInputs();if(mode==='play')pause()}
window.addEventListener('blur',suspend)
document.addEventListener('visibilitychange',()=>{if(document.hidden)suspend()})
window.addEventListener('gamepaddisconnected',suspend)
function controller(){
  let gp
  try {gp=Array.from(navigator.getGamepads?.()||[]).find(Boolean)}
  catch {gp=null}
  if(!gp){pad={};lastButtons=[];lastDirection=null;return}
  const held=gp.buttons.map(b=>b.pressed)
  const axis=i=>Math.abs(gp.axes[i])>.2?gp.axes[i]:0
  const x=held[14]?-1:held[15]?1:axis(0), y=held[12]?-1:held[13]?1:axis(1)
  const direction=menuDirection(held,x,y,lastDirection)
  const edge=i=>held[i]&&!lastButtons[i]
  pad={x,y,fire:held[0]||held[7],bomb:held[1]||held[5]}
  if(edge(9))back()
  else if(mode==='play'){if(edge(2)||edge(4)) turned=true}
  else if(edge(0))navigate('go')
  else if(edge(1))navigate('back')
  else if(direction && direction!==lastDirection)navigate(direction)
  lastDirection=direction
  lastButtons=held
}
function input(){
  const down=(a,b)=>keys.has(a)||keys.has(b)
  const data={
    x:touchInput.x||pad.x||Number(down('KeyD','ArrowRight'))-Number(down('KeyA','ArrowLeft')),
    y:touchInput.y||pad.y||Number(down('KeyS','ArrowDown'))-Number(down('KeyW','ArrowUp')),
    turn:turned,fire:tapped||prefs.auto||pad.fire||touchInput.fire||down('Space','KeyZ'),
    bomb:pad.bomb||touchInput.bomb||down('KeyC','KeyB')
  }
  tapped=turned=false
  return data
}
window.addEventListener('pointerdown',e=>{
  if(e.pointerType==='touch'){
    touchMode=true
    if(mode==='play')$('touch').hidden=false
  }
})
function stick(e){
  const base=$('stick'),r=base.getBoundingClientRect()
  const x=e.clientX-r.left-r.width/2,y=e.clientY-r.top-r.height/2
  const scale=Math.max(r.width*.3,Math.hypot(x,y))
  touchInput.x=x/scale;touchInput.y=y/scale
  base.firstElementChild.style.transform='translate('+touchInput.x*r.width*.26+'px,'+touchInput.y*r.height*.26+'px)'
}
for(const id of ['stick','fire','flip','bomb']){
  const el=$(id)
  el.onpointerdown=e=>{
    e.preventDefault()
    el.setPointerCapture(e.pointerId)
    if(id==='stick')stick(e)
    else if(id==='flip')turned=true
    else{touchInput[id]=true;if(id==='fire')tapped=true}
  }
  el.onpointermove=e=>{if(id==='stick'&&el.hasPointerCapture(e.pointerId))stick(e)}
  el.onlostpointercapture=()=>{
    if(id==='stick'){touchInput.x=touchInput.y=0;el.firstElementChild.style.transform=''}
    else touchInput[id]=false
  }
}
let last=0,acc=0
function animate(now){
  const delta=Math.min(.12,(now-last)/1000)
  last=now
  controller()
  if(!game)titleDust($('dust'),prefs.shake?now/1000:0)
  if(mode==='play'){
    acc+=delta
    while(acc>=1/60 && game.state==='play'){
      game.tick(input())
      acc-=1/60
    }
    draw($('world'),game,prefs.shake)
    hud()
    if(game.state==='shop')shop()
    else if(game.state!=='play')end()
  }else acc=0
  music(mode==='play'&&game.state==='play')
  requestAnimationFrame(animate)
}
updateAudio()
home()
requestAnimationFrame(animate)
