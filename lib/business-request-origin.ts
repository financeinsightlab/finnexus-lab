/** Browser mutations must come from the app's exact origin. The internally
 * rewritten Next.js request URL may differ from a deployment's public origin. */
export function isTrustedBrowserOrigin(request:Request,env:Record<string,string|undefined>=process.env){
 const origin=request.headers.get('origin');if(!origin||request.headers.get('sec-fetch-site')==='cross-site')return false;
 try{
  const parsed=new URL(origin);if(parsed.origin!==origin||!['http:','https:'].includes(parsed.protocol))return false;
  const origins=new Set<string>([new URL(request.url).origin,'https://kunwaranalytics.in']);
  for(const value of [env.AUTH_URL,env.NEXTAUTH_URL,env.NEXT_PUBLIC_SITE_URL,env.BUSINESS_CONNECTOR_ORIGIN,env.VERCEL_URL?'https://'+env.VERCEL_URL:undefined,env.VERCEL_PROJECT_PRODUCTION_URL?'https://'+env.VERCEL_PROJECT_PRODUCTION_URL:undefined]){
   if(!value)continue;try{const v=new URL(value);if(['http:','https:'].includes(v.protocol))origins.add(v.origin);}catch{}
  }
  return origins.has(origin);
 }catch{return false;}
}
