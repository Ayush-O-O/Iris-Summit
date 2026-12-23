const encode = new TextEncoder();
const specs = {
  tasks:["id","title","assignee_name","department","priority","status","due_date","notes","created_at","updated_at"],
  logs:["member","name","department","work_date","hours","note","updated_at"],
  attendance:["member","name","department","work_date","state","updated_at"]
};
const string = (x) => x == null ? "" : String(x);
export function matrix(table,rows) {
  const keys = specs[table]; if(!keys) throw new Error("Unknown export");
  return [keys,...rows.map(row=>keys.map(k=>string(row[k])))];
}
export function csv(table,rows) {
  const e = value => '"' + (/^[\s\u0000-\u001f\ufeff]*[=+@-]/u.test(value) ? "'"+value:value).replaceAll('"','""')+'"';
  return "\ufeff"+matrix(table,rows).map(row=>row.map(e).join(",")).join("\r\n");
}
const xml = value => value.replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f\ufffe\uffff]/g,"").replaceAll("&","&amp;").replaceAll("<","&lt;").replaceAll(">","&gt;");
const crcTable = Uint32Array.from({length:256},(_,i)=>{for(let n=0;n<8;n++)i=(i&1)?0xedb88320^(i>>>1):i>>>1;return i>>>0});
function crc32(bytes){let c=0xffffffff;for(const b of bytes)c=crcTable[(c^b)&255]^(c>>>8);return (c^0xffffffff)>>>0}
function zip(files){
 const local=[],central=[];let offset=0,size=0;
 for(const [path,value] of Object.entries(files)){
  const name=encode.encode(path),data=encode.encode(value),crc=crc32(data);
  const h=new Uint8Array(30+name.length),a=new DataView(h.buffer);
  a.setUint32(0,0x04034b50,true);a.setUint16(4,20,true);a.setUint32(14,crc,true);a.setUint32(18,data.length,true);a.setUint32(22,data.length,true);a.setUint16(26,name.length,true);h.set(name,30);
  const c=new Uint8Array(46+name.length),b=new DataView(c.buffer);
  b.setUint32(0,0x02014b50,true);b.setUint16(4,20,true);b.setUint16(6,20,true);b.setUint32(16,crc,true);b.setUint32(20,data.length,true);b.setUint32(24,data.length,true);b.setUint16(28,name.length,true);b.setUint32(42,offset,true);c.set(name,46);
  local.push(h,data);central.push(c);offset+=h.length+data.length;size+=c.length;
 }
 const end=new Uint8Array(22),v=new DataView(end.buffer);v.setUint32(0,0x06054b50,true);v.setUint16(8,central.length,true);v.setUint16(10,central.length,true);v.setUint32(12,size,true);v.setUint32(16,offset,true);
 const out=new Uint8Array(offset+size+22);let pos=0;for(const bytes of [...local,...central,end]){out.set(bytes,pos);pos+=bytes.length}return out;
}
export function xlsx(table,rows){
 const sheet=matrix(table,rows).map((row,i)=>'<row r="'+(i+1)+'">'+row.map((value,j)=>'<c r="'+String.fromCharCode(65+j)+(i+1)+'" t="inlineStr"><is><t xml:space="preserve">'+xml(value)+'</t></is></c>').join("")+'</row>').join("");
 return zip({
 "[Content_Types].xml": '<?xml version="1.0" encoding="UTF-8"?><Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Override PartName="/xl/workbook.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet.main+xml"/><Override PartName="/xl/worksheets/sheet1.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/></Types>',
 "_rels/.rels": '<?xml version="1.0"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="xl/workbook.xml"/></Relationships>',
 "xl/workbook.xml": '<?xml version="1.0"?><workbook xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships"><sheets><sheet name="'+table+'" sheetId="1" r:id="rId1"/></sheets></workbook>',
 "xl/_rels/workbook.xml.rels": '<?xml version="1.0"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/worksheet" Target="worksheets/sheet1.xml"/></Relationships>',
 "xl/worksheets/sheet1.xml": '<?xml version="1.0" encoding="UTF-8"?><worksheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main"><sheetData>'+sheet+'</sheetData></worksheet>'
 });
}
