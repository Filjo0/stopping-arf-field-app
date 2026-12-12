const assert=require('node:assert/strict');
const fs=require('node:fs');
const html=fs.readFileSync('surveillance/out/dashboard.html','utf8');
const data=JSON.parse(html.split('const DATA = ')[1].split(/;\r?\n/)[0]);
const js=html.slice(html.indexOf("const CV = DATA.clinic"),html.indexOf("const embedded="));
const {monthlyCsv,matchingApproval,cstate,PERIODS,periodText,scopeName}=new Function("DATA",js+";return {monthlyCsv,matchingApproval,cstate,PERIODS,periodText,scopeName}")(data);
cstate.scope='r:R01';
const period=PERIODS['3m'];
const rec={scope:scopeName(),period:periodText(period),audience:'Community summary',presentations:'all',masked:true,approved_at:'2026-12-12',approved_by:'Reviewer',final_text:'Reviewed summary'};
const check=()=>matchingApproval([rec],period,rec.audience,rec.final_text);
assert.equal(check(),rec);
assert.equal(matchingApproval([rec],period,rec.audience,'Edited'),undefined);
assert.equal(matchingApproval([rec],period,'Other',rec.final_text),undefined);
cstate.scope='c:0';assert.equal(check(),undefined);
let small=0;
for(const dg of ['throat','skin','all']){
 cstate.dg=dg;
 for(const scope of ['all','r:R01','c:0','c:3','c:11']){
  cstate.scope=scope;
  for(const [k,period] of Object.entries(PERIODS)){
    cstate.hide=false;const raw=monthlyCsv(period).trim().split('\r\n');
    cstate.hide=true;const masked=monthlyCsv(period).trim().split('\r\n');
    assert.equal(raw.length,period.to-period.from+2);
    assert.equal(masked.length,raw.length);
    if(k==='all')assert(masked.at(-1).includes('"2025-12","yes"'));
    for(let i=1;i<raw.length;i++){
      const parse=line=>line.slice(1,-1).split('","').slice(4);
      const expected=parse(raw[i]).map(n=>{assert(/^\d+$/.test(n));if(+n>0&&+n<5){small++;return '<5'}return n});
      assert.equal(expected.length,8);assert.deepEqual(parse(masked[i]),expected)
    }
  }
 }
}
assert(small>0); console.log('60 CSV selections verified,',small,'masked cells. Approval changes verified.');
cstate.scope='r:R01';cstate.dg='all';cstate.hide=true;
const win={},box={value:rec.final_text},aud={value:rec.audience};
let sheet,active=false;
const doc={body:{append:s=>sheet=s,classList:{add:()=>active=true,remove:()=>active=false}},getElementById:()=>sheet};
const el=(tag,attrs,...kids)=>({tag,attrs,kids,style:{},offsetHeight:1200,remove:()=>sheet=null});
const root={classList:{contains:()=>false},querySelector:()=>({cloneNode:()=>({tag:'tiles'})})};
const code=html.slice(html.indexOf('  window.onbeforeprint ='),html.indexOf('  const pdf=',html.indexOf('  window.onbeforeprint =')));
const context={document:doc,window:win,localStorage:{getItem:()=>JSON.stringify([rec])},root,box,aud,path:{cloneNode:()=>({tag:'pathway'})},el,KEY:'test',matchingApproval,P0:period,periodText,cstate,scopeName,partialIdx:35};
new Function(...Object.keys(context),code)(...Object.values(context));
win.onbeforeprint();
assert(active);assert.deepEqual(sheet.kids.map(k=>k.tag),['h1','p','tiles','pathway','h2','p','strong','footer']);
assert.match(sheet.kids[6].attrs.text,/Approved by Reviewer.*2026/);assert.match(sheet.kids[7].attrs.text,/Synthetic data/);
assert(+sheet.style.zoom<1);win.onafterprint();assert(!active&&!sheet);
box.value='Updated draft';win.onbeforeprint();assert.equal(sheet.kids[5].attrs.text,box.value);
assert.match(sheet.kids[6].attrs.text,/awaiting approval/);win.onafterprint();
console.log('Print handler passed: scope, tiles, pathway, readout, approval, edited draft, footer and cleanup.');

const later={...rec,approved_at:'2026-12-13',final_text:'New approved version'};
assert.equal(matchingApproval([rec,later],period,rec.audience,rec.final_text),undefined);
assert.equal(matchingApproval([rec,later],period,rec.audience,later.final_text),later);
const releaseCode=html.slice(html.indexOf("  const KEY='strep_readout_approvals'"),html.indexOf('  approve.onclick'));
delete context.KEY;
const actions=new Function(...Object.keys(context),'initialDraft','sessionStorage','status','embedded','parent','location',releaseCode+';return {refresh,saveDraft,release,preview,approve,report}');
let result;
const message={},store=new Map(),channel={postMessage:e=>result=e};
const buttons=actions(...Object.values(context),'draft',{getItem:k=>store.get(k),setItem:(k,v)=>store.set(k,v)},message,true,channel,{origin:'https://example.org'});
assert(buttons.preview.disabled&&buttons.release.disabled);
box.value=rec.final_text;
buttons.saveDraft();
assert(!buttons.preview.disabled&&!buttons.release.disabled);
buttons.preview.onclick();
assert.equal(result.report.final_text,rec.final_text);
assert.deepEqual(Object.keys(result.report).sort(),['approved_at','final_text','period','scope']);
box.value+=' edited';buttons.saveDraft();assert(buttons.preview.disabled&&buttons.release.disabled);
assert.equal(buttons.report(),undefined);
console.log('Only the latest matching approval enables release. Preview contains four public fields.');
const pdfCode=html.slice(html.indexOf('function downloadReport('),html.indexOf('function renderClinic()'));
const pdfContext={measureText:s=>({width:s.length*16}),fillRect(){},fillText(){}};
const documentStub={createElement:()=>({getContext:()=>pdfContext,toDataURL:()=>'data:image/jpeg;base64,/9j/2Q=='})};
let binary;
const generate=new Function('document','URL','el','setTimeout',pdfCode+';return downloadReport');
generate(documentStub,{createObjectURL:b=>{binary=b}},()=>({click(){}}),()=>{})('Clinic','Dates',[['Report','text '.repeat(2000)]],'Draft');
binary.arrayBuffer().then(buffer=>{
  const pdf=Buffer.from(buffer).toString('latin1');
  const at=Number(pdf.match(/startxref\n(\d+)/)[1]);assert.equal(pdf.slice(at,at+4),'xref');
  const refs=pdf.slice(at).split('\n');
  const length=Number(refs[1].split(' ')[1]);
  assert(length>6);
  for(let i=1;i<length;i++)assert(pdf.slice(Number(refs[i+2].split(' ')[0])).startsWith(i+' 0 obj'));
  console.log('Multipage PDF object offsets verified.');
});
