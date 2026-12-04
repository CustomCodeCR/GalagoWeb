import { callEndpoint } from '@/core/api/callEndpoint'
import { fetchProtectedBlob } from '@/core/api/fetchConfig'
import type { HttpMethod } from '@/core/composables/endpoints'
export type LockerData = { identification:string; sjoAccountNumber?:string; executive:string; name:string; email:string; phone:string; address1USA:string; address2USA:string; phoneUSA:string; postalCodeUSA:string; cityUSA?:string; stateUSA?:string }
export type Locker = Omit<LockerData,'sjoAccountNumber'> & {sjoAccountNumber?:string|null} & Record<string,unknown> & { id:string; lockerNumber:string; revision:number; createdAtUtc:string; updatedAtUtc?:string|null; cityUSA:string; stateUSA:string }
export type LockerPage = { page:number; pageSize:number; total:number; items:Locker[] }
export type Sequence = { nextNumber:number; automaticEnabled:boolean; highestExistingNumber:number }
export type ImportRow = { lockerNumber:string; data:LockerData }
const base='/api/courier/miami-lockers'
const request=<T>(method:HttpMethod,path:string,body?:unknown)=>callEndpoint<T>({method,path:base+path},{body})
export const courierLockerService={
  list:(page:number,search:string)=>request<LockerPage>('GET','?'+new URLSearchParams({page:String(page),pageSize:'25',search})),
  get:(id:string)=>request<Locker>('GET','/'+encodeURIComponent(id)),
  create:(data:LockerData)=>request<Locker>('POST','',data),
  update:(id:string,revision:number,data:LockerData)=>request<Locker>('PUT','/'+encodeURIComponent(id)+'?revision='+revision,data),
  remove:(id:string,revision:number)=>request<{deleted:boolean}>('DELETE','/'+encodeURIComponent(id)+'?revision='+revision),
  lookup:(id:string)=>request<{name:string;identification:string}>('GET','/hacienda/lookup?'+new URLSearchParams({identificacion:id})),
  pdf:(id:string)=>fetchProtectedBlob(base+'/'+encodeURIComponent(id)+'/pdf'),
  notify:(id:string,operationId:string)=>request<{queued:boolean;duplicate:boolean}>('POST','/'+encodeURIComponent(id)+'/notifications?operationId='+encodeURIComponent(operationId)),
  sequence:()=>request<Sequence>('GET','/sequence'),
  configure:(nextNumber:number,expectedNextNumber:number,reason:string)=>request<Sequence>('PUT','/sequence',{nextNumber,expectedNextNumber,reason}),
  importRows:(rows:ImportRow[],reason:string)=>request<Locker[]>('POST','/historical-import',{rows,reason}),
}
