function mergeAnswers(text){
 const result=[]
 let last=null
 for(const line of text.split(/\r\n?|\n/)){
   const match=line.match(/^=([^·\n]{1,150} · )?(.*)$/)
   const speaker=match?(match[1]||''):null
   if(match&&speaker===last){
     result[result.length-1]=result.at(-1).trimEnd()+' '+match[2].trimStart()
   }else result.push(line)
   last=speaker
 }
 return result.join('\n')
}
function importTranscript(raw,chosen,aliases){
 const text=raw.replace(/[\ufeff\u2060\u200b]/g,'').replace(/\r\n?/g,'\n').trim()
 if(!text)throw Error('비어 있는 전사문입니다.')
 if(/^\[화자 확인 /m.test(text)||(/^(?:@|=|-)/.test(text)&&/^=/m.test(text)))return null
 const blocks=text.split(/\n[ \t]*\n+/)
 const clova=/^(?:https?:\/\/)?clovanote\.naver\.com\/?\s*$/im.test(text)
 const rows=[]
 const add=(name,body,time='')=>rows.push({name:name.trim(),body:body.trim(),time})
 const numbered=/^((?:참석자|화자|발화자|참여자|발언자|스피커|speaker|participant)\s*[\dA-Z]+|나|상대방|본인|발신자|수신자|Me|You)$/i
 const stamp=/^(.{1,80}?)\s+[(\[]?(\d{1,3}:\d\d(?::\d\d)?)[)\]]?(?:\s*[:：]?\s+(.+))?$/
 const colon=/^(?![^:：]*\d[:：]\d{2})(?!(?:https?|홈페이지|주소|문의|일시|일정|시간|장소|링크|연락처)\s*[:：])([^:：\n]{1,70}?)\s*[:：]\s*(.*)$/i
 const subtitle=/^\d{1,3}:\d\d(?::\d\d)?[.,]\d{3}\s*-->/m.test(text)
 const daglo=blocks.every(b=>/^\d{1,3}:\d\d(?::\d\d)?[ \t]+참석자[ \t]*\d+[ \t]*\n[\s\S]+$/.test(b.trim()))
 if(daglo){
   for(const block of blocks){
     const [head,...rest]=block.trim().split('\n')
     const [time,,id]=head.replace(/참석자\s*/, '참석자 ').trim().split(/\s+/)
     add('참석자 '+id,rest.join(' '),time)
   }
 }else if(subtitle){
   for(const block of blocks){
     const lines=block.split('\n')
     const n=lines.findIndex(l=>l.includes('-->'))
     if(n<0)continue
     const time=lines[n].trim().split(/[., ]/)[0]
     const body=lines.slice(n+1).join(' ').replace(/<v\s+([^>]+)>/i,'$1: ').replace(/<\/v>/gi,'').trim()
     const m=body.match(colon)
     if(body)add(m?m[1]:'',m?m[2]:body,time)
   }
 }else if(clova&&blocks.length>=3){
   for(const block of blocks.slice(/(?:\d{4}\.\d{1,2}\.|・)/.test(blocks[0])?1:0)){
     const [head,...body]=block.trim().split('\n')
     if(/^((https?:\/\/)?clovanote\.naver\.com\/?)$/i.test(head.trim()))continue
     const m=head.trim().match(stamp)
     if(m||body.length)add(m?m[1]:head,[m?.[3],...body].filter(Boolean).join(' '),m?.[2])
     else if(rows.length)rows.at(-1).body+=' '+head
     else add('',head)
   }
 }else{
   if(/^.+?\s+\(\d{1,3}:\d\d(?::\d\d)?\)\s*$/m.test(text)&&(/^(?:나\s+\(|.*? & 나\s+\(|나 & .+?\s+\()/m.test(text)||text.startsWith('AI로 생성된 콘텐츠입니다')))return null
   const sections=text.split(/^\s*(?:\[|【)?(?:통화\s*내용|대화\s*내용|통화\s*전문|통화\s*녹취록)(?:\]|】)?\s*$/m)
   if(sections.length>2||(sections.length===2&&/^(?:나|상대방|화자\s*\d+|참석자\s*\d+)\s*[:：(\d]/m.test(sections[0])))return plainText(text)
   const full=sections.at(-1)
   const timedNames=full.split('\n').filter(l=>/^[^:：\n]{1,50}\s+\d{1,3}:\d\d(?::\d\d)?$/.test(l.trim())).length>=2
   const separate=/^(상대방|you)\s*$/im.test(full)
   let pre=[]
   for(const line of full.split('\n').map(x=>x.trim()).filter(Boolean)){
     if(/^\d+\.\s*\d+\.\s*\(.+?\)\s*\d+:\d+/.test(line))continue
     const at=line.match(/^[\[(]?(\d{1,3}:\d\d(?::\d\d)?)[\])]?(?:\s+(.+))?$/)
     const s=at?.[2]||line
     const m=s.match(stamp)
     const c=s.match(colon)
     const inline=s.match(/^(참석자\s*\d+|화자\s*\d+|speaker\s*\d+)\s+(.+)$/i)
     if(m&&(numbered.test(m[1])||/[\[(]\d+:\d+/.test(s)||(!m[3]&&timedNames&&!/오전|오후/.test(m[1]))))add(m[1],m[3]||'',m[2])
     else if(c&&!/^(https?|제목|날짜|시간|일시|통화 일시|통화 시간|요약|장소|\d+)$/i.test(c[1]))add(c[1],c[2],at?.[1])
     else if(inline)add(inline[1],inline[2],at?.[1])
     else if(numbered.test(s)&&(!/^(나|본인|상대방|me|you)$/i.test(s)||at||separate))add(s,'',at?.[1])
     else if(at)add('',at[2]||'',at[1])
     else if(rows.length)rows.at(-1).body=(rows.at(-1).body+' '+line).trim()
     else pre.push(line)
   }
   if(!rows.length||(!rows.some(r=>r.name)&&!rows.some(r=>r.time)))return plainText(text)
   if(pre.length&&!rows.some(r=>r.time||numbered.test(r.name)))return plainText(text)
   if(pre.length&&rows.some(r=>r.name))rows.unshift({name:'',body:pre.join('\n'),time:''})
   if(!clova&&!rows.some(r=>r.time||numbered.test(r.name))&&new Set(rows.map(r=>r.name)).size<2)return plainText(text)
 }
 const active=rows.filter(r=>r.body)
 if(!active.length)return plainText(text)
 const names=[...new Set(active.map(r=>r.name).filter(Boolean))]
 if(!names.length&&!subtitle)return null
 const originalNames=names.slice()
 const choices=names.map(name=>{const group=active.filter(r=>r.name===name);return {name,sample:group[0].body.slice(0,42),count:group.length,time:group[0].time}})
 if(daglo&&aliases){
   for(const r of active)if(originalNames.includes(aliases[r.name]))r.name=aliases[r.name]
   names.splice(0,names.length,...new Set(active.map(r=>r.name)))
 }
 const self=names.find(n=>/^(나|본인|me)$/i.test(n))
 const mine=chosen===undefined?self:chosen
 const others=names.filter(n=>n!==mine)
 const parts=others.length?['@'+others.join(' · '),'']:[]
 for(const row of active){
   if(!row.name)parts.push((row.time?'['+row.time+'] ':'')+row.body)
   else if(row.name===mine){if(parts.at(-1))parts.push('');parts.push('-'+row.body)}
   else parts.push('='+((others.length>1||!mine&&names.length>1)?row.name+' · ':'')+row.body)
 }
 return {format:daglo?'다글로':clova?'클로바노트':subtitle?'자막':'화자별 대화',text:mergeAnswers(parts.join('\n')),untagged:active.some(r=>!r.name&&r.time),count:0,estimated:0,trimmed:0,
 choices:self?[]:choices,manual:active.some(r=>!r.name)}
}
function plainText(text){
 return {format:'화자 없는 원문',text,manual:true,count:0,estimated:0,trimmed:0}
}
function convert(raw,mode='brief',chosen,aliases){
 const imported=importTranscript(raw,chosen,aliases)
 if(imported)return imported
 if(/^(?:@|=|-)/.test(raw.trimStart())&&/^=/m.test(raw)&&!/^\[화자 확인 /m.test(raw)){
   return {format:'문답',text:mergeAnswers(raw),untagged:false,count:0,estimated:0,trimmed:0}
 }
 // Accept notes copied out of versions 1–3 as well as raw transcripts.
 if(/^\[화자 확인 \d+:\d+/m.test(raw)){
   let name=raw.match(/^@(.+)$/m)?.[1]||'상대방'
   raw=raw.split(/\r?\n/).map(l=>l.replace(/^\[화자 확인 ([\d:]+) (.+?)\]\s*/,(_,t,n)=>n+' ('+t+')\n').replace(/^([-=])/,(_,s)=>(s==='-'?'나':name)+' (00:00)\n')).join('\n')
 }
 const lines=raw.replace(/[\ufeff\u2060\u200b]/g,'').split(/\r\n?|\n/).map(x=>x.trim()).filter(Boolean)
 const header=/^(.{1,150}?)\s+\((\d{1,3}:\d\d(?::\d\d)?)\)$/
 const clock=/^(?:\(|\[)?(\d{1,3}:\d\d(?::\d\d)?)(?:\)|\])?(?:\s+(.+))?$/
 const galaxy=lines.some(l=>header.test(l)||clock.test(l))
 const rows=[]
 let current
 for(const line of lines){
   const stamp=line.match(clock)
   if(stamp){
     current={name:'',time:stamp[1],body:stamp[2]?[stamp[2]]:[]}
     rows.push(current)
     continue
   }
   const m=galaxy?line.match(header):line.match(/^([^:\n]{1,120}?)\s*:\s+(.+)$/)
   if(!galaxy && /^\d+\.\s*\d+\.\s*\(.+?\)\s*\d+:\d+/.test(line))continue
   if(m){
     current={name:m[1].trim(),time:galaxy?m[2]:'',body:galaxy?[]:[m[2]]}
     rows.push(current)
   }else if(current)current.body.push(line)
 }
 const self=n=>n==='나'
 const mixed=n=>/\s*&\s*/.test(n)
 const names=[...new Set(rows.flatMap(r=>r.name.split(/\s*&\s*/)).filter(n=>n&&!self(n)))]
 if(!rows.some(r=>r.body.length)||(!galaxy&&!rows.some(r=>self(r.name))&&names.length!==1))throw Error('전사 형식을 확인하세요. 화자와 발언이 포함된 원문이 필요합니다.')
 const parts=names.length?['@'+names.join(' · '),'']:[]
 let count=0,estimated=0,trimmed=0
 const brief=mode==='brief'
 const ack=/^(?:네|예|응|음)+[.!…]*$/u
 for(const r of rows){
   if(!r.body.length)continue
   if(!r.name){
     parts.push('['+r.time+'] '+r.body.join(' '))
     continue
   }
   const overlap=mixed(r.name)
   const first=r.name.split(/\s*&\s*/)[0]
   const mine=self(first)
   let body=r.body.join(' ')
   if(overlap)count++
   if(brief&&galaxy&&mine&&!overlap&&!/[?？]$/.test(parts.at(-1)||'')&&ack.test(body.replace(/\s/g,''))){trimmed++;continue}
   if(overlap){
     const uncertain=mode==='strict'||names.length>1||/[?？]\s*\S/.test(body)||/[.!]\s*(?:그렇죠|맞습니다|아니요|아닙니다|아 예 죄송)/.test(body)||body.replace(/[\s.!]/g,'').length<7
     if(uncertain){parts.push('[↔ '+r.time+'] '+body);continue}
     estimated++
     if(brief&&!mine&&!/[\?？]/.test(body)){
       const shorter=body.replace(/([.!?…])(?:\s*(?:네|예|응|음)+[.!…]*)+$/u,'$1')
       if(shorter!==body)trimmed++
       body=shorter
     }
   }
   if(mine&&parts.at(-1))parts.push('')
   const prefix=mine?'-':names.length>1?'='+r.name+' · ':'='
   parts.push(prefix+body)
 }
 if(trimmed&&!parts.some(l=>l&&!l.startsWith('@')))return convert(raw,'full')
 if(estimated)parts.splice(names.length?1:0,0,'※ 겹친 발언은 첫 화자 기준으로 추정')
 return {format:galaxy?'음성 녹음':'화자별 대화',text:mergeAnswers(parts.join('\n')),untagged:rows.some(r=>!r.name&&r.body.length),count,estimated,trimmed}
}
async function readFiles(files){
 if(!files.length||files.some(f=>!(/\.(txt|srt|vtt)$/i.test(f.name)||f.type==='text/plain'))||files.reduce((n,f)=>n+f.size,0)>5000000)throw Error('TXT·SRT·VTT 파일을 합계 5MB까지 열 수 있습니다.')
 return Promise.all(files.map(async f=>{
 const b=await f.arrayBuffer()
 const u=new Uint8Array(b)
 const encoding=u[0]===255&&u[1]===254?'utf-16le':u[0]===254&&u[1]===255?'utf-16be':'utf-8'
 return new TextDecoder(encoding,{fatal:true}).decode(b)
 }))
}
