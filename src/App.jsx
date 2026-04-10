import { useState, useRef, useEffect } from "react";

const CYCLUS  = ['O','O','M','M','V','N','N','V','V','V'];
const CLEN    = 10;
const REF_OFF = 4;
const OFFSETS = { wit:0, blauw:2, rood:4, geel:6, groen:8 };
const PLOEGEN = ['wit','blauw','rood','geel','groen'];

const PK = {
  wit:   { bg:'#d1d5db', fg:'#1f2937', dot:'#6b7280', label:'Wit'   },
  blauw: { bg:'#3b82f6', fg:'#ffffff', dot:'#1d4ed8', label:'Blauw' },
  rood:  { bg:'#ef4444', fg:'#ffffff', dot:'#b91c1c', label:'Rood'  },
  geel:  { bg:'#fde900', fg:'#1a1200', dot:'#b38a00', label:'Geel'  },
  groen: { bg:'#22c55e', fg:'#ffffff', dot:'#15803d', label:'Groen' },
};

const DIENST = {
  O: { label:'Ochtend', time:'06:00–14:00', icon:'☀️', start:'060000', end:'140000' },
  M: { label:'Middag',  time:'14:00–22:00', icon:'🌇', start:'140000', end:'220000' },
  N: { label:'Nacht',   time:'22:00–06:00', icon:'🌙', start:'220000', end:'060000' },
  V: { label:'Vrij',    time:'',            icon:'✦',  start:null,     end:null     },
};

const MAANDEN  = ['Januari','Februari','Maart','April','Mei','Juni','Juli','Augustus','September','Oktober','November','December'];
const DAGNAMEN = ['zondag','maandag','dinsdag','woensdag','donderdag','vrijdag','zaterdag'];
const DH_MA    = ['Ma','Di','Wo','Do','Vr','Za','Zo'];
const DH_ZO    = ['Zo','Ma','Di','Wo','Do','Vr','Za'];
const BLUE     = '#2563eb';

function dfe(y,m,d){
  return Math.round((Date.UTC(y,m,d)-Date.UTC(1970,0,1))/86400000);
}
function getShift(ploeg,y,m,d){
  return CYCLUS[((dfe(y,m,d)+REF_OFF+OFFSETS[ploeg])%CLEN+CLEN)%CLEN];
}
function getBezetting(y,m,d){
  const r={O:null,M:null,N:null};
  for(const p of PLOEGEN){ const s=getShift(p,y,m,d); if(s==='O')r.O=p; if(s==='M')r.M=p; if(s==='N')r.N=p; }
  return r;
}
function weekNrOf(y,m,d){
  const dt=new Date(Date.UTC(y,m,d));
  dt.setUTCDate(dt.getUTCDate()+4-(dt.getUTCDay()||7));
  const y1=new Date(Date.UTC(dt.getUTCFullYear(),0,1));
  return Math.ceil((((dt-y1)/86400000)+1)/7);
}
function dowOf(y,m,d){ return new Date(y,m,d).getDay(); }
function cap(s){ return s.charAt(0).toUpperCase()+s.slice(1); }
function pad2(n){ return String(n).padStart(2,'0'); }

// ── iCAL EXPORT ────────────────────────────────────────────────
function buildIcal(ploeg, fromY, fromM, toY, toM){
  const pk = PK[ploeg];
  const lines = [
    'BEGIN:VCALENDAR',
    'VERSION:2.0',
    'PRODID:-//5-PloegendienstrRooster//NL',
    `X-WR-CALNAME:Ploeg ${pk.label} - Ploegendienst`,
    'X-WR-TIMEZONE:Europe/Amsterdam',
    'CALSCALE:GREGORIAN',
    'METHOD:PUBLISH',
  ];

  // Loop alle dagen in de periode
  let y=fromY, m=fromM;
  while(y<toY || (y===toY && m<=toM)){
    const lastD = new Date(y,m+1,0).getDate();
    for(let d=1;d<=lastD;d++){
      const sh = getShift(ploeg,y,m,d);
      if(sh==='V') continue; // vrije dagen overslaan
      const dv = DIENST[sh];

      // Start en eind datetime
      const dateStr = `${y}${pad2(m+1)}${pad2(d)}`;
      let dtStart, dtEnd, endDateStr;

      if(sh==='N'){
        // Nacht: begint op dag d, eindigt volgende dag
        const nextDay = new Date(y,m,d+1);
        const ny=nextDay.getFullYear(), nm=nextDay.getMonth(), nd=nextDay.getDate();
        dtStart = `${dateStr}T${dv.start}`;
        dtEnd   = `${ny}${pad2(nm+1)}${pad2(nd)}T${dv.end}`;
      } else {
        dtStart = `${dateStr}T${dv.start}`;
        dtEnd   = `${dateStr}T${dv.end}`;
      }

      const uid = `ploeg-${ploeg}-${dateStr}-${sh}@5ploegenrooster`;
      const summary = `${dv.icon} Ploeg ${pk.label} - ${dv.label}`;
      const desc = `Ploeg: ${pk.label}\\nDienst: ${dv.label}\\nTijd: ${dv.time}`;

      lines.push('BEGIN:VEVENT');
      lines.push(`UID:${uid}`);
      lines.push(`DTSTAMP:${new Date().toISOString().replace(/[-:]/g,'').split('.')[0]}Z`);
      lines.push(`DTSTART;TZID=Europe/Amsterdam:${dtStart}`);
      lines.push(`DTEND;TZID=Europe/Amsterdam:${dtEnd}`);
      lines.push(`SUMMARY:${summary}`);
      lines.push(`DESCRIPTION:${desc}`);
      lines.push(`COLOR:${pk.bg}`);
      lines.push('END:VEVENT');
    }
    m++;
    if(m>11){ m=0; y++; }
  }

  lines.push('END:VCALENDAR');
  return lines.join('\r\n');
}

