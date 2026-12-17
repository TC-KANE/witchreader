import {gzipSync} from 'node:zlib'
import {build} from 'esbuild'
import {readFileSync as read,writeFileSync,mkdirSync} from 'node:fs'
const js=(await build({entryPoints:['start.js'],inject:['./scoped.js'],bundle:true,write:false,minify:true,format:'iife',target:'chrome110',define:{'import.meta.url':'"file:///reader.js"'}})).outputFiles[0].text
let fonts=''
for(const [name,weight] of [['montserrat',500],['montserrat',700],['lora',400],['opendyslexic',400]]){
 const src=read('node_modules/@fontsource/'+name+'/files/'+name+'-latin-'+weight+'-normal.woff2','base64')
 fonts+='@font-face{font-family:'+name+';font-weight:'+weight+';src:url(data:font/woff2;base64,'+src+')}'
}
const ocrCore=gzipSync(read('node_modules/tesseract.js-core/tesseract-core-lstm.wasm.js')).toString('base64')
const ocrLang=read('node_modules/@tesseract.js-data/spa/4.0.0_best_int/spa.traineddata.gz','base64')
const models='<script type="application/octet-stream" id="ocr-core">'+ocrCore+'</script><script type="application/octet-stream" id="ocr-lang">'+ocrLang+'</script>'
mkdirSync('dist',{recursive:true})
writeFileSync('dist/WitchReader.html',read('index.html','utf8').replace('<body>',()=>'<body>'+models).replace('/*STYLE*/',()=>fonts+read('style.css','utf8')).replace('/*SCRIPT*/',()=>js.replace(/<\/script/gi,'<\\/script')))
import {copyFileSync} from 'node:fs';copyFileSync('THIRD_PARTY.txt','dist/licenses.txt')
