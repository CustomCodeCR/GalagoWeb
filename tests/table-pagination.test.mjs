import { test } from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { clampPage, pageRows } from '../src/shared/utils/tablePagination.ts'

test('local paging slices records and clamps an empty or shortened collection', () => {
  const rows=Array.from({length:61},(_,i)=>i+1)
  assert.deepEqual(pageRows(rows,1,25),rows.slice(0,25))
  assert.deepEqual(pageRows(rows,2,25),rows.slice(25,50))
  assert.deepEqual(pageRows(rows,3,25),rows.slice(50))
  assert.deepEqual(pageRows(rows,2,10),rows.slice(10,20))
  assert.equal(clampPage(5,21,25),1)
  assert.equal(clampPage(5,0,25),1)
  assert.deepEqual(pageRows([],4,25),[])
})
test('shared table uses one DH pager for local and remote lists without double slicing',()=>{
  const table=readFileSync('src/shared/components/molecules/DhDataTable.vue','utf8')
  assert.match(table,/remote\.value \? props\.rows : pageRows/)
  assert.equal((table.match(/v-for="row in visibleRows"/g)||[]).length,2)
  assert.equal((table.match(/<DhPagination /g)||[]).length,1)
  const view=readFileSync('src/views/courier/MiamiLockersView.vue','utf8')
  assert.ok(view.includes(':total="total"'))
  assert.ok(view.includes('api.list(page.value,applied.value,pageSize.value)'))
  assert.ok(view.includes('pageSize.value=value;page.value=1;void reload()'))
  assert.ok(view.includes('clampPage(page.value,total.value,pageSize.value)'))
  assert.ok(!view.includes('Math.ceil(total/25)'))
  assert.ok(readFileSync('src/core/services/courierLockerService.ts','utf8').includes('pageSize:String(pageSize)'))
})
