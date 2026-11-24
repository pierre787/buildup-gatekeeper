import 'dotenv/config';import https from 'node:https';import express from 'express';import cookieParser from 'cookie-parser';import crypto from 'node:crypto';import path from 'node:path';import {fileURLToPath} from 'node:url';import {z} from 'zod';
import {verifyGoogleCredential,sessionCookie,logout,requireUser,role,deviceAuth,siteAllowed} from './auth.js';
import {query,pool,audit,saveRfid,getSiteByCode,getDevice,saveBle} from './store.js';
import {normalizeBleMessage} from './ble-adapter.js';import {startMqttWorker} from './mqtt-worker.js';import {startAlertLoop} from './alerts.js';
const app=express();app.disable('x-powered-by');app.set('trust proxy',Number(process.env.TRUST_PROXY||1));app.use(express.json({limit:'256kb'}));app.use(cookieParser());
app.use((req,res,next)=>{res.setHeader('X-Content-Type-Options','nosniff');res.setHeader('Referrer-Policy','same-origin');next()});
const sendError=(res,status,code)=>res.status(status).json({error:code});const asyncRoute=fn=>(req,res,next)=>Promise.resolve(fn(req,res,next)).catch(next);
const canSite=(req,res,siteId)=>{if(siteAllowed(req.user,siteId))return true;sendError(res,403,'SITE_NOT_ALLOWED');return false;};
app.get('/health',asyncRoute(async(req,res)=>{await query('SELECT 1');res.json({ok:true,service:'GateKeeper',database:'connected'})}));
app.post('/api/auth/google',asyncRoute(async(req,res)=>{
 const {credential}=z.object({credential:z.string().min(40)}).parse(req.body);const g=await verifyGoogleCredential(credential);
 let user=(await query('SELECT * FROM users WHERE email=$1 AND enabled=true',[g.email])).rows[0];
 if(!user&&g.email===String(process.env.ADMIN_GOOGLE_EMAIL||'').toLowerCase()){
  user=(await query("INSERT INTO users(email,google_sub,display_name,role) VALUES($1,$2,$3,'SUPER_ADMIN') ON CONFLICT(email) DO UPDATE SET google_sub=EXCLUDED.google_sub RETURNING *",[g.email,g.sub,g.name])).rows[0];
 }
 if(!user||user.google_sub&&user.google_sub!==g.sub)return sendError(res,403,'NOT_APPROVED');
 if(!user.google_sub)await query('UPDATE users SET google_sub=$1 WHERE id=$2',[g.sub,user.id]);
 const siteIds=(await query('SELECT site_id FROM user_sites WHERE user_id=$1',[user.id])).rows.map(x=>x.site_id);
 sessionCookie(res,{id:user.id,email:g.email,role:user.role,siteIds});res.json({user:{id:user.id,email:g.email,role:user.role,siteIds}});
}));
app.post('/api/auth/lab',asyncRoute(async(req,res)=>{
 if(process.env.NODE_ENV==='production'||process.env.ENABLE_LAB_LOGIN!=='true'||!process.env.LAB_ADMIN_PASSWORD)return sendError(res,404,'DISABLED');
 const submitted=Buffer.from(String(req.body?.password??''));const expected=Buffer.from(process.env.LAB_ADMIN_PASSWORD);if(submitted.length!==expected.length||!crypto.timingSafeEqual(submitted,expected))return sendError(res,401,'INVALID_PASSWORD');
 sessionCookie(res,{id:'lab',email:'lab@localhost',role:'SUPER_ADMIN',siteIds:[]});res.json({user:{email:'lab@localhost',role:'SUPER_ADMIN'}});
}));
app.post('/api/auth/logout',(req,res)=>{logout(res);res.json({ok:true})});
app.get('/api/me',requireUser,(req,res)=>res.json({user:req.user,googleClientId:process.env.GOOGLE_CLIENT_ID||'',labLoginAvailable:process.env.NODE_ENV!=='production'&&process.env.ENABLE_LAB_LOGIN==='true'}));
app.get('/api/public-config',(req,res)=>res.json({googleClientId:process.env.GOOGLE_CLIENT_ID||'',labLoginAvailable:process.env.NODE_ENV!=='production'&&process.env.ENABLE_LAB_LOGIN==='true'}));
// Android API: independent of web Google login; LAB token is a pilot-only shared credential.
app.post('/api/v1/rfid/scans',deviceAuth,asyncRoute(async(req,res)=>{
 const data=z.object({eventId:z.string().uuid(),siteCode:z.string().min(1).max(60),deviceCode:z.string().min(1).max(60),checkpointId:z.string().uuid(),cardId:z.string().min(1).max(128),direction:z.enum(['ENTRY','EXIT']).optional(),occurredAt:z.string().datetime({offset:true}).optional()}).parse(req.body);
 const site=await getSiteByCode(data.siteCode);if(!site)return sendError(res,404,'UNKNOWN_SITE');
 const result=await saveRfid({...data,siteId:site.id,occurredAt:data.occurredAt||new Date().toISOString()});res.status(result.status).json(result);
}));
// Admin and site-scoped views
app.use('/api/v1',requireUser);
app.get('/api/v1/sites',asyncRoute(async(req,res)=>{const rows=(await query('SELECT id,code,name,timezone,closing_time FROM sites ORDER BY name')).rows;res.json(rows.filter(s=>siteAllowed(req.user,s.id)))}));
app.post('/api/v1/sites',role('SUPER_ADMIN'),asyncRoute(async(req,res)=>{const x=z.object({code:z.string().min(2).max(60),name:z.string().min(2).max(150),timezone:z.string().default('America/Toronto')}).parse(req.body);const {rows}=await query('INSERT INTO sites(code,name,timezone) VALUES($1,$2,$3) RETURNING *',[x.code,x.name,x.timezone]);await audit(req.user.email,'CREATE','site',rows[0].id,x);res.status(201).json(rows[0])}));
app.get('/api/v1/dashboard',asyncRoute(async(req,res)=>{
 const siteId=String(req.query.siteId||'');if(!canSite(req,res,siteId))return;
 const [onSite,passages,alerts,devices,recent]=await Promise.all([
 query('SELECT count(*)::int AS count FROM presence_sessions WHERE site_id=$1 AND exit_at IS NULL',[siteId]),
 query("SELECT count(*)::int AS count FROM passages WHERE site_id=$1 AND occurred_at >= now()-interval '24 hours'",[siteId]),
 query("SELECT count(*)::int AS count FROM alerts WHERE site_id=$1 AND status<>'RESOLVED'",[siteId]),
 query("SELECT count(*)::int AS count, count(*) FILTER(WHERE last_seen > now()-heartbeat_expected_seconds*interval '1 second')::int AS online FROM devices WHERE site_id=$1",[siteId]),
 query(`SELECT p.occurred_at,p.direction,w.name,c.name AS checkpoint FROM passages p JOIN workers w ON w.id=p.worker_id LEFT JOIN checkpoints c ON c.id=p.checkpoint_id WHERE p.site_id=$1 ORDER BY p.occurred_at DESC LIMIT 15`,[siteId])]);
 res.json({onSite:onSite.rows[0].count,passages24h:passages.rows[0].count,activeAlerts:alerts.rows[0].count,deviceCount:devices.rows[0].count,onlineDevices:devices.rows[0].online,recent:recent.rows});
}));
// Global search: authenticated, restricted to selected authorized site.
// Browser/API reachability and independent cloud outbound probe; no arbitrary user-supplied URLs.
app.get('/api/v1/network-status',asyncRoute(async(req,res)=>{
 const url=new URL(process.env.INTERNET_PROBE_URL||'https://example.com/');
 if(url.protocol!=='https:'||!['example.com','www.google.com'].includes(url.hostname))return sendError(res,500,'INVALID_PROBE_CONFIGURATION');
 const cloudInternet=await new Promise(resolve=>{
  const req2=https.request(url,{method:'HEAD',timeout:5000},response=>{response.resume();resolve(response.statusCode>=200&&response.statusCode<500)});
  req2.on('timeout',()=>req2.destroy());req2.on('error',()=>resolve(false));req2.end();
 });
 const siteId=String(req.query.siteId||'');if(!canSite(req,res,siteId))return;
 const rows=(await query("SELECT code,last_seen,heartbeat_expected_seconds FROM devices WHERE site_id=$1 AND kind='RPI' ORDER BY code",[siteId])).rows;
 res.json({apiReachable:true,cloudInternetReachable:cloudInternet,checkedAt:new Date().toISOString(),controllers:rows.map(x=>({code:x.code,lastSeen:x.last_seen,online:!!x.last_seen&&(Date.now()-new Date(x.last_seen).getTime())<x.heartbeat_expected_seconds*1000}))});
}));
app.get('/api/v1/search',asyncRoute(async(req,res)=>{
 const x=z.object({siteId:z.string().uuid(),q:z.string().trim().min(2).max(100)}).parse(req.query);
 if(!canSite(req,res,x.siteId))return;
 const term='%'+x.q.replace(/[\\%_]/g, m=>'\\'+m)+'%';
 const sql=`
 SELECT category,id::text AS id,title,detail,section,occurred_at FROM (
  SELECT 'WORKER' AS category,w.id,w.name AS title,COALESCE(w.company,'') AS detail,'workers' AS section,w.created_at AS occurred_at FROM workers w WHERE w.site_id=$1 AND (w.name ILIKE $2 ESCAPE '\\' OR w.company ILIKE $2 ESCAPE '\\')
  UNION ALL
  SELECT 'CREDENTIAL',cr.id,cr.identifier,CONCAT(cr.kind,' / ',COALESCE(w.name,'Unassigned')),'credentials',cr.created_at FROM credentials cr LEFT JOIN workers w ON w.id=cr.worker_id WHERE cr.site_id=$1 AND (cr.identifier ILIKE $2 ESCAPE '\\' OR COALESCE(w.name,'') ILIKE $2 ESCAPE '\\')
  UNION ALL
  SELECT 'DEVICE',d.id,d.code,d.kind,'devices',COALESCE(d.last_seen,now()) FROM devices d WHERE d.site_id=$1 AND d.code ILIKE $2 ESCAPE '\\'
  UNION ALL
  SELECT 'CHECKPOINT',c.id,c.name,c.code,'checkpoints',now() FROM checkpoints c WHERE c.site_id=$1 AND (c.name ILIKE $2 ESCAPE '\\' OR c.code ILIKE $2 ESCAPE '\\')
  UNION ALL
  SELECT 'PASSAGE',p.id,w.name,CONCAT(p.direction,' / ',p.occurred_at::text),'passages',p.occurred_at FROM passages p JOIN workers w ON w.id=p.worker_id WHERE p.site_id=$1 AND (w.name ILIKE $2 ESCAPE '\\' OR p.direction ILIKE $2 ESCAPE '\\')
  UNION ALL
  SELECT 'BLE',b.id,b.tag_mac,CONCAT('Gateway ',COALESCE(b.gateway_code,'?'),' / RSSI ',b.rssi),'ble',b.observed_at FROM ble_observations b WHERE b.site_id=$1 AND (b.tag_mac ILIKE $2 ESCAPE '\\' OR COALESCE(b.gateway_code,'') ILIKE $2 ESCAPE '\\')
  UNION ALL
  SELECT 'ALERT',a.id,a.kind,a.message,'alerts',a.created_at FROM alerts a WHERE a.site_id=$1 AND (a.kind ILIKE $2 ESCAPE '\\' OR a.message ILIKE $2 ESCAPE '\\')
 ) matches ORDER BY occurred_at DESC LIMIT 60`;
 const {rows}=await query(sql,[x.siteId,term]);res.json({items:rows});
}));
// Atomic worker + card or BLE enrollment, shared by web and Android-friendly PDA browser UI.
const enrollSchema=z.object({
 siteId:z.string().uuid(),kind:z.enum(['RFID','BLE']),identifier:z.string().trim().min(1).max(128),
 firstName:z.string().trim().min(1).max(100),lastName:z.string().trim().min(1).max(100),
 employer:z.string().trim().min(1).max(200),employeeId:z.string().trim().min(1).max(80),
 emergencyName:z.string().trim().min(1).max(150),emergencyNumber:z.string().trim().min(7).max(35)
});
app.post('/api/v1/enrollments',role('SUPER_ADMIN','SITE_ADMIN','GATE_OPERATOR'),asyncRoute(async(req,res)=>{
 const x=enrollSchema.parse(req.body);if(!canSite(req,res,x.siteId))return;
 const identifier=x.kind==='BLE'?x.identifier.replace(/[^0-9a-f]/gi,'').toUpperCase():x.identifier;
 if(x.kind==='BLE'&&!/^[0-9A-F]{12}$/.test(identifier))return sendError(res,400,'INVALID_BLE_MAC');
 if(x.kind==='RFID'&&!/^[a-zA-Z0-9:_-]{1,128}$/.test(identifier))return sendError(res,400,'INVALID_RFID_ID');
 if(!/^[+0-9().\s-]{7,35}$/.test(x.emergencyNumber))return sendError(res,400,'INVALID_EMERGENCY_PHONE');
 const client=await pool.connect();
 try{
  await client.query('BEGIN');
  const existing=await client.query('SELECT id FROM credentials WHERE site_id=$1 AND kind=$2 AND identifier=$3',[x.siteId,x.kind,identifier]);
  if(existing.rowCount){await client.query('ROLLBACK');return sendError(res,409,'CREDENTIAL_ALREADY_ASSIGNED')}
  const row=(await client.query(`INSERT INTO workers(site_id,name,company,first_name,last_name,employee_id,emergency_name,emergency_number)
   VALUES($1,$2,$3,$4,$5,$6,$7,$8) RETURNING id,name,employee_id`,
   [x.siteId,`${x.firstName} ${x.lastName}`,x.employer,x.firstName,x.lastName,x.employeeId,x.emergencyName,x.emergencyNumber])).rows[0];
  const credential=(await client.query('INSERT INTO credentials(site_id,worker_id,kind,identifier,format) VALUES($1,$2,$3,$4,$5) RETURNING id,kind,identifier',
   [x.siteId,row.id,x.kind,identifier,x.kind==='BLE'?'MINEW_MAC':'125KHZ_CARD'])).rows[0];
  await client.query('INSERT INTO audit_logs(actor,action,entity,entity_id,details) VALUES($1,$2,$3,$4,$5)',
   [req.user.email,'ENROLL','worker',row.id,JSON.stringify({siteId:x.siteId,employeeId:x.employeeId,credentialId:credential.id,kind:x.kind})]);
  await client.query('COMMIT');res.status(201).json({worker:row,credential});
 }catch(err){await client.query('ROLLBACK');throw err}finally{client.release()}
}));
// The last observations enable a gate operator to select a physical BLE tag without typing its MAC.
app.get('/api/v1/enrollments/ble-candidates',role('SUPER_ADMIN','SITE_ADMIN','GATE_OPERATOR'),asyncRoute(async(req,res)=>{
 const siteId=z.string().uuid().parse(req.query.siteId);if(!canSite(req,res,siteId))return;
 const rows=(await query(`SELECT b.tag_mac AS identifier,max(b.observed_at) AS last_seen,max(b.rssi) AS strongest_rssi
 FROM ble_observations b LEFT JOIN credentials c ON c.site_id=b.site_id AND c.kind='BLE' AND c.identifier=b.tag_mac AND c.enabled=true
 WHERE b.site_id=$1 AND c.id IS NULL AND b.observed_at > now()-interval '10 minutes'
 GROUP BY b.tag_mac ORDER BY last_seen DESC LIMIT 25`,[siteId])).rows;
 res.json(rows);
}));
app.get('/api/v1/workers',asyncRoute(async(req,res)=>{const siteId=String(req.query.siteId||'');if(!canSite(req,res,siteId))return;res.json((await query(`SELECT w.*,EXISTS(SELECT 1 FROM presence_sessions ps WHERE ps.worker_id=w.id AND ps.exit_at IS NULL) AS on_site FROM workers w WHERE w.site_id=$1 ORDER BY w.name LIMIT 500`,[siteId])).rows)}));
app.post('/api/v1/workers',role('SUPER_ADMIN','SITE_ADMIN'),asyncRoute(async(req,res)=>{const x=z.object({siteId:z.string().uuid(),name:z.string().min(2).max(200),company:z.string().max(200).optional()}).parse(req.body);if(!canSite(req,res,x.siteId))return;const row=(await query('INSERT INTO workers(site_id,name,company) VALUES($1,$2,$3) RETURNING *',[x.siteId,x.name,x.company??null])).rows[0];await audit(req.user.email,'CREATE','worker',row.id,x);res.status(201).json(row)}));
app.get('/api/v1/credentials',asyncRoute(async(req,res)=>{const siteId=String(req.query.siteId||'');if(!canSite(req,res,siteId))return;res.json((await query('SELECT cr.*,w.name AS worker_name FROM credentials cr LEFT JOIN workers w ON w.id=cr.worker_id WHERE cr.site_id=$1 ORDER BY cr.created_at DESC LIMIT 500',[siteId])).rows)}));
app.post('/api/v1/credentials',role('SUPER_ADMIN','SITE_ADMIN'),asyncRoute(async(req,res)=>{const x=z.object({siteId:z.string().uuid(),workerId:z.string().uuid(),kind:z.enum(['RFID','BLE']),identifier:z.string().min(1).max(128),format:z.string().max(40).optional()}).parse(req.body);if(!canSite(req,res,x.siteId))return;const w=(await query('SELECT id FROM workers WHERE id=$1 AND site_id=$2',[x.workerId,x.siteId])).rows[0];if(!w)return sendError(res,400,'WORKER_NOT_IN_SITE');const identifier=x.kind==='BLE'?x.identifier.replace(/[^a-fA-F0-9]/g,'').toUpperCase():x.identifier;const row=(await query('INSERT INTO credentials(site_id,worker_id,kind,identifier,format) VALUES($1,$2,$3,$4,$5) RETURNING *',[x.siteId,x.workerId,x.kind,identifier,x.format??null])).rows[0];await audit(req.user.email,'ASSIGN','credential',row.id,x);res.status(201).json(row)}));
app.get('/api/v1/checkpoints',asyncRoute(async(req,res)=>{const siteId=String(req.query.siteId||'');if(!canSite(req,res,siteId))return;res.json((await query('SELECT * FROM checkpoints WHERE site_id=$1 ORDER BY name',[siteId])).rows)}));
app.post('/api/v1/checkpoints',role('SUPER_ADMIN','SITE_ADMIN'),asyncRoute(async(req,res)=>{const x=z.object({siteId:z.string().uuid(),code:z.string().min(2),name:z.string().min(2),direction:z.enum(['ENTRY','EXIT','OPERATOR'])}).parse(req.body);if(!canSite(req,res,x.siteId))return;const row=(await query('INSERT INTO checkpoints(site_id,code,name,direction) VALUES($1,$2,$3,$4) RETURNING *',[x.siteId,x.code,x.name,x.direction])).rows[0];res.status(201).json(row)}));
app.get('/api/v1/devices',asyncRoute(async(req,res)=>{const siteId=String(req.query.siteId||'');if(!canSite(req,res,siteId))return;res.json((await query('SELECT * FROM devices WHERE site_id=$1 ORDER BY code',[siteId])).rows)}));
app.post('/api/v1/devices',role('SUPER_ADMIN','SITE_ADMIN'),asyncRoute(async(req,res)=>{const x=z.object({siteId:z.string().uuid(),checkpointId:z.string().uuid().nullable().optional(),code:z.string().min(2),kind:z.enum(['ANDROID','G1','RPI']),gatewayRole:z.enum(['OUTSIDE','INSIDE','TEST']).optional()}).parse(req.body);if(!canSite(req,res,x.siteId))return;if(x.kind==='G1'&&(!x.gatewayRole||!/^([a-fA-F0-9]{12})$/.test(x.code)))return sendError(res,400,'G1_REQUIRES_FULL_12_HEX_MAC_AND_ROLE');if(x.kind==='G1')x.code=x.code.toLowerCase();const row=(await query('INSERT INTO devices(site_id,checkpoint_id,code,kind,gateway_role) VALUES($1,$2,$3,$4,$5) RETURNING *',[x.siteId,x.checkpointId??null,x.code,x.kind,x.kind==='G1'?(x.gatewayRole??null):null])).rows[0];res.status(201).json(row)}));
app.get('/api/v1/passages',asyncRoute(async(req,res)=>{const siteId=String(req.query.siteId||'');if(!canSite(req,res,siteId))return;res.json((await query('SELECT p.id,p.occurred_at,p.direction,w.name AS worker_name,c.name AS checkpoint FROM passages p JOIN workers w ON w.id=p.worker_id LEFT JOIN checkpoints c ON c.id=p.checkpoint_id WHERE p.site_id=$1 ORDER BY occurred_at DESC LIMIT 200',[siteId])).rows)}));
// Dedicated indoor token-test gateway: read-only diagnostic evidence. Never creates passages or light commands.
app.get('/api/v1/token-test',role('SUPER_ADMIN','SITE_ADMIN','SUPERVISOR','GATE_OPERATOR'),asyncRoute(async(req,res)=>{
 const x=z.object({siteId:z.string().uuid(),gatewayCode:z.string().min(2).max(100)}).parse(req.query);
 if(!canSite(req,res,x.siteId))return;
 const gateway=(await query("SELECT code,enabled,kind,last_seen FROM devices WHERE site_id=$1 AND code=$2 AND kind='G1' AND gateway_role='TEST'",[x.siteId,x.gatewayCode])).rows[0];
 if(!gateway)return sendError(res,404,'TEST_GATEWAY_NOT_REGISTERED');
 const conf=(await query('SELECT * FROM token_test_stations WHERE site_id=$1 AND gateway_code=$2',[x.siteId,x.gatewayCode])).rows[0];
 if(!conf||!conf.enabled)return sendError(res,403,'NOT_A_TEST_STATION');
 const {rows}=await query(`SELECT DISTINCT ON (b.tag_mac) b.tag_mac,b.rssi,b.battery,b.token_type,b.observed_at,
 w.id AS worker_id,w.name AS worker_name,cr.id AS credential_id
 FROM ble_observations b LEFT JOIN credentials cr ON cr.site_id=b.site_id AND cr.kind='BLE' AND cr.identifier=b.tag_mac AND cr.enabled=true
 LEFT JOIN workers w ON w.id=cr.worker_id AND w.active=true
 WHERE b.site_id=$1 AND b.gateway_code=$2 AND b.observed_at > now() - interval '2 minutes'
 ORDER BY b.tag_mac,b.observed_at DESC LIMIT 150`,[x.siteId,x.gatewayCode]);
 const seen=rows.map(r=>{
  const ageSeconds=Math.round((Date.now()-new Date(r.observed_at).getTime())/1000);
  const recent=ageSeconds>=0&&ageSeconds<=conf.fresh_seconds;
  const batteryValid=Number.isInteger(r.battery)&&r.battery>=0&&r.battery<=100;
  const batteryOk=batteryValid&&r.battery>=conf.min_battery_percent;
  return {...r,ageSeconds,recent,batteryOk,identified:!!r.worker_id,
   result:!recent?'STALE':!r.credential_id?'UNKNOWN_TOKEN':!batteryValid?'BATTERY_UNKNOWN':!batteryOk?'LOW_BATTERY':!r.worker_id?'UNASSIGNED':'PASS'};
 });
 res.json({station:{...conf,gatewayOnline:!!gateway.last_seen&&Date.now()-new Date(gateway.last_seen).getTime()<180000},observations:seen});
}));
app.post('/api/v1/token-test/stations',role('SUPER_ADMIN','SITE_ADMIN'),asyncRoute(async(req,res)=>{
 const x=z.object({siteId:z.string().uuid(),gatewayCode:z.string().min(2).max(100),minBatteryPercent:z.number().int().min(0).max(100).default(20),freshSeconds:z.number().int().min(2).max(120).default(15)}).parse(req.body);
 if(!canSite(req,res,x.siteId))return;
 const dev=(await query("SELECT code FROM devices WHERE site_id=$1 AND code=$2 AND kind='G1' AND gateway_role='TEST' AND enabled=true",[x.siteId,x.gatewayCode])).rows[0];
 if(!dev)return sendError(res,400,'REGISTER_G1_GATEWAY_FIRST');
 const {rows}=await query(`INSERT INTO token_test_stations(site_id,gateway_code,min_battery_percent,fresh_seconds)
 VALUES($1,$2,$3,$4) ON CONFLICT(site_id,gateway_code)
 DO UPDATE SET min_battery_percent=EXCLUDED.min_battery_percent,fresh_seconds=EXCLUDED.fresh_seconds,enabled=true RETURNING *`,[x.siteId,x.gatewayCode,x.minBatteryPercent,x.freshSeconds]);
 await audit(req.user.email,'CONFIGURE','token_test_station',rows[0].id,x);res.json(rows[0]);
}));
app.get('/api/v1/ble',asyncRoute(async(req,res)=>{const siteId=String(req.query.siteId||'');if(!canSite(req,res,siteId))return;res.json((await query('SELECT b.*,w.name AS worker_name FROM ble_observations b LEFT JOIN workers w ON w.id=b.worker_id WHERE b.site_id=$1 ORDER BY observed_at DESC LIMIT 200',[siteId])).rows)}));
app.get('/api/v1/alerts',asyncRoute(async(req,res)=>{const siteId=String(req.query.siteId||'');if(!canSite(req,res,siteId))return;res.json((await query('SELECT * FROM alerts WHERE site_id=$1 ORDER BY created_at DESC LIMIT 200',[siteId])).rows)}));
app.post('/api/v1/alerts/:id/ack',role('SUPER_ADMIN','SITE_ADMIN','SUPERVISOR'),asyncRoute(async(req,res)=>{const a=(await query('SELECT site_id FROM alerts WHERE id=$1',[req.params.id])).rows[0];if(!a)return sendError(res,404,'NOT_FOUND');if(!canSite(req,res,a.site_id))return;await query("UPDATE alerts SET status='ACKNOWLEDGED',acknowledged_at=now(),acknowledged_by=CASE WHEN $2='lab' THEN NULL ELSE $2::uuid END WHERE id=$1",[req.params.id,req.user.id]);res.json({ok:true})}));
app.get('/api/v1/users',role('SUPER_ADMIN'),asyncRoute(async(req,res)=>res.json((await query('SELECT id,email,display_name,role,enabled FROM users ORDER BY email')).rows)));
app.post('/api/v1/users/:id/sites',role('SUPER_ADMIN'),asyncRoute(async(req,res)=>{const x=z.object({siteId:z.string().uuid()}).parse(req.body);await query('INSERT INTO user_sites(user_id,site_id) VALUES($1,$2) ON CONFLICT DO NOTHING',[req.params.id,x.siteId]);await audit(req.user.email,'ASSIGN_SITE','user',req.params.id,x);res.json({ok:true})}));
app.post('/api/v1/users',role('SUPER_ADMIN'),asyncRoute(async(req,res)=>{const x=z.object({email:z.string().email(),role:z.enum(['SUPER_ADMIN','SITE_ADMIN','SUPERVISOR','GATE_OPERATOR','VIEWER'])}).parse(req.body);const row=(await query('INSERT INTO users(email,role) VALUES(lower($1),$2) RETURNING id,email,role',[x.email,x.role])).rows[0];await audit(req.user.email,'INVITE','user',row.id,x);res.status(201).json(row)}));
// Lab-only simulation: never expose public simulation endpoints in production.
app.post('/api/v1/simulator/ble',role('SUPER_ADMIN'),asyncRoute(async(req,res)=>{
 if(process.env.NODE_ENV==='production'||process.env.ALLOW_SIMULATOR!=='true')return sendError(res,403,'SIMULATOR_DISABLED');
 const x=z.object({siteId:z.string().uuid(),gatewayCode:z.string(),mac:z.string(),rssi:z.number().int().min(-125).max(0),battery:z.number().int().min(0).max(100)}).parse(req.body);if(!canSite(req,res,x.siteId))return;
 const evt={tagMac:x.mac.replace(/[^a-fA-F0-9]/g,'').toUpperCase(),rssi:x.rssi,battery:x.battery,tokenType:'E8',gatewayCode:x.gatewayCode,observedAt:new Date().toISOString(),raw:{simulation:true,...x}};
 const result=await saveBle(evt,{siteId:x.siteId,source:'SIMULATOR',externalId:crypto.randomUUID()});res.json(result);
}));
const root=path.resolve(path.dirname(fileURLToPath(import.meta.url)),'..');app.use(express.static(path.join(root,'dist')));app.get('*',(req,res)=>{if(req.path.startsWith('/api/'))return sendError(res,404,'UNKNOWN_ENDPOINT');res.sendFile(path.join(root,'dist/index.html'),err=>{if(err&&!res.headersSent)res.status(404).send('Run npm run build first')})});
app.use((err,req,res,next)=>{console.error('[API]',err);if(err.name==='ZodError')return res.status(400).json({error:'VALIDATION_ERROR',issues:err.issues});if(err.code==='23505')return res.status(409).json({error:'DUPLICATE_RECORD'});res.status(500).json({error:'INTERNAL_ERROR'})});
const port=Number(process.env.PORT||3000);
const server=app.listen(port,'0.0.0.0',()=>console.log(`[GateKeeper] listening on ${port}`));
let mqttClient=null,alertTimer=null;
if(process.env.DATABASE_URL){try{mqttClient=startMqttWorker();if(process.env.NODE_ENV!=='test')alertTimer=startAlertLoop()}catch(e){console.error('[startup]',e.message)}}
function shut(){if(alertTimer)clearInterval(alertTimer);mqttClient?.end(true);server.close(()=>pool.end().finally(()=>process.exit(0)))}process.on('SIGTERM',shut);process.on('SIGINT',shut);
