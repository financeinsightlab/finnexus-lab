import {NextResponse} from 'next/server';
import {randomBytes} from 'node:crypto';
import {z} from 'zod';
import {Prisma} from '@prisma/client';
import {authorizeApi} from '@/lib/auth-guards';
import {isTrustedBrowserOrigin} from '@/lib/business-request-origin';
import {prisma} from '@/lib/prisma';
const headers={'Cache-Control':'private, no-store'};
const json=(body:unknown,status=200)=>NextResponse.json(body,{status,headers});
export async function POST(req:Request){
 const auth=await authorizeApi();if(!auth.ok)return auth.response;if(!isTrustedBrowserOrigin(req))return json({error:'Same-site request required.'},403);
 try{const text=await req.text();if(text.length>1000)return json({error:'Payload too large.'},413);const parsed=z.object({name:z.string().trim().min(2).max(80)}).strict().safeParse(JSON.parse(text));if(!parsed.success)return json({error:'Enter a workspace name.'},400);
 const userId=auth.user.id,name=parsed.data.name;const slug=(name.toLowerCase().replace(/[^a-z0-9]+/g,'-').replace(/^-|-$/g,'').slice(0,42)||'business')+'-'+randomBytes(5).toString('hex');
 const result=await prisma.$transaction(async tx=>{if(await tx.membership.count({where:{userId,role:'OWNER'}})>=3)return null;return tx.organization.create({data:{name,slug,plan:'FREE',seats:5,memberships:{create:{userId,role:'OWNER'}}},select:{id:true,name:true}});},{isolationLevel:Prisma.TransactionIsolationLevel.Serializable});
 return result?json({workspace:result},201):json({error:'You can create up to three workspaces.'},409);
 }catch(e){if(e instanceof Prisma.PrismaClientKnownRequestError&&e.code==='P2034')return json({error:'Retry the concurrent update.'},409);return json({error:'Workspace creation unavailable.'},503);}
}
