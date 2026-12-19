import fs from 'node:fs'
const assets=Object.fromEntries(fs.readdirSync('.').filter(file=>/\.(html|js|css|webp)$/.test(file)&&file!=='shim.js').map(file=>['/'+file,fs.readFileSync(file).toString('base64')]))
fs.writeFileSync('worker/index.js','const assets='+JSON.stringify(assets)+';\n'+fs.readFileSync('worker/main.mjs','utf8'))
