#!/usr/bin/env python3
"""GateKeeper RPi4 traffic light controller. MQTT GREEN -> 5s green, one beep.
Never connect GPIO directly to a 24V lamp; use a rated relay interface.
"""
import json, logging, os, signal, ssl, sys, threading, time, urllib.request
from datetime import datetime, timezone
from pathlib import Path
import paho.mqtt.client as mqtt

LOG = logging.getLogger('gatekeeper-rpi')
CONFIG = os.getenv('GATEKEEPER_CONFIG', '/etc/gatekeeper/config.json')

class Relays:
    def __init__(self, cfg):
        self.mode = cfg['relay_driver']; self.state = {1:False,2:False,3:False}
        self.channels = { 'green':cfg['green_channel'], 'red':cfg['red_channel'], 'buzzer':cfg['buzzer_channel'] }
        self.stack = cfg.get('relay_stack',0)
        self.sequent = None
        if self.mode == 'sequent':
            import lib4rel4in
            self.sequent = lib4rel4in
        elif self.mode != 'simulation': raise ValueError('Unknown relay driver')
    def set(self,name,enabled):
        ch=self.channels[name]
        if self.mode=='sequent':
            # Confirm the installed lib4rel4in API and relay board address before activating.
            fn=getattr(self.sequent,'set_relay',None)
            if fn is None: raise RuntimeError('Sequent driver API unavailable: validate vendor version')
            fn(self.stack,ch,1 if enabled else 0)
        self.state[ch]=enabled
        LOG.info('%s relay %s ch=%s',self.mode,name,ch)
    def red(self):
        self.set('green',False);self.set('buzzer',False);self.set('red',True)
    def off(self):
        for name in ('green','red','buzzer'):self.set(name,False)
    def green(self, beep_duration):
        self.set('red',False);self.set('green',True)
        self.set('buzzer',True);time.sleep(beep_duration);self.set('buzzer',False)

class Controller:
    def __init__(self,cfg):
        self.cfg=cfg; self.relays=Relays(cfg); self.lock=threading.Lock();self.active=False
        self.shutdown=threading.Event();self.connected=False;self.last_command='';self.last_status='STARTING'
        self.seen=set();self.client=mqtt.Client(mqtt.CallbackAPIVersion.VERSION2,client_id=cfg['mqtt_client_id'],protocol=mqtt.MQTTv311)
        self.client.tls_set(ca_certs=cfg['ca_cert'],certfile=cfg['client_cert'],keyfile=cfg['client_key'],tls_version=ssl.PROTOCOL_TLS_CLIENT)
        self.client.on_connect=self.on_connect;self.client.on_disconnect=self.on_disconnect;self.client.on_message=self.on_message
        self.client.reconnect_delay_set(min_delay=1,max_delay=60)
        self.relays.red()
    def publish(self,topic,body):
        if not self.connected:return
        self.client.publish(topic,json.dumps(body,separators=(',',':')),qos=1,retain=False)
    def status(self,state=None):
        if state:self.last_status=state
        self.publish(self.cfg['mqtt_status_topic'],{'controllerId':self.cfg['controller_id'],'status':self.last_status,'mqttConnected':self.connected,'timestamp':datetime.now(timezone.utc).isoformat(),'relayState':self.relays.state,'internetReachable':self.internet_ok})
    def on_connect(self,client,userdata,flags,reason_code,properties):
        self.connected=not reason_code.is_failure
        if self.connected:
            client.subscribe([(self.cfg['mqtt_command_topic'],1),(self.cfg['mqtt_ping_topic'],1)])
            self.status('READY')
        else:LOG.error('MQTT connect failed: %s',reason_code)
    def on_disconnect(self,client,userdata,disconnect_flags,reason_code,properties):
        self.connected=False;LOG.warning('MQTT disconnected %s',reason_code)
    def on_message(self,client,userdata,msg):
        try:
            message=json.loads(msg.payload)
            if msg.topic==self.cfg['mqtt_ping_topic']:
                self.publish(self.cfg['mqtt_pong_topic'],{'controllerId':self.cfg['controller_id'],'pingId':str(message.get('pingId','')),'timestamp':datetime.now(timezone.utc).isoformat(),'status':self.last_status})
                return
            if msg.topic!=self.cfg['mqtt_command_topic']:return
            if message.get('command')!='GREEN':return
            command_id=message.get('commandId');issued=message.get('issuedAt')
            if not isinstance(command_id,str) or len(command_id)<8 or not isinstance(issued,str):return
            dt=datetime.fromisoformat(issued.replace('Z','+00:00'))
            age=(datetime.now(timezone.utc)-dt.astimezone(timezone.utc)).total_seconds()
            if age< -3 or age>self.cfg['max_command_age_seconds']:
                LOG.warning('Stale command rejected %s',command_id);return
            with self.lock:
                if command_id in self.seen or self.active:return
                self.seen.add(command_id)
                if len(self.seen)>500:self.seen.clear();self.seen.add(command_id)
                self.active=True
            threading.Thread(target=self.green_sequence,args=(command_id,),daemon=True).start()
        except Exception:LOG.exception('Invalid MQTT message')
    def green_sequence(self,command_id):
        try:
            self.relays.green(self.cfg['beep_seconds']);self.status('GREEN')
            self.shutdown.wait(max(0,self.cfg['green_seconds']-self.cfg['beep_seconds']))
        except Exception:
            LOG.exception('Relay execution failed');self.status('FAULT')
        finally:
            try:self.relays.red()
            except Exception:LOG.exception('Unable to restore RED')
            with self.lock:self.active=False
            self.last_command=command_id;self.status('READY')
    def probe(self):
        try:
            req=urllib.request.Request(self.cfg['internet_probe_url'],method='HEAD',headers={'User-Agent':'GateKeeper-RPi/0.3'})
            with urllib.request.urlopen(req,timeout=6) as r:return 200<=r.status<500
        except Exception:return False
    def monitor(self):
        self.internet_ok=False;last_probe=0
        while not self.shutdown.is_set():
            if time.monotonic()-last_probe>=self.cfg['probe_interval_seconds']:
                self.internet_ok=self.probe();last_probe=time.monotonic()
            self.status()
            self.shutdown.wait(self.cfg['heartbeat_seconds'])
    def run(self):
        self.internet_ok=False
        self.client.connect_async(self.cfg['mqtt_host'],int(self.cfg['mqtt_port']),keepalive=60)
        self.client.loop_start()
        try:self.monitor()
        finally:
            self.shutdown.set();self.relays.red();self.client.disconnect();self.client.loop_stop()

def main():
    logging.basicConfig(level=logging.INFO,format='%(asctime)s %(levelname)s %(message)s')
    cfg=json.loads(Path(CONFIG).read_text());c=Controller(cfg)
    for signum in (signal.SIGINT,signal.SIGTERM):signal.signal(signum,lambda *_:c.shutdown.set())
    c.run()
if __name__=='__main__':main()
