<script setup lang="ts">
import { computed, onMounted, ref, watch } from 'vue'
import { useI18n } from 'vue-i18n'
import { Archive, Plus, Search, RefreshCw, Settings, Download, Mail } from 'lucide-vue-next'
import { DhButton, DhInput, DhTextarea } from '@/shared/components/atoms'
import { DhModal, DhPageHeader } from '@/shared/components/organisms'
import DhDataTable from '@/shared/components/molecules/DhDataTable.vue'
import { useAuthStore } from '@/core/stores/authStore'
import { courierLockerService as api, type Locker, type LockerData, type Sequence, type ImportRow } from '@/core/services/courierLockerService'
import { useRealtimeListRefresh } from '@/core/realtime/useRealtimeListRefresh'
import { createUuid } from '@/core/utils/id'
const {t}=useI18n()
const auth=useAuthStore()
const scope=(suffix:string)=>auth.hasScope('courier.miami-locker.'+suffix)
const admin=computed(()=>['SuperAdmin','SuperUsuario','SuperUser'].some(role=>auth.hasRole(role)))
const canRead=computed(()=>scope('read'))
const canSequence=computed(()=>admin.value&&scope('sequence.read'))
const canManage=computed(()=>admin.value&&scope('sequence.manage'))
const canImport=computed(()=>admin.value&&scope('import'))
const rows=ref<Locker[]>([]), total=ref(0), page=ref(1), search=ref(''), applied=ref('')
const loading=ref(false), busy=ref(false), error=ref(''), notice=ref(''), listFailed=ref(false)
const selected=ref<Locker|null>(null), dialog=ref(false), config=ref(false), importing=ref(false), confirming=ref(false)
const state=ref<Sequence|null>(null), next=ref(''), reason=ref(''), importText=ref('')
const blank=():Required<LockerData>=>({identification:'',sjoAccountNumber:'',executive:'',name:'',email:'',phone:'',address1USA:'',address2USA:'',phoneUSA:'',postalCodeUSA:''})
const data=ref<Required<LockerData>>(blank())
const fields=(Object.keys(blank()) as (keyof LockerData)[])
const editAllowed=computed(()=>selected.value?scope('update'):scope('create'))
const validSjo=(value:string)=>!value.trim()||/^SJO[0-9]{1,29}$/i.test(value.trim())
const formValid=computed(()=>fields.every(k=>k==='sjoAccountNumber'?validSjo(data.value[k]):data.value[k].trim().length>0))
const columns=computed(()=>['lockerNumber','sjoAccountNumber','identification','name','executive','email','phone','actions'].map(key=>({key,label:t('courier.'+(key==='lockerNumber'?'code':key))})))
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
    const result=await api.list(page.value,applied.value)
    if(epoch!==requestEpoch||!canRead.value)return
    if(!result||!Array.isArray(result.items)||!Number.isSafeInteger(result.total)||result.total<0) throw new Error(t('courier.invalidResponse'))
    rows.value=result.items;total.value=result.total;listFailed.value=false
    if(page.value>1&&rows.value.length===0){page.value--;await reload()}
  }catch(e){if(epoch===requestEpoch){listFailed.value=true;failure(e)}}
  finally{if(epoch===requestEpoch)loading.value=false}
}
function doSearch(){applied.value=search.value.trim();page.value=1;void reload()}
function turn(delta:number){page.value+=delta;void reload()}
async function open(item?:Locker){
  error.value='';notice.value=''
  selected.value=item??null
  data.value=blank()
  if(item)for(const key of fields)data.value[key]=item[key]??''
  else data.value.executive=auth.displayName??''
  dialog.value=true
}
async function lookup(){
  if(!scope('create')||selected.value||busy.value)return
  busy.value=true;error.value=''
  try{const result=await api.lookup(data.value.identification.trim());if(result?.name)data.value.name=result.name;else error.value=t('courier.missing')}
  catch(e){failure(e)}finally{busy.value=false}
}
async function save(){
  if(!editAllowed.value||busy.value||!formValid.value)return
  busy.value=true;error.value=''
  try{if(selected.value)await api.update(selected.value.id,selected.value.revision,data.value);else await api.create(data.value)
    dialog.value=false;notice.value=t('courier.saved');await reload()
  }catch(e){failure(e)}finally{busy.value=false}
}
async function pdf(item:Locker){
  if(!canRead.value||busy.value)return
  busy.value=true;error.value=''
  try{const blob=await api.pdf(item.id);const url=URL.createObjectURL(blob);const a=document.createElement('a');a.href=url;a.download='Asignacion-'+item.lockerNumber+'.pdf';a.click();window.setTimeout(()=>URL.revokeObjectURL(url),1000)}
  catch(e){failure(e)}finally{busy.value=false}
}
async function notify(item:Locker){
  if(!scope('notify')||busy.value)return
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
function openImport(){if(!canImport.value||state.value?.automaticEnabled!==false)return;importText.value='';reason.value='';importing.value=true;config.value=false}
function parseRows():ImportRow[]{
  const parsed:unknown=JSON.parse(importText.value)
  if(!Array.isArray(parsed)||parsed.length<1||parsed.length>500||!parsed.every(r=>r&&typeof r.lockerNumber==='string'&&/^CF[1-9]\d*$/.test(r.lockerNumber)&&r.data&&fields.every(k=>k==='sjoAccountNumber'?(r.data[k]==null||typeof r.data[k]==='string'&&validSjo(r.data[k])):typeof r.data[k]==='string'&&r.data[k].trim())))throw new Error(t('courier.invalidJson'))
  return parsed as ImportRow[]
}
async function importBatch(){
  if(!canImport.value||busy.value||reason.value.trim().length<3)return
  let batch:ImportRow[]
  try{batch=parseRows()}catch{error.value=t('courier.invalidJson');return}
  busy.value=true;error.value=''
  try{const result=await api.importRows(batch,reason.value.trim());notice.value=t('courier.imported')+': '+result.length;importing.value=false;importText.value='';await reload()}
  catch(e){failure(e)}finally{busy.value=false}
}
const editing=computed(()=>dialog.value||config.value||importing.value||confirming.value||busy.value)
useRealtimeListRefresh({prefixes:['/api/courier/miami-lockers'],refresh:reload,isEditing:()=>editing.value})
watch(canRead,allowed=>{if(!allowed){requestEpoch++;rows.value=[];total.value=0;dialog.value=false;config.value=false;importing.value=false;confirming.value=false;data.value=blank();importText.value=''}})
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
    <section class="dh-glass dh-liquid rounded-[32px] p-4 sm:p-6 space-y-4">
      <form class="flex flex-wrap items-end gap-3" @submit.prevent="doSearch">
        <div class="min-w-0 flex-1"><DhInput v-model="search" :placeholder="t('courier.search')" :icon="Search" type="search"/></div>
        <DhButton :label="t('courier.refresh')" :icon="RefreshCw" type="submit" variant="secondary" :loading="loading"/>
      </form>
      <DhDataTable :rows="rows" :columns="columns" :loading="loading" :empty-text="listFailed?t('courier.listUnavailable'):undefined" @row-click="open">
        <template #cell-lockerNumber="{row}"><span class="font-black text-[var(--dh-primary)]">{{row.lockerNumber}}</span></template>
        <template #cell-sjoAccountNumber="{row}">{{row.sjoAccountNumber || "—"}}</template>
        <template #cell-actions="{row}">
          <div class="flex flex-wrap gap-2">
            <DhButton :label="t(scope('update')?'courier.edit':'courier.detail')" size="sm" variant="secondary" @click="open(row)"/>
            <DhButton :label="t('courier.pdf')" :icon="Download" size="sm" variant="ghost" :disabled="busy" @click="pdf(row)"/>
            <DhButton v-if="scope('notify')" :label="t('courier.notify')" :icon="Mail" size="sm" variant="ghost" :disabled="busy" @click="notify(row)"/>
          </div>
        </template>
      </DhDataTable>
      <div class="flex flex-wrap items-center justify-between gap-3">
        <span class="text-sm text-[var(--dh-text-muted)]">{{t('courier.total')}}: {{listFailed?'—':total}}</span>
        <div class="flex items-center gap-2">
          <DhButton :label="t('courier.previous')" variant="secondary" :disabled="page<=1||loading||listFailed" @click="turn(-1)"/>
          <span>{{page}} / {{Math.max(1,Math.ceil(total/25))}}</span>
          <DhButton :label="t('courier.nextPage')" variant="secondary" :disabled="page*25>=total||loading||listFailed" @click="turn(1)"/>
        </div>
      </div>
    </section>
    <DhModal :open="dialog" :title="selected?selected.lockerNumber+' · '+t(editAllowed?'courier.edit':'courier.detail'):t('courier.new')" size="lg" @close="!busy&&(dialog=false)">
      <form class="space-y-4" @submit.prevent="save">
        <div class="grid gap-3 sm:grid-cols-2">
          <template v-for="key in fields" :key="key">
            <DhInput v-model="data[key]" :label="t('courier.'+key)" :type="key==='email'?'email':'text'" :placeholder="key==='sjoAccountNumber'?'SJO609340':undefined" :disabled="!editAllowed||busy"/>
            <DhButton v-if="key==='identification'&&!selected&&scope('create')" :label="t('courier.lookup')" :disabled="busy||!data.identification.trim()" variant="secondary" @click="lookup"/>
          </template>
        </div>
        <p v-if="!validSjo(data.sjoAccountNumber)" role="alert" class="text-sm text-red-500">{{t('courier.invalidSjo')}}</p>
        <p v-if="selected" class="text-xs text-[var(--dh-text-muted)]">Miami, Florida · {{t('courier.created')}}: {{new Date(selected.createdAtUtc).toLocaleString()}}</p>
        <p v-if="error" role="alert" class="text-sm text-red-500">{{error}}</p>
        <div class="flex justify-end gap-2"><DhButton :label="t('courier.close')" variant="secondary" :disabled="busy" @click="dialog=false"/><DhButton v-if="editAllowed" :label="t('courier.save')" type="submit" :disabled="!formValid" :loading="busy"/></div>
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
          <DhButton v-if="canManage" :label="t('courier.activate')" :disabled="!validSequence||busy" @click="confirming=true"/>
        </div>
      </div>
    </DhModal>
    <DhModal :open="confirming" :title="t('courier.confirmSequence')" priority @close="!busy&&(confirming=false)">
      <p>{{t('courier.confirmHelp')}} CF{{next}}</p>
      <template #footer><div class="flex justify-end gap-2"><DhButton :label="t('courier.close')" variant="secondary" :disabled="busy" @click="confirming=false"/><DhButton :label="t('courier.activate')" :loading="busy" @click="configure"/></div></template>
    </DhModal>
    <DhModal :open="importing" :title="t('courier.import')" size="lg" @close="!busy&&(importing=false)">
      <div class="space-y-4">
        <p class="text-sm text-[var(--dh-text-muted)]">{{t('courier.importHelp')}}</p>
        <DhTextarea v-model="importText" :label="t('courier.importRows')" :rows="10" :disabled="busy"/>
        <DhTextarea v-model="reason" :label="t('courier.reason')" :disabled="busy"/>
        <p v-if="error" role="alert" class="text-sm text-red-500">{{error}}</p>
        <div class="flex justify-end gap-2"><DhButton :label="t('courier.close')" variant="secondary" :disabled="busy" @click="importing=false"/><DhButton :label="t('courier.confirmImport')" :loading="busy" :disabled="reason.trim().length<3||!importText.trim()" @click="importBatch"/></div>
      </div>
    </DhModal>
  </section>
</template>
