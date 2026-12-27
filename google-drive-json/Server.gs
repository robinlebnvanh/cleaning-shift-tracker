/** One private JSON document, accessed only through this script. */
function setup(){
  const lock=LockService.getScriptLock();lock.waitLock(15000);
  try{
    const p=PropertiesService.getScriptProperties();
    if(!p.getProperty('SYNC_TOKEN'))p.setProperty('SYNC_TOKEN',Utilities.getUuid()+Utilities.getUuid());
    if(!p.getProperty('CLOUD_ID'))p.setProperty('CLOUD_ID',Utilities.getUuid());
    if(!p.getProperty('DATA_FILE_ID')){
      const data={schema:1,cloudId:p.getProperty('CLOUD_ID'),records:[],updatedAt:new Date().toISOString()};
      const blob=Utilities.newBlob(JSON.stringify(data,null,2),'application/json','cleaning-shifts.json');
      const file=Drive.Files.create({name:'cleaning-shifts.json',mimeType:'application/json',description:'Private shared data for Cleaning Shift Tracker. Edit shifts in the app.'},blob,{fields:'id'});
      p.setProperty('DATA_FILE_ID',file.id);
    }else{readData_();}
    console.log('JSON storage ready. File ID: '+p.getProperty('DATA_FILE_ID'));
    console.log('Keep SYNC_TOKEN private. It is in Project Settings → Script Properties.');
  }finally{lock.releaseLock();}
}
function doGet(e){return handle_({action:e?.parameter?.action,token:e?.parameter?.token});}
function doPost(e){try{if(!e?.postData||e.postData.contents.length>12000000)throw Error('Yêu cầu quá lớn.');return handle_(JSON.parse(e.postData.contents));}catch(error){return json_({ok:false,error:error.message});}}
function json_(data){return ContentService.createTextOutput(JSON.stringify(data)).setMimeType(ContentService.MimeType.JSON);}
function readData_(){
  const p=PropertiesService.getScriptProperties(),id=p.getProperty('DATA_FILE_ID');
  if(!id)throw Error('Chưa khởi tạo file JSON. Hãy chạy setup.');
  // The OAuth token stays on Google's server; it is never returned to the app.
  const response=UrlFetchApp.fetch('https://www.googleapis.com/drive/v3/files/'+encodeURIComponent(id)+'?alt=media',{
    headers:{Authorization:'Bearer '+ScriptApp.getOAuthToken()},muteHttpExceptions:true
  });
  if(response.getResponseCode()!==200)throw Error('Không đọc được file JSON trên Drive. Kiểm tra file và quyền của dự án.');
  const text=response.getContentText();if(text.length>12000000)throw Error('File JSON vượt giới hạn 12 MB.');
  const data=JSON.parse(text);if(data.cloudId!==p.getProperty('CLOUD_ID'))throw Error('File JSON không thuộc kết nối này.');
  const records=Domain.parseBackup(data);if(records.some(r=>r.rev<1))throw Error('Phiên bản ca trên Drive không hợp lệ.');
  return {...data,records};
}
function writeData_(data){
  const id=PropertiesService.getScriptProperties().getProperty('DATA_FILE_ID');
  const content=JSON.stringify(data,null,2);if(content.length>12000000)throw Error('File JSON vượt giới hạn 12 MB.');
  // Drive keeps the same file ID and revision history; no new file on each save.
  Drive.Files.update({},id,Utilities.newBlob(content,'application/json','cleaning-shifts.json'),{fields:'id,version'});
}
function handle_(body){
  let lock;
  try{
    const p=PropertiesService.getScriptProperties(),token=p.getProperty('SYNC_TOKEN');
    if(!token||typeof body?.token!=='string'||body.token!==token)throw Error('Khóa đồng bộ không đúng.');
    if(body.action!=='pull'&&body.action!=='syncAll')throw Error('Thao tác không hợp lệ.');
    lock=LockService.getScriptLock();if(!lock.tryLock(15000))throw Error('File đang được cập nhật. Thử lại sau.');
    const data=readData_();
    if(body.action==='pull')return json_({ok:true,...data,storage:'drive-json'});
    if(body.cloudId!==data.cloudId)throw Error('Sai nơi lưu dữ liệu đồng bộ.');
    const plan=planSync_(data.records,body.changes);
    if(plan.conflicts.length)return json_({ok:true,...data,storage:'drive-json',conflicts:plan.conflicts});
    const updated={schema:1,cloudId:data.cloudId,records:plan.records,updatedAt:new Date().toISOString()};
    if(body.changes.length)writeData_(updated);
    return json_({ok:true,...updated,storage:'drive-json'});
  }catch(error){return json_({ok:false,error:error.message||'Không thể đồng bộ file JSON.'});}
  finally{if(lock)lock.releaseLock();}
}
