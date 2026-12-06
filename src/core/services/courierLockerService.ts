import { callEndpoint } from '@/core/api/callEndpoint'
import { fetchProtectedBlob } from '@/core/api/fetchConfig'
import type { HttpMethod } from '@/core/composables/endpoints'
import { createUuid } from '@/core/utils/id'
export type LockerData = { identification:string; sjoAccountNumber?:string; executive:string; name:string; email:string; phone:string; address1USA:string; address2USA:string; phoneUSA:string; postalCodeUSA:string; cityUSA?:string; stateUSA?:string }
export type Locker = Omit<LockerData,'sjoAccountNumber'> & {sjoAccountNumber?:string|null} & Record<string,unknown> & { id:string; lockerNumber:string; historicalCode?:string|null; haciendaStatus?:string; revision:number; createdAtUtc:string; updatedAtUtc?:string|null; cityUSA:string; stateUSA:string }
export type LockerPage = { page:number; pageSize:number; total:number; items:Locker[] }
export type Sequence = { nextNumber:number; automaticEnabled:boolean; highestExistingNumber:number }
export type ImportRow = { lockerNumber:string; data:LockerData }
export type ExcelImportPreview = { totalRows:number; withoutCf:number; invalidCf:number; duplicateRows:number; duplicateCodes:string[]; invalidRows:number; eligible:number; withValidIdentification:number; withoutIdentification:number; invalidIdentification:number; missingEmail:number; missingPhone:number; highestNumber:number }
export type ExcelImportResult = { imported:number; alreadyExisting:number; haciendaPending:number; preview:ExcelImportPreview }
const base='/api/courier/miami-lockers'
const request=<T>(method:HttpMethod,path:string,body?:unknown,idempotencyKey?:string)=>callEndpoint<T>({method,path:base+path},{body,idempotencyKey})
export const courierLockerService={
  list:(page:number,search:string,pageSize=25)=>request<LockerPage>('GET','?'+new URLSearchParams({page:String(page),pageSize:String(pageSize),search})),
  get:(id:string)=>request<Locker>('GET','/'+encodeURIComponent(id)),
  create:(data:LockerData)=>request<Locker>('POST','',data),
  update:(id:string,revision:number,data:LockerData)=>request<Locker>('PUT','/'+encodeURIComponent(id)+'?revision='+revision,data),
  remove:(id:string,revision:number)=>request<{deleted:boolean}>('DELETE','/'+encodeURIComponent(id)+'?revision='+revision),
  lookup:(id:string)=>request<{name:string;identification:string}>('GET','/hacienda/lookup?'+new URLSearchParams({identificacion:id})),
  pdf:(id:string)=>fetchProtectedBlob(base+'/'+encodeURIComponent(id)+'/pdf'),
  notify:(id:string,operationId:string)=>request<{queued:boolean;duplicate:boolean}>('POST','/'+encodeURIComponent(id)+'/notifications?operationId='+encodeURIComponent(operationId)),
  testAssignment:(data:LockerData,operationId:string)=>request<{queued:boolean;duplicate:boolean}>('POST','/test-assignment?operationId='+encodeURIComponent(operationId),data,operationId),
  sequence:()=>request<Sequence>('GET','/sequence'),
  configure:(nextNumber:number,expectedNextNumber:number,reason:string)=>request<Sequence>('PUT','/sequence',{nextNumber,expectedNextNumber,reason}),
  previewExcel:(excelBase64:string)=>request<ExcelImportPreview>('POST','/historical-import',{rows:[],reason:'',excelBase64,previewOnly:true},createUuid()),
  importExcel:(excelBase64:string,reason:string)=>request<ExcelImportResult>('POST','/historical-import',{rows:[],reason,excelBase64,previewOnly:false},createUuid()),
  importRows:(rows:ImportRow[],reason:string)=>request<Locker[]>('POST','/historical-import',{rows,reason}),
}
