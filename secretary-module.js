/* 藩才アプリ内「統括秘書」モジュール v0.1
 * 外部API・広告・自動返信なし。本人確認後に自分宛Gmail作成画面を開く。
 */
(function(){
  const h=React.createElement;
  const {useEffect,useMemo,useState}=React;
  const KEY='kos_secretary_tasks_v1';
  const MAIL='kottan8676@gmail.com';
  const SUBJECT='[統括秘書連携 v1]';
  const SHEET='https://docs.google.com/spreadsheets/d/151p9hn7O96xx1j4S6lA-4IJEP7B5qfkcLbofztjypbs/edit';
  const openMarkers=['☐','[ ]','□','○'];
  const doneMarkers=['☑','[x]','[X]','✅','✓','■'];
  const colors={panel:'rgba(14,14,14,0.98)',line:'rgba(248,224,112,0.24)',gold:'var(--gold)',muted:'var(--text3)',text:'var(--text)'};
  const button=(primary)=>({padding:'8px 12px',borderRadius:7,border:'1px solid '+(primary?'rgba(248,224,112,0.65)':colors.line),background:primary?'rgba(248,224,112,0.16)':'transparent',color:primary?'var(--gold)':'var(--text2)',fontSize:12,cursor:'pointer'});
  const inputStyle={width:'100%',padding:'9px 10px',background:'var(--dark3)',border:'1px solid var(--border)',borderRadius:7,color:'var(--text)',fontSize:12,outline:'none'};
  const uid=()=>{
    try{
      const a=new Uint8Array(16);crypto.getRandomValues(a);
      return 'a-'+Array.from(a).map(x=>x.toString(16).padStart(2,'0')).join('');
    }catch(e){return 'a-'+Math.random().toString(16).slice(2).padEnd(32,'0').slice(0,32);}
  };
  const read=()=>{
    try{const x=JSON.parse(localStorage.getItem(KEY)||'[]');return Array.isArray(x)?x.filter(v=>v&&typeof v.summary==='string').slice(0,200):[];}
    catch(e){return [];}
  };
  const hasRisk=s=>/(https?:\/\/|[a-z0-9._%+-]+@[a-z0-9.-]+\.[a-z]{2,}|パスワード|認証コード|暗証番号|APIキー|口座番号|相談者名|生徒名)/i.test(s||'');
  const keepParse=text=>{
    const result={open:[],done:[],unknown:[]};
    String(text||'').split(/\r?\n/).map(x=>x.trim()).filter(Boolean).forEach(line=>{
      const clean=line.replace(/^[-*]\s*/,'').trim();
      if(doneMarkers.some(m=>clean.startsWith(m)))result.done.push(clean.replace(/^(☑|\[x\]|\[X\]|✅|✓|■)\s*/,'').trim());
      else if(openMarkers.some(m=>clean.startsWith(m)))result.open.push(clean.replace(/^(☐|\[ \]|□|○)\s*/,'').trim());
      else result.unknown.push(clean);
    });
    return result;
  };
  const makeRecord=(source,summary,due)=>({id:uid(),revision:1,source,summary:summary.trim().slice(0,72),due:due||'',status:'open',createdAt:new Date().toISOString(),exportedRevision:0});
  const payloadFor=rows=>JSON.stringify({schema:'kotaro-secretary/1',records:rows.map(r=>({id:r.id,revision:r.revision,source:r.source,summary:r.summary,due:r.due||'',status:r.status}))});

  window.BanzaiSecretaryModule=function BanzaiSecretaryModule({onClose}){
    const [tasks,setTasks]=useState(read);
    const [source,setSource]=useState('LINE');
    const [summary,setSummary]=useState('');
    const [due,setDue]=useState('');
    const [keepText,setKeepText]=useState('');
    const [keepRows,setKeepRows]=useState(null);
    const [selected,setSelected]=useState([]);
    const [notice,setNotice]=useState('');
    const [showKeep,setShowKeep]=useState(false);
    const [showAll,setShowAll]=useState(false);
    const [approved,setApproved]=useState(false);
    useEffect(()=>{localStorage.setItem(KEY,JSON.stringify(tasks));},[tasks]);
    const open=useMemo(()=>tasks.filter(t=>t.status==='open'),[tasks]);
    const pending=useMemo(()=>tasks.filter(t=>(t.exportedRevision||0)<(t.revision||1)),[tasks]);
    const visible=showAll?tasks:open;
    const notify=m=>{setNotice(m);window.setTimeout(()=>setNotice(''),3200);};
    const add=(s=source,text=summary,d=due)=>{
      const value=String(text||'').trim();
      if(!value){notify('要点を入力してください');return;}
      if(value.length>72){notify('要点は72文字以内です');return;}
      if(hasRisk(value)){notify('個人情報・秘密・URLは登録しません');return;}
      if(tasks.length>=200){notify('端末内の保存上限です');return;}
      setTasks(prev=>[makeRecord(s,value,d),...prev]);
      setSummary('');setDue('');notify('統括秘書に追加しました');
    };
    const change=(id,status)=>{
      setTasks(prev=>prev.map(t=>t.id===id?Object.assign({},t,{status,revision:(t.revision||1)+1}):t));
      notify(status==='done'?'完了として更新しました':'未完了に戻しました');
    };
    const toggle=id=>setSelected(prev=>prev.includes(id)?prev.filter(x=>x!==id):prev.length>=10?prev:prev.concat(id));
    const selectedRows=tasks.filter(t=>selected.includes(t.id));
    const build=()=>{if(!selectedRows.length){notify('連携する項目を選んでください');return null;}return payloadFor(selectedRows);};
    const openMail=()=>{
      if(!approved){notify('内容を確認してチェックしてください');return;}
      const body=build();if(!body)return;
      window.location.href='mailto:'+MAIL+'?subject='+encodeURIComponent(SUBJECT)+'&body='+encodeURIComponent(body);
      notify('Gmailで宛先・本文を確認してから送信してください');
    };
    const copy=async()=>{
      if(!approved){notify('内容を確認してチェックしてください');return;}
      const body=build();if(!body)return;
      try{
        if(navigator.clipboard&&window.isSecureContext)await navigator.clipboard.writeText(body);
        else{const ta=document.createElement('textarea');ta.value=body;document.body.appendChild(ta);ta.select();document.execCommand('copy');ta.remove();}
        notify('連携JSONをコピーしました');
      }catch(e){notify('コピーできません。Gmailに手動で貼り付けてください');}
    };
    const markSent=()=>{
      if(!approved){notify('内容を確認してチェックしてください');return;}
      if(!selectedRows.length)return;
      setTasks(prev=>prev.map(t=>selected.includes(t.id)?Object.assign({},t,{exportedRevision:Math.max(t.exportedRevision||0,t.revision||1)}):t));
      setSelected([]);notify('送信済みとして記録しました（台帳反映は未確認）');
    };
    const box=(children,style={})=>h('div',{style:Object.assign({background:colors.panel,border:'1px solid '+colors.line,borderRadius:10,padding:14},style)},children);
    const taskRow=t=>h('div',{key:t.id,style:{display:'flex',gap:8,alignItems:'center',padding:'9px 0',borderBottom:'1px solid rgba(248,224,112,0.12)',opacity:t.status==='open'?1:0.62}},
      h('input',{type:'checkbox',checked:selected.includes(t.id),onChange:()=>toggle(t.id),style:{accentColor:'var(--gold)',width:18,height:18}}),
      h('div',{style:{flex:1,minWidth:0}},
        h('div',{style:{fontSize:13,color:t.status==='open'?'var(--text)':'var(--text3)',textDecoration:t.status==='open'?'none':'line-through',overflowWrap:'anywhere'}},t.summary),
        h('div',{style:{fontSize:10,color:'var(--text3)',marginTop:2}},t.source+' ・ '+(t.due||'期限なし')+' ・ rev '+(t.revision||1))
      ),
      t.status==='open'?h('button',{style:button(false),onClick:()=>change(t.id,'done')},'完了'):h('button',{style:button(false),onClick:()=>change(t.id,'open')},'戻す')
    );
    return h('div',{style:{position:'fixed',inset:0,zIndex:5000,background:'rgba(0,0,0,0.9)',display:'flex',alignItems:'stretch',justifyContent:'center'}},
      h('div',{style:{width:'min(980px,100%)',height:'100%',background:'var(--black)',display:'flex',flexDirection:'column',overflow:'hidden'}},
        h('div',{style:{display:'flex',alignItems:'center',justifyContent:'space-between',padding:'12px 16px',borderBottom:'1px solid var(--border)',background:'rgba(8,8,8,0.98)'}},
          h('div',null,
            h('div',{style:{fontSize:17,fontWeight:700,color:'var(--gold)',letterSpacing:'0.12em'}},'藩才本部 / 統括秘書'),
            h('div',{style:{fontSize:10,color:'var(--text3)',marginTop:2}},'LINE・Google Keep連携 ／ Android対応')
          ),
          h('button',{style:button(false),onClick:onClose},'閉じる')
        ),
        h('div',{style:{padding:14,overflowY:'auto',flex:1}},
          h('div',{style:{display:'flex',gap:10,flexWrap:'wrap',marginBottom:12}},
            box([h('div',{key:'a',style:{fontSize:10,color:'var(--text3)'}},'未完了'),h('div',{key:'b',style:{fontSize:26,color:'var(--gold)',fontWeight:700}},String(open.length))],{flex:'1 1 130px'}),
            box([h('div',{key:'a',style:{fontSize:10,color:'var(--text3)'}},'台帳へ渡す変更'),h('div',{key:'b',style:{fontSize:26,color:'#90C0FF',fontWeight:700}},String(pending.length))],{flex:'1 1 170px'}),
            box([h('div',{key:'a',style:{fontSize:10,color:'var(--text3)'}},'選択中'),h('div',{key:'b',style:{fontSize:26,color:'#70E0A0',fontWeight:700}},String(selected.length))],{flex:'1 1 130px'})
          ),
          h('div',{style:{display:'grid',gridTemplateColumns:'minmax(280px,0.85fr) minmax(320px,1.15fr)',gap:12,alignItems:'start'}},
            box([
              h('div',{key:'title',style:{fontSize:12,color:'var(--gold)',letterSpacing:'0.1em',marginBottom:8}},'用件を追加'),
              h('div',{key:'source',style:{display:'flex',gap:6,marginBottom:7}},
                h('button',{style:Object.assign({},button(source==='LINE'),{flex:1}),onClick:()=>setSource('LINE')},'LINE'),
                h('button',{style:Object.assign({},button(source==='Keep'),{flex:1}),onClick:()=>setSource('Keep')},'Google Keep')
              ),
              h('input',{key:'summary',value:summary,onChange:e=>setSummary(e.target.value),placeholder:'匿名の短い要点（72文字以内）',maxLength:72,style:inputStyle}),
              h('input',{key:'due',type:'date',value:due,onChange:e=>setDue(e.target.value),style:Object.assign({},inputStyle,{marginTop:7})}),
              h('button',{key:'add',style:Object.assign({},button(true),{width:'100%',marginTop:8}),onClick:()=>add()},'＋ 追加'),
              h('button',{key:'keepToggle',style:Object.assign({},button(false),{width:'100%',marginTop:8}),onClick:()=>setShowKeep(v=>!v)},showKeep?'Google Keep欄を閉じる':'Google Keepから貼り付け'),
              showKeep&&h('div',{key:'keep',style:{marginTop:9}},
                h('textarea',{value:keepText,onChange:e=>setKeepText(e.target.value),rows:5,placeholder:'☐ 未完了の項目\n☑ 完了済みの項目',style:Object.assign({},inputStyle,{resize:'vertical'})}),
                h('button',{style:Object.assign({},button(false),{marginTop:7}),onClick:()=>setKeepRows(keepParse(keepText))},'チェック状態を抽出'),
                keepRows&&h('div',{style:{marginTop:8,fontSize:11,color:'var(--text2)'}},
                  h('div',null,'未完了 '+keepRows.open.length+'件 ／ 完了済み '+keepRows.done.length+'件 ／ 状態不明 '+keepRows.unknown.length+'件'),
                  keepRows.open.concat(keepRows.unknown).slice(0,20).map((x,i)=>h('div',{key:i,style:{display:'flex',gap:6,alignItems:'center',marginTop:5}},h('span',{style:{flex:1,overflowWrap:'anywhere'}},x),h('button',{style:button(false),onClick:()=>add('Keep',x,'')},'追加'))),
                  keepRows.done.length?h('div',{style:{marginTop:7,color:'var(--text3)'}},'完了済みは新規登録しません'):null
                )
              ),
              h('div',{key:'note',style:{fontSize:10,color:'var(--text3)',lineHeight:1.6,marginTop:10}},'LINE通知の自動候補はAndroid版で本人が通知アクセスを許可した場合のみ。ここでは本文や個人情報を保存しません。')
            ]),
            box([
              h('div',{key:'head',style:{display:'flex',justifyContent:'space-between',alignItems:'center',marginBottom:4}},
                h('div',{style:{fontSize:12,color:'var(--gold)',letterSpacing:'0.1em'}},'受信箱'),
                h('button',{style:button(false),onClick:()=>setShowAll(v=>!v)},showAll?'未完了だけ':'すべて表示')
              ),
              visible.length?visible.map(taskRow):h('div',{style:{padding:'28px 8px',textAlign:'center',color:'var(--text3)',fontSize:12}},'まだ用件はありません')
            ])
          ),
          h('div',{style:{marginTop:12}},
            box([
              h('div',{style:{fontSize:12,color:'var(--gold)',letterSpacing:'0.1em',marginBottom:8}},'台帳へ渡す'),
              h('div',{style:{fontSize:11,color:'var(--text3)',lineHeight:1.65,marginBottom:9}},'選択した項目だけを厳密なJSONにして、自分宛Gmailの作成画面へ渡します。送信・台帳反映は本人が確認します。'),
              h('label',{style:{display:'flex',gap:7,alignItems:'center',fontSize:11,color:'var(--text2)',marginBottom:9}},
                h('input',{type:'checkbox',checked:approved,onChange:e=>setApproved(e.target.checked),style:{accentColor:'var(--gold)',width:16,height:16}}),
                '内容を確認し、個人情報や秘密が含まれていない'
              ),
              h('div',{style:{display:'flex',gap:7,flexWrap:'wrap'}},
                h('button',{style:button(true),onClick:openMail},'Gmailで下書きを開く'),
                h('button',{style:button(false),onClick:copy},'JSONをコピー'),
                h('button',{style:button(false),onClick:markSent},'送信済みにする'),
                h('a',{href:SHEET,target:'_blank',rel:'noreferrer',style:Object.assign({},button(false),{textDecoration:'none'})},'進捗台帳を開く')
              )
            ])
          ),
          h('div',{style:{marginTop:10,padding:10,border:'1px solid rgba(112,224,160,0.22)',borderRadius:8,color:'#A7E9C0',fontSize:10,lineHeight:1.6}},'安全設計：自動返信・既読操作・通知消去・未承認の送信は行いません。Gmailを開くだけで、最終送信は本人が確定します。')
        ),
        notice&&h('div',{style:{position:'fixed',bottom:22,left:'50%',transform:'translateX(-50%)',background:'var(--dark3)',border:'1px solid var(--gold)',color:'var(--text)',padding:'9px 14px',borderRadius:8,fontSize:12,zIndex:5100}},notice)
      )
    );
  };
})();