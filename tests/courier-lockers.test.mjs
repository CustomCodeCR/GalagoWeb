import {test} from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
const read=p=>readFileSync(p,'utf8')
test('Courier navigation and route are scoped; uses existing DH components',()=>{
  assert.match(read('src/core/router/index.ts'),/scope: 'galago.courier.lockers.view'/)
  assert.match(read('src/core/router/index.ts'),/!auth.hasScope\(to.meta.scope\)/)
  assert.match(read('src/shared/components/layouts/MainLayout.vue'),/auth.hasScope\('galago.courier.lockers.view'\)/)
  const view=read('src/views/courier/MiamiLockersView.vue')
  for(const name of ['DhDataTable','DhModal','DhInput','DhTextarea','DhButton','DhPageHeader','useRealtimeListRefresh'])assert.ok(view.includes(name))
  assert.ok(view.includes("admin.value&&scope('sequence.edit')"))
  assert.ok(view.includes("admin.value&&scope('import')"))
  assert.ok(view.includes('pendingNotification.get(item.id)'))
  assert.ok(view.includes('isEditing:()=>editing.value'))
})
test('Courier service calls authenticated shared API and protected PDF transport',()=>{
  const service=read('src/core/services/courierLockerService.ts')
  for(const path of ['/historical-import','/sequence','/hacienda/lookup','/pdf','/notifications?operationId='])assert.ok(service.includes(path))
  assert.ok(service.includes('fetchProtectedBlob'))
  assert.ok(service.includes('callEndpoint'))
})

test('SJO account is independent, optional for legacy imports and searchable',()=>{
  const view=read('src/views/courier/MiamiLockersView.vue')
  assert.ok(view.includes("sjoAccountNumber:''"))
  assert.ok(view.includes('row.sjoAccountNumber'))
  assert.ok(view.includes("key:'lockerNumber'"))
  assert.ok(view.includes('validSjo'))
  assert.ok(view.includes("latest[key]??''"))
  assert.ok(read('src/core/services/courierLockerService.ts').includes('sjoAccountNumber?:string'))
})

test('Dashboard and locker translations are present in both supported languages',()=>{
  const home=read('src/views/HomeView.vue')
  const view=read('src/views/courier/MiamiLockersView.vue')
  const keys=new Set([...((home+'\n'+view).matchAll(/t\('courier\.([A-Za-z0-9]+)'\)/g))].map(m=>m[1]))
  for(const lang of ['es','en']){
    const messages=JSON.parse(read('src/core/i18n/'+lang+'.json')).courier
    for(const key of keys) assert.ok(typeof messages[key]==='string'&&messages[key].trim(),lang+': '+key)
    for(const key of ['title','empty','sjoAccountNumber']) assert.ok(messages[key])
  }
})

test('Locker default address, automatic lookup and scoped deletion',()=>{
  const view=read('src/views/courier/MiamiLockersView.vue')
  assert.ok(view.includes('SJO609340'))
  assert.ok(view.includes('1350 NW 121ST AVE'))
  assert.ok(view.includes('lookupEpoch'))
  assert.ok(view.includes('setTimeout(()=>void lookup(),450)'))
  assert.ok(view.includes("scope('delete')"))
  assert.ok(view.includes('useDhConfirm'))
  assert.ok(read('src/core/services/courierLockerService.ts').includes("'DELETE'"))
})

 test('Only the customer name uses uppercase entry and lookup',()=>{
  const view=read('src/views/courier/MiamiLockersView.vue')
  assert.ok(view.includes('v-model="nameModel"'))
  assert.ok(view.includes('data.value.name=value.toUpperCase()'))
  assert.ok(view.includes('data.value.name=result.name.toUpperCase()'))
  assert.ok(view.includes('v-model="data.email"'))
})

test('Historical Excel preview confirms before import and uses DH file input',()=>{
  const view=read('src/views/courier/MiamiLockersView.vue')
  assert.ok(view.includes('api.previewExcel(encoded)'))
  assert.ok(view.includes('api.importExcel(excelBase64.value,reason.value.trim())'))
  assert.ok(view.includes('excelPreview.value.eligible>0'))
  assert.ok(view.includes('type="file"'))
  assert.ok(view.includes('haciendaStatus'))
  const input=read('src/shared/components/atoms/DhInput.vue')
  assert.ok(input.includes('props.uppercase'))
  assert.ok(input.includes("emit('file-selected'"))
})


test('Locker list keeps actions compact and secondary operations in the detail modal',()=>{
  const view=read('src/views/courier/MiamiLockersView.vue')
  const actions=view.split('#cell-actions')[1].split('</template>')[0]
  assert.ok(actions.includes('flex-nowrap'))
  assert.ok(actions.includes(':aria-label'))
  assert.ok(!actions.includes('courier.delete'))
  assert.ok(!actions.includes('courier.notify'))
  assert.ok(view.includes('@click="remove(selected)"'))
  assert.ok(view.includes('@click="notify(selected)"'))
  assert.ok(view.includes(':total="total"'))
})

 test('Hacienda status is not a list column; automatic lookup remains enabled',()=>{
  const view=read('src/views/courier/MiamiLockersView.vue')
  assert.ok(!view.includes("key:'haciendaStatus'"))
  assert.ok(!view.includes('#cell-haciendaStatus'))
  assert.ok(view.includes('setTimeout(()=>void lookup(),450)'))
  assert.ok(view.includes(':total="total"'))
})

 test('Assignment test is a separate scoped action and never creates a real locker',()=>{
  const view=read('src/views/courier/MiamiLockersView.vue')
  const send=view.split('async function sendTest(){')[1].split('async function pdf(')[0]
  assert.ok(send.includes('api.testAssignment'))
  assert.ok(!send.includes('api.create('))
  assert.ok(!send.includes('api.configure('))
  assert.ok(view.includes("admin.value&&scope('test-notification')"))
  assert.ok(view.includes('if(testOnly.value||!editAllowed.value'))
  assert.ok(view.includes('@click="openTest"'))
  assert.ok(read('src/core/services/courierLockerService.ts').includes('/test-assignment?operationId='))
})

 test('Granular UI gates match dedicated Courier endpoint scopes',()=>{
 const view=read('src/views/courier/MiamiLockersView.vue');
 for(const scope of ['view-detail','download-pdf','lookup-taxpayer','test-notification','subscribe','edit','sequence.view','sequence.edit'])assert.ok(view.includes("scope('"+scope+"')"),scope);
 assert.ok(!view.includes('courier.miami-locker.'));
 assert.ok(read('src/core/realtime/notificationRealtime.ts').includes("auth.hasScope('galago.courier.lockers.subscribe')"));
 })

 test('Realtime requires BOTH list and subscription grants',()=>{
 const source=read('src/core/realtime/notificationRealtime.ts');
 assert.ok(source.includes("!auth.isAuthenticated || !auth.hasScope(NOTIFICATION_HUB_SCOPES.subscribeResource) || !auth.hasScope('galago.courier.lockers.subscribe') || !auth.hasScope('galago.courier.lockers.view')"));
 })