function downloadIcal(ploeg, fromY, fromM, toY, toM){
  const ical = buildIcal(ploeg, fromY, fromM, toY, toM);
  const blob = new Blob([ical], {type:'text/calendar;charset=utf-8'});
  const url  = URL.createObjectURL(blob);
  const a    = document.createElement('a');
  a.href     = url;
  a.download = `ploeg-${PK[ploeg].label.toLowerCase()}-rooster.ics`;
  a.click();
  URL.revokeObjectURL(url);
}

const TN=new Date();
const TY=TN.getFullYear(), TM=TN.getMonth(), TD=TN.getDate();

// ── THEMES ────────────────────────────────────────────────────
const THEMES = {
  light: {
    bg:       '#f4f6f8',
    surface:  '#ffffff',
    surface2: '#fafafa',
    border:   '#e5e7eb',
    border2:  '#f3f4f6',
    text:     '#1a1d23',
    textSub:  '#6b7280',
    textMuted:'#9ca3af',
    inputBg:  '#f9fafb',
    dayBg:    '#ffffff',
    dayBgWk:  '#f9fafb',
    dayOther: '#f9fafb',
    calBg:    '#f4f6f8',
    tabBg:    '#ffffff',
    tabBorder:'#e5e7eb',
    modalBg:  '#ffffff',
    pillBg:   '#ffffff',
    pillBorder:'#e5e7eb',
    sectionBg:'#fafafa',
    wknum:    '#d1d5db',
    wkend:    '#dc2626',
    todayBg:  '#eff6ff',
  },
  dark: {
    bg:       '#0f0f13',
    surface:  '#1a1a22',
    surface2: '#141419',
    border:   '#2a2a36',
    border2:  '#222230',
    text:     '#e8e8f0',
    textSub:  '#8888a0',
    textMuted:'#55556a',
    inputBg:  '#222230',
    dayBg:    '#1a1a22',
    dayBgWk:  '#161620',
    dayOther: '#13131a',
    calBg:    '#0f0f13',
    tabBg:    '#1a1a22',
    tabBorder:'#2a2a36',
    modalBg:  '#1a1a22',
    pillBg:   '#1a1a22',
    pillBorder:'#2a2a36',
    sectionBg:'#141419',
    wknum:    '#333348',
    wkend:    '#f87171',
    todayBg:  '#1a1f3a',
  },
};

