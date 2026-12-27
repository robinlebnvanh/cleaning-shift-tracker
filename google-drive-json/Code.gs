// Shared validation and conflict handling. Do not put personal keys in this source.

'use strict';
const Domain = (() => {
  const isoDate = value => { const parts=new Intl.DateTimeFormat('en-CA',{timeZone:'Australia/Brisbane',year:'numeric',month:'2-digit',day:'2-digit'}).formatToParts(value);return ['year','month','day'].map(k=>parts.find(p=>p.type===k).value).join('-'); };
  const dayNumber = value => {if(!/^\d{4}-\d{2}-\d{2}$/.test(value))throw Error('Ngày làm không hợp lệ.');const n=Date.parse(value+'T00:00:00Z');if(!Number.isFinite(n)||new Date(n).toISOString().slice(0,10)!==value)throw Error('Ngày làm không hợp lệ.');return n/86400000;};
  const fromDay = n => new Date(n*86400000).toISOString().slice(0,10);
  function calculate(s){
    dayNumber(s.date);
    if(!/^([01]\d|2[0-3]):[0-5]\d$/.test(s.start)||!/^([01]\d|2[0-3]):[0-5]\d$/.test(s.end))throw Error('Hãy nhập giờ bắt đầu và kết thúc hợp lệ.');
    const minutes=t=>Number(t.slice(0,2))*60+Number(t.slice(3));
    const duration=minutes(s.end)-minutes(s.start)+(s.overnight?1440:0);
    const rest=Number(s.breakMin),rate=Number(s.rate);
    if(duration<=0||duration>1440)throw Error('Giờ kết thúc phải sau giờ bắt đầu. Với ca qua đêm, bật “ngày hôm sau”.');
    if(!Number.isInteger(rest)||rest<0||rest>=duration)throw Error('Phút nghỉ phải ít hơn thời lượng ca và là số nguyên không âm.');
    if(!Number.isFinite(rate)||rate<0||rate>10000)throw Error('Đơn giá phải từ 0 đến 10.000 AUD/giờ.');
    const hours=(duration-rest)/60;
    return {hours,amount:Math.round((hours*rate+Number.EPSILON)*100)/100};
  }
  function normalize(s){
    if(!s||typeof s!=='object'||typeof s.id!=='string'||!/^[-A-Za-z0-9][A-Za-z0-9_:.-]{0,99}$/.test(s.id))throw Error('Mã ca làm không hợp lệ.');
    const id=s.id,rev=Number(s.rev||0);if(!Number.isInteger(rev)||rev<0)throw Error('Phiên bản ca không hợp lệ.');
    if(s.deleted===true)return {id,rev,deleted:true};
    if(typeof s.address!=='string'||!s.address.trim()||s.address.length>300)throw Error('Hãy nhập địa chỉ / khu vực (tối đa 300 ký tự).');
    if(s.note!==undefined&&(typeof s.note!=='string'||s.note.length>2000))throw Error('Ghi chú tối đa 2.000 ký tự.');
    const r={id,date:s.date,start:s.start,end:s.end,breakMin:Number(s.breakMin),address:s.address.trim(),rate:Number(s.rate),note:s.note||'',overnight:s.overnight===true,sample:s.sample===true,rev};
    return {...r,...calculate(r)};
  }
  function range(filter,today){const d=dayNumber(today);if(filter==='week'){const dow=(new Date(d*86400000).getUTCDay()+6)%7;return {start:fromDay(d-dow),end:fromDay(d-dow+6)};}if(filter==='month')return {start:today.slice(0,7)+'-01',end:fromDay(Date.UTC(Number(today.slice(0,4)),Number(today.slice(5,7)),0)/86400000)};return {start:'0001-01-01',end:'9999-12-31'};}
  function summary(records,filter,today,taxRate){
    const period=range(filter,today),rows=records.filter(s=>!s.deleted&&s.date>=period.start&&s.date<=period.end).sort((a,b)=>b.date.localeCompare(a.date)||b.start.localeCompare(a.start)||a.id.localeCompare(b.id));
    const gross=Math.round(rows.reduce((n,s)=>n+s.amount,0)*100)/100,hours=rows.reduce((n,s)=>n+s.hours,0);
    const completed=rows.filter(s=>s.date<=today),income=completed.reduce((n,s)=>n+s.amount,0);
    const start=filter==='all'?(completed.length?completed[completed.length-1].date:today):period.start;
    const days=Math.max(1,dayNumber(today)-dayNumber(start)+1);
    return {rows,gross,hours,tax:Math.round(gross*taxRate)/100,annual:completed.length?income/days*365:null,days,period};
  }
  const csvCell = v => {let t=String(v??'');if(/^[\s]*[=+@-]/.test(t)||/^[\t\r\n]/.test(t))t="'"+t;return '"'+t.replaceAll('"','""')+'"';};
  const csv = rows => '\ufeff'+[['ID','Ngày','Bắt đầu','Kết thúc','Qua đêm','Nghỉ (phút)','Địa chỉ','Đơn giá AUD','Giờ làm','Thành tiền AUD','Ghi chú','Dữ liệu mẫu'],...rows.map(s=>[s.id,s.date,s.start,s.end,s.overnight?'Có':'Không',s.breakMin,s.address,s.rate,s.hours.toFixed(4),s.amount.toFixed(2),s.note,s.sample?'Có':'Không'])].map(r=>r.map(csvCell).join(',')).join('\r\n');
  function parseBackup(data){if(!data||data.schema!==1||!Array.isArray(data.records)||data.records.length>10000)throw Error('Không phải bản sao lưu hợp lệ (schema 1, tối đa 10.000 ca).');const records=data.records.map(normalize);if(new Set(records.map(s=>s.id)).size!==records.length)throw Error('Bản sao lưu có mã ca bị trùng.');return records;}
  return {isoDate,dayNumber,fromDay,calculate,normalize,range,summary,csv,parseBackup};
})();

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
