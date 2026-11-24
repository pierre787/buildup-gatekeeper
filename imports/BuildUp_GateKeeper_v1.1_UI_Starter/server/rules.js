export function assessPassage(state,direction){
 if(!['ENTRY','EXIT'].includes(direction))return {accepted:false,reason:'INVALID_DIRECTION'};
 if(direction==='ENTRY'&&state==='ON_SITE')return {accepted:false,reason:'ALREADY_ON_SITE'};
 if(direction==='EXIT'&&state==='OFF_SITE')return {accepted:false,reason:'NO_OPEN_ENTRY'};
 return {accepted:true,state:direction==='ENTRY'?'ON_SITE':'OFF_SITE'};
}
export function isAfterClosing(date,timezone,closing,grace=15){
 const parts=new Intl.DateTimeFormat('en-GB',{timeZone:timezone,hour:'2-digit',minute:'2-digit',hourCycle:'h23'}).formatToParts(date);
 const hm=Object.fromEntries(parts.filter(p=>['hour','minute'].includes(p.type)).map(p=>[p.type,Number(p.value)]));
 const [h,m]=closing.split(':').map(Number);return hm.hour*60+hm.minute >= h*60+m+grace;
}
