// Bundle local resources for direct file:// play without fetching modules.
import {readFileSync,writeFileSync,readdirSync} from 'node:fs'
const read=path=>readFileSync('public/'+path,'utf8')
const uri=path=>{
  const mime={woff2:'font/woff2',svg:'image/svg+xml',webp:'image/webp',m4a:'audio/mp4'}[path.split('.').pop()]
  return 'data:'+mime+';base64,'+readFileSync('public/'+path).toString('base64')
}
const css=read('style.css').replace(/url\(([^)]+)\)/g,(_,path)=>'url('+uri(path)+')')
const licenses=readdirSync('public/fonts').filter(name=>name.endsWith('.txt'))
  .map(name=>read('fonts/'+name)).join('\n')
const images=Object.fromEntries(readdirSync('public/art').filter(n=>n.endsWith('.webp')&&n!=='cover.webp').map(n=>[n.slice(0,-5),uri('art/'+n)]))
const code=['game','audio','render','navigation','main'].map(name=>read(name+'.js')
  .replace(/^import .*$/gm,'').replace(/^export /gm,'')).join('\n')
  .replace("'art/'+name+'.webp'",'('+JSON.stringify(images)+')[name]')
  .replace("'audio/music.m4a'",()=>JSON.stringify(uri('audio/music.m4a')))
const html=read('index.html').replace(/<link rel="preload".*\n/,'')
  .replace('</head>',()=>'<script type="text/plain" id="font-licenses">'+licenses+'</script></head>')
  .replace('art/title.svg',uri('art/title.svg')).replace('art/mark.svg',uri('art/mark.svg'))
  .replace('<link rel="stylesheet" href="style.css">',()=>'<style>'+css+'</style>')
  .replace('<script type="module" src="main.js"></script>',()=>'<script type="module">'+code+'</script>')
writeFileSync('Into Nowhere.html',html)
