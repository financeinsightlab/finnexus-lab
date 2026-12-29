import type {WorkbookResult} from './business-data-workbench';
import {writeReportWorkbook} from './business-xlsx-export';
function ascii(value:string){return value.replace(/₹/g,'INR ').replace(/[–—]/g,'-').replace(/×/g,'x').replace(/[‘’]/g,"'").replace(/[“”]/g,'"').replace(/[^\x20-\x7e]/g,'?');}
function save(bytes:Uint8Array,name:string,type:string){const data=new Uint8Array(bytes);const url=URL.createObjectURL(new Blob([data.buffer],{type}));const a=document.createElement('a');a.href=url;a.download=name;a.click();setTimeout(()=>URL.revokeObjectURL(url),1500);}
export function exportCombinedWorkbook(reports:WorkbookResult[],periodStart:string,asOf:string,demo:boolean){
 const sheets=[{name:'Management Summary',rows:[['Kunwar Analytics management report'],['Source',demo?'Fictional sample':'User-provided local exports'],['Period start',periodStart],['As of',asOf],['Report','Metric','Value'],...reports.flatMap(r=>[...r.metrics.map(([name,value])=>[r.title,name,value]),[r.title,'Method note',r.note],...(r.actions??[]).map(x=>[r.title,'Review action',x])])]},...reports.flatMap(r=>[{name:r.title,rows:[r.columns,...r.rows]},...(r.details??[]).map(x=>({name:x.title,rows:[x.columns,...x.rows]}))])];
 save(writeReportWorkbook(sheets),'kunwar-management-report.xlsx','application/vnd.openxmlformats-officedocument.spreadsheetml.sheet');
}
export async function exportManagementPDF(reports:WorkbookResult[],periodStart:string,asOf:string,demo:boolean){
 const {PDFDocument,StandardFonts,rgb}=await import('pdf-lib');const doc=await PDFDocument.create();const normal=await doc.embedFont(StandardFonts.Helvetica),bold=await doc.embedFont(StandardFonts.HelveticaBold);
 const navy=rgb(.05,.12,.2),teal=rgb(.02,.35,.35),muted=rgb(.30,.36,.40);let page=doc.addPage([595,842]),y=0;
 const header=()=>{page.drawRectangle({x:0,y:757,width:595,height:85,color:navy});page.drawText('KUNWAR ANALYTICS',{x:39,y:802,size:14,font:bold,color:rgb(1,1,1)});page.drawText('Management report | '+(demo?'Fictional sample':'User-provided data'),{x:39,y:777,size:11,font:normal,color:rgb(.88,.94,.94)});y=735;};
 header();function ensure(h:number){if(y-h<45){page=doc.addPage([595,842]);header();}}
 function lines(text:string,width:number,size:number){const words=ascii(text).split(/\s+/);const rows:string[]=[];let current='';for(let word of words){while(normal.widthOfTextAtSize(word,size)>width&&word.length>1){let cut=word.length-1;while(cut>1&&normal.widthOfTextAtSize(word.slice(0,cut),size)>width)cut--;if(current){rows.push(current);current='';}rows.push(word.slice(0,cut));word=word.slice(cut);}const n=current?current+' '+word:word;if(normal.widthOfTextAtSize(n,size)>width&&current){rows.push(current);current=word;}else current=n;}if(current)rows.push(current);return rows;}
 function write(text:string,size=10,weight=false,color=navy){for(const line of lines(text,515,size)){ensure(size+6);page.drawText(line,{x:40,y:y-size,font:weight?bold:normal,size,color});y-=size+6;}}
 write('Reporting window: '+periodStart+' to '+asOf,11,true);write('Figures reflect supplied inputs and each report method. No audited or live bank balance is implied.',9,false,muted);y-=8;
 for(const report of reports){ensure(70);page.drawRectangle({x:38,y:y-25,width:519,height:25,color:teal});page.drawText(ascii(report.title).slice(0,95),{x:45,y:y-17,size:11,font:bold,color:rgb(1,1,1)});y-=35;for(const [key,value] of report.metrics)write(key+': '+value,11,true);for(const action of report.actions??[])write('Review: '+action,10);write('Method: '+report.note,9,false,muted);write('Detailed source rows are available in the separate workbook/CSV reports.',8,false,muted);y-=12;}
 const pages=doc.getPages();pages.forEach((p,i)=>{p.drawLine({start:{x:40,y:34},end:{x:555,y:34},thickness:.6,color:muted});p.drawText('Kunwar Analytics | Management summary | '+(i+1)+' / '+pages.length,{x:40,y:21,font:normal,size:8,color:muted});});
 save(await doc.save(),'kunwar-management-summary.pdf','application/pdf');
}
