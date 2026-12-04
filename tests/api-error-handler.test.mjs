import {test} from 'node:test'
import assert from 'node:assert/strict'
import {handleApiResponse,getApiErrorMessage,ApiError} from '../src/core/api/apiErrorHandler.ts'

test('CDN HTML is never retained or rendered on 502',async()=>{
  const html='<!DOCTYPE html><html><body>private IP and <script>secret</script></body></html>'
  for(const contentType of ['text/html','text/plain','application/octet-stream']){
    await assert.rejects(handleApiResponse(new Response(html,{status:502,headers:{'Content-Type':contentType}}),'/api/courier/miami-lockers','GET'),e=>{
      assert.equal(e.status,502)
      assert.equal(e.data,undefined)
      assert.match(getApiErrorMessage(e),/HTTP 502/)
      assert.doesNotMatch(getApiErrorMessage(e),/private IP|<html|script/)
      return true
    })
  }
})
test('structured client error remains available and server data is sanitized',async()=>{
  await assert.rejects(handleApiResponse(Response.json({code:'courier.sequence.not_enabled',message:'Numeración desactivada'},{status:409}),'/api/courier/miami-lockers','POST'),e=>e.code==='courier.sequence.not_enabled'&&e.message==='Numeración desactivada')
  await assert.rejects(handleApiResponse(Response.json({message:'<html>internal</html>'},{status:503}),'/api/courier/miami-lockers','GET'),e=>e.data===undefined&&getApiErrorMessage(e).includes('503'))
  assert.equal(getApiErrorMessage(new ApiError('<html>private</html>','/api','GET'), 'fallback'),'fallback')
})
