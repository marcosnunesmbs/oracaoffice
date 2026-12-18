// Creates one real Codex chat and sends two test messages. Run only intentionally.
import { chromium } from 'playwright'
import { execFile } from 'node:child_process'
import { promisify } from 'node:util'
import assert from 'node:assert/strict'
const exec=promisify(execFile)
const origin=process.env.OFFICE_URL || 'http://127.0.0.1:4317'
const cli=process.env.ORCA_CLI_COMMAND || 'orca'
async function orca(args){
 const {stdout}=await exec(cli,[...args,'--environment','local','--json'],{windowsHide:true,maxBuffer:32*1024*1024,timeout:60000})
 const r=JSON.parse(stdout)
 if(!r.ok)throw Error(r.error?.message)
 return r.result
}
const resume=process.argv.includes('--resume-test-session') ? process.argv[process.argv.indexOf('--resume-test-session')+1] : ''
if(!resume && !process.argv.includes('--create-test-session'))throw Error('Este teste cria uma sessão real. Use --create-test-session para executar.')
const browser=await chromium.launch({channel:process.env.BROWSER_CHANNEL || 'msedge',headless:true,args:['--use-angle=swiftshader','--enable-unsafe-swiftshader']})
try{
 const page=await browser.newPage({viewport:{width:1440,height:900}})
 const packets=[]
 const cdp=await page.context().newCDPSession(page)
 await cdp.send('Network.enable')
 cdp.on('Network.eventSourceMessageReceived',e=>{try{packets.push(JSON.parse(e.data))}catch{}})
 await page.goto(origin)
 await page.locator('.room-link').first().waitFor()
 let id=resume
 if(resume){
   const h=await orca(['agent','read','orca_session_id:'+resume])
   const turns=h.entries.filter(m=>m.role==='user')
   assert.ok(turns.length>=1)
   assert.ok(turns[0].text.startsWith('Teste de integração do Orca Office.'))
 }else{
   const receipt=await orca(['agent','launch','--agent','codex','--surface','chat','--worktree','path:'+process.cwd(),'--prompt','Teste de integração do Orca Office. Aguarde 15 segundos usando Start-Sleep, depois responda apenas MESA PRONTA. Não altere arquivos.'])
   const result=receipt.launch || receipt
   const outcome=result.outcome || result
   id=String(result.sessionId || outcome.sessionId || outcome.handle || '').replace(/^(orca_session_id:|structured-agent-session-)/,'')
 }
 assert.match(id,/^[a-f0-9-]{36}$/i,'ID de sessão inválido')
 console.log('Sessão de teste '+id)
 const snapshot=async()=>await (await fetch(origin+'/api/snapshot')).json()
 let person
 const deadline=Date.now()+180000
 while(Date.now()<deadline){
   const snap=await snapshot()
   person=snap.people.find(p=>p.id===id)
   if(person && person.state==='done' && (resume || packets.some(p=>p.notes?.some(n=>n.id===id))))break
   await page.waitForTimeout(500)
 }
 assert.ok(person?.state==='done','O escritório não observou o fim de turno da sessão de teste.')
 console.log('Primeiro turno encerrado no escritório.')
 const room=(await snapshot()).projects.find(r=>r.id===person.project)
 await page.locator('.room-link').filter({hasText:room.name}).click()
 await page.waitForTimeout(3600)
 await page.getByRole('button',{name:'Abrir agente '+person.title,exact:true}).evaluate(el=>el.click())
 await page.locator('#message').waitFor()
 const text='Confirmação de entrega do Orca Office. Aguarde 15 segundos com Start-Sleep e responda apenas RECEBIDO.'
 const startIndex=packets.length
 await page.locator('#message').fill(text)
 await page.getByRole('button',{name:'Enviar',exact:true}).click()
 await page.locator('.station form [role=status]').waitFor()
 console.log('Recibo da estação: '+await page.locator('.station form [role=status]').innerText())
 const finish=Date.now()+120000
 while(Date.now()<finish && !packets.slice(startIndex).some(p=>p.notes?.some(n=>n.id===id)))await page.waitForTimeout(500)
 assert.ok(packets.slice(startIndex).some(p=>p.notes?.some(n=>n.id===id)),'Balão do segundo turno ausente.')
 const history=await orca(['agent','read','orca_session_id:'+id])
 assert.equal(history.orcaSessionId,id)
 assert.ok(history.entries.some(m=>m.role==='user' && m.text===text),'Segunda mensagem ausente no histórico original.')
 console.log('Envio confirmado no histórico original do Orca.')
}finally{await browser.close()}
