import {z} from 'zod';
export const reportNoteInput=z.object({snapshotId:z.string().min(1).max(80),kind:z.enum(['COMMENT','DECISION','ACTION']),body:z.string().trim().min(1).max(500)}).strict();
export const reportNoteRoles=['OWNER','ADMIN','MEMBER'];
export const noteScope=(userId:string,snapshotId:string)=>({id:snapshotId,OR:[{orgId:null,ownerId:userId},{org:{memberships:{some:{userId,role:{in:reportNoteRoles}}}}}]});
