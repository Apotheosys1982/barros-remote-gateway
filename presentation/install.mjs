// Public distribution only. Keep application code, security policies and routing intact.
import fs from 'node:fs'
import path from 'node:path'
import {fileURLToPath} from 'node:url'
const base=fileURLToPath(new URL('.',import.meta.url))
export default function present(out){
 const head=fs.readFileSync(path.join(base,'head.html'),'utf8')
 const file=path.join(out,'index.html')
 const raw=fs.readFileSync(file,'utf8')
 if(!/<head[ >]/i.test(raw)||!raw.includes('</head>'))throw Error('Missing HTML head')
 const end=raw.indexOf('</head>')
 const html=raw.slice(0,end).replace(/<!-- Surface identity -->[\s\S]*?<!-- End identity -->/g,'').replace(/<(?:meta|link)\s[^>]*>/gi,t=>
 /\b(?:name|property)=["'](?:og:[^"']+|twitter:[^"']+|theme-color|application-name|apple-mobile-web-app-title)["']|\brel=["'](?:canonical|manifest|(?:shortcut )?icon|apple-touch-icon(?:-precomposed)?|mask-icon)["']/i.test(t)?'':t)
 fs.cpSync(path.join(base,'files'),out,{recursive:true})
 fs.writeFileSync(file,html.trimEnd()+'\n'+head+raw.slice(end))
}
