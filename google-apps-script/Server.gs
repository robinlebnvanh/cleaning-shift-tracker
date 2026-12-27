/** Bound Google Sheets web app. Never put your personal sync key in GitHub. */
const HEADERS=['id','date','start','end','breakMin','address','rate','hours','amount','note','overnight','sample','rev','deleted','recordJson'];

function setup(){
  const props=PropertiesService.getScriptProperties(),book=SpreadsheetApp.getActiveSpreadsheet();
  if(!book)throw Error('Open Extensions → Apps Script from your personal Google Sheet.');
  props.setProperty('SPREADSHEET_ID',book.getId());
  if(!props.getProperty('SYNC_TOKEN'))props.setProperty('SYNC_TOKEN',Utilities.getUuid()+Utilities.getUuid());
  if(!props.getProperty('CLOUD_ID'))props.setProperty('CLOUD_ID',Utilities.getUuid());
  const sheet=book.getSheetByName('Shifts')||book.insertSheet('Shifts');
  if(sheet.getLastRow()===0){sheet.getRange(1,1,1,HEADERS.length).setValues([HEADERS]);sheet.setFrozenRows(1);}
  assertHeaders_(sheet);
  console.log('Setup complete. Copy SYNC_TOKEN from Project Settings → Script Properties.');
}
function doGet(e){return handle_({action:e.parameter.action,token:e.parameter.token});}
function doPost(e){try{if(!e.postData||e.postData.contents.length>12000000)throw Error('Request is too large.');return handle_(JSON.parse(e.postData.contents));}catch(error){return json_({ok:false,error:error.message});}}
function json_(data){return ContentService.createTextOutput(JSON.stringify(data)).setMimeType(ContentService.MimeType.JSON);}
function assertHeaders_(sheet){if(JSON.stringify(sheet.getRange(1,1,1,HEADERS.length).getValues()[0])!==JSON.stringify(HEADERS))throw Error('Shifts headers have changed. Restore the original headers before syncing.');}
function handle_(body){
  let lock;
  try{
    const props=PropertiesService.getScriptProperties(),token=props.getProperty('SYNC_TOKEN');
    if(!token||token.length<24||typeof body.token!=='string'||body.token!==token)throw Error('Khóa đồng bộ không đúng.');
    if(body.action!=='pull'&&body.action!=='syncAll')throw Error('Thao tác không hợp lệ.');
    lock=LockService.getScriptLock();if(!lock.tryLock(15000))throw Error('Bảng tính đang bận. Thử lại sau.');
    const cloudId=props.getProperty('CLOUD_ID');if(!cloudId)throw Error('Run setup first.');
    const book=SpreadsheetApp.openById(props.getProperty('SPREADSHEET_ID')),sheet=book.getSheetByName('Shifts');assertHeaders_(sheet);
    const count=sheet.getLastRow()-1;if(count>10000)throw Error('Đã vượt giới hạn 10.000 ca.');
    const records=count>0?sheet.getRange(2,HEADERS.length,count,1).getValues().map(r=>Domain.normalize(JSON.parse(r[0]))):[];
    if(new Set(records.map(r=>r.id)).size!==records.length)throw Error('Shifts có ID bị trùng. Khôi phục bản sao lưu trước khi đồng bộ.');
    if(body.action==='pull')return json_({ok:true,schema:1,cloudId,records});
    if(body.cloudId!==cloudId)throw Error('Sai bảng tính đồng bộ.');
    const plan=planSync_(records,body.changes);
    if(plan.conflicts.length)return json_({ok:true,schema:1,cloudId,records,conflicts:plan.conflicts});
    if(plan.records.length){
      const values=plan.records.map(r=>[r.id,r.date||'',r.start||'',r.end||'',r.breakMin??'',sheetText_(r.address||''),r.rate??'',r.hours??'',r.amount??'',sheetText_(r.note||''),r.overnight||false,r.sample||false,r.rev,r.deleted||false,JSON.stringify(r)]);
      if(sheet.getMaxRows()<values.length+1)sheet.insertRowsAfter(sheet.getMaxRows(),values.length+1-sheet.getMaxRows());
      sheet.getRange(2,1,values.length,HEADERS.length).setValues(values);SpreadsheetApp.flush();
    }
    return json_({ok:true,schema:1,cloudId,records:plan.records});
  }catch(error){return json_({ok:false,error:error.message||'Server error.'});}
  finally{if(lock)lock.releaseLock();}
}
function sheetText_(value){return /^[\s]*[=+@-]/.test(value)||/^[\t\r\n]/.test(value)?"'"+value:value;}
/** Pure transaction plan: validate every change before writing anything. */
function planSync_(records,changes){
  if(!Array.isArray(changes)||changes.length>10000)throw Error('Danh sách thay đổi không hợp lệ.');
  const current=new Map(records.map(r=>[r.id,r])),seen=new Set(),validated=[],conflicts=[];
  for(const change of changes){
    if(!change||typeof change.id!=='string'||seen.has(change.id)||!Number.isInteger(change.baseRev)||change.baseRev<0)throw Error('Thay đổi có ID hoặc phiên bản không hợp lệ.');
    seen.add(change.id);const record=Domain.normalize(change.record);if(record.id!==change.id)throw Error('ID không khớp.');
    if(record.sample&&!record.deleted)throw Error('Hãy xóa dữ liệu mẫu trước khi đồng bộ.');
    const remote=current.get(change.id);if((remote?.rev||0)!==change.baseRev)conflicts.push({id:change.id,remote:remote||null});
    validated.push({record,remote});
  }
  if(conflicts.length)return {records,conflicts};
  for(const {record,remote} of validated)current.set(record.id,{...record,rev:(remote?.rev||0)+1});
  if(current.size>10000)throw Error('Tối đa 10.000 ca trên một bảng tính.');
  return {records:[...current.values()],conflicts:[]};
}
