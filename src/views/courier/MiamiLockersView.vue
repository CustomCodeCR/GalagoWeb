<script setup lang="ts">
import { computed, onBeforeUnmount, onMounted, ref, watch } from 'vue'
import { useI18n } from 'vue-i18n'
import { Archive, Plus, Search, RefreshCw, Settings, Download, Mail, Eye, Pencil, Trash2 } from 'lucide-vue-next'
import { DhButton, DhInput, DhTextarea } from '@/shared/components/atoms'
import { DhModal, DhPageHeader } from '@/shared/components/organisms'
import DhDataTable from '@/shared/components/molecules/DhDataTable.vue'
import { clampPage } from '@/shared/utils/tablePagination'
import { useAuthStore } from '@/core/stores/authStore'
import { courierLockerService as api, type Locker, type LockerData, type Sequence, type ImportRow, type ExcelImportPreview } from '@/core/services/courierLockerService'
import { useRealtimeListRefresh } from '@/core/realtime/useRealtimeListRefresh'
import { createUuid } from '@/core/utils/id'
import { useDhConfirm } from '@/core/composables/useDhConfirm'
const {t}=useI18n()
const auth=useAuthStore()
const {confirm}=useDhConfirm()
const scope=(suffix:string)=>auth.hasScope('galago.courier.'+(suffix.startsWith('sequence.')?suffix:'lockers.'+suffix))
const admin=computed(()=>['SuperAdmin','SuperUsuario','SuperUser'].some(role=>auth.hasRole(role)))
const canTest=computed(()=>admin.value&&scope('test-notification'))
const testOnly=ref(false)
const sendingTest=ref(false)
const pendingTest=ref<{operationId:string;payload:string}|null>(null)
const canRead=computed(()=>scope('view'))
const canDetail=computed(()=>scope('view-detail'))
const canSequence=computed(()=>admin.value&&scope('sequence.view'))
const canManage=computed(()=>admin.value&&scope('sequence.edit'))
const canImport=computed(()=>admin.value&&scope('import'))
const rows=ref<Locker[]>([]), total=ref(0), page=ref(1), pageSize=ref(25), search=ref(''), applied=ref('')
const loading=ref(false), busy=ref(false), error=ref(''), notice=ref(''), listFailed=ref(false)
const selected=ref<Locker|null>(null), dialog=ref(false), config=ref(false), importing=ref(false), confirming=ref(false)
const state=ref<Sequence|null>(null), next=ref(''), reason=ref(''), importText=ref('')
const blank=():Required<LockerData>=>({identification:'',sjoAccountNumber:'',executive:'',name:'',email:'',phone:'',address1USA:'',address2USA:'',phoneUSA:'',postalCodeUSA:'',cityUSA:'',stateUSA:''})
const defaults={sjoAccountNumber:'SJO609340',address1USA:'1350 NW 121ST AVE',address2USA:'STE 689 EDIFICIO IFS PUERTA 1',phoneUSA:'+1 (305) 714-0023',postalCodeUSA:'33182-1542',cityUSA:'Miami',stateUSA:'Florida'}
const excelBase64=ref(''), excelName=ref(''), excelPreview=ref<ExcelImportPreview|null>(null)
const data=ref<Required<LockerData>>(blank())
const nameModel=computed({get:()=>data.value.name.toUpperCase(),set:(value:string)=>{data.value.name=value.toUpperCase()}})
const mode=ref<'view'|'edit'|'create'>('create')
const lookupStatus=ref<'idle'|'loading'|'found'|'missing'|'failed'>('idle')
let lookupEpoch=0
let lookupTimer:ReturnType<typeof setTimeout>|undefined
let lookedUpId=''
let automaticName=''
const normalizedId=()=>data.value.identification.replace(/[\s-]/g,'')
const validId=()=>/^\d{9,12}$/.test(normalizedId())
function cancelLookup(){lookupEpoch++;clearTimeout(lookupTimer);lookupStatus.value='idle'}
onBeforeUnmount(cancelLookup)
const fields=(Object.keys(blank()) as (keyof LockerData)[])
const editAllowed=computed(()=>mode.value==='edit'?scope('edit'):mode.value==='create'&&(testOnly.value?canTest.value:scope('create')))
const validSjo=(value:string)=>!value.trim()||/^SJO[0-9]{1,29}$/i.test(value.trim())
const historical=computed(()=>!!selected.value?.historicalCode)
const formValid=computed(()=>(historical.value||!data.value.identification.trim()||validId())&&lookupStatus.value!=='loading'&&/^\d{5}(-\d{4})?$/.test(data.value.postalCodeUSA.trim())&&fields.every(k=>k==='sjoAccountNumber'?validSjo(data.value[k]):k==='identification'||(historical.value&&(k==='email'||k==='phone'))?true:data.value[k].trim().length>0))
const columns=computed(()=>[
  {key:'lockerNumber',label:t('courier.code'),width:'14%'},
  {key:'name',label:t('courier.name'),width:'33%'},
  {key:'email',label:t('courier.email'),width:'28%'},
  {key:'phone',label:t('courier.phone'),width:'15%'},
  {key:'actions',label:t('courier.actions'),width:'10%',align:'center' as const},
])
let requestEpoch=0
const pendingNotification=new Map<string,string>()
function failure(e:unknown) {
  const message=e instanceof Error?e.message:''
  const value=e as { code?:string; status?:number; statusCode?:number; response?:{code?:string} }|undefined
  const code=value?.code??value?.response?.code??message
  const status=value?.status??value?.statusCode
  if (status!==undefined&&status>=500) {error.value=t('courier.unavailable',{status});return}
  error.value=code.includes('not_enabled')?t('courier.notEnabled'):value?.status===409||value?.statusCode===409||code.includes('conflict')?t('courier.conflict'):t('courier.failed')+(message?' '+message:'')
}
async function reload(){
  if(!canRead.value){rows.value=[];total.value=0;return}
  const epoch=++requestEpoch
  loading.value=true;error.value=''
  try{
    const result=await api.list(page.value,applied.value,pageSize.value)
    if(epoch!==requestEpoch||!canRead.value)return
    if(!result||!Array.isArray(result.items)||!Number.isSafeInteger(result.total)||result.total<0) throw new Error(t('courier.invalidResponse'))
    total.value=result.total
    const validPage=clampPage(page.value,total.value,pageSize.value)
    if(validPage!==page.value){page.value=validPage;await reload();return}
    rows.value=result.items;listFailed.value=false
  }catch(e){if(epoch===requestEpoch){listFailed.value=true;failure(e)}}
  finally{if(epoch===requestEpoch)loading.value=false}
}
function doSearch(){applied.value=search.value.trim();page.value=1;void reload()}
function changePage(value:number){page.value=value;void reload()}
function changePageSize(value:number){pageSize.value=value;page.value=1;void reload()}
async function open(item?:Locker,edit=false){
  if(busy.value|| (item ? !canDetail.value||(edit&&!scope('edit')) : !scope('create')&&!canTest.value))return
  cancelLookup();lookedUpId='';automaticName=''
  error.value='';notice.value=''
  testOnly.value=false;pendingTest.value=null
  selected.value=item??null
  mode.value=item?(edit&&scope('edit')?'edit':'view'):'create'
  data.value=blank()
  if(item){
    busy.value=true
    try{
      const latest=await api.get(item.id)
      if(!canRead.value||!canDetail.value)return
      selected.value=latest
      for(const key of fields)data.value[key]=latest[key]??''
      lookedUpId=normalizedId()
    }catch(e){failure(e);return}finally{busy.value=false}
  }
  else Object.assign(data.value,defaults,{executive:auth.displayName??''})
  dialog.value=true
}
function close(){cancelLookup();dialog.value=false;testOnly.value=false;pendingTest.value=null}
async function openTest(){
  if(!canTest.value||busy.value)return
  confirming.value=false;config.value=false
  await open()
  testOnly.value=true
  Object.assign(data.value,{name:t('courier.testCustomer').toUpperCase(),phone:'00000000'})
}
async function lookup(){
  clearTimeout(lookupTimer)
  if(!dialog.value||!editAllowed.value||!scope('lookup-taxpayer')||!validId()||busy.value)return
  const epoch=++lookupEpoch,id=normalizedId(),nameBefore=data.value.name
  lookupStatus.value='loading'
  try{
    const result=await api.lookup(id)
    if(epoch!==lookupEpoch||!dialog.value||!scope('lookup-taxpayer')||id!==normalizedId())return
    lookedUpId=id
    if(result?.name){
      if(data.value.name===nameBefore){data.value.name=result.name.toUpperCase();automaticName=data.value.name}
      lookupStatus.value='found'
    }else lookupStatus.value='missing'
  }catch(e){
    if(epoch!==lookupEpoch||!dialog.value||!scope('lookup-taxpayer')||id!==normalizedId())return
    const value=e as {status?:number;statusCode?:number}
    lookupStatus.value=(value?.status??value?.statusCode)===404?'missing':'failed'
  }
}
watch(()=>[dialog.value,normalizedId(),mode.value],()=>{
  cancelLookup()
  if(!dialog.value||!editAllowed.value||!scope('lookup-taxpayer'))return
  if(normalizedId()===lookedUpId)return
  if(automaticName&&data.value.name===automaticName){data.value.name='';automaticName=''}
  if(validId())lookupTimer=setTimeout(()=>void lookup(),450)
})
async function remove(item:Locker){
  if(!scope('delete')||busy.value)return
  if(!await confirm({title:t('courier.delete'),message:t('courier.deleteHelp',{code:item.lockerNumber}),confirmLabel:t('courier.delete'),danger:true}))return
  if(!scope('delete')||busy.value)return
  busy.value=true;error.value=''
  try{await api.remove(item.id,item.revision);close();notice.value=t('courier.deleted');await reload()}
  catch(e){failure(e)}finally{busy.value=false}
}
async function save(){
  if(testOnly.value||!editAllowed.value||busy.value||!formValid.value)return
  busy.value=true;error.value=''
  try{data.value.name=data.value.name.toUpperCase();if(selected.value)await api.update(selected.value.id,selected.value.revision,data.value);else await api.create(data.value)
    close();notice.value=t(selected.value?'courier.saved':'courier.savedQueued');await reload()
  }catch(e){failure(e)}finally{busy.value=false}
}
const validTest=computed(()=>canTest.value&&mode.value==='create'&&formValid.value&&/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(data.value.email.trim()))
async function sendTest(){
  if(busy.value)return
  if(!validTest.value){error.value=t('courier.invalid');return}
  const payload=JSON.stringify(data.value)
  if(pendingTest.value?.payload!==payload)pendingTest.value={operationId:createUuid(),payload}
  const operationId=pendingTest.value.operationId
  busy.value=true;sendingTest.value=true;error.value='';notice.value=''
  try{
    const result=await api.testAssignment(JSON.parse(payload) as LockerData,operationId)
    if(!result||!(result.queued===true||result.duplicate===true))throw new Error(t('courier.invalidResponse'))
    close();notice.value=t('courier.testQueued')
  }catch(e){failure(e)}finally{sendingTest.value=false;busy.value=false}
}
async function pdf(item:Locker){
  if(!scope('download-pdf')||busy.value)return
  busy.value=true;error.value=''
  try{const blob=await api.pdf(item.id);const url=URL.createObjectURL(blob);const a=document.createElement('a');a.href=url;a.download='Asignacion-'+item.lockerNumber+'.pdf';a.click();window.setTimeout(()=>URL.revokeObjectURL(url),1000)}
  catch(e){failure(e)}finally{busy.value=false}
}
async function notify(item:Locker){
  if(!scope('notify')||busy.value||!canNotifyLocker(item))return
  const operationId=pendingNotification.get(item.id)??createUuid()
  pendingNotification.set(item.id,operationId)
  busy.value=true;error.value=''
  try{await api.notify(item.id,operationId);pendingNotification.delete(item.id);notice.value=t('courier.queued')}
  catch(e){failure(e)}finally{busy.value=false}
}
async function openConfig(){
  if(!canSequence.value||busy.value)return
  config.value=true;busy.value=true;error.value='';reason.value='';state.value=null
  try{state.value=await api.sequence();next.value=String(state.value.nextNumber)}
  catch(e){failure(e)}finally{busy.value=false}
}
const validSequence=computed(()=>!!state.value&&Number.isSafeInteger(Number(next.value))&&Number(next.value)>=state.value.nextNumber&&reason.value.trim().length>=3)
async function configure(){
  if(!canManage.value||!validSequence.value||!state.value||busy.value)return
  busy.value=true;error.value=''
  try{state.value=await api.configure(Number(next.value),state.value.nextNumber,reason.value.trim());confirming.value=false;config.value=false;notice.value=t('courier.saved');await reload()}
  catch(e){failure(e);confirming.value=false}finally{busy.value=false}
}
function resetExcel(){excelBase64.value='';excelName.value='';excelPreview.value=null}
function closeImport(){if(busy.value)return;importing.value=false;importText.value='';resetExcel()}
function openImport(){if(!canImport.value||state.value?.automaticEnabled!==false)return;importText.value='';resetExcel();reason.value='';error.value='';importing.value=true;config.value=false}
async function selectExcel(file:File|null){
  resetExcel();error.value=''
  if(!file||!canImport.value||!importing.value)return
  if(!file.name.toLowerCase().endsWith('.xlsx')||file.size>8*1024*1024){error.value=t('courier.invalidExcel');return}
  excelName.value=file.name;importText.value='';busy.value=true
  try{
    const encoded=await new Promise<string>((resolve,reject)=>{
      const reader=new FileReader()
      reader.onload=()=>typeof reader.result==='string'?resolve(reader.result.split(',')[1]??''):reject(new Error('FileReader'))
      reader.onerror=()=>reject(reader.error)
      reader.readAsDataURL(file)
    })
    if(!canImport.value||!importing.value)return
    const preview=await api.previewExcel(encoded)
    if(!canImport.value||!importing.value)return
    if(!preview||!Number.isInteger(preview.eligible)||!Array.isArray(preview.duplicateCodes))throw new Error(t('courier.invalidResponse'))
    excelBase64.value=encoded;excelPreview.value=preview
  }catch(e){resetExcel();failure(e)}finally{busy.value=false}
}
const importValid=computed(()=>reason.value.trim().length>=3&&(excelPreview.value?excelPreview.value.eligible>0:!excelName.value&&!!importText.value.trim()))
const canNotifyLocker=(item:Locker)=>/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(item.email.trim())
function parseRows():ImportRow[]{
  const parsed:unknown=JSON.parse(importText.value)
  if(!Array.isArray(parsed)||parsed.length<1||parsed.length>500||!parsed.every(r=>r&&typeof r.lockerNumber==='string'&&/^CF\d+$/i.test(r.lockerNumber)&&r.data&&fields.every(k=>k==='sjoAccountNumber'?(r.data[k]==null||typeof r.data[k]==='string'&&validSjo(r.data[k])):k==='identification'||k==='email'||k==='phone'?typeof r.data[k]==='string':k==='cityUSA'||k==='stateUSA'?(r.data[k]==null||typeof r.data[k]==='string'&&r.data[k].trim()):typeof r.data[k]==='string'&&r.data[k].trim())))throw new Error(t('courier.invalidJson'))
  return parsed as ImportRow[]
}
async function importBatch(){
  if(!canImport.value||busy.value||!importValid.value)return
  if(excelPreview.value&&excelBase64.value){
    busy.value=true;error.value=''
    try{
      const result=await api.importExcel(excelBase64.value,reason.value.trim())
      notice.value=t('courier.excelResult',{imported:result.imported,existing:result.alreadyExisting,pending:result.haciendaPending})
      importing.value=false;resetExcel();await reload()
    }catch(e){failure(e)}finally{busy.value=false}
    return
  }
  let batch:ImportRow[]
  try{batch=parseRows()}catch{error.value=t('courier.invalidJson');return}
  busy.value=true;error.value=''
  try{const result=await api.importRows(batch,reason.value.trim());notice.value=t('courier.imported')+': '+result.length;importing.value=false;importText.value='';await reload()}
  catch(e){failure(e)}finally{busy.value=false}
}
const editing=computed(()=>dialog.value||config.value||importing.value||confirming.value||busy.value)
useRealtimeListRefresh({prefixes:['/api/courier/miami-lockers'],refresh:()=>scope('subscribe')?reload():undefined,isEditing:()=>editing.value})
watch(canDetail,allowed=>{if(!allowed&&selected.value){close();selected.value=null;data.value=blank()}})
watch(canImport,allowed=>{if(!allowed){importing.value=false;importText.value='';resetExcel()}})
watch(canRead,allowed=>{if(!allowed){requestEpoch++;rows.value=[];total.value=0;dialog.value=false;config.value=false;importing.value=false;confirming.value=false;data.value=blank();importText.value='';resetExcel()}})
onMounted(reload)
</script>
<template>
  <section v-if="canRead" class="space-y-6">
    <DhPageHeader :title="t('courier.lockers')" :subtitle="t('courier.subtitle')" :icon="Archive" hide-excel-export>
      <template #actions>
        <DhButton v-if="canSequence" :label="t('courier.sequence')" :icon="Settings" variant="secondary" @click="openConfig"/>
        <DhButton v-if="scope('create')" :label="t('courier.new')" :icon="Plus" :disabled="busy" @click="open()"/>
      </template>
    </DhPageHeader>
    <p v-if="notice" role="status" class="text-sm text-[var(--dh-text)]">{{notice}}</p>
    <p v-if="error&&!editing" role="alert" class="text-sm text-red-500">{{error}}</p>
    <section class="min-w-0 space-y-4">
      <form class="flex flex-wrap items-end gap-3" @submit.prevent="doSearch">
        <div class="min-w-0 flex-1"><DhInput v-model="search" :placeholder="t('courier.search')" :icon="Search" type="search"/></div>
        <DhButton :label="t('courier.refresh')" :icon="RefreshCw" type="submit" variant="secondary" :loading="loading"/>
      </form>
      <p v-if="!listFailed" role="status" class="text-xs font-semibold text-[var(--dh-text-muted)]">{{t('courier.lockers')}} · {{total.toLocaleString()}}</p>
      <DhDataTable :rows="rows" :columns="columns" :loading="loading" :page="page" :page-size="pageSize" :total="total" :pagination-unavailable="listFailed" @update:page="changePage" @update:page-size="changePageSize" :empty-text="listFailed?t('courier.listUnavailable'):undefined" @row-click="row=>open(row)">
        <template #cell-lockerNumber="{row}">
          <div class="min-w-0 space-y-1">
            <span class="block font-black text-[var(--dh-primary)]">{{row.lockerNumber}}</span>
            <span v-if="row.sjoAccountNumber" class="block text-xs text-[var(--dh-text-muted)]">{{row.sjoAccountNumber}}</span>
          </div>
        </template>
        <template #cell-name="{row}">
          <div class="min-w-0 space-y-1">
            <span class="block font-semibold text-[var(--dh-text)] [overflow-wrap:anywhere]">{{String(row.name??'').toUpperCase()}}</span>
            <span v-if="row.identification" class="block text-xs text-[var(--dh-text-muted)]">{{row.identification}}</span>
          </div>
        </template>
        <template #cell-email="{row}"><span class="block min-w-0 [overflow-wrap:anywhere]">{{row.email || '—'}}</span></template>
        <template #cell-phone="{row}"><span class="block [overflow-wrap:anywhere]">{{row.phone || '—'}}</span></template>
        <template #cell-actions="{row}">
          <div data-row-action class="flex flex-nowrap items-center justify-center gap-1">
            <DhButton v-if="canDetail" :aria-label="t('courier.detail')" :title="t('courier.detail')" :icon="Eye" size="sm" variant="secondary" :disabled="busy" @click.stop="open(row)"/>
            <DhButton v-if="canDetail&&scope('edit')" :aria-label="t('courier.edit')" :title="t('courier.edit')" :icon="Pencil" size="sm" variant="ghost" :disabled="busy" @click.stop="open(row,true)"/>
            <DhButton v-if="scope('download-pdf')" :aria-label="t('courier.pdf')" :title="t('courier.pdf')" :icon="Download" size="sm" variant="ghost" :disabled="busy" @click.stop="pdf(row)"/>
          </div>
        </template>
      </DhDataTable>
    </section>
    <DhModal :open="dialog" :title="testOnly?t('courier.testTitle'):selected?selected.lockerNumber+' · '+t(editAllowed?'courier.edit':'courier.detail'):t('courier.new')" size="lg" @close="!busy&&close()">
      <form class="space-y-5" @submit.prevent="save">
        <section class="space-y-3">
          <h3 class="font-bold text-[var(--dh-text)]">{{t('courier.customerSection')}}</h3>
          <div class="grid gap-3 sm:grid-cols-2">
            <DhInput v-model="data.identification" :label="t('courier.identification')" :disabled="!editAllowed||busy"/>
            <DhInput v-model="nameModel" uppercase :label="t('courier.name')" :disabled="!editAllowed||busy"/>
            <div v-if="editAllowed&&scope('lookup-taxpayer')" class="sm:col-span-2 flex flex-wrap items-center gap-2">
              <p class="flex-1 text-xs text-[var(--dh-text-muted)]" role="status">{{t('courier.lookup'+lookupStatus)}}</p>
              <DhButton v-if="validId()" :label="t('courier.lookup')" :icon="RefreshCw" size="sm" variant="secondary" :loading="lookupStatus==='loading'" :disabled="busy" @click="lookup"/>
            </div>
            <DhInput v-model="data.email" :label="t('courier.email')" :type="historical?'text':'email'" :disabled="!editAllowed||busy"/>
            <DhInput v-model="data.phone" :label="t('courier.phone')" :disabled="!editAllowed||busy"/>
            <DhInput v-model="data.executive" :label="t('courier.executive')" :disabled="!editAllowed||busy"/>
          </div>
        </section>
        <section class="space-y-3 border-t border-[var(--dh-border)] pt-4">
          <div class="flex flex-wrap items-center justify-between gap-2">
            <h3 class="font-bold text-[var(--dh-text)]">{{t('courier.shippingSection')}}</h3>
            <DhButton v-if="editAllowed" :label="t('courier.restoreDefaults')" size="sm" variant="ghost" :disabled="busy" @click="Object.assign(data,defaults)"/>
          </div>
          <p class="text-xs text-[var(--dh-text-muted)]">{{t('courier.shippingHelp')}}</p>
          <div class="grid gap-3 sm:grid-cols-2">
            <DhInput v-for="key in (['sjoAccountNumber','phoneUSA','address1USA','address2USA','cityUSA','stateUSA','postalCodeUSA'] as const)" :key="key" v-model="data[key]" :label="t('courier.'+key)" :disabled="!editAllowed||busy"/>
          </div>
          <p v-if="!validSjo(data.sjoAccountNumber)" role="alert" class="text-sm text-red-500">{{t('courier.invalidSjo')}}</p>
          <p class="text-xs text-[var(--dh-text-muted)]">{{t('courier.shippingPreview')}}: {{data.address1USA}}, {{data.address2USA.replace(/(?:^|\s+)SJO\d+$/i,'').trim()}} {{data.sjoAccountNumber}}, {{data.cityUSA}}, {{data.stateUSA}} {{data.postalCodeUSA}}, United States</p>
        </section>
        <p v-if="selected?.historicalCode" class="text-xs text-[var(--dh-text-muted)]">{{t('courier.haciendaStatus')}}: {{t('courier.haciendaState'+(selected.haciendaStatus??'notRequested'))}}</p>
        <p v-if="selected" class="text-xs text-[var(--dh-text-muted)]">{{t('courier.created')}}: {{new Date(selected.createdAtUtc).toLocaleString()}}</p>
        <p v-if="mode==='create'&&!testOnly" class="text-sm text-[var(--dh-text-muted)]">{{t('courier.autoEmail')}}</p>
        <p v-if="mode==='create'&&canTest" class="text-sm text-[var(--dh-text-muted)]">{{t('courier.testHelp')}}</p>
        <p v-if="mode==='create'&&canTest&&data.email" class="text-sm text-[var(--dh-text)]">{{t('courier.testRecipient',{email:data.email})}}</p>
        <p v-if="error" role="alert" class="text-sm text-red-500">{{error}}</p>
        <div class="flex flex-wrap justify-end gap-2">
          <DhButton v-if="selected&&mode==='view'&&scope('delete')" :label="t('courier.delete')" :icon="Trash2" variant="danger" :disabled="busy" class="mr-auto" @click="remove(selected)"/>
          <DhButton :label="t('courier.close')" variant="secondary" :disabled="busy" @click="close"/>
          <DhButton v-if="selected&&mode==='view'&&scope('edit')" :label="t('courier.edit')" :icon="Pencil" @click="mode='edit'"/>
          <DhButton v-if="selected&&mode==='view'&&scope('download-pdf')" :label="t('courier.pdf')" :icon="Download" variant="secondary" :disabled="busy" @click="pdf(selected)"/>
          <DhButton v-if="selected&&mode==='view'&&scope('notify')" :label="t('courier.notify')" :icon="Mail" variant="secondary" :disabled="busy||!canNotifyLocker(selected)" @click="notify(selected)"/>
          <DhButton v-if="mode==='create'&&canTest" :label="t('courier.testSend')" :icon="Mail" type="button" :variant="testOnly?'primary':'secondary'" :disabled="!validTest||busy" :loading="sendingTest" @click.stop="sendTest"/>
          <DhButton v-if="editAllowed&&!testOnly" :label="t(mode==='create'?'courier.createSend':'courier.save')" type="submit" :disabled="!formValid||busy" :loading="busy&&!sendingTest"/>
        </div>
      </form>
    </DhModal>
    <DhModal :open="config" :title="t('courier.sequence')" size="md" @close="!busy&&(config=false)">
      <div class="space-y-4">
        <p v-if="state" class="font-semibold text-[var(--dh-text)]">{{t(state.automaticEnabled?'courier.active':'courier.inactive')}}</p>
        <p v-if="state">{{t('courier.highest')}}: {{state.highestExistingNumber?'CF'+state.highestExistingNumber:'—'}}</p>
        <DhInput v-if="state" v-model="next" :label="t('courier.next')" type="number" :min="state.nextNumber" :disabled="!canManage||busy"/>
        <DhTextarea v-if="canManage" v-model="reason" :label="t('courier.reason')" :disabled="busy"/>
        <p v-if="error" role="alert" class="text-sm text-red-500">{{error}}</p>
        <div class="flex flex-wrap justify-end gap-2">
          <DhButton v-if="canImport&&state&&!state.automaticEnabled" :label="t('courier.import')" variant="secondary" :disabled="busy" @click="openImport"/>
          <DhButton v-if="canTest" :label="t('courier.testTitle')" :icon="Mail" variant="secondary" :disabled="busy" @click="openTest"/>
          <DhButton v-if="canManage" :label="t('courier.activate')" :disabled="!validSequence||busy" @click="confirming=true"/>
        </div>
      </div>
    </DhModal>
    <DhModal :open="confirming" :title="t('courier.confirmSequence')" priority @close="!busy&&(confirming=false)">
      <p>{{t('courier.confirmHelp')}} CF{{next}}</p>
      <p v-if="canTest" class="mt-3 text-sm text-[var(--dh-text-muted)]">{{t('courier.testHelp')}}</p>
      <template #footer><div class="flex flex-wrap justify-end gap-2"><DhButton v-if="canTest" :label="t('courier.testTitle')" :icon="Mail" variant="secondary" :disabled="busy" @click="openTest"/><DhButton :label="t('courier.close')" variant="secondary" :disabled="busy" @click="confirming=false"/><DhButton :label="t('courier.activate')" :loading="busy" @click="configure"/></div></template>
    </DhModal>
    <DhModal :open="importing" :title="t('courier.import')" size="lg" @close="closeImport">
      <div class="space-y-4">
        <p class="text-sm text-[var(--dh-text-muted)]">{{t('courier.importHelp')}}</p>
        <DhInput type="file" :model-value="null" accept=".xlsx,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet" :label="t('courier.excelFile')" :disabled="busy" @file-selected="selectExcel"/>
        <p v-if="excelName" class="text-sm text-[var(--dh-text-muted)]">{{excelName}}</p>
        <section v-if="excelPreview" class="space-y-3 rounded-2xl border border-[var(--dh-border)] p-4">
          <h3 class="font-bold text-[var(--dh-text)]">{{t('courier.excelPreview')}}</h3>
          <dl class="grid grid-cols-2 gap-3 text-sm">
            <template v-for="key in (['totalRows','eligible','withoutCf','invalidCf','duplicateRows','invalidRows','withValidIdentification','withoutIdentification','invalidIdentification','missingEmail','missingPhone','highestNumber'] as const)" :key="key">
              <dt class="text-[var(--dh-text-muted)]">{{t('courier.excel'+key)}}</dt><dd class="text-right font-semibold tabular-nums text-[var(--dh-text)]">{{excelPreview[key].toLocaleString()}}</dd>
            </template>
          </dl>
          <details v-if="excelPreview.duplicateCodes.length" class="text-sm text-[var(--dh-text-muted)]">
            <summary class="cursor-pointer">{{t('courier.excelDuplicateCodes')}} ({{excelPreview.duplicateCodes.length}})</summary>
            <p class="mt-2 break-words max-h-40 overflow-auto">{{excelPreview.duplicateCodes.join(', ')}}</p>
          </details>
          <p class="text-xs text-[var(--dh-text-muted)]">{{t('courier.excelSafeguards')}}</p>
        </section>
        <details v-if="!excelName&&!excelPreview" class="text-sm text-[var(--dh-text-muted)]">
          <summary class="cursor-pointer">{{t('courier.importRows')}}</summary>
          <DhTextarea v-model="importText" :label="t('courier.importRows')" :rows="6" :disabled="busy"/>
        </details>
        <DhTextarea v-model="reason" :label="t('courier.reason')" :disabled="busy"/>
        <p v-if="error" role="alert" class="text-sm text-red-500">{{error}}</p>
        <div class="flex justify-end gap-2"><DhButton :label="t('courier.close')" variant="secondary" :disabled="busy" @click="closeImport"/><DhButton :label="t('courier.confirmImport')" :loading="busy" :disabled="!importValid" @click="importBatch"/></div>
      </div>
    </DhModal>
  </section>
</template>
