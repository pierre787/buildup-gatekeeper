import {query} from './store.js';import {isAfterClosing} from './rules.js';
async function createAlert(siteId,kind,dedupeKey,message,workerId=null,deviceId=null){
 await query(`INSERT INTO alerts(site_id,kind,dedupe_key,message,worker_id,device_id) VALUES($1,$2,$3,$4,$5,$6)
 ON CONFLICT(site_id,dedupe_key) WHERE status <> 'RESOLVED' DO NOTHING`,[siteId,kind,dedupeKey,message,workerId,deviceId]);
}
export async function runAlertChecks(){
 const sites=(await query('SELECT * FROM sites')).rows;
 for(const s of sites){
  const open=(await query('SELECT ps.worker_id,w.name,ps.entry_at FROM presence_sessions ps JOIN workers w ON w.id=ps.worker_id WHERE ps.site_id=$1 AND ps.exit_at IS NULL',[s.id])).rows;
  if(isAfterClosing(new Date(),s.timezone,s.closing_time.toString().slice(0,5),s.closing_grace_minutes)){
   for(const w of open)await createAlert(s.id,'AFTER_CLOSING',`AFTER_CLOSING:${w.worker_id}:${new Date().toISOString().slice(0,10)}`,`${w.name} is still marked on site after closing`,w.worker_id);
  }
  // Expected departure is a site-specific assignment, not derivable reliably from entry time.
  const devices=(await query('SELECT * FROM devices WHERE site_id=$1 AND enabled=true',[s.id])).rows;
  for(const d of devices){const stale=!d.last_seen||Date.now()-new Date(d.last_seen).getTime()>d.heartbeat_expected_seconds*1000;
   if(stale)await createAlert(s.id,'DEVICE_OFFLINE',`OFFLINE:${d.id}`,`Device ${d.code} has missed its heartbeat`,null,d.id);
   else await query("UPDATE alerts SET status='RESOLVED',resolved_at=now() WHERE site_id=$1 AND dedupe_key=$2 AND status<>'RESOLVED'",[s.id,`OFFLINE:${d.id}`]);
  }
 }
}
export function startAlertLoop(){runAlertChecks().catch(console.error);return setInterval(()=>runAlertChecks().catch(console.error),60*1000);}
