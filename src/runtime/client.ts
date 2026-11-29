/** Browser connection to Mettle; never imports its server, provider keys or BE records. */
export const expectedRuntime={schema:'organon.runtime/v1',experienceSchema:'organon.experience/v1',eventSchema:'organon.experience-event/v1'} as const;
export type RuntimeConnection={status:'connected'|'sign-in-required'|'incompatible'|'unavailable';message:string};
export async function checkRuntime(send:typeof fetch=globalThis.fetch):Promise<RuntimeConnection>{
 try{
  const response=await send('/api/account/runtime/manifest',{credentials:'same-origin',cache:'no-store',signal:AbortSignal.timeout(5000)});
  if(response.status===401)return {status:'sign-in-required',message:'Mettle is available. Sign in through an authorised Organon experience to connect.'};
  if(!response.ok)throw new Error('Unavailable');
  const body=await response.json() as Record<string,unknown>;
  if(Object.entries(expectedRuntime).some(([key,value])=>body[key]!==value))return {status:'incompatible',message:'The runtime contract is incompatible. Review the deployment versions.'};
  return {status:'connected',message:'Authenticated Mettle connection verified. Business records remain in this local BE workspace.'};
 }catch{return {status:'unavailable',message:'Mettle is unavailable. Check that its local service is running.'};}
}
