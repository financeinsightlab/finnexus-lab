import {afterEach,beforeEach,describe,expect,it,vi} from 'vitest';
const mocks=vi.hoisted(()=>({execute:vi.fn(),exists:vi.fn(),read:vi.fn(),write:vi.fn(),mkdir:vi.fn()}));
vi.mock('./prisma',()=>({prisma:{$executeRawUnsafe:mocks.execute}}));
vi.mock('fs',()=>({default:{existsSync:mocks.exists,readFileSync:mocks.read,writeFileSync:mocks.write,mkdirSync:mocks.mkdir}}));
import {createContactInquiry} from './contact-inquiries';
const data={name:'Fixture',email:'fixture@example.invalid',subject:'Pilot feedback',message:'Synthetic feedback only, not a real review.'};
describe('private contact durable-storage boundary',()=>{
 beforeEach(()=>{vi.resetAllMocks();mocks.execute.mockResolvedValue(1);mocks.exists.mockReturnValue(true);mocks.read.mockReturnValue(JSON.stringify([{id:'legacy'}]));});
 afterEach(()=>vi.unstubAllEnvs());
 it('does not duplicate successful database storage into a file',async()=>{vi.stubEnv('NODE_ENV','production');const r=await createContactInquiry(data);expect(r).toMatchObject({...data,status:'UNREAD',ip:null});expect(mocks.execute).toHaveBeenCalled();expect(mocks.write).not.toHaveBeenCalled();});
 it('does not return success on failed production storage or write private data locally',async()=>{vi.stubEnv('NODE_ENV','production');mocks.execute.mockRejectedValue(new Error('fixture-unavailable'));await expect(createContactInquiry(data)).rejects.toThrow('Contact storage unavailable');expect(mocks.write).not.toHaveBeenCalled();});
 it('retains development fallback records and reports failed fallback writes',async()=>{vi.stubEnv('NODE_ENV','development');mocks.execute.mockRejectedValue(new Error('fixture-unavailable'));await createContactInquiry(data);const saved=JSON.parse(mocks.write.mock.calls[0][1]);expect(saved[0]).toMatchObject(data);expect(saved[1]).toEqual({id:'legacy'});mocks.write.mockImplementation(()=>{throw Error('fixture-write-failure')});await expect(createContactInquiry(data)).rejects.toThrow('Contact storage unavailable');});
});