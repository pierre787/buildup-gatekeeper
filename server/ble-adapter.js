import { DecodeJSON,Decoder } from './decoder-pc-resi.js';
// Adapter ONLY: preserve Sabeah's original decoder and apply it to each observation.
// First gateway array element appears to be header; this is a hypothesis pending sample capture.
// We deliberately do NOT skip unconditionally: include any element that has rawData.
export function normalizeMac(value){return String(value??'').replace(/[^a-fA-F0-9]/g,'').toUpperCase();}
export function normalizeBleMessage(input,{gatewayCode='G1-UNKNOWN'}={}){
 const messages=Array.isArray(input)?input:Array.isArray(input?.data)?input.data:Array.isArray(input?.devices)?input.devices:[input];
 const out=[];
 for(const item of messages){
  if(!item||typeof item!=='object'||typeof item.rawData!=='string'||!item.mac)continue;
  if(!/^[a-fA-F0-9]+$/.test(item.rawData))continue;
  // original decoder handles E8 and P1; zero-battery observations are retained as 0 by the adapter
  const parsed=Decoder(item.rawData) ?? (()=>{
    if(item.rawData.endsWith('5031'))return {type:'P1',battery:parseInt(item.rawData.slice(-18,-16),16)};
    if(item.rawData.endsWith('23AC'))return {type:'E8',battery:parseInt(item.rawData.slice(-26,-24),16)};
    return null;
  })();
  const rssi=Number(item.rssi);
  if(!parsed||!Number.isInteger(rssi)||rssi>0||rssi< -125||!Number.isInteger(parsed.battery)||parsed.battery<0||parsed.battery>100)continue;
  const mac=normalizeMac(item.mac);if(mac.length!==12)continue;
  const rawTime=Number(item.timestamp);
  let observedAt=new Date().toISOString();
  if(typeof item.timestamp==='string'&&!/^\d+$/.test(item.timestamp)&&!Number.isNaN(Date.parse(item.timestamp)))observedAt=new Date(item.timestamp).toISOString();
  else if(Number.isFinite(rawTime)&&rawTime>0){const ms=rawTime<1e12?rawTime*1000:rawTime;const parsedDate=new Date(ms);if(!Number.isNaN(parsedDate.getTime()))observedAt=parsedDate.toISOString();}
  out.push({tagMac:mac,rssi,battery:parsed.battery,tokenType:parsed.type,gatewayCode,observedAt,raw:item});
 }
 return out;
}
