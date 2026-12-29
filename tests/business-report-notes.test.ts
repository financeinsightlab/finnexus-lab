import {describe,it,expect} from 'vitest';
import {reportNoteInput,noteScope} from '@/lib/business-report-notes';
describe('Private review note input and scope',()=>{
 it('permits a short typed note only',()=>{expect(reportNoteInput.safeParse({snapshotId:'a',kind:'ACTION',body:'Review current margin.'}).success).toBe(true);expect(reportNoteInput.safeParse({snapshotId:'a',kind:'ACTION',body:'x'.repeat(501)}).success).toBe(false);expect(reportNoteInput.safeParse({snapshotId:'a',kind:'ACTION',body:'  '}).success).toBe(false);expect(reportNoteInput.safeParse({snapshotId:'a',kind:'ACTION',body:'Review',authorId:'other'}).success).toBe(false);});
 it('restricts by personal owner or actual team membership',()=>{const q=noteScope('member','snapshot');expect(q.id).toBe('snapshot');expect(q.OR[0]).toEqual({orgId:null,ownerId:'member'});expect(q.OR[1]).toEqual({org:{memberships:{some:{userId:'member',role:{in:['OWNER','ADMIN','MEMBER']}}}}});});
});
