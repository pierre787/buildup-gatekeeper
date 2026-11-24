// CLI-only controlled RFID simulator. Requires a registered site, device and checkpoint in DB.
import 'dotenv/config';import crypto from 'node:crypto';
const host=process.env.GATEKEEPER_URL||'http://localhost:3000';const token=process.env.LAB_DEVICE_TOKEN;
const [siteCode,deviceCode,checkpointId,cardId,direction='ENTRY']=process.argv.slice(2);
if(!token||!siteCode||!deviceCode||!checkpointId||!cardId){console.error('Usage: node simulator/send.js SITE_CODE DEVICE_CODE CHECKPOINT_UUID CARD_ID [ENTRY|EXIT]');process.exit(1)}
const r=await fetch(host+'/api/v1/rfid/scans',{method:'POST',headers:{Authorization:'Bearer '+token,'Content-Type':'application/json'},body:JSON.stringify({eventId:crypto.randomUUID(),siteCode,deviceCode,checkpointId,cardId,direction,occurredAt:new Date().toISOString()})});console.log('HTTP',r.status,await r.text());
