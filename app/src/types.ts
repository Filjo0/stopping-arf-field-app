export interface Community { community_id:string; community_name:string; clinic_name:string; region_id:string; state:string; lat:number; lon:number; poct_start_date:string|null; in_gas_trial:string; remoteness:string }
export interface State { id:string; name:string; hasData:boolean }
export interface Bootstrap { states:State[]; communities:Community[]; baseline:string; observedThrough:string; received:number; inboxCount:number }
export interface Stats { visits:number; eligible:number; tests:number; valid:number; positives:number; positivity:number|null; positivitySuppressed:boolean; treatedPositive:number; treatmentUnknown:number; untreatedPositive:number; referred:number; completed:number; followupOpen:number; followupUnknown:number; poctHours:number|null; labHours:number|null; treatmentDays:number|null; unresolved:number }
export interface Month extends Stats {month:string; complete:boolean; observed?:boolean}
export interface MapPoint {id:string; name:string; state:string; lat:number; lon:number; clinic:string; tests:number; programme:boolean; review:number}
export interface Summary {counts:Stats; trend:Month[]; seasonal:{year:string;months:Month[]}[]; communities:MapPoint[]; markers:{date:string;label:string;type:string}[]; rollout:{date:string;before:Stats;after:Stats}|null; start:string; end:string; title:string; communityCount:number; received:number; baseline:string }
export interface PersonRow {id:string;participantIds:string[];age:number;ageDate:string;sex:string;latestResult:string;latestDate:string|null;history:string[];followup:string;source:string}
export interface PeopleResponse {total:number; page:number; pages:number; people:PersonRow[]}
export interface TimelineEvent {id:string;date:string;type:string;title:string;detail:string;status?:string;demo?:boolean}
export interface TestRecord {test_id:string;visit_id:string;visit_date:string;result_class:string;final_result:string;test_type:string;was_repeated:boolean;run_count:number;treated:boolean|null;referred:boolean|null;follow_up_completed:boolean|null;lab_culture_result:string|null;treatment_date:string|null;result_resolution_status:string;demo_received?:boolean}
export interface Person {id:string;participantIds:string[];patientId:string|null;sex:string;age:number;ageDate:string;community:Community;source:string;latest:TestRecord|null;events:TimelineEvent[];doses:{status:string;count:number}[];history:string[]}
export interface InboxItem {testId:string;sampleId:string;visitId:string;personId:string;participantId:string;age:number;community:string;communityId:string;state:string;date:string;status:string;messageId:string;runSequence:string}
export interface Receive {duplicate:boolean;message:string;interpretation?:string;personId?:string;communityId?:string;state?:string}
