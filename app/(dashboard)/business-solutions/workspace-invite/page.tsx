import type {Metadata} from 'next';
import AcceptWorkspaceInvite from '@/components/business-solutions/AcceptWorkspaceInvite';
export const metadata:Metadata={title:'Private workspace invitation',robots:{index:false,follow:false},alternates:{canonical:'/business-solutions/workspace-invite'}};
export default function WorkspaceInvitePage(){return <div className="wrap py-10"><h1 className="mb-4 text-3xl font-bold">Accept a private workspace invitation</h1><AcceptWorkspaceInvite/></div>}
