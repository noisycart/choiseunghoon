const $=id=>document.getElementById(id)
const out=$('out'),raw=$('raw')
$('check').textContent=(matchMedia('(display-mode: standalone)').matches?'독립 앱 화면':'브라우저 화면')+' · 공유 등록 여부는 아래 테스트로 확인하세요.'
$('clip').onclick=async()=>{
 try{
  const s=await navigator.clipboard.readText()
  if(!s.trim())return toast('복사한 전사문이 없습니다.')
  render([s])
 }catch{raw.focus();toast('원문 입력란을 길게 눌러 붙여넣으세요.')}
}
async function probe(file){
 const text='나  (00:01)\n공유 테스트입니다.\n예시  (00:02)\n수신 성공입니다.'
 const data=file?{files:[new File([text],'example.txt',{type:'text/plain'})]}:{text}
 try{
  if(!navigator.canShare?.(data))return toast('이 브라우저에서는 해당 공유 테스트를 지원하지 않습니다.')
  await navigator.share(data)
 }catch(e){if(e.name!=='AbortError')toast('공유 창을 열 수 없습니다.')}
}
$('testFile').onclick=()=>probe(true)
$('testText').onclick=()=>probe(false)
let originals=[],timer,promptEvent,cursor=0
function toast(s){if($('help').open){$('probeMsg').textContent=s;return}$('msg').textContent=s;clearTimeout(timer);timer=setTimeout(()=>$('msg').textContent='',3500)}
function show(s){document.querySelector('pre').textContent=s;document.querySelector('dialog').showModal()}
$('close').onclick=()=>document.querySelector('dialog').close()
let initial='',mode='brief'
try{const pref=localStorage.getItem('mode');if(['brief','full','strict'].includes(pref))mode=pref}catch{}
$('guide').onclick=()=>$('help').showModal()
$('dismiss').onclick=()=>$('help').close()
$('install').hidden=$('setup').hidden=matchMedia('(display-mode: standalone)').matches
raw.oninput=()=>{$('run').disabled=!raw.value.trim()}
addEventListener('beforeunload',e=>{
 if(!$('result').hidden&&initial!==out.value){e.preventDefault();e.returnValue=true}
})
document.addEventListener('paste',e=>{
 if($('sheet').open||e.target===raw||!$('result').hidden||$('help').open||document.querySelector('dialog').open||raw.value)return
 const text=e.clipboardData?.getData('text/plain')
 if(text){e.preventDefault();render([text])}
})
function marks(){return [...out.value.matchAll(/^\[↔ [\d:]+\] /gm)]}
$('mode').onchange=()=>{
 if(initial!==out.value&&!confirm('원문에서 다시 정리하면 직접 편집한 내용이 사라집니다. 계속할까요?')){$('mode').value=mode;return}
 render(originals,$('mode').value)
}
function update(){
 for(const id of ['copy','send','save'])$(id).disabled=!out.value.trim()
 const n=marks().length
 $('review').hidden=!n
 $('review').textContent='↔ 겹친 대화 '+n+'곳 · 다음 구간 ↓'
}
out.oninput=update
const stamps=()=>[...out.value.matchAll(/^\[\d{1,3}:\d\d(?::\d\d)?\] /gm)]
function advance(pos){
 const list=stamps()
 const next=list.find(m=>m.index>=pos)||list[0]
 if(!next){$('speakers').hidden=true;toast('모든 시각을 정리했습니다.');return}
 out.setSelectionRange(next.index,next.index+next[0].length)
 const mirror=out.cloneNode()
 mirror.removeAttribute('id')
 mirror.style.cssText='position:absolute;visibility:hidden;height:0;min-height:0;width:'+out.offsetWidth+'px'
 document.body.append(mirror);mirror.value=out.value.slice(0,next.index)
 out.scrollTop=Math.max(0,mirror.scrollHeight-out.clientHeight/3);mirror.remove()
 $('segment').textContent='선택한 구간 '+next[0]
}
function assign(prefix){
 const pos=out.value.lastIndexOf('\n',out.selectionStart-1)+1
 const m=stamps().find(x=>x.index===pos)
 if(!m){advance(pos);return}
 if(prefix)out.setRangeText(prefix,pos,pos+m[0].length,'end')
 update();$('segment').textContent=''
 advance(pos+1)
}
$('me').onclick=()=>assign('-')
$('them').onclick=()=>assign('=')
$('skip').onclick=()=>assign('')
$('strip').onclick=()=>{
 if(!stamps().length||!confirm('미지정 줄의 시각을 지우고 발언만 남길까요? 원문 보기에서 시각을 확인할 수 있습니다.'))return
 out.value=out.value.replace(/^\[\d{1,3}:\d\d(?::\d\d)?\] /gm,'')
 $('speakers').hidden=true
}
out.addEventListener('click',()=>{
 const pos=out.value.lastIndexOf('\n',out.selectionStart-1)+1
 const m=stamps().find(x=>x.index===pos)
 $('segment').textContent=m?'선택한 구간 '+m[0]:''
})
$('review').onclick=()=>{
 const m=marks().find(m=>m.index>=cursor)||marks()[0]
 if(!m)return
 cursor=m.index+m[0].length
 out.focus();out.setSelectionRange(m.index,cursor)
 const mirror=out.cloneNode()
 mirror.removeAttribute('id');mirror.style.cssText='position:absolute;visibility:hidden;height:0;min-height:0;width:'+out.offsetWidth+'px'
 document.body.append(mirror);mirror.value=out.value.slice(0,m.index)
 out.scrollTop=mirror.scrollHeight-out.clientHeight/3;mirror.remove()
}
let watcher=null
function watchResult(){
 if(typeof CloseWatcher==='function'){
  try{
   watcher=new CloseWatcher()
   watcher.onclose=()=>{watcher=null;requestHome()}
  }catch{}
 }
}
function enterResult(){
 if(typeof history!=='undefined'&&!history.state?.callResult){
  history.pushState({callResult:true},'','#result')
 }
 watchResult()
}
function canLeave(){
 return initial===out.value||confirm('편집한 내용이 사라집니다. 첫 화면으로 돌아갈까요?')
}
function requestHome(){
 if($('result').hidden)return
 if(!canLeave()){if(!watcher)watchResult();return}
 clearResult()
 if(typeof history!=='undefined'&&history.state?.callResult)history.back()
}
$('reset').onclick=$('homeBottom').onclick=requestHome
addEventListener('popstate',e=>{
 if(e.state?.callResult){if($('result').hidden)history.replaceState(null,'','./');return}
 if($('result').hidden)return
 if(canLeave())clearResult()
 else history.pushState({callResult:true},'','#result')
})
try{$('auto').checked=localStorage.getItem('autoCopy')==='yes'}catch{}
$('autoResult').checked=$('auto').checked
for(const control of [$('auto'),$('autoResult')])control.onchange=()=>{
 let enabled=control.checked
 try{localStorage.setItem('autoCopy',enabled?'yes':'no')}
 catch{enabled=false;toast('설정을 저장하지 못했습니다.')}
 $('auto').checked=$('autoResult').checked=enabled
 $('hold').hidden=true
 sharedInput=false
}
let aliases=[],expanded=[],roles=[],missingSpeaker=false,awaitingRole=false,sharedInput=false
function insertLabel(label){
 let pos=out.selectionStart
 const start=out.value.lastIndexOf('\n',pos-1)+1
 const head=out.value.slice(start,pos)
 if(!head.trim()||/^[-=]$/.test(head)){
  const n=/^[-=]/.test(out.value.slice(start))?1:0
  out.setRangeText(label,start,start+n,'end')
 }else out.setRangeText('\n'+label,pos,pos,'end')
 out.focus();update()
}
$('markMe').onclick=()=>insertLabel('-')
$('markOther').onclick=()=>insertLabel('=')
function fillRoles(data){
 $('roleList').textContent=''
 $('roles').hidden=!data.some(d=>d.choices?.length)
 $('manual').hidden=!data.some(d=>d.manual&&!d.untagged)
 missingSpeaker=data.some(d=>d.manual||d.untagged)
 awaitingRole=data.some((d,i)=>d.choices?.length&&!roles[i])
 data.forEach((d,i)=>{
  if(!d.choices?.length)return
  const label=document.createElement('label'),select=document.createElement('select')
  label.textContent=data.length>1?'통화 '+(i+1):'본인 선택'
  select.add(new Option('이름 그대로 유지',''))
  for(const c of d.choices)select.add(new Option(c.name+' · '+c.sample,c.name))
  select.value=roles[i]||''
  select.onchange=()=>{
   if(initial!==out.value&&!confirm('원문에서 다시 정리하면 편집 내용이 사라집니다. 계속할까요?')){select.value=roles[i]||'';return}
   if(Object.values(aliases[i]||{}).some(Boolean)&&!confirm('본인을 변경하면 이 통화의 참석자 합치기가 초기화됩니다. 변경할까요?')){select.value=roles[i]||'';return}
   aliases[i]={};roles[i]=select.value||undefined;render(originals,mode);if(sharedInput)autoCopy()
  }
  label.append(select);$('roleList').append(label)
  if(d.format!=='다글로'||d.choices.length<3||!roles[i])return
  const box=document.createElement('details'),title=document.createElement('summary')
  title.textContent='참석자 합치기 · '+d.choices.length+'명으로 인식'
  box.open=!!expanded[i];box.ontoggle=()=>{if(box.isConnected)expanded[i]=box.open}
  box.append(title)
  const map=aliases[i]||{}
  for(const c of d.choices){
   if(c.name===roles[i])continue
   const row=document.createElement('label'),pick=document.createElement('select')
   row.textContent=c.name+' · '+c.count+'개 발언 · '+c.time+' '+c.sample
   pick.add(new Option('그대로 유지',''))
   for(const target of d.choices)if(target.name!==c.name&&!map[target.name])pick.add(new Option((target.name===roles[i]?'나':target.name)+'로 합치기',target.name))
   pick.value=map[c.name]||''
   pick.disabled=Object.values(map).includes(c.name)
   pick.onchange=()=>{
    if(initial!==out.value&&!confirm('직접 수정한 내용이 사라집니다. 다시 정리할까요?')){pick.value=map[c.name]||'';return}
    aliases[i]={...map,[c.name]:pick.value};expanded[i]=true;render(originals,mode);if(sharedInput)autoCopy()
   }
   row.append(pick);box.append(row)
  }
  $('roleList').append(box)
 })
}
async function autoCopy(){
 $('hold').hidden=true
 if(!$('auto').checked||$('result').hidden||!out.value.trim())return
 if(missingSpeaker||awaitingRole){
  $('hold').hidden=false
  $('hold').textContent=missingSpeaker?'화자 정보가 없는 구간이 있어 자동 복사를 보류했습니다. 정리한 뒤 복사하기를 누르세요.':'본인을 선택하면 자동 복사됩니다. 여러 통화는 각각 선택하세요.'
  return
 }
 try{await navigator.clipboard.writeText(out.value);toast('변환한 문답을 자동 복사했습니다.')}
 catch{$('hold').hidden=false;$('hold').textContent='브라우저에서 자동 복사를 할 수 없습니다. 아래 복사하기를 누르세요.'}
}
function render(texts,style=mode){
 try{
 if(texts!==originals){roles=[];aliases=[];expanded=[]}
 const data=texts.map((t,i)=>convert(t,style,roles[i],aliases[i]))
 fillRoles(data)
 if(texts!==originals)$('hold').hidden=true
 $('batch').hidden=texts.length===1
 $('batch').textContent=texts.length+'건이 한 문서에 있습니다. 복사·공유·문답 저장에 모두 포함됩니다.'
 $('copy').textContent=texts.length===1?'복사하기':'전체 복사'
 $('send').textContent=texts.length===1?'공유하기':'전체 공유' 
 mode=style;try{localStorage.setItem('mode',style)}catch{}
 $('source').value=texts.join('\n\n────────\n\n')
 $('source').scrollTop=0
 $('options').open=false
 $('mode').value=style
 $('options').hidden=!data.some(d=>d.format==='음성 녹음')
 const sum=k=>data.reduce((n,d)=>n+d[k],0)
 $('stats').textContent='겹침 '+sum('count')+'곳 중 첫 화자로 추정 '+sum('estimated')+'곳 · 맞장구 생략 '+sum('trimmed')+'곳'
 originals=texts;cursor=0
 $('originalSave').hidden=texts.length!==1
 out.value=data.map(d=>d.text).join('\n\n────────\n\n')
 initial=out.value
 $('info').textContent=(data.length===1&&out.value.match(/^@([^\n]+)/)?.[1])||[...new Set(data.map(d=>d.format))].join(' · ')+'  '+data.length+'건'
 out.scrollTop=0
 if(!$('entry').hidden)enterResult()
 $('entry').hidden=true;$('result').hidden=false;update()
 document.activeElement.blur();window.scrollTo(0,0)
 $('speakers').hidden=!data.some(d=>d.untagged)
 if(!$('speakers').hidden)advance(0)
 }catch(e){raw.value=texts.join('\n\n');raw.oninput();toast(e instanceof TypeError?'문자를 읽지 못했습니다. UTF-8 파일로 저장하거나 원문을 붙여넣으세요.':e.message)}
}
$('run').onclick=()=>render([raw.value])
raw.onpaste=e=>{if(!raw.value||raw.selectionEnd-raw.selectionStart===raw.value.length)setTimeout(()=>$('run').click(),0)}
$('open').onclick=()=>$('files').click()
async function load(files){
 if(!files.length)return
 try{render(await readFiles([...files]))}catch(e){toast(e instanceof TypeError?'문자를 읽지 못했습니다. UTF-8 파일로 저장하거나 원문을 붙여넣으세요.':e.message)}
 $('files').value=''
}
$('files').onchange=e=>load(e.target.files)
ondragover=e=>e.preventDefault()
ondrop=e=>{e.preventDefault();if($('result').hidden)load(e.dataTransfer.files);else toast('새 통화를 누른 뒤 열어 주세요.')}
$('demo').onclick=()=>render(['나  (00:01)\n발표 일정이 확정됐나요?\n김예시 팀장  (00:03)\n내일 오전입니다.\n김예시 팀장  (00:05)\n자료도 함께 공개합니다.\n나  (00:09)\n장소는 어디인가요?\n김예시 팀장  (00:11)\n본사 회의실입니다.'])
$('view').onclick=()=>show(originals.join('\n\n'))
function clearResult(){
 roles=[];$('roleList').textContent='';sharedInput=false;missingSpeaker=false;awaitingRole=false
 watcher?.destroy();watcher=null
 document.querySelectorAll('details').forEach(d=>d.open=false)
 clearTimeout(timer);$('msg').textContent=''
 document.getElementById('info').textContent=''; originals=[];initial=out.value=raw.value=$('source').value='';document.querySelector('pre').textContent='';raw.oninput();window.scrollTo(0,0);$('result').hidden=true;$('entry').hidden=false
}
$('copy').onclick=async()=>{try{await navigator.clipboard.writeText(out.value);$('hold').hidden=true;toast('복사했습니다.')}catch{out.focus();out.select();toast('전체 선택했습니다. 복사를 눌러 주세요.')}}
$('send').onclick=async()=>{try{if(!navigator.share)return toast('이 브라우저에서는 복사 또는 TXT 저장을 이용하세요.')
 await navigator.share({text:out.value})}catch(e){if(e.name!=='AbortError')toast('공유할 수 없습니다. TXT로 저장해 주세요.')}}
