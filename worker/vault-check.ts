// In-memory self-check. No user inputs, no database writes, no secret in the response.
declare const process:{env:{OUTIS_MASTER_KEY?:string}};
export async function vaultReady(owner:string){
  const master=process.env.OUTIS_MASTER_KEY;
  if(!master||master.length<32)return false;
  const key=await crypto.subtle.importKey('raw',await crypto.subtle.digest('SHA-256',new TextEncoder().encode(master)),{name:'AES-GCM'},false,['encrypt','decrypt']);
  const sample=crypto.getRandomValues(new Uint8Array(32));
  const params={name:'AES-GCM',iv:crypto.getRandomValues(new Uint8Array(12)),additionalData:new TextEncoder().encode(owner)};
  const encrypted=await crypto.subtle.encrypt(params,key,sample);
  const restored=new Uint8Array(await crypto.subtle.decrypt(params,key,encrypted));
  return restored.every((v,i)=>v===sample[i]);
}
