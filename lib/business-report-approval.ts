import {z} from 'zod';
export const reviewAction=z.object({snapshotId:z.string().min(1).max(80),expectedRevision:z.number().int().nonnegative().max(100),action:z.enum(['submit','approve','request_changes']),reason:z.string().trim().max(280).optional()}).strict();
export type ReviewStatus='DRAFT'|'SUBMITTED'|'APPROVED'|'NEEDS_CHANGES';
export type ReviewAction=z.infer<typeof reviewAction>['action'];
export type ReviewRole='OWNER'|'ADMIN'|'MEMBER';
export function reviewPermissions(status:ReviewStatus,role:string,userId:string,submittedBy:string|null){
 const member=['OWNER','ADMIN','MEMBER'].includes(role),reviewer=['OWNER','ADMIN'].includes(role);
 return {canSubmit:member&&(status==='DRAFT'||status==='NEEDS_CHANGES'),canDecide:reviewer&&status==='SUBMITTED'&&submittedBy!==userId};
}
export function nextReviewStatus({status,role,userId,submittedBy,action,reason}:{status:ReviewStatus;role:string;userId:string;submittedBy:string|null;action:ReviewAction;reason?:string}):ReviewStatus|null{
 const p=reviewPermissions(status,role,userId,submittedBy);
 if(action==='submit'&&p.canSubmit)return 'SUBMITTED';
 if(action==='approve'&&p.canDecide)return 'APPROVED';
 if(action==='request_changes'&&p.canDecide&&reason?.trim())return 'NEEDS_CHANGES';
 return null;
}
