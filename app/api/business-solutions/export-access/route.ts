import { NextResponse } from 'next/server';
import { getCurrentUser } from '@/lib/auth-guards';
import { canAccess } from '@/lib/entitlements';
import { prisma } from '@/lib/prisma';
export const dynamic='force-dynamic';
const headers={'Cache-Control':'private, no-store'};
export async function GET(){
  try{
    const session=await getCurrentUser();
    if(!session?.id)return NextResponse.json({allowed:false,signedIn:false},{headers});
    const user=await prisma.user.findUnique({where:{id:session.id},select:{role:true,subscriptionStatus:true,subscriptionPlan:true,subscriptionExpiresAt:true}});
    return NextResponse.json({allowed:canAccess(user,'PRO'),signedIn:true},{headers});
  }catch{return NextResponse.json({allowed:false,signedIn:false,unavailable:true},{status:503,headers});}
}