function saveText(body,label){
 const d=new Date()
 const stamp=[d.getFullYear(),d.getMonth()+1,d.getDate(),d.getHours(),d.getMinutes(),d.getSeconds()].map(v=>String(v).padStart(2,'0')).join('')
 const a=document.createElement('a')
 a.href=URL.createObjectURL(new Blob(['\ufeff',body],{type:'text/plain;charset=utf-8'}))
 a.download=label+'_'+stamp.slice(0,8)+'_'+stamp.slice(8)+'.txt'
 a.click();setTimeout(()=>URL.revokeObjectURL(a.href),30000)
 toast('다운로드 요청 · '+a.download)
}
$('originalSave').onclick=()=>saveText(originals[0],'통화원문')
$('save').onclick=()=>saveText(out.value,'통화문답')
const sheet=$('sheet')
$('exitSheet').onclick=()=>sheet.close()
const paths=['share','file','share','file']
paths.forEach((kind,i)=>{
 $('app'+i).onclick=()=>{
  paths.forEach((_,j)=>$('card'+j).hidden=i!==j)
  const action=kind==='share'?($('install').hidden?'clip':'install'):kind==='file'?'open':'clip'
  $('take').textContent={clip:kind==='share'?'복사한 텍스트 가져오기':'클립보드에서 가져오기',install:'공유 메뉴에 추가하려면 앱 설치',open:'파일 불러오기'}[action]
  $('take').onclick=()=>{sheet.close();$(action).click()}
  sheet.showModal();sheet.scrollTop=0
 }
})
addEventListener('beforeinstallprompt',e=>{e.preventDefault();promptEvent=e})
addEventListener('appinstalled',()=>{$('install').hidden=$('setup').hidden=true;promptEvent=null})
$('install').onclick=async()=>{
 if(promptEvent){
  const event=promptEvent;promptEvent=null
  try{await event.prompt();return}catch{}
 }
 show('앱 설치 안내\n\n안드로이드 Chrome\n오른쪽 위 ⋮ → 홈 화면에 추가 → 설치를 선택하세요. 설치 후 앱을 한 번 열어 주세요.\n\nPC Chrome 또는 Edge\n주소창의 설치 아이콘이나 브라우저 메뉴에서 설치를 선택하세요.\n\n설치 메뉴가 없으면 이미 설치했는지 확인하세요. 설치 없이도 붙여넣기와 TXT 열기를 사용할 수 있습니다.')
}
if('serviceWorker' in navigator)navigator.serviceWorker.register('./sw.js').then(()=>navigator.serviceWorker.ready).then(()=>$('state').textContent='● 오프라인 사용 가능  ·  기기에서 변환').catch(()=>toast('오프라인 준비 실패 · HTTPS 연결을 확인하세요.'))
else $('state').textContent='오프라인 기능 미지원'
if(!navigator.share)$('send').hidden=true
const incoming=$('incoming')
if(incoming.textContent.trim()){
 const data=JSON.parse(incoming.textContent);incoming.remove();history.replaceState(null,'','./')
 if(data.error)show(data.error);else {sharedInput=true;render(data.texts);autoCopy()}
}


