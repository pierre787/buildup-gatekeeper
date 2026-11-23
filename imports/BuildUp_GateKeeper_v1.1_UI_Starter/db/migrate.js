import 'dotenv/config';import fs from 'node:fs';import pg from 'pg';
if(!process.env.DATABASE_URL){console.error('Set DATABASE_URL first');process.exit(1)}
const pool=new pg.Pool({connectionString:process.env.DATABASE_URL,ssl:process.env.DATABASE_SSL==='true'?{rejectUnauthorized:true}:undefined});
try{await pool.query(fs.readFileSync(new URL('./schema.sql',import.meta.url),'utf8'));console.log('Schema ready')}finally{await pool.end()}
