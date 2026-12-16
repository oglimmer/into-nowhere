let ctx,master,noise,nextBeat=0,beat=0
export const mix={muted:false,music:true,effects:true}
export function enableAudio(){
  if(!window.AudioContext)return
  if(!ctx){
    ctx=new AudioContext()
    master=ctx.createGain();master.connect(ctx.destination)
    noise=ctx.createBuffer(1,ctx.sampleRate,ctx.sampleRate)
    const data=noise.getChannelData(0)
    for(let i=0;i<data.length;i++) data[i]=Math.random()*2-1
  }
  if(ctx.state==='suspended')ctx.resume().catch(()=>{})
  master.gain.value=mix.muted?0:.42
}
function tone(type,f,end,duration,volume,delay=0){
  const start=ctx.currentTime+delay, gain=ctx.createGain()
  const source=type==='noise'?ctx.createBufferSource():ctx.createOscillator()
  if(type==='noise')source.buffer=noise
  else{
    source.type=type
    source.frequency.setValueAtTime(f,start)
    source.frequency.exponentialRampToValueAtTime(end,start+duration)
  }
  gain.gain.setValueAtTime(.0001,start)
  gain.gain.exponentialRampToValueAtTime(volume,start+.009)
  gain.gain.exponentialRampToValueAtTime(.0001,start+duration)
  source.connect(gain);gain.connect(master)
  source.start(start);source.stop(start+duration)
}
export function sound(event){
  if(!ctx||mix.muted||!mix.effects)return
  switch(event){
    case 'shot':tone('triangle',920,120,.145,.12);break
    case 'enemy':tone('sawtooth',260,95,.29,.05);break
    case 'lock':
      tone('sine',480,720,.26,.17);tone('sine',720,1080,.4,.15,.28);break
    case 'dash':tone('triangle',1100,48,.38,.21);break
    case 'snap':
      tone('noise',0,0,.2,.2);tone('triangle',1600,130,.67,.26);break
    case 'fuse':
      for(const delay of [0,.12,.24])tone('square',540,1050,.1,.07,delay)
      break
    case 'coin':tone('sine',1120,1640,.14,.12);break
    case 'turn':tone('triangle',133,470,.24,.14);break
    case 'crash':
      tone('noise',0,0,.85,.43);tone('sawtooth',115,24,.87,.27)
      tone('sine',92,26,.76,.65);tone('noise',0,0,.4,.19,.16);break
    case 'respawn':
      tone('triangle',118,925,.78,.28)
      tone('sine',370,740,.54,.16,.28);tone('sine',880,1320,.47,.12,.58);break
    case 'hit':case 'explosion':
      tone('noise',0,0,.35,.21);tone('sawtooth',event==='hit'?180:82,26,.48,.29);break
    case 'buy':case 'won':
      ;[440,660,880,1320].forEach((f,i)=>tone('sine',f,f,.4,.19,i*.088));break
    case 'alarm':case 'lost':
      ;[280,225,164,92].forEach((f,i)=>tone('sawtooth',f,f*.5,.68,.14,i*.21));break
    default:tone('sine',440,735,.12,.17)
  }
}
export function music(boss){
  if(!ctx||mix.muted||!mix.music||ctx.currentTime<nextBeat)return
  nextBeat=ctx.currentTime+(boss?.119:.159)
  const base=[55,55,51.91,46.25,55,55,61.74,58.27][Math.floor(beat/16)%8]
  if(beat%16===0){
    tone('triangle',base,base*.994,3.8,.26)
    tone('sine',base*3,base*2.99,3,.1)
  }
  if(beat%4===0) tone('sine',112,32,.34,.5)
  if(beat%8===4)tone('noise',0,0,.23,.06)
  if(beat%2===0)tone('triangle',base*[2,2,4,3,2,4,6,3][beat/2%8],base*2,.24,.13)
  if(beat%4===3)tone('noise',0,0,.045,.04)
  beat++
}
