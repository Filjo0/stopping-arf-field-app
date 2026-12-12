// Local role preview only. The user controls these headers.
let preview:Record<string,string> = {}
export function previewAs(role:string,clinic:string) {
  preview={'X-Demo-Role':role,'X-Demo-Clinic':clinic}
}
export async function api<T>(path:string, signal?:AbortSignal):Promise<T> {
  const response=await fetch(`/api/${path}`,{signal,headers:preview});
  const data=await response.json();
  if(!response.ok) throw new Error(data.error||'Unable to load records.');
  return data;
}
export async function post<T>(path:string, body:unknown):Promise<T> {
  const response=await fetch(`/api/${path}`,{method:'POST',headers:{...preview,'Content-Type':'application/json'},body:JSON.stringify(body)});
  const data=await response.json();
  if(!response.ok) throw new Error(data.error||'Unable to save.');
  return data;
}
export const fmt=(n:number)=>new Intl.NumberFormat('en-AU').format(n);
export const displayCount=(n:number)=>n<0?'Hidden':n>0&&n<5?'<5':fmt(n);
export const date=(value:string|null)=>value?new Date(value.slice(0,10)+'T12:00:00').toLocaleDateString('en-AU',{day:'numeric',month:'short',year:'numeric'}):'No date recorded';
export const monthName=(value:string)=>new Date(value+'-15T12:00:00').toLocaleDateString('en-AU',{month:'short',year:'numeric'});
export const resultLabel=(value:string)=>({'positive':'Detected','negative':'Not detected','no valid result':'Unresolved','no test':'No test','pending':'Pending result'}[value]||value);