export default function App(){
  const [tab,setTab]         = useState('vandaag');
  const [yr,setYr]           = useState(TY);
  const [mo,setMo]           = useState(TM);
  const [mijn,setMijn]       = useState('alles');
  const [ws,setWs]           = useState('ma');
  const [modal,setModal]     = useState(null);
  const [exportOpen,setExp]  = useState(false);
  const [dark,setDark]       = useState(false);
  // Export state
  const [expPloeg,setExpP]   = useState('wit');
  const [expFrom,setExpFrom] = useState(`${TY}-${pad2(TM+1)}`);
  const [expTo,setExpTo]     = useState(`${TY}-${pad2(Math.min(TM+3,11)+1)}`);
  const scrollRef = useRef(null);

  const T = dark ? THEMES.dark : THEMES.light;

  function prevMo(){ if(mo===0){setMo(11);setYr(y=>y-1);}else setMo(m=>m-1); }
  function nextMo(){ if(mo===11){setMo(0);setYr(y=>y+1);}else setMo(m=>m+1); }
  function goToday(){ setYr(TY); setMo(TM); setTab('rooster'); }

  const dh=ws==='ma'?DH_MA:DH_ZO;
  const wkI=ws==='ma'?[5,6]:[0,6];

  function Pill({lbl,isActive,pk,onClick}){
    return(
      <button onClick={onClick} style={{padding:'4px 12px',borderRadius:20,border:`1.5px solid ${isActive?(pk?.dot||BLUE):T.pillBorder}`,background:isActive?(pk?.bg||'#eff6ff'):T.pillBg,color:isActive?(pk?.fg||BLUE):T.textSub,cursor:'pointer',fontSize:'0.76rem',fontWeight:700,fontFamily:'inherit'}}>
        {lbl}
      </button>
    );
  }

  // ── EXPORT MODAL ──
  function ExportModal(){
    if(!exportOpen) return null;
    const pk = PK[expPloeg];

    function doExport(){
      const [fy,fm] = expFrom.split('-').map(Number);
      const [ty,tm] = expTo.split('-').map(Number);
      downloadIcal(expPloeg, fy, fm-1, ty, tm-1);
      setExp(false);
    }

    const [fy,fm] = expFrom.split('-').map(Number);
    const [ty,tm] = expTo.split('-').map(Number);
    let count=0;
    if(fy&&fm&&ty&&tm){
      let y=fy,m=fm-1;
      while(y<ty||(y===ty&&m<=tm-1)){
        const ld=new Date(y,m+1,0).getDate();
        for(let d=1;d<=ld;d++){
          const sh=getShift(expPloeg,y,m,d);
          if(sh!=='V') count++;
        }
        m++; if(m>11){m=0;y++;}
      }
    }

    return(
      <div style={{position:'fixed',inset:0,background:'rgba(0,0,0,.7)',zIndex:200,display:'flex',alignItems:'flex-end',justifyContent:'center'}} onClick={()=>setExp(false)}>
        <div style={{background:T.modalBg,borderRadius:'20px 20px 0 0',width:'100%',maxWidth:500,paddingBottom:24,border:`1px solid ${T.border}`,borderBottom:'none'}} onClick={e=>e.stopPropagation()}>
          <div style={{width:36,height:4,background:T.border,borderRadius:2,margin:'12px auto 8px'}}></div>
          <div style={{padding:'8px 18px 14px',borderBottom:`1px solid ${T.border2}`}}>
            <div style={{fontSize:'1.1rem',fontWeight:800,color:T.text}}>📅 Exporteer naar agenda</div>
            <div style={{fontSize:'0.72rem',color:T.textSub,marginTop:3}}>Download een .ics bestand voor iOS, Android, Outlook of Google Calendar</div>
          </div>
          <div style={{padding:'16px 18px',display:'flex',flexDirection:'column',gap:16}}>
            <div>
              <div style={{fontSize:'0.68rem',fontWeight:700,color:T.textSub,textTransform:'uppercase',letterSpacing:'.5px',marginBottom:8}}>Ploeg</div>
              <div style={{display:'flex',gap:6,flexWrap:'wrap'}}>
                {PLOEGEN.map(p=>(
                  <button key={p} onClick={()=>setExpP(p)} style={{padding:'6px 14px',borderRadius:20,border:`2px solid ${expPloeg===p?PK[p].dot:T.border}`,background:expPloeg===p?PK[p].bg:T.pillBg,color:expPloeg===p?PK[p].fg:T.textSub,cursor:'pointer',fontSize:'0.8rem',fontWeight:700,fontFamily:'inherit'}}>
                    {PK[p].label}
                  </button>
                ))}
              </div>
            </div>
            <div style={{display:'flex',gap:12}}>
              <div style={{flex:1}}>
                <div style={{fontSize:'0.68rem',fontWeight:700,color:T.textSub,textTransform:'uppercase',letterSpacing:'.5px',marginBottom:6}}>Van</div>
                <input type="month" value={expFrom} onChange={e=>setExpFrom(e.target.value)}
                  style={{width:'100%',padding:'8px 10px',borderRadius:8,border:`1px solid ${T.border}`,fontSize:'0.9rem',fontFamily:'inherit',outline:'none',background:T.inputBg,color:T.text}}/>
              </div>
              <div style={{flex:1}}>
                <div style={{fontSize:'0.68rem',fontWeight:700,color:T.textSub,textTransform:'uppercase',letterSpacing:'.5px',marginBottom:6}}>Tot en met</div>
                <input type="month" value={expTo} onChange={e=>setExpTo(e.target.value)}
                  style={{width:'100%',padding:'8px 10px',borderRadius:8,border:`1px solid ${T.border}`,fontSize:'0.9rem',fontFamily:'inherit',outline:'none',background:T.inputBg,color:T.text}}/>
              </div>
            </div>
            <div style={{background:pk.bg+'22',border:`1px solid ${pk.dot}44`,borderRadius:10,padding:'12px 14px',display:'flex',alignItems:'center',gap:12}}>
              <div style={{width:36,height:36,borderRadius:8,background:pk.bg,display:'flex',alignItems:'center',justifyContent:'center',flexShrink:0}}>
                <span style={{fontSize:'1.1rem',fontWeight:800,color:pk.fg}}>{expPloeg.slice(0,1).toUpperCase()}</span>
              </div>
              <div>
                <div style={{fontWeight:700,fontSize:'0.9rem',color:pk.dot}}>Ploeg {pk.label}</div>
                <div style={{fontSize:'0.72rem',color:T.textSub,marginTop:2}}>{count>0?`${count} diensten in de geselecteerde periode`:'Kies een geldige periode'}</div>
              </div>
            </div>
            <div style={{background:T.surface2,border:`1px solid ${T.border}`,borderRadius:10,padding:'12px 14px'}}>
              <div style={{fontSize:'0.68rem',fontWeight:700,color:T.textSub,marginBottom:6,textTransform:'uppercase',letterSpacing:'.5px'}}>Hoe importeren?</div>
              <div style={{fontSize:'0.72rem',color:T.text,lineHeight:1.7}}>
                <strong>iOS:</strong> open .ics → tik "Voeg toe aan agenda"<br/>
                <strong>Android:</strong> open .ics via bestandsbeheer<br/>
                <strong>Outlook:</strong> Bestand → Openen → Importeren<br/>
                <strong>Google:</strong> Instellingen → Agenda importeren
              </div>
            </div>
            <button onClick={doExport} disabled={count===0} style={{padding:'14px',background:count>0?pk.bg:T.border,border:'none',borderRadius:12,fontSize:'0.95rem',fontWeight:700,color:count>0?pk.fg:T.textMuted,cursor:count>0?'pointer':'not-allowed',fontFamily:'inherit',display:'flex',alignItems:'center',justifyContent:'center',gap:8}}>
              <span>⬇️</span><span>Download .ics — Ploeg {pk.label}</span>
            </button>
          </div>
        </div>
      </div>
    );
  }

  // ── KALENDER MAAND (herbruikbaar) ──
  function MaandGrid({y, m}){
    const ld=new Date(y,m+1,0).getDate();
    let sd=dowOf(y,m,1); if(ws==='ma') sd=(sd+6)%7;
    const cls=[];
    for(let i=0;i<sd;i++){const dt=new Date(y,m,1-sd+i);cls.push({y:dt.getFullYear(),m:dt.getMonth(),d:dt.getDate(),cur:false});}
    for(let d=1;d<=ld;d++) cls.push({y,m,d,cur:true});
    const t=Math.ceil(cls.length/7)*7; let nx=1;
    while(cls.length<t){const dt=new Date(y,m+1,nx++);cls.push({y:dt.getFullYear(),m:dt.getMonth(),d:dt.getDate(),cur:false});}
    const wks=[];
    for(let w=0;w<cls.length/7;w++) wks.push(cls.slice(w*7,w*7+7));
    return(
      <div style={{padding:'0 5px 16px',width:'100%',flexShrink:0}}>
        <div style={{display:'grid',gridTemplateColumns:'20px repeat(7,1fr)',gap:2,marginBottom:2}}>
          <div></div>
          {dh.map((d,i)=>(
            <div key={i} style={{textAlign:'center',fontSize:'0.6rem',fontWeight:700,color:wkI.includes(i)?T.wkend:T.textMuted,textTransform:'uppercase',padding:'3px 0'}}>{d}</div>
          ))}
        </div>
        {wks.map((wk,wi)=>{
          const ref=wk[ws==='ma'?0:1]||wk[0];
          const wn=weekNrOf(ref.y,ref.m,ref.d);
          return(
            <div key={wi} style={{display:'grid',gridTemplateColumns:'20px repeat(7,1fr)',gap:2,marginBottom:2}}>
              <div style={{display:'flex',alignItems:'center',justifyContent:'center',fontSize:'0.5rem',color:T.wknum,fontWeight:600}}>{wn}</div>
              {wk.map(({y:dy,m:dm,d:dd,cur},di)=>{
                const isT=cur&&dy===TY&&dm===TM&&dd===TD;
                const dow=dowOf(dy,dm,dd);
                const isW=dow===0||dow===6;
                const bez=getBezetting(dy,dm,dd);
                return(
                  <div key={di} onClick={()=>cur&&setModal({y:dy,m:dm,d:dd})}
                    style={{background:cur?(isW?T.dayBgWk:T.dayBg):T.dayOther,border:`${isT?2:1}px solid ${isT?BLUE:T.border}`,borderRadius:5,padding:'3px 2px',cursor:cur?'pointer':'default',opacity:cur?1:.2,display:'flex',flexDirection:'column',gap:1,minHeight:62}}>
                    <div style={{fontSize:'0.66rem',fontWeight:700,color:isT?BLUE:isW?T.wkend:T.textMuted,textAlign:'center',lineHeight:1,marginBottom:2,display:'flex',alignItems:'center',justifyContent:'center',gap:2}}>
                      {dd}{isT&&<span style={{width:3,height:3,background:BLUE,borderRadius:'50%',display:'inline-block',flexShrink:0}}></span>}
                    </div>
                    {['O','M','N'].map(sh=>{
                      const ploeg=bez[sh];
                      const isMijn=mijn!=='alles'&&ploeg===mijn;
                      const kleur=ploeg?PK[ploeg].bg:(dark?'#252530':'#f3f4f6');
                      return(
                        <div key={sh} style={{flex:1,borderRadius:2,background:kleur,border:isMijn?`1.5px solid ${PK[ploeg].dot}`:`1px solid rgba(${dark?'255,255,255,.04':'0,0,0,.05'})`,minHeight:10,display:'flex',alignItems:'center',justifyContent:'center'}}>
                          {isMijn&&<span style={{fontSize:'0.38rem',fontWeight:900,color:PK[ploeg].fg,lineHeight:1}}>{PK[ploeg].label.slice(0,1)}</span>}
                        </div>
                      );
                    })}
                  </div>
                );
              })}
            </div>
          );
        })}
      </div>
    );
  }

  // ── ROOSTER ──
  const isScrolling = useRef(false);

  // Center scroll whenever month changes
  useEffect(()=>{
    const el = scrollRef.current;
    if(!el) return;
    el.scrollLeft = el.offsetWidth;
  }, [yr, mo, ws]);

  function handleScroll(){
    if(isScrolling.current) return;
    clearTimeout(handleScroll._t);
    handleScroll._t = setTimeout(()=>{
      const el = scrollRef.current;
      if(!el) return;
      const w = el.offsetWidth;
      const pos = el.scrollLeft;
      if(pos < w * 0.5){
        isScrolling.current = true;
        prevMo();
        setTimeout(()=>{ isScrolling.current=false; }, 200);
      } else if(pos > w * 1.5){
        isScrolling.current = true;
        nextMo();
        setTimeout(()=>{ isScrolling.current=false; }, 200);
      }
    }, 80);
  }

  // Maanden: prev, current, next
  function getMonthOffset(offset){
    let y=yr, m=mo+offset;
    while(m>11){m-=12;y++;}
    while(m<0){m+=12;y--;}
    return {y,m};
  }
  const prev = getMonthOffset(-1);
  const curr = getMonthOffset(0);
  const next = getMonthOffset(1);

  function Rooster(){
    return(
      <div>
        {/* Instellingen */}
        <div style={{background:T.surface,borderBottom:`1px solid ${T.border}`,padding:'10px 14px'}}>
          <div style={{display:'flex',alignItems:'center',gap:8,marginBottom:8,flexWrap:'wrap'}}>
            <span style={{fontSize:'0.68rem',fontWeight:700,color:T.textSub,textTransform:'uppercase',letterSpacing:'.5px',minWidth:86}}>Mijn ploeg</span>
            <div style={{display:'flex',gap:4,flexWrap:'wrap'}}>
              <Pill lbl="Alles" isActive={mijn==='alles'} onClick={()=>setMijn('alles')}/>
              {PLOEGEN.map(p=><Pill key={p} lbl={PK[p].label} isActive={mijn===p} pk={PK[p]} onClick={()=>setMijn(p)}/>)}
            </div>
          </div>
          <div style={{display:'flex',alignItems:'center',gap:8,flexWrap:'wrap'}}>
            <span style={{fontSize:'0.68rem',fontWeight:700,color:T.textSub,textTransform:'uppercase',letterSpacing:'.5px',minWidth:86}}>Week start</span>
            <div style={{display:'flex',gap:4}}>
              <Pill lbl="Maandag" isActive={ws==='ma'} onClick={()=>setWs('ma')}/>
              <Pill lbl="Zondag"  isActive={ws==='zo'} onClick={()=>setWs('zo')}/>
            </div>
          </div>
        </div>

        {/* Maand header — sticky */}
        <div style={{display:'flex',alignItems:'center',justifyContent:'space-between',padding:'8px 14px 6px',background:T.surface,borderBottom:`1px solid ${T.border}`,position:'sticky',top:56,zIndex:40}}>
          <button onClick={prevMo} style={{background:T.bg,border:`1px solid ${T.border}`,width:32,height:32,borderRadius:8,fontSize:'1.2rem',cursor:'pointer',display:'flex',alignItems:'center',justifyContent:'center',color:T.text}}>‹</button>
          <div style={{textAlign:'center'}}>
            <div style={{fontSize:'1.05rem',fontWeight:700,color:T.text}}>{MAANDEN[curr.m]} {curr.y}</div>
            <div style={{fontSize:'0.6rem',color:T.textMuted,marginTop:1}}>← veeg om te navigeren →</div>
          </div>
          <div style={{display:'flex',gap:6,alignItems:'center'}}>
            <button onClick={goToday} style={{background:BLUE,border:'none',color:'white',padding:'5px 12px',borderRadius:8,fontSize:'0.74rem',cursor:'pointer',fontWeight:600,fontFamily:'inherit'}}>Vandaag</button>
            <button onClick={nextMo} style={{background:T.bg,border:`1px solid ${T.border}`,width:32,height:32,borderRadius:8,fontSize:'1.2rem',cursor:'pointer',display:'flex',alignItems:'center',justifyContent:'center',color:T.text}}>›</button>
          </div>
        </div>

        {/* Horizontaal scroll container met 3 maanden */}
        <div
          ref={scrollRef}
          onScroll={handleScroll}
          style={{
            display:'flex',
            overflowX:'scroll',
            scrollSnapType:'x mandatory',
            WebkitOverflowScrolling:'touch',
            scrollbarWidth:'none',
            msOverflowStyle:'none',
            paddingBottom:90,
            background:T.calBg,
          }}
        >
          {/* Vorige maand */}
          <div style={{width:'100%',flexShrink:0,scrollSnapAlign:'start',opacity:.4}}>
            <div style={{textAlign:'center',padding:'8px 0 4px',fontSize:'0.78rem',fontWeight:700,color:T.textMuted}}>{MAANDEN[prev.m]} {prev.y}</div>
            <MaandGrid y={prev.y} m={prev.m}/>
          </div>
          {/* Huidige maand */}
          <div style={{width:'100%',flexShrink:0,scrollSnapAlign:'start'}}>
            <MaandGrid y={curr.y} m={curr.m}/>
          </div>
          {/* Volgende maand */}
          <div style={{width:'100%',flexShrink:0,scrollSnapAlign:'start',opacity:.4}}>
            <div style={{textAlign:'center',padding:'8px 0 4px',fontSize:'0.78rem',fontWeight:700,color:T.textMuted}}>{MAANDEN[next.m]} {next.y}</div>
            <MaandGrid y={next.y} m={next.m}/>
          </div>
        </div>
      </div>
    );
  }

  // ── VANDAAG ──
  function Vandaag(){
    const dow=dowOf(TY,TM,TD);
    const bez=getBezetting(TY,TM,TD);
    const mijnSh=mijn!=='alles'?getShift(mijn,TY,TM,TD):null;
    return(
      <div style={{padding:'14px 14px 90px',background:T.bg,minHeight:'100vh'}}>
        <div style={{fontSize:'1.05rem',fontWeight:700,color:T.text}}>{cap(DAGNAMEN[dow])} {TD} {cap(MAANDEN[TM].toLowerCase())}</div>
        <div style={{fontSize:'0.73rem',color:T.textSub,margin:'2px 0 14px'}}>Week {weekNrOf(TY,TM,TD)} · {TY}</div>

        {mijn!=='alles'&&mijnSh&&(()=>{
          const d=DIENST[mijnSh]; const pk=PK[mijn];
          return(<div style={{borderRadius:12,padding:16,marginBottom:14,display:'flex',alignItems:'center',gap:14,background:pk.bg,border:`2px solid ${pk.dot}`}}>
            <div style={{fontSize:'2rem'}}>{d.icon}</div>
            <div>
              <div style={{fontSize:'0.66rem',fontWeight:700,textTransform:'uppercase',letterSpacing:'.5px',color:pk.fg,opacity:.85}}>Ploeg {pk.label}</div>
              <div style={{fontSize:'1.25rem',fontWeight:800,color:pk.fg}}>{d.label}</div>
              {d.time&&<div style={{fontSize:'0.76rem',color:pk.fg,opacity:.75,marginTop:2}}>{d.time}</div>}
            </div>
          </div>);
        })()}

        <div style={{background:T.surface,border:`1px solid ${T.border}`,borderRadius:12,overflow:'hidden',marginBottom:12}}>
          <div style={{padding:'9px 14px',fontSize:'0.66rem',fontWeight:700,textTransform:'uppercase',letterSpacing:'.5px',color:T.textSub,borderBottom:`1px solid ${T.border}`,background:T.sectionBg}}>Bezetting vandaag</div>
          {['O','M','N'].map(sh=>{
            const ploeg=bez[sh]; const d=DIENST[sh]; const pk=ploeg?PK[ploeg]:null;
            const isMijn=ploeg===mijn;
            return(
              <div key={sh} style={{display:'grid',gridTemplateColumns:'40px 1fr auto',alignItems:'center',padding:'11px 14px',borderBottom:`1px solid ${T.border2}`,gap:12,background:isMijn&&pk?pk.bg+'22':'transparent'}}>
                <div style={{width:36,height:36,borderRadius:8,background:T.bg,display:'flex',alignItems:'center',justifyContent:'center',fontSize:'1.1rem'}}>{d.icon}</div>
                <div>
                  <div style={{fontSize:'0.78rem',fontWeight:700,color:T.text}}>{d.label}</div>
                  <div style={{fontSize:'0.7rem',color:T.textSub,marginTop:1}}>{d.time}</div>
                </div>
                {pk
                  ? <div style={{display:'flex',alignItems:'center',gap:8}}>
                      <div style={{width:24,height:24,borderRadius:6,background:pk.bg,border:`2px solid ${pk.dot}`,flexShrink:0}}></div>
                      <span style={{fontSize:'0.84rem',fontWeight:700,color:pk.dot,minWidth:40}}>{pk.label}</span>
                    </div>
                  : <div/>
                }
              </div>
            );
          })}
        </div>

        <div style={{background:T.surface,border:`1px solid ${T.border}`,borderRadius:12,overflow:'hidden'}}>
          <div style={{padding:'9px 14px',fontSize:'0.66rem',fontWeight:700,textTransform:'uppercase',letterSpacing:'.5px',color:T.textSub,borderBottom:`1px solid ${T.border}`,background:T.sectionBg}}>Alle ploegen</div>
          {PLOEGEN.map(ploeg=>{
            const sh=getShift(ploeg,TY,TM,TD); const d=DIENST[sh]; const pk=PK[ploeg];
            const isMijn=ploeg===mijn;
            return(
              <div key={ploeg} style={{display:'grid',gridTemplateColumns:'16px 80px 28px 80px 1fr',alignItems:'center',padding:'10px 14px',borderBottom:`1px solid ${T.border2}`,gap:8,background:isMijn?pk.bg+'18':'transparent'}}>
                <div style={{width:12,height:12,borderRadius:3,background:pk.bg,border:'1px solid rgba(0,0,0,.1)',flexShrink:0}}></div>
                <div style={{fontWeight:700,fontSize:'0.84rem',color:pk.dot}}>{pk.label}</div>
                <div style={{fontSize:'0.88rem',textAlign:'center'}}>{d.icon}</div>
                <div style={{fontSize:'0.82rem',fontWeight:700,color:T.text}}>{d.label}</div>
                <div style={{fontSize:'0.68rem',color:T.textMuted,textAlign:'right'}}>{d.time}</div>
              </div>
            );
          })}
        </div>
      </div>
    );
  }

  // ── INSTELLINGEN ──
  function Instellingen(){
    const card = {background:T.surface,border:`1px solid ${T.border}`,borderRadius:12,overflow:'hidden'};
    const head = {padding:'9px 14px',fontSize:'0.66rem',fontWeight:700,textTransform:'uppercase',letterSpacing:'.5px',color:T.textSub,borderBottom:`1px solid ${T.border}`,background:T.sectionBg};
    const body = {padding:'12px 14px'};
    const row  = {display:'flex',alignItems:'center',gap:10,padding:'9px 0',borderBottom:`1px solid ${T.border2}`};
    return(
      <div style={{padding:'12px 14px 90px',display:'flex',flexDirection:'column',gap:10,background:T.bg,minHeight:'100vh'}}>

        {/* Dark mode toggle */}
        <div style={card}>
          <div style={head}>Weergave</div>
          <div style={{...body,display:'flex',alignItems:'center',justifyContent:'space-between'}}>
            <div style={{display:'flex',alignItems:'center',gap:10}}>
              <span style={{fontSize:'1.2rem'}}>{dark?'🌙':'☀️'}</span>
              <div>
                <div style={{fontWeight:700,fontSize:'0.86rem',color:T.text}}>{dark?'Donker':'Licht'}</div>
                <div style={{fontSize:'0.7rem',color:T.textSub,marginTop:1}}>Schakel tussen licht en donker</div>
              </div>
            </div>
            {/* Toggle switch */}
            <div onClick={()=>setDark(d=>!d)} style={{width:48,height:28,borderRadius:14,background:dark?BLUE:'#d1d5db',cursor:'pointer',position:'relative',transition:'background .2s',flexShrink:0}}>
              <div style={{position:'absolute',top:3,left:dark?22:3,width:22,height:22,borderRadius:'50%',background:'white',boxShadow:'0 1px 4px rgba(0,0,0,.3)',transition:'left .2s'}}></div>
            </div>
          </div>
        </div>

        {/* Export */}
        <div style={card}>
          <div style={head}>Agenda export</div>
          <div style={body}>
            <div style={{fontSize:'0.8rem',color:T.textSub,marginBottom:12,lineHeight:1.6}}>
              Exporteer het rooster van een ploeg als .ics bestand. Te importeren in iOS Agenda, Google Calendar, Outlook en meer.
            </div>
            <button onClick={()=>setExp(true)} style={{width:'100%',padding:'13px',background:BLUE,border:'none',borderRadius:10,fontSize:'0.9rem',fontWeight:700,color:'white',cursor:'pointer',fontFamily:'inherit',display:'flex',alignItems:'center',justifyContent:'center',gap:8}}>
              <span>📅</span><span>Exporteer naar agenda (.ics)</span>
            </button>
          </div>
        </div>

        <div style={card}>
          <div style={head}>10-daagse cyclus</div>
          <div style={body}>
            <div style={{display:'flex',gap:3,marginBottom:10}}>
              {CYCLUS.map((sh,i)=>(
                <div key={i} style={{display:'flex',flexDirection:'column',alignItems:'center',gap:2}}>
                  <div style={{width:26,height:26,borderRadius:5,background:T.bg,border:`1px solid ${T.border}`,display:'flex',alignItems:'center',justifyContent:'center',fontSize:'0.72rem',fontWeight:800,color:T.text}}>{sh}</div>
                  <div style={{fontSize:'0.48rem',color:T.textMuted}}>{i+1}</div>
                </div>
              ))}
            </div>
            <div style={{fontSize:'0.7rem',color:T.textSub,lineHeight:1.7}}><strong>O O M M V N N V V V</strong><br/>2× Ochtend → 2× Middag → 1× Vrij → 2× Nacht → 3× Vrij</div>
          </div>
        </div>

        <div style={card}>
          <div style={head}>Ploegkleuren</div>
          <div style={{...body,display:'flex',flexDirection:'column',gap:8}}>
            {PLOEGEN.map(p=>(
              <div key={p} style={{display:'flex',alignItems:'center',gap:10}}>
                <div style={{width:36,height:22,borderRadius:5,background:PK[p].bg,border:'1px solid rgba(0,0,0,.08)'}}></div>
                <span style={{fontWeight:700,fontSize:'0.86rem',color:PK[p].dot}}>{PK[p].label}</span>
              </div>
            ))}
          </div>
        </div>

        <div style={card}>
          <div style={head}>Diensten</div>
          <div style={body}>
            {['O','M','N','V'].map(sh=>{
              const d=DIENST[sh];
              return(<div key={sh} style={row}>
                <div style={{width:32,height:32,borderRadius:8,background:T.bg,border:`1px solid ${T.border}`,display:'flex',alignItems:'center',justifyContent:'center',fontSize:'1.1rem',flexShrink:0}}>{d.icon}</div>
                <div style={{flex:1}}>
                  <div style={{fontWeight:700,fontSize:'0.86rem',color:T.text}}>{d.label}</div>
                  {d.time&&<div style={{fontSize:'0.68rem',color:T.textSub}}>{d.time}</div>}
                </div>
                <div style={{width:28,height:28,borderRadius:6,background:T.bg,border:`1px solid ${T.border}`,display:'flex',alignItems:'center',justifyContent:'center'}}>
                  <span style={{fontSize:'0.9rem',fontWeight:800,color:T.text}}>{sh}</span>
                </div>
              </div>);
            })}
          </div>
        </div>
      </div>
    );
  }

  // ── MODAL DAG DETAIL ──
  function Modal(){
    if(!modal) return null;
    const {y,m,d}=modal; const dow=dowOf(y,m,d); const bez=getBezetting(y,m,d);
    return(
      <div style={{position:'fixed',inset:0,background:'rgba(0,0,0,.6)',zIndex:100,display:'flex',alignItems:'flex-end',justifyContent:'center'}} onClick={()=>setModal(null)}>
        <div style={{background:T.modalBg,borderRadius:'16px 16px 0 0',width:'100%',maxWidth:500,paddingBottom:16,border:`1px solid ${T.border}`,borderBottom:'none'}} onClick={e=>e.stopPropagation()}>
          <div style={{width:36,height:4,background:T.border,borderRadius:2,margin:'12px auto 0'}}></div>
          <div style={{padding:'14px 16px 12px',borderBottom:`1px solid ${T.border}`}}>
            <div style={{fontSize:'0.66rem',color:T.textSub,fontWeight:600,textTransform:'uppercase'}}>{DAGNAMEN[dow]} · week {weekNrOf(y,m,d)}</div>
            <div style={{fontSize:'1.15rem',fontWeight:800,marginTop:2,color:T.text}}>{d} {MAANDEN[m].toLowerCase()} {y}</div>
          </div>
          <div style={{padding:'10px 10px 4px',display:'flex',flexDirection:'column',gap:6}}>
            {['O','M','N'].map(sh=>{
              const ploeg=bez[sh]; const dv=DIENST[sh]; const pk=ploeg?PK[ploeg]:null;
              return(<div key={sh} style={{display:'flex',alignItems:'center',gap:10,padding:'10px 12px',borderRadius:10,background:T.bg,border:`1px solid ${T.border}`}}>
                <div style={{width:36,height:36,borderRadius:8,background:pk?pk.bg:T.surface,border:`2px solid ${pk?pk.dot:T.border}`,display:'flex',alignItems:'center',justifyContent:'center',flexShrink:0,fontSize:'1rem'}}>{dv.icon}</div>
                <div style={{flex:1}}>
                  <div style={{fontSize:'0.7rem',fontWeight:700,color:T.textMuted,textTransform:'uppercase',letterSpacing:'.3px'}}>{dv.label}</div>
                  {dv.time&&<div style={{fontSize:'0.68rem',color:T.textSub}}>{dv.time}</div>}
                  {pk&&<div style={{fontSize:'0.9rem',fontWeight:700,color:pk.dot,marginTop:2}}>Ploeg {pk.label}</div>}
                </div>
                {pk&&<div style={{width:22,height:22,borderRadius:5,background:pk.bg,border:`2px solid ${pk.dot}`,flexShrink:0}}></div>}
              </div>);
            })}
          </div>
          <button onClick={()=>setModal(null)} style={{display:'block',width:'calc(100% - 20px)',margin:'8px 10px 10px',padding:12,background:T.bg,border:`1px solid ${T.border}`,borderRadius:10,fontSize:'0.85rem',fontWeight:600,color:T.textSub,cursor:'pointer',fontFamily:'inherit'}}>Sluiten</button>
        </div>
      </div>
    );
  }

  return(
    <div style={{fontFamily:'-apple-system,BlinkMacSystemFont,"Segoe UI",sans-serif',background:T.bg,minHeight:'100vh',color:T.text,fontSize:14,maxWidth:500,margin:'0 auto',position:'relative'}}>
      {/* Topbar */}
      <div style={{background:BLUE,color:'white',padding:'12px 16px',display:'flex',alignItems:'center',justifyContent:'space-between',position:'sticky',top:0,zIndex:50,boxShadow:'0 2px 8px rgba(0,0,0,.2)'}}>
        <div>
          <div style={{fontSize:'1rem',fontWeight:700}}>5-Ploegendienst Rooster</div>
          <div style={{fontSize:'0.7rem',opacity:.8,marginTop:1}}>{mijn==='alles'?'Alle ploegen':'Ploeg '+PK[mijn]?.label}</div>
        </div>
        <button onClick={goToday} style={{background:'rgba(255,255,255,.25)',border:'none',color:'white',padding:'6px 13px',borderRadius:6,fontSize:'0.78rem',cursor:'pointer',fontWeight:600,fontFamily:'inherit'}}>Vandaag</button>
      </div>

      {tab==='rooster'      && <Rooster/>}
      {tab==='vandaag'      && <Vandaag/>}
      {tab==='instellingen' && <Instellingen/>}
      <Modal/>
      <ExportModal/>

      {/* Tab bar */}
      <div style={{position:'fixed',bottom:0,left:0,right:0,background:T.tabBg,borderTop:`1px solid ${T.tabBorder}`,display:'flex',zIndex:50,maxWidth:500,margin:'0 auto'}}>
        {[['vandaag','☀️','Vandaag'],['rooster','📅','Rooster'],['instellingen','⚙️','Instellingen']].map(([id,ico,lbl])=>(
          <button key={id} onClick={()=>setTab(id)} style={{flex:1,display:'flex',flexDirection:'column',alignItems:'center',padding:'8px 0 6px',cursor:'pointer',background:'none',border:'none',color:tab===id?BLUE:T.textMuted,fontSize:'0.58rem',fontWeight:700,gap:2,fontFamily:'inherit'}}>
            <span style={{fontSize:'1.2rem'}}>{ico}</span>
            <span>{lbl}</span>
          </button>
        ))}
      </div>
    </div>
  );
}
