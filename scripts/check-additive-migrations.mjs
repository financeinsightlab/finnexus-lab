// Rehearse only additive migrations against an isolated copy of a known Git schema.
import EmbeddedPostgres from 'embedded-postgres';
import pg from 'pg';
import {execFileSync,spawn} from 'node:child_process';
import {join} from 'node:path';
import {existsSync,writeFileSync} from 'node:fs';
import {randomUUID} from 'node:crypto';
import net from 'node:net';
import assert from 'node:assert/strict';
const baseDir=process.env.KUNWAR_LOCAL_AUDIT_DIR,baseCommit=process.env.KUNWAR_BASE_COMMIT;
assert.ok(baseDir&&existsSync(baseDir)&&baseCommit&&/^[a-f0-9]{7,40}$/.test(baseCommit),'Require explicit existing audit dir and known base commit');
const port=Number(process.env.KUNWAR_MIGRATION_FIXTURE_PORT||5434);assert.ok(Number.isInteger(port)&&port>=5433&&port<=5499,'Invalid isolated migration fixture port');const db='postgresql://kunwar_migration:fixture-only-password@127.0.0.1:'+port+'/kunwar_migration_ci?sslmode=disable';
const listening=net.createServer();await new Promise((resolve,reject)=>{listening.once('error',reject);listening.listen(port,'127.0.0.1',resolve);});await new Promise(resolve=>listening.close(resolve));
const directory=join(baseDir,'migration-fixture-'+randomUUID()),baseSchema=join(baseDir,'base-schema-'+randomUUID()+'.prisma');
const schema=execFileSync('git',['show',baseCommit+':prisma/schema.prisma'],{encoding:'utf8'});writeFileSync(baseSchema,schema);
const change=execFileSync('git',['diff','--name-status',baseCommit,'HEAD','--','prisma/migrations'],{encoding:'utf8'}).trim().split(/\r?\n/).filter(Boolean);
assert.ok(change.length>0);assert.ok(change.every(line=>/^A\tprisma\/migrations\/\d+_[a-z_]+\/migration\.sql$/.test(line)),'Only explicit newly added numbered migration files are allowed');
const files=change.map(x=>x.slice(2)).sort();
const env={};for(const k of ['PATH','Path','HOME','SystemRoot','WINDIR','TEMP','TMP','USERPROFILE','APPDATA','LOCALAPPDATA','ComSpec','PATHEXT'])if(process.env[k])env[k]=process.env[k];
Object.assign(env,{DATABASE_URL:db,DIRECT_URL:db,NEXT_TELEMETRY_DISABLED:'1'});
const server=new EmbeddedPostgres({databaseDir:directory,port,user:'kunwar_migration',password:'fixture-only-password',authMethod:'password',persistent:true,initdbFlags:['--encoding=UTF8','--locale=C'],postgresFlags:['-h','127.0.0.1'],onLog:()=>{},onError:e=>console.error('Migration fixture PG:',String(e))});
let started=false,pool;
async function diff(){const child=spawn(process.execPath,['node_modules/prisma/build/index.js','migrate','diff','--from-url',db,'--to-schema-datamodel','prisma/schema.prisma','--exit-code'],{env,windowsHide:true,stdio:['ignore','pipe','pipe']});let out='';child.stdout.on('data',b=>{out+=b.toString()});child.stderr.on('data',b=>{out+=b.toString()});const code=await new Promise((r,j)=>{child.once('error',j);child.once('close',r)});console.log('MIGRATION_SCHEMA_DIFF_CODE '+code+' '+out.trim());assert.equal(code,0,'Replayed DB must match current Prisma schema');}
try{await server.initialise();await server.start();started=true;await server.createDatabase('kunwar_migration_ci');console.log('MIGRATION_DISPOSABLE_PG_READY');
 execFileSync(process.execPath,['node_modules/prisma/build/index.js','db','push','--schema',baseSchema,'--skip-generate'],{env,stdio:'inherit',timeout:120000});
 pool=new pg.Pool({connectionString:db,max:1});
 await pool.query('INSERT INTO "User" ("id","email","name","updatedAt","purchasedServices") VALUES ($1,$2,$3,NOW(),ARRAY[]::TEXT[])',['fixture-user','fixture@example.invalid','Legacy fixture']);
 await pool.query('INSERT INTO "Organization" ("id","name","slug","updatedAt") VALUES ($1,$2,$3,NOW())',['fixture-org','Legacy fixture company','fixture-org']);
 await pool.query('INSERT INTO "Membership" ("id","userId","orgId","role") VALUES ($1,$2,$3,$4)',['fixture-membership','fixture-user','fixture-org','OWNER']);
 const reports=[{id:'cash',title:'Legacy synthetic report',metrics:[['Revenue','INR 100']]}];await pool.query('INSERT INTO "BusinessReportSnapshot" ("id","ownerId","orgId","label","periodStart","snapshotDate","reports") VALUES ($1,$2,$3,$4,$5,$6,$7::jsonb)',['fixture-snapshot','fixture-user','fixture-org','Legacy test','2026-12-01','2026-12-29',JSON.stringify(reports)]);
 await pool.query('INSERT INTO "BusinessDatasetSeries" ("id","orgId","nextVersion") VALUES ($1,$2,2)',['fixture-series','fixture-org']);
 await pool.query('INSERT INTO "BusinessDataset" ("id","orgId","seriesId","createdById","fileName","label","version","byteCount","ciphertext","nonce","tag","consentVersion") VALUES ($1,$2,$3,$4,$5,$6,1,3,$7,$8,$9,$10)',['fixture-data','fixture-org','fixture-series','fixture-user','fixture.csv','Legacy synthetic bytes',Buffer.from([1,2,3]),Buffer.from([4]),Buffer.from([5]),'fixture-consent']);
 const before=await pool.query('SELECT d."ciphertext", s."reports", u.email, o.slug FROM "BusinessDataset" d JOIN "BusinessReportSnapshot" s ON s."orgId"=d."orgId" JOIN "User" u ON u.id=d."createdById" JOIN "Organization" o ON o.id=d."orgId" WHERE d.id=$1',['fixture-data']);
 for(const file of files){const sql=execFileSync('git',['show','HEAD:'+file],{encoding:'utf8'});assert.ok(!/\b(DROP\s+(TABLE|COLUMN|SCHEMA)|TRUNCATE|DELETE\s+FROM)\b/i.test(sql),'Destructive SQL prohibited in additive rehearsal');const c=await pool.connect();try{await c.query('BEGIN');await c.query(sql);await c.query('COMMIT');}catch(e){await c.query('ROLLBACK');throw e;}finally{c.release();}console.log('MIGRATION_APPLIED '+file);}
 const after=await pool.query('SELECT d."ciphertext", s."reports", u.email, o.slug FROM "BusinessDataset" d JOIN "BusinessReportSnapshot" s ON s."orgId"=d."orgId" JOIN "User" u ON u.id=d."createdById" JOIN "Organization" o ON o.id=d."orgId" WHERE d.id=$1',['fixture-data']);assert.deepEqual(after.rows,before.rows,'Legacy synthetic source bytes and report/member records preserved');await diff();console.log('ADDITIVE_MIGRATION_REHEARSAL_OK '+files.length+' new migrations; old fixture bytes and reports unchanged');
}finally{if(pool)await pool.end();if(started){await server.stop();console.log('MIGRATION_DISPOSABLE_PG_STOPPED');}}

// Embedded PostgreSQL's Windows wrapper may retain handles after stop().
// All assertions and shutdown have succeeded before leaving this process.
process.exit(0);
