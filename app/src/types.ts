export interface Community { community_id:string; community_name:string; clinic_name:string; region_id:string; state:string; lat:number; lon:number; poct_start_date:string|null; in_gas_trial:string; remoteness:string }
export interface State { id:string; name:string; hasData:boolean }
export interface Bootstrap { states:State[]; communities:Community[]; baseline:string; observedThrough:string; received:number; inboxCount:number }
export interface Stats { visits:number; eligible:number; tests:number; valid:number; positives:number; positivity:number|null; positivitySuppressed:boolean; treatedPositive:number; treatmentUnknown:number; untreatedPositive:number; referred:number; completed:number; followupOpen:number; followupUnknown:number; poctHours:number|null; labHours:number|null; treatmentDays:number|null; unresolved:number }
export interface Month extends Stats {month:string; complete:boolean; observed?:boolean}
export interface MapPoint {id:string; name:string; state:string; lat:number; lon:number; clinic:string; tests:number; programme:boolean; review:number}
export interface Summary {counts:Stats; trend:Month[]; seasonal:{year:string;months:Month[]}[]; communities:MapPoint[]; markers:{date:string;label:string;type:string}[]; rollout:{date:string;before:Stats;after:Stats}|null; start:string; end:string; title:string; communityCount:number; received:number; baseline:string }
