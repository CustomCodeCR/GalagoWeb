import {test} from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import ts from 'typescript'

const read=p=>readFileSync(p,'utf8')
const ref=value=>({value})
const operationId='d49fd20a-e8ef-46ed-8b3f-a39ca874d266'
const input={name:'CLIENTE DE PRUEBA',email:'test@example.invalid',phone:'00000000'}

function setup(transport){
  // Execute the actual Vue action and real API adapter, mocking only the authenticated transport.
  const serviceSource=read('src/core/services/courierLockerService.ts').replace(/^import .*$/gm,'').replace('export const courierLockerService','const courierLockerService')
  const serviceJs=ts.transpileModule(serviceSource,{compilerOptions:{target:ts.ScriptTarget.ES2022,module:ts.ModuleKind.None}}).outputText
  const api=new Function('exports','callEndpoint','fetchProtectedBlob','createUuid',serviceJs+'\nreturn courierLockerService;')({},transport,()=>{},()=>operationId)
  const source=read('src/views/courier/MiamiLockersView.vue')
  const start=source.indexOf('async function sendTest(){')
  const end=source.indexOf('async function pdf(',start)
  assert.ok(start>=0&&end>start)
  assert.match(source,/@click\.stop="sendTest"/)
  const js=ts.transpileModule(source.slice(start,end),{compilerOptions:{target:ts.ScriptTarget.ES2022,module:ts.ModuleKind.None}}).outputText
  const state={validTest:ref(true),busy:ref(false),data:ref({...input}),pendingTest:ref(null),sendingTest:ref(false),error:ref(''),notice:ref('')}
  let closed=0
  const close=()=>{closed++;state.pendingTest.value=null}
  const failure=e=>{state.error.value=e.message}
  const fn=new Function('exports',...Object.keys(state),'api','createUuid','t','close','failure',js+'\nreturn sendTest;')({},...Object.values(state),api,()=>operationId,x=>x,close,failure)
  return {state,fn,closed:()=>closed}
}

test('send test directly reaches POST adapter, locks duplicate clicks, and shows accepted status',async()=>{
  let release;const calls=[]
  const {state,fn,closed}=setup((endpoint,args)=>{calls.push({endpoint,args});return new Promise(resolve=>{release=resolve})})
  const first=fn()
  assert.equal(state.sendingTest.value,true)
  await fn()
  assert.equal(calls.length,1)
  assert.deepEqual(calls[0],{endpoint:{method:'POST',path:'/api/courier/miami-lockers/test-assignment?operationId='+operationId},args:{body:input,idempotencyKey:operationId}})
  release({queued:true,duplicate:false});await first
  assert.equal(state.sendingTest.value,false)
  assert.equal(state.busy.value,false)
  assert.equal(state.notice.value,'courier.testQueued')
  assert.equal(closed(),1)
})

test('test send displays transport error and retries with same operation ID',async()=>{
  const ids=[];const {state,fn,closed}=setup(async(endpoint,args)=>{ids.push(args.idempotencyKey);if(ids.length===1)throw Error('HTTP 503');return {queued:false,duplicate:true}})
  await fn()
  assert.equal(state.error.value,'HTTP 503')
  assert.equal(state.busy.value,false)
  assert.equal(closed(),0)
  await fn()
  assert.deepEqual(ids,[operationId,operationId])
  assert.equal(state.notice.value,'courier.testQueued')
  assert.equal(closed(),1)
})

test('invalid or unacknowledged test is never reported as sent',async()=>{
  let calls=0
  const {state,fn,closed}=setup(async()=>{calls++;return {}})
  state.validTest.value=false;await fn()
  assert.equal(calls,0);assert.equal(state.error.value,'courier.invalid')
  state.validTest.value=true;await fn()
  assert.equal(calls,1);assert.equal(closed(),0)
  assert.equal(state.error.value,'courier.invalidResponse')
})
