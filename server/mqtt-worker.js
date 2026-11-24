import fs from 'node:fs';import crypto from 'node:crypto';import mqtt from 'mqtt';import {normalizeBleMessage} from './ble-adapter.js';import {getDevice,saveBle,query} from './store.js';
const pathRead=(key)=>process.env[key]?fs.readFileSync(process.env[key]):undefined;
export function startMqttWorker(){
 if(process.env.MQTT_ENABLED!=='true'){console.log('[MQTT] disabled; use simulator or configure AWS certificate');return null;}
 const host=process.env.MQTT_HOST;if(!host)throw Error('MQTT_HOST missing');
 const opts={clientId:process.env.MQTT_CLIENT_ID||'gatekeeper-'+process.pid,port:Number(process.env.MQTT_PORT||8883),protocol:'mqtts',ca:pathRead('MQTT_CA_FILE'),cert:pathRead('MQTT_CERT_FILE'),key:pathRead('MQTT_KEY_FILE'),rejectUnauthorized:true,reconnectPeriod:5000,clean:false};
 if(!opts.ca||!opts.cert||!opts.key)throw Error('AWS IoT Core MQTT requires CA, client certificate and key');
 const client=mqtt.connect(`mqtts://${host}`,opts);const topic=process.env.MQTT_TOPIC||'/gw/ac233fc0e245/action';const statusTopic=process.env.MQTT_CONTROLLER_TOPIC||'gatekeeper/+/+/status';
 client.on('connect',()=>{console.log('[MQTT] connected');client.subscribe([topic,statusTopic],{qos:1},err=>{if(err)console.error('[MQTT] subscribe',err.message);});});
 client.on('message',async(t,buf)=>{
  try{
   if(buf.length>1024*1024)throw Error('MQTT payload too large');const parsed=JSON.parse(buf.toString('utf8'));
   if(t===topic){
    const gatewayCode=String(parsed?.gatewayMac||parsed?.gatewayId||'').replace(/[^a-fA-F0-9]/g,'').toLowerCase();
    const device=await getDevice(gatewayCode);if(!device||device.kind!=='G1'||!device.enabled||!['OUTSIDE','INSIDE','TEST'].includes(device.gateway_role)){console.warn('[MQTT] unregistered gateway:',gatewayCode);return;}
    const observations=normalizeBleMessage(parsed,{gatewayCode});
    for(const [i,e] of observations.entries()){
     // Hash stable source context to suppress MQTT QoS retransmissions; identical messages separated in time remain distinct.
     const digest=crypto.createHash('sha256').update(t+'|'+gatewayCode+'|'+e.tagMac+'|'+e.observedAt+'|'+e.rssi+'|'+e.raw.rawData+'|'+i).digest('hex');
     await saveBle(e,{siteId:device.site_id,source:'MINEW_G1',externalId:digest});
    }
    console.log('[MQTT] BLE observations',observations.length,'gateway role',device.gateway_role);
   }else if(t.startsWith('gatekeeper/')&&t.endsWith('/status')){
    const code=String(parsed.controllerId||parsed.controller_id||'');const dev=await getDevice(code);if(!dev||dev.kind!=='RPI')return;
    await query('UPDATE devices SET last_seen=now() WHERE id=$1',[dev.id]);
    await query('INSERT INTO controller_events(site_id,controller_code,result,relay_state) VALUES($1,$2,$3,$4)',[dev.site_id,code,String(parsed.result||'HEARTBEAT'),parsed.relayState||null]);
   }
  }catch(e){console.error('[MQTT] processing error:',e.message)}
 });
 client.on('error',e=>console.error('[MQTT]',e.message));return client;
}
