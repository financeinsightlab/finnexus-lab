// Fresh, loopback-only fixture. This does not read any existing database or secret.
import EmbeddedPostgres from 'embedded-postgres';
import net from 'node:net';
import {spawn} from 'node:child_process';
import {randomUUID} from 'node:crypto';
import {join} from 'node:path';
import {existsSync} from 'node:fs';
const baseDir=process.env.KUNWAR_LOCAL_AUDIT_DIR;
if(!baseDir||!existsSync(baseDir))throw Error('Explicit existing local audit directory required');
const directory=join(baseDir,'postgres-fixture-'+randomUUID());
async function assertPortFree(port){
 const server=net.createServer();
 await new Promise((resolve,reject)=>{server.once('error',reject);server.listen(port,'127.0.0.1',resolve);});
 await new Promise(resolve=>server.close(resolve));
}
const fixtureDbPort=Number(process.env.KUNWAR_FIXTURE_DB_PORT||5433);
if(!Number.isInteger(fixtureDbPort)||fixtureDbPort<5433||fixtureDbPort>5499)throw Error('Invalid isolated fixture port');
await assertPortFree(fixtureDbPort);await assertPortFree(3423);
const pg=new EmbeddedPostgres({databaseDir:directory,port:fixtureDbPort,user:'kunwar_ci',password:'fixture-only-password',authMethod:'password',persistent:true,initdbFlags:['--encoding=UTF8','--locale=C'],postgresFlags:['-h','127.0.0.1'],onLog:()=>{},onError:e=>console.error('Fixture PostgreSQL:',String(e))});
let started=false,auditCode=1;
try{
 await pg.initialise();await pg.start();started=true;await pg.createDatabase('kunwar_admin_ci');console.log('LOCAL_DISPOSABLE_POSTGRES_READY');
 const env={};
 for(const key of ['PATH','Path','HOME','SystemRoot','WINDIR','TEMP','TMP','USERPROFILE','APPDATA','LOCALAPPDATA','ComSpec','PATHEXT'])if(process.env[key])env[key]=process.env[key];
 Object.assign(env,{CI:'true',KUNWAR_FIXTURE_DB_PORT:String(fixtureDbPort),AUDIT_PLAYWRIGHT_DIR:baseDir,AUDIT_CHROME_EXECUTABLE:'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe',NEXT_TELEMETRY_DISABLED:'1'});
 const child=spawn(process.execPath,['scripts/check-admin-journeys.mjs'],{env,stdio:'inherit',windowsHide:true});
 const code=await new Promise((resolve,reject)=>{child.on('error',reject);child.on('close',resolve);});
 auditCode=typeof code==='number'?code:1;
}finally{if(started)await pg.stop().catch(e=>console.error('Fixture stop:',String(e)));console.log('LOCAL_DISPOSABLE_POSTGRES_STOPPED');}
if(auditCode!==0)throw Error('Local authenticated fixture failed with code '+auditCode);
