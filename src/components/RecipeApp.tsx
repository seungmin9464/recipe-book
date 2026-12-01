"use client";
import { useEffect, useMemo, useState } from "react";
import { onAuthStateChanged, signOut, type User } from "firebase/auth";
import { FiArrowLeft, FiBookOpen, FiCheck, FiChevronDown, FiClock, FiEdit3, FiHeart, FiLink, FiMoreVertical, FiPlus, FiSearch, FiTrash2, FiX } from "react-icons/fi";
import { PiCookingPot } from "react-icons/pi";
import { SiKakaotalk } from "react-icons/si";
import { blankRecipe, loadRecipes, removeRecipe, saveRecipe, type Recipe } from "@/lib/recipes";
import { getFirebaseAuth } from "@/lib/firebase";

type Screen = "home" | "detail" | "editor";
type Tab = "ingredients" | "steps" | "memo";
const WORKER = process.env.NEXT_PUBLIC_WORKER_URL || "https://recipe-book-auth.backseung5013.workers.dev";
const categories = ["전체", "반찬", "국·찌개", "밥·면", "메인요리", "간식", "기타"];
const fmt = (value:number) => Number.isInteger(value) ? String(value) : String(Number(value.toFixed(2)));
function Pot({animate=false,size=24}:{animate?:boolean;size?:number}) {
 return <span className={animate?"pot-icon animated":"pot-icon"}><svg width={size} height={size} viewBox="0 0 80 80" fill="none" stroke="currentColor" strokeWidth="2.6" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
 <g className="steam-svg" stroke="#999" strokeWidth="1.4"><path d="M33 20 Q25 13 34 7 Q40 3 35 0"/><path d="M47 20 Q39 13 48 7 Q54 3 49 0"/></g>
 <g className="pot-lid"><path d="M15 35 Q40 22 65 35 M11 37 H69"/><path d="M35 26 V22 H45 V26"/></g>
 <path d="M16 42 L20 66 Q21 73 29 73 H51 Q59 73 60 66 L64 42 Z M8 44 H16 M64 44 H72"/>
 </svg></span>;
}
export default function RecipeApp() {
 const [ready,setReady]=useState(false);
 const [user,setUser]=useState<User|null>(null);
 const [authLoaded,setAuthLoaded]=useState(false);
 const [authError,setAuthError]=useState("");
 const [recipes,setRecipes]=useState<Recipe[]>([]);
 const [loading,setLoading]=useState(false);
 const [error,setError]=useState("");
 const [screen,setScreen]=useState<Screen>("home");
 const [tab,setTab]=useState<Tab>("ingredients");
 const [selected,setSelected]=useState<string|null>(null);
 const [draft,setDraft]=useState<Recipe|null>(null);
 const [importOpen,setImportOpen]=useState(false);
 const [url,setUrl]=useState("");
 const [importTitle,setImportTitle]=useState("");
 const [importError,setImportError]=useState("");
 const [search,setSearch]=useState("");
 const [category,setCategory]=useState("전체");
 const [favoritesOnly,setFavoritesOnly]=useState(false);
 const [serving,setServing]=useState(2);
 const [busy,setBusy]=useState(false);
 useEffect(()=>{ const t=window.setTimeout(()=>setReady(true),2300);return()=>window.clearTimeout(t);},[]);
 useEffect(()=>{
  try { return onAuthStateChanged(getFirebaseAuth(),u=>{setUser(u);setAuthLoaded(true);},()=>{setAuthError("Firebase 인증 연결에 실패했습니다.");setAuthLoaded(true);});}
  catch {setAuthError("Firebase 공개 환경 변수를 설정해주세요.");setAuthLoaded(true);}
 },[]);
 useEffect(()=>{
  if (!user) {setRecipes([]);return;}
  let cancelled=false;setLoading(true);
  loadRecipes(user.uid).then(v=>{if(!cancelled){setRecipes(v);setError("");}}).catch((e:unknown)=>{if(!cancelled){const code=typeof e==="object"&&e!==null&&"code" in e?String(e.code):"unknown";setError("레시피를 불러오지 못했습니다. ("+code+")");}}).finally(()=>{if(!cancelled)setLoading(false);});
  return()=>{cancelled=true};
 },[user]);
 const activeCategories=useMemo(()=>["전체",...Array.from(new Set(recipes.map(r=>r.category).filter(c=>c&&c!=="전체")))], [recipes]);
 useEffect(()=>{if(!activeCategories.includes(category))setCategory("전체");},[activeCategories,category]);
 const current=recipes.find(r=>r.id===selected);
 const visible=useMemo(()=>recipes.filter(r=>(!favoritesOnly||r.favorite)&&(category==="전체"||r.category===category)&&(!search.trim()||[r.title,r.category,...r.ingredients.map(i=>i.name)].join(" ").toLowerCase().includes(search.toLowerCase()))),[recipes,category,search,favoritesOnly]);
 function openDetail(r:Recipe){setSelected(r.id);setServing(r.servings||1);setTab("ingredients");setScreen("detail");}
 function openEditor(r?:Recipe){setDraft(r?structuredClone(r):blankRecipe());setScreen("editor");}
 function back(){setError("");setScreen("home");setDraft(null);}
 async function persist(r:Recipe){
  if(!user)return;setBusy(true);setError("");
  try {const next={...r,updatedAt:Date.now()};await saveRecipe(user.uid,next);setRecipes(prev=>[next,...prev.filter(v=>v.id!==next.id)]);setSelected(next.id);setServing(next.servings);setTab("ingredients");setScreen("detail");setDraft(null);}
  catch{setError("저장하지 못했습니다. 네트워크 및 Firestore 권한을 확인해주세요.");}finally{setBusy(false);}
 }
 async function toggleFavorite(r:Recipe){if(!user)return;const next={...r,favorite:!r.favorite,updatedAt:Date.now()};setBusy(true);try{await saveRecipe(user.uid,next);setRecipes(prev=>prev.map(v=>v.id===next.id?next:v));}catch{setError("즐겨찾기를 저장하지 못했습니다.");}finally{setBusy(false);}}
 async function erase(r:Recipe){if(!user||!window.confirm("이 레시피를 정말 삭제할까요?"))return;setBusy(true);try{await removeRecipe(user.uid,r.id);setRecipes(prev=>prev.filter(v=>v.id!==r.id));back();}catch{setError("삭제하지 못했습니다.");}finally{setBusy(false);}}
 function importFromUrl(){setImportError("");if(!url.trim()){setImportError("레시피 URL을 입력해주세요.");return;}let parsed:URL;try{parsed=new URL(url);if(!["http:","https:"].includes(parsed.protocol))throw Error();}catch{setImportError("올바른 http(s) URL을 입력해주세요.");return;}
  const next=blankRecipe();next.sourceUrl=parsed.toString();next.title=importTitle.trim();setImportOpen(false);setUrl("");setImportTitle("");setDraft(next);setScreen("editor");setError("");
 }
 if(!ready || !authLoaded)return <main className="app-shell splash"><div className="splash-center"><Pot size={62} animate/><strong>레시피북</strong><span>레시피를 불러오는 중</span></div></main>;
 if(!user)return <main className="app-shell login"><div className="login-center"><Pot size={76}/><h1>레시피북</h1><p>좋아하는 요리를 한 곳에.<br/>나만의 레시피를 기록해 보세요.</p></div><div className="login-bottom"><a className="kakao-button" href={WORKER+"/auth/kakao/start"}><SiKakaotalk className="kakao-bubble" size={20} aria-hidden="true"/><span>카카오로 시작하기</span></a><p>나만의 소중한 레시피를 안전하게 보관하세요.</p>{authError&&<p className="error">{authError}</p>}</div></main>;
 return <main className="app-shell app">
  {screen==="home"&&<>
   <header className="home-header"><h1><Pot size={23}/> 레시피북</h1><button className="round-add" aria-label="레시피 등록" onClick={()=>{setImportError("");setImportOpen(true);}}><FiPlus size={24}/></button></header>
   <div className="searchbox"><FiSearch size={20}/><input value={search} onChange={e=>setSearch(e.target.value)} placeholder="요리명·재료 검색" aria-label="요리명 또는 재료 검색"/></div>
   <div className="category-bar">{activeCategories.map(c=><button key={c} className={category===c?"chip active":"chip"} onClick={()=>setCategory(c)}>{c}</button>)}</div>
   {error&&<div className="error-banner">{error}</div>}
   {loading?<div className="empty-card"><span className="spinner"/><p>레시피를 불러오는 중...</p></div>:error?<div className="empty-card"><p>레시피 목록을 확인할 수 없습니다.</p></div>:visible.length===0?<div className="empty-card"><Pot size={34}/><h2>{favoritesOnly?"즐겨찾기가 없어요":search?"검색 결과가 없어요":"아직 레시피가 없어요"}</h2><p>{favoritesOnly?"하트 버튼으로 좋아하는 레시피를 저장하세요.":search?"검색어를 다시 확인해 보세요.":"위의 + 버튼을 눌러 레시피를 등록해 주세요."}</p></div>:<div className="recipe-grid">{visible.map(r=><button key={r.id} className="recipe-card" onClick={()=>openDetail(r)}>{r.imageUrl?<img src={r.imageUrl} alt={r.title} loading="lazy"/>:<div className="recipe-placeholder"><Pot size={40}/></div>}<div className="card-caption"><strong>{r.title}</strong><span>{r.minutes}분 · {r.category}</span></div></button>)}</div>}
   <nav className="bottom-nav" aria-label="하단 메뉴"><button className={!favoritesOnly?"nav-item active":"nav-item"} onClick={()=>{setFavoritesOnly(false);setCategory("전체");}}><PiCookingPot size={22}/>레시피북</button><button className={favoritesOnly?"nav-item active":"nav-item"} onClick={()=>{setFavoritesOnly(true);setCategory("전체");}}><FiHeart size={22}/>즐겨찾기</button></nav>
  </>}
  {screen==="detail"&&current&&<>
   <div className="detail-toolbar"><button aria-label="뒤로" onClick={back}><FiArrowLeft size={23}/></button><div><button aria-label="즐겨찾기" disabled={busy} onClick={()=>void toggleFavorite(current)}>{current.favorite?<FiHeart size={23} fill="currentColor"/>:<FiHeart size={23}/>}</button><button aria-label="수정" onClick={()=>openEditor(current)}><FiMoreVertical size={23}/></button></div></div>
   <div className="detail-photo">{current.imageUrl?<img src={current.imageUrl} alt={current.title}/>:<div className="recipe-placeholder"><Pot size={64}/></div>}</div>
   <div className="serving-row"><div className="serving-control"><button aria-label="인분 줄이기" onClick={()=>setServing(s=>Math.max(1,s-1))}>−</button><b>{serving}</b><button aria-label="인분 늘리기" onClick={()=>setServing(s=>Math.min(30,s+1))}>+</button></div><span>인분</span></div>
   <h1 className="detail-title">{current.title}</h1><p className="detail-meta">{current.minutes}분 · {current.category}</p>
   <div className="tab-bar"><button className={tab==="ingredients"?"active":""} onClick={()=>setTab("ingredients")}>재료</button><button className={tab==="steps"?"active":""} onClick={()=>setTab("steps")}>만드는 법</button><button className={tab==="memo"?"active":""} onClick={()=>setTab("memo")}>내 메모</button></div>
   {tab==="ingredients"&&<div className="tab-content">{current.ingredients.filter(i=>i.name.trim()).length?current.ingredients.filter(i=>i.name.trim()).map(i=><div className="ingredient-row" key={i.id}><span>{i.name}</span><strong>{fmt(i.amount*serving/Math.max(current.servings,1))} {i.unit}</strong></div>):<p className="muted">등록된 재료가 없습니다.</p>}</div>}
   {tab==="steps"&&<div className="step-list">{current.steps.filter(Boolean).map((step,i)=><div className="step-card" key={i}><b>{String(i+1).padStart(2,"0")}</b><div><strong>조리 단계</strong><p>{step}</p></div></div>)}</div>}
   {tab==="memo"&&<MemoEditor value={current.memo} busy={busy} save={memo=>void persist({...current,memo})}/>}
   <div className="detail-actions"><button className="black-button" onClick={()=>openEditor(current)}><FiEdit3/> 레시피 수정하기</button>{current.sourceUrl&&<a className="text-link" target="_blank" rel="noopener noreferrer" href={current.sourceUrl}><FiLink/> 원본 레시피 보기</a>}<button className="danger-link" disabled={busy} onClick={()=>void erase(current)}><FiTrash2/> 레시피 삭제</button><button className="text-link" onClick={()=>void signOut(getFirebaseAuth())}>로그아웃</button></div>
   {error&&<div className="error-banner">{error}</div>}
  </>}
  {screen==="editor"&&draft&&<div className="editor"><div className="editor-header"><button aria-label="뒤로" onClick={back}><FiArrowLeft size={23}/></button><h2>{recipes.some(r=>r.id===draft.id)?"레시피 수정":"레시피 등록"}</h2></div>
    <label className="field">레시피명<input value={draft.title} onChange={e=>setDraft({...draft,title:e.target.value})} placeholder="예: 두부조림" maxLength={70}/></label>
    <label className="field">대표 사진 URL<input value={draft.imageUrl} onChange={e=>setDraft({...draft,imageUrl:e.target.value})} placeholder="https://... (선택)"/></label>
    {draft.imageUrl&&<div className="editor-image"><img src={draft.imageUrl} alt="대표 사진 미리보기" onError={e=>{e.currentTarget.style.display="none"}}/></div>}
    <label className="field">원본 URL<input value={draft.sourceUrl} onChange={e=>setDraft({...draft,sourceUrl:e.target.value})} placeholder="레시피 원본 URL (선택)"/></label>
    <div className="two-fields"><label className="field">조리 시간(분)<input type="number" min="1" max="999" value={draft.minutes} onChange={e=>setDraft({...draft,minutes:Number(e.target.value)})}/></label><label className="field">기준 인분<input type="number" min="1" max="30" value={draft.servings} onChange={e=>setDraft({...draft,servings:Number(e.target.value)})}/></label></div>
    <label className="field">카테고리<select value={draft.category} onChange={e=>setDraft({...draft,category:e.target.value})}>{categories.filter(c=>c!=="전체").map(c=><option key={c}>{c}</option>)}</select></label>
    <h3>재료</h3>{draft.ingredients.map((ing,i)=><div className="ingredient-edit" key={ing.id}><input aria-label={"재료 "+(i+1)} placeholder="재료명" value={ing.name} onChange={e=>setDraft({...draft,ingredients:draft.ingredients.map(j=>j.id===ing.id?{...j,name:e.target.value}:j)})}/><input aria-label="양" type="number" min="0" step="any" value={ing.amount} onChange={e=>setDraft({...draft,ingredients:draft.ingredients.map(j=>j.id===ing.id?{...j,amount:Number(e.target.value)}:j)})}/><input aria-label="단위" placeholder="단위" value={ing.unit} onChange={e=>setDraft({...draft,ingredients:draft.ingredients.map(j=>j.id===ing.id?{...j,unit:e.target.value}:j)})}/><button aria-label="재료 삭제" onClick={()=>setDraft({...draft,ingredients:draft.ingredients.filter(j=>j.id!==ing.id)})}><FiX/></button></div>)}<button className="add-outline" onClick={()=>setDraft({...draft,ingredients:[...draft.ingredients,{id:crypto.randomUUID(),name:"",amount:1,unit:"개"}]})}><FiPlus/> 재료 추가</button>
    <h3>만드는 법</h3>{draft.steps.map((step,i)=><div className="step-edit" key={i}><span>{String(i+1).padStart(2,"0")}</span><textarea rows={2} aria-label={"조리 단계 "+(i+1)} value={step} placeholder="조리 과정을 입력하세요." onChange={e=>setDraft({...draft,steps:draft.steps.map((s,n)=>n===i?e.target.value:s)})}/><button aria-label="단계 삭제" onClick={()=>setDraft({...draft,steps:draft.steps.filter((_,n)=>n!==i)})}><FiX/></button></div>)}<button className="add-outline" onClick={()=>setDraft({...draft,steps:[...draft.steps,""]})}><FiPlus/> 단계 추가</button>
    <label className="field">내 메모<textarea rows={5} value={draft.memo} onChange={e=>setDraft({...draft,memo:e.target.value})} placeholder="나만의 조리 팁을 기록하세요."/></label>
    {error&&<div className="error-banner">{error}</div>}
    <button className="black-button save-button" disabled={busy||!draft.title.trim()||draft.servings<1||draft.minutes<1} onClick={()=>void persist({...draft,title:draft.title.trim(),steps:draft.steps.filter(Boolean),ingredients:draft.ingredients.filter(i=>i.name.trim())})}>{busy?"저장 중...":"변경사항 저장"}</button>
   </div>}
  {importOpen&&<div className="modal-backdrop" onMouseDown={e=>{if(e.target===e.currentTarget)setImportOpen(false)}}><div className="modal" role="dialog" aria-modal="true" aria-labelledby="import-title"><div className="modal-header"><h2 id="import-title">레시피 가져오기</h2><button aria-label="닫기" onClick={()=>setImportOpen(false)}><FiX size={21}/></button></div><label className="field">레시피명<input value={importTitle} onChange={e=>setImportTitle(e.target.value)} placeholder="예: 두부조림"/></label><label className="field">레시피 URL<input value={url} onChange={e=>{setUrl(e.target.value);setImportError("");}} placeholder="https://blog.naver.com/..." aria-invalid={!!importError}/></label>{importError&&<p className="modal-error" role="alert">{importError}</p>}<p className="modal-note">URL 원본을 기록하고 다음 화면에서 재료와 조리법을 직접 입력할 수 있습니다. 외부 사이트 내용을 자동으로 복사하지는 않습니다.</p><button className="black-button" onClick={importFromUrl}>등록하기</button><button className="cancel-button" onClick={()=>setImportOpen(false)}>취소</button></div></div>}
 </main>;
}
function MemoEditor({value,busy,save}:{value:string;busy:boolean;save:(v:string)=>void}){const [memo,setMemo]=useState(value);useEffect(()=>setMemo(value),[value]);return <div className="memo-editor"><textarea value={memo} rows={8} onChange={e=>setMemo(e.target.value)} placeholder="나만의 조리 팁을 기록하세요."/><button className="black-button" disabled={busy} onClick={()=>save(memo)}>{busy?"저장 중...":"메모 저장"}</button></div>;}
