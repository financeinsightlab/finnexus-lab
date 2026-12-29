import {describe,it,expect,vi,beforeEach,afterEach} from 'vitest';
import {NextRequest} from 'next/server';
const mocks=vi.hoisted(()=>({create:vi.fn()}));
vi.mock('@/lib/contact-inquiries',()=>({createContactInquiry:mocks.create}));
import {POST} from '../app/api/contact/route';
const base='http://127.0.0.1:3427';
let ip=0;
function request(body:unknown,origin=base,contentType='application/json',raw=false){return new NextRequest(base+'/api/contact',{method:'POST',headers:{origin,'content-type':contentType,'x-forwarded-for':'fixture-'+(++ip)},body:raw?String(body):JSON.stringify(body)});}
const example={name:'Fixture user',email:'fixture@example.invalid',subject:'Pilot feedback',message:'Synthetic feedback test only, no customer opinion.'};
describe('contact and pilot feedback intake',()=>{
 beforeEach(()=>{mocks.create.mockClear();vi.stubEnv('AUTH_URL',base);});
 afterEach(()=>vi.unstubAllEnvs());
 it('accepts synthetic same-origin feedback without publishing it',async()=>{expect((await POST(request(example))).status).toBe(200);expect(mocks.create).toHaveBeenCalledOnce();expect(mocks.create).toHaveBeenCalledWith(expect.objectContaining(example));});
 it('rejects foreign origin and oversized, malformed or non-JSON bodies before saving',async()=>{expect((await POST(request(example,'https://example.invalid'))).status).toBe(403);expect((await POST(request({...example,message:'x'.repeat(33000)}))).status).toBe(413);expect((await POST(request('{broken',base,'application/json',true))).status).toBe(400);expect((await POST(request(example,base,'text/plain'))).status).toBe(415);expect(mocks.create).not.toHaveBeenCalled();});
 it('rejects short feedback, ignores honeypot, preserves the general contact topic',async()=>{expect((await POST(request({...example,message:'short'}))).status).toBe(400);expect((await POST(request({...example,website:'bot'}))).status).toBe(200);expect(mocks.create).not.toHaveBeenCalled();expect((await POST(request({...example,subject:'Research Inquiry'}))).status).toBe(200);expect(mocks.create).toHaveBeenCalledOnce();});
});