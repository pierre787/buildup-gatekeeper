import pg from 'pg';
export const pool=new pg.Pool({connectionString:process.env.DATABASE_URL,ssl:process.env.DATABASE_SSL==='true'?{rejectUnauthorized:true}:undefined,max:10});
export const query=(sql,params=[])=>pool.query(sql,params);
export async function transaction(fn){const c=await pool.connect();try{await c.query('BEGIN');const r=await fn(c);await c.query('COMMIT');return r;}catch(e){await c.query('ROLLBACK');throw e;}finally{c.release();}}
export async function audit(actor,action,entity,id,details={}){await query('INSERT INTO audit_logs(actor,action,entity,entity_id,details) VALUES($1,$2,$3,$4,$5)',[actor,action,entity,String(id??''),details]);}
export async function getSiteByCode(code){const {rows}=await query('SELECT * FROM sites WHERE code=$1',[code]);return rows[0]??null;}
export async function getDevice(code){const {rows}=await query('SELECT * FROM devices WHERE code=$1',[code]);return rows[0]??null;}
export async function saveBle(evt,{siteId,source,externalId}){
 return transaction(async c=>{
 const row=await c.query('INSERT INTO raw_events(site_id,source,event_type,external_event_id,device_code,observed_at,payload) VALUES($1,$2,$3,$4,$5,$6,$7) ON CONFLICT(source,external_event_id) DO NOTHING RETURNING id',[siteId,source,'BLE_OBSERVATION',externalId,evt.gatewayCode,evt.observedAt,evt.raw]);
 if(!row.rows[0])return {duplicate:true};
 const match=await c.query("SELECT worker_id FROM credentials WHERE site_id=$1 AND kind='BLE' AND identifier=$2 AND enabled=true",[siteId,evt.tagMac]);
 await c.query('INSERT INTO ble_observations(site_id,raw_event_id,worker_id,tag_mac,gateway_code,rssi,battery,token_type,observed_at) VALUES($1,$2,$3,$4,$5,$6,$7,$8,$9)',[siteId,row.rows[0].id,match.rows[0]?.worker_id??null,evt.tagMac,evt.gatewayCode,evt.rssi,evt.battery,evt.tokenType,evt.observedAt]);
 await c.query('UPDATE devices SET last_seen=now() WHERE site_id=$1 AND code=$2',[siteId,evt.gatewayCode]);
 return {duplicate:false,knownWorker:!!match.rows[0]};
 });
}
export async function saveRfid(data){
 return transaction(async c=>{
 const dev=await c.query("SELECT * FROM devices WHERE code=$1 AND site_id=$2 AND kind='ANDROID' AND enabled=true",[data.deviceCode,data.siteId]);if(!dev.rows[0])return {status:403,error:'DEVICE_NOT_REGISTERED'};
 const checkpoint=await c.query('SELECT * FROM checkpoints WHERE id=$1 AND site_id=$2',[data.checkpointId,data.siteId]);if(!checkpoint.rows[0])return {status:400,error:'INVALID_CHECKPOINT'};
 const direction=checkpoint.rows[0].direction==='OPERATOR'?data.direction:checkpoint.rows[0].direction;
 if(!['ENTRY','EXIT'].includes(direction))return {status:400,error:'INVALID_DIRECTION'};
 const raw=await c.query('INSERT INTO raw_events(site_id,source,event_type,external_event_id,device_code,observed_at,payload) VALUES($1,$2,$3,$4,$5,$6,$7) ON CONFLICT(source,external_event_id) DO NOTHING RETURNING id',[data.siteId,'ANDROID_RFID','RFID_SCAN',data.eventId,data.deviceCode,data.occurredAt,{cardId:data.cardId,direction,checkpointId:data.checkpointId}]);
 if(!raw.rows[0])return {status:200,duplicate:true,result:'ALREADY_PROCESSED'};
 const rawId=raw.rows[0].id;
 const credential=await c.query("SELECT w.id,w.name FROM credentials cr JOIN workers w ON w.id=cr.worker_id WHERE cr.site_id=$1 AND cr.kind='RFID' AND cr.identifier=$2 AND cr.enabled=true AND w.active=true",[data.siteId,data.cardId]);
 if(!credential.rows[0])return {status:202,result:'UNKNOWN_CARD',rawEventId:rawId};
 const w=credential.rows[0];
 // Lock worker row serializes concurrent passage attempts and avoids duplicate open sessions.
 await c.query('SELECT id FROM workers WHERE id=$1 FOR UPDATE',[w.id]);
 const session=await c.query('SELECT * FROM presence_sessions WHERE worker_id=$1 AND exit_at IS NULL FOR UPDATE',[w.id]);
 if(direction==='ENTRY'&&session.rows[0])return {status:202,result:'ALREADY_ON_SITE',workerName:w.name,rawEventId:rawId};
 if(direction==='EXIT'&&!session.rows[0])return {status:202,result:'NO_OPEN_ENTRY',workerName:w.name,rawEventId:rawId};
 const passage=await c.query('INSERT INTO passages(site_id,worker_id,checkpoint_id,raw_event_id,direction,occurred_at) VALUES($1,$2,$3,$4,$5,$6) RETURNING id',[data.siteId,w.id,data.checkpointId,rawId,direction,data.occurredAt]);
 if(direction==='ENTRY')await c.query('INSERT INTO presence_sessions(site_id,worker_id,entry_at,entry_passage_id) VALUES($1,$2,$3,$4)',[data.siteId,w.id,data.occurredAt,passage.rows[0].id]);
 else await c.query('UPDATE presence_sessions SET exit_at=$1,exit_passage_id=$2 WHERE id=$3',[data.occurredAt,passage.rows[0].id,session.rows[0].id]);
 await c.query('UPDATE devices SET last_seen=now() WHERE id=$1',[dev.rows[0].id]);
 return {status:201,result:direction==='ENTRY'?'ENTRY_ACCEPTED':'EXIT_ACCEPTED',workerName:w.name,rawEventId:rawId};
 });
}
