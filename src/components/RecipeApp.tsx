"use client";
import { useEffect, useMemo, useRef, useState } from "react";
import { onAuthStateChanged, signOut, type User } from "firebase/auth";
import { FiArrowLeft, FiBookOpen, FiCheck, FiChevronDown, FiClock, FiEdit3, FiHeart, FiLink, FiMoreVertical, FiPlus, FiSearch, FiTrash2, FiX } from "react-icons/fi";
import { PiCookingPot } from "react-icons/pi";

import { blankRecipe, loadRecipes, removeRecipe, saveRecipe, type Recipe } from "@/lib/recipes";
import { collection, doc, onSnapshot, setDoc, getDocs, query, where, writeBatch } from "firebase/firestore";
import { getFirebaseAuth, getFirebaseDb } from "@/lib/firebase";

type Screen = "home" | "detail" | "editor";
type Tab = "ingredients" | "steps" | "memo";
const WORKER = process.env.NEXT_PUBLIC_WORKER_URL || "https://recipe-book-auth.backseung5013.workers.dev";
const categories = ["전체", "반찬", "국·찌개", "밥·면", "메인요리", "간식", "베이킹", "샐러드", "샌드위치·토스트", "소스·양념", "음료", "디저트", "기타"];
const fmt = (value:number) => Number.isInteger(value) ? String(value) : String(Number(value.toFixed(2)));
const cleanRecipeTitle=(value:string)=>value.replace(/[^가-힣ㄱ-ㅎㅏ-ㅣᄀ-ᇿ ]/g,"");
const validRecipeTitle=(value:string)=>/^[가-힣 ]+$/.test(value.trim());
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
 const [customCategories,setCustomCategories]=useState<string[]>([]);
 const [hiddenCategories,setHiddenCategories]=useState<string[]>([]);
 const [importCategory,setImportCategory]=useState("반찬");
 const [addingCategory,setAddingCategory]=useState(false);
 const [manageCategories,setManageCategories]=useState(false);
 const [newCategory,setNewCategory]=useState("");
 const [categoryBusy,setCategoryBusy]=useState(false);
 const [pendingCategory,setPendingCategory]=useState("");
 const [categoryError,setCategoryError]=useState("");
 useEffect(()=>{
  setPendingCategory("");setManageCategories(false);setHiddenCategories([]);setCustomCategories([]);setImportCategory("반찬");setAddingCategory(false);setNewCategory("");setCategoryError("");
  if(!user)return;
  return onSnapshot(collection(getFirebaseDb(),"users",user.uid,"categories"),s=>{setHiddenCategories(s.docs.filter(d=>d.data().hidden===true).map(d=>d.id));setCustomCategories(s.docs.filter(d=>d.data().hidden!==true).map(d=>d.data().name).filter((n):n is string=>typeof n==="string"));},()=>setCategoryError("사용자 카테고리를 불러오지 못했습니다. Firestore 권한을 확인해주세요."));
 },[user?.uid]);
 const categoryOptions=useMemo(()=>Array.from(new Set([...categories.filter(c=>c!=="전체"),...customCategories,...recipes.map(r=>r.category).filter(c=>c&&c!=="전체")])).filter(c=>!hiddenCategories.includes(c)),[customCategories,recipes,hiddenCategories]);
 useEffect(()=>{if(!categoryOptions.includes(importCategory))setImportCategory("기타");},[categoryOptions,importCategory]);
 async function deleteCategory(name:string){
  if(!user||categoryBusy||importBusy||name==="기타"||!categoryOptions.includes(name))return;
  
  setCategoryBusy(true);setCategoryError("");
  try{
   const db=getFirebaseDb();
   const snapshot=await getDocs(query(collection(db,"users",user.uid,"recipes"),where("category","==",name)));
   if(snapshot.size>499)throw Error("레시피가 499개를 초과하여 한 번에 이동할 수 없습니다.");
   const batch=writeBatch(db);
   snapshot.docs.forEach(d=>batch.update(d.ref,{category:"기타"}));
   batch.set(doc(db,"users",user.uid,"categories",name),{name,hidden:true});
   await batch.commit();
   setRecipes(prev=>prev.map(r=>r.category===name?{...r,category:"기타"}:r));
   setHiddenCategories(prev=>Array.from(new Set([...prev,name])));
   setPendingCategory("");
   setCustomCategories(prev=>prev.filter(c=>c!==name));
   setImportCategory(prev=>prev===name?"기타":prev);
   setCategory(prev=>prev===name?"전체":prev);
  }catch(e){const code=typeof e==="object"&&e!==null&&"code" in e?String(e.code):"";console.error("category-delete failed",code,e);setCategoryError(code==="permission-denied"?"삭제 권한이 없습니다. Firebase 규칙에서 hidden 필드의 생성 및 수정 권한을 허용해주세요. (permission-denied)":e instanceof Error&&e.message.includes("499")?e.message:"카테고리를 삭제하지 못했습니다. 다시 시도해주세요."+(code?" ("+code+")":""));}
  finally{setCategoryBusy(false);}
 }
 async function addCategory(){
  if(!user||categoryBusy)return;
  const name=newCategory.normalize("NFC").trim().replace(/\s+/g," ");
  if(!name||name.length>30||/[\/\\\x00-\x1f]/.test(name)||name==="."||name===".."||/^__.*__$/.test(name)||name==="전체"){setCategoryError("카테고리명을 확인해주세요. (1~30자, 슬래시 제외)");return;}
  if(categoryOptions.includes(name)){setCategoryError("이미 존재하는 카테고리입니다.");return;}
  setCategoryBusy(true);setCategoryError("");
  try{await setDoc(doc(getFirebaseDb(),"users",user.uid,"categories",name),{name});setHiddenCategories(prev=>prev.filter(c=>c!==name));setCustomCategories(prev=>Array.from(new Set([...prev,name])));setImportCategory(name);setAddingCategory(false);setNewCategory("");}
  catch{setCategoryError("카테고리를 저장하지 못했습니다. Firestore 권한을 확인해주세요.");}
  finally{setCategoryBusy(false);}
 }
 const [importError,setImportError]=useState("");
 const [imported,setImported]=useState<Recipe|null>(null);

 const [importBusy,setImportBusy]=useState(false);
 const [search,setSearch]=useState("");
 const [category,setCategory]=useState("전체");
 const [favoritesOnly,setFavoritesOnly]=useState(false);
 const [serving,setServing]=useState(2);
 const [busy,setBusy]=useState(false);
 const [menuOpen,setMenuOpen]=useState(false);
 useEffect(()=>{setMenuOpen(false);},[screen,selected]);
 useEffect(()=>{if(!menuOpen)return;const close=(e:KeyboardEvent)=>{if(e.key==="Escape")setMenuOpen(false);};window.addEventListener("keydown",close);return()=>window.removeEventListener("keydown",close);},[menuOpen]);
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
 const current=imported&&screen==="detail"?imported:recipes.find(r=>r.id===selected);
 const visible=useMemo(()=>recipes.filter(r=>(!favoritesOnly||r.favorite)&&(category==="전체"||r.category===category)&&(!search.trim()||[r.title,r.category,...r.ingredients.map(i=>i.name)].join(" ").toLowerCase().includes(search.toLowerCase()))),[recipes,category,search,favoritesOnly]);
 function openDetail(r:Recipe){setSelected(r.id);setServing(r.servings||1);setTab("ingredients");setScreen("detail");}
 function openEditor(r?:Recipe){setDraft(r?structuredClone(r):blankRecipe());setScreen("editor");}
 function back(){setMenuOpen(false);setImported(null);setError("");setScreen("home");setDraft(null);}
 async function persist(r:Recipe){
  if(!user)return;if(!validRecipeTitle(r.title)){setError("레시피명은 한글과 띄어쓰기만 입력해주세요.");return;}setBusy(true);setError("");
  try {const next={...r,updatedAt:Date.now()};await saveRecipe(user.uid,next);setRecipes(prev=>[next,...prev.filter(v=>v.id!==next.id)]);setSelected(next.id);setServing(next.servings);setTab("ingredients");setScreen("detail");setDraft(null);}
  catch{setError("저장하지 못했습니다. 네트워크 및 Firestore 권한을 확인해주세요.");}finally{setBusy(false);}
 }
 async function toggleFavorite(r:Recipe){if(!user)return;const next={...r,favorite:!r.favorite,updatedAt:Date.now()};setBusy(true);try{await saveRecipe(user.uid,next);setRecipes(prev=>prev.map(v=>v.id===next.id?next:v));}catch{setError("즐겨찾기를 저장하지 못했습니다.");}finally{setBusy(false);}}
 async function erase(r:Recipe){if(!user||!window.confirm("이 레시피를 정말 삭제할까요?"))return;setBusy(true);try{await removeRecipe(user.uid,r.id);setRecipes(prev=>prev.filter(v=>v.id!==r.id));back();}catch{setError("삭제하지 못했습니다.");}finally{setBusy(false);}}
 async function importFromUrl(){
 if(!user||importBusy)return;setImportError("");
 if(!validRecipeTitle(importTitle)){setImportError("레시피명은 한글과 띄어쓰기만 입력해주세요.");return;}
 if(!url.trim()){setImportError("레시피 URL을 입력해주세요.");return;}
 let parsed:URL;try{parsed=new URL(url.trim());if(parsed.protocol!=="https:")throw Error();}catch{setImportError("올바른 HTTPS URL을 입력해주세요.");return;}
 setImportBusy(true);
 try{
 const token=await user.getIdToken();
 const res=await fetch(WORKER+"/api/recipe/import",{method:"POST",headers:{"Content-Type":"application/json",Authorization:"Bearer "+token},body:JSON.stringify({url:parsed.toString()}),signal:AbortSignal.timeout(90000)});
 const data=await res.json();
 if(!res.ok)throw Error(data.error||"레시피 분석에 실패했습니다.");
 if(recipes.some(r=>r.sourceUrl===data.sourceUrl))throw Error("이미 등록된 레시피입니다.");
 const next:Recipe={...blankRecipe(),title:importTitle.trim(),sourceUrl:data.sourceUrl,category:importCategory,minutes:data.minutes,servings:data.servings,ingredients:data.ingredients.map((i:Omit<Recipe["ingredients"][number],"id">)=>({...i,id:crypto.randomUUID()})),steps:data.steps,imageCandidates:data.images,imageUrl:""};
 if(!next.title.trim())throw Error("레시피명을 입력해주세요.");
 setImported(next);
 }catch(e){setImportError(e instanceof Error?e.message:"레시피를 가져오지 못했습니다.");}finally{setImportBusy(false);}
 }
 async function reloadPhotos(){
 const target=imported||draft;
 if(!user||!target||importBusy)return;
 setImportBusy(true);setImportError("");setError("");
 try{
 const token=await user.getIdToken();
 const res=await fetch(WORKER+"/api/recipe/import",{method:"POST",headers:{"Content-Type":"application/json",Authorization:"Bearer "+token},body:JSON.stringify({url:target.sourceUrl,imagesOnly:true}),signal:AbortSignal.timeout(30000)});
 const data=await res.json();
 if(!res.ok)throw Error(data.error||"사진 수집 실패");
 if(!Array.isArray(data.images)||!data.images.length)throw Error("원본 게시글에서 사진을 찾지 못했습니다.");
 const next={...target,imageCandidates:data.images as string[]};
 if(imported)setImported(next);else setDraft(next);
 }catch(e){const msg=e instanceof Error?e.message:"사진 수집 실패";setImportError(msg);setError(msg);}finally{setImportBusy(false);}
 }
 function reviewImport(){if(!imported)return;setImportOpen(false);setServing(imported.servings||1);setTab("ingredients");setScreen("detail");}
 async function finishImport(){
 if(!user||!imported||importBusy)return;setImportBusy(true);setImportError("");
 try{await saveRecipe(user.uid,imported);setRecipes(prev=>[imported,...prev.filter(r=>r.id!==imported.id)]);openDetail(imported);setImportOpen(false);setImported(null);setUrl("");setImportTitle("");setError("");}catch{setError("저장하지 못했습니다. 다시 시도해주세요.");setImportError("저장하지 못했습니다. 다시 시도해주세요.");}finally{setImportBusy(false);}
 }
 if(!ready || !authLoaded)return <main className="app-shell splash"><div className="splash-center"><Pot size={62} animate/><strong>레시피북</strong><span>레시피를 불러오는 중</span></div></main>;
 if(!user)return <main className="app-shell login"><div className="login-center"><Pot size={76}/><h1>레시피북</h1><p>좋아하는 요리를 한 곳에.<br/>나만의 레시피를 기록해 보세요.</p></div><div className="login-bottom"><a className="kakao-button" href={WORKER+"/auth/kakao/start"}><svg className="kakao-bubble" width="24" height="24" viewBox="0 0 24 24" aria-hidden="true"><path fill="currentColor" d="M12 3C6.48 3 2 6.48 2 10.77c0 2.76 1.86 5.19 4.66 6.57l-1 3.68c-.08.29.25.51.49.34l4.39-2.91c.48.06.97.09 1.46.09 5.52 0 10-3.48 10-7.77S17.52 3 12 3Z"/></svg><span>카카오로 시작하기</span></a><p>나만의 소중한 레시피를 안전하게 보관하세요.</p>{authError&&<p className="error">{authError}</p>}</div></main>;
 return <main className={"app-shell app "+(screen==="home"?"app-home":"app-inner")}>
  {screen==="home"&&<>
   <header className="home-header"><h1><Pot size={28}/> 레시피북</h1><div className="home-header-actions"><button className="home-logout" onClick={()=>void signOut(getFirebaseAuth())}>로그아웃</button><button className="round-add" aria-label="레시피 등록" onClick={()=>{setImportError("");setImported(null);setPendingCategory("");setManageCategories(false);setAddingCategory(false);setNewCategory("");setImportOpen(true);}}><FiPlus size={24}/></button></div></header>
   <div className="searchbox"><FiSearch size={20}/><input value={search} onChange={e=>setSearch(e.target.value)} placeholder="요리명·재료 검색" aria-label="요리명 또는 재료 검색"/></div>
   <div className="category-bar">{activeCategories.map(c=><button key={c} className={category===c?"chip active":"chip"} onClick={()=>setCategory(c)}>{c}</button>)}</div>
   {error&&<div className="error-banner">{error}</div>}
   {loading?<div className="empty-card"><span className="spinner"/><p>레시피를 불러오는 중...</p></div>:error?<div className="empty-card"><p>레시피 목록을 확인할 수 없습니다.</p></div>:visible.length===0?<div className="empty-card"><Pot size={34}/><h2>{favoritesOnly?"즐겨찾기가 없어요":search?"검색 결과가 없어요":"아직 레시피가 없어요"}</h2><p>{favoritesOnly?"하트 버튼으로 좋아하는 레시피를 저장하세요.":search?"검색어를 다시 확인해 보세요.":"위의 + 버튼을 눌러 레시피를 등록해 주세요."}</p></div>:<div className="recipe-grid">{visible.map(r=><button key={r.id} className="recipe-card" onClick={()=>openDetail(r)}>{r.imageUrl?<img src={r.imageUrl} alt={r.title} referrerPolicy="no-referrer" loading="lazy"/>:<div className="recipe-placeholder"><Pot size={40}/></div>}<div className="card-caption"><strong>{r.title}</strong><span>{r.minutes? r.minutes+"분":"시간 미상"} · {r.category}</span></div></button>)}</div>}
   <nav className="bottom-nav" aria-label="하단 메뉴"><button className={!favoritesOnly?"nav-item active":"nav-item"} onClick={()=>{setFavoritesOnly(false);setCategory("전체");}}><PiCookingPot size={22}/>레시피북</button><button className={favoritesOnly?"nav-item active":"nav-item"} onClick={()=>{setFavoritesOnly(true);setCategory("전체");}}><FiHeart size={22}/>즐겨찾기</button></nav>
  </>}
  {screen==="detail"&&current&&<>
   <div className="detail-toolbar"><button aria-label="뒤로" onClick={back}><FiArrowLeft size={23}/></button><div style={{visibility:imported?"hidden":"visible"}}><button aria-label="즐겨찾기" disabled={busy} onClick={()=>void toggleFavorite(current)}>{current.favorite?<FiHeart size={23} fill="currentColor"/>:<FiHeart size={23}/>}</button><div className="detail-menu-wrap"><button aria-label="레시피 메뉴" aria-expanded={menuOpen} onClick={()=>setMenuOpen(v=>!v)}><FiMoreVertical size={23}/></button>{menuOpen&&!imported&&<><button className="detail-menu-dismiss" aria-label="메뉴 닫기" onClick={()=>setMenuOpen(false)}/><div className="detail-menu"><button onClick={()=>{setMenuOpen(false);openEditor(current);}}><FiEdit3/> 레시피 수정하기</button>{current.sourceUrl&&<a href={current.sourceUrl} target="_blank" rel="noopener noreferrer" onClick={()=>setMenuOpen(false)}><FiLink/> 원본 레시피 보기</a>}<button className="menu-danger" disabled={busy} onClick={()=>{setMenuOpen(false);void erase(current);}}><FiTrash2/> 레시피 삭제하기</button></div></>}</div></div></div>
   <div className="detail-photo">{current.imageUrl?<img src={current.imageUrl} alt={current.title} referrerPolicy="no-referrer"/>:<div className="recipe-placeholder"><Pot size={64}/></div>}</div>
   {current.servings>0?<div className="serving-row"><div className="serving-control"><button aria-label="인분 줄이기" onClick={()=>setServing(s=>Math.max(1,s-1))}>−</button><b>{serving}</b><button aria-label="인분 늘리기" onClick={()=>setServing(s=>Math.min(30,s+1))}>+</button></div><span>인분</span></div>:<div className="serving-row"><span>인분 미기재</span>{imported&&<label>기준 인분 <input type="number" min="1" max="30" value={imported.servings||""} onChange={e=>{const n=Number(e.target.value);if(Number.isInteger(n)&&n>=0&&n<=30){setImported({...imported,servings:n});setServing(n||1);}}}/></label>}</div>}
   <h1 className="detail-title">{current.title}</h1><p className="detail-meta">{current.minutes?current.minutes+"분":"시간 미상"} · {current.category}</p>
   <div className="tab-bar"><button className={tab==="ingredients"?"active":""} onClick={()=>setTab("ingredients")}>재료</button><button className={tab==="steps"?"active":""} onClick={()=>setTab("steps")}>만드는 법</button><button className={tab==="memo"?"active":""} onClick={()=>setTab("memo")}>내 메모</button></div>
   {tab==="ingredients"&&<div className="tab-content">{current.ingredients.filter(i=>i.name.trim()).length?current.ingredients.filter(i=>i.name.trim()).map(i=><div className="ingredient-row" key={i.id}><span>{i.name}</span><strong>{i.amount===null?"":fmt(current.servings>0?i.amount*serving/current.servings:i.amount)} {i.unit|| (i.amount===null?"수량 미상":"")}</strong></div>):<p className="muted">등록된 재료가 없습니다.</p>}</div>}
   {tab==="steps"&&<div className="step-list">{current.steps.filter(Boolean).map((step,i)=><div className="step-card" key={i}><b>{String(i+1).padStart(2,"0")}</b><div><strong>조리 단계</strong><p>{step}</p></div></div>)}</div>}
   {tab==="memo"&&<MemoEditor value={current.memo} busy={busy} save={memo=>{if(imported)setImported({...imported,memo});else void persist({...current,memo});}}/>}
   {imported&&<div className="detail-actions"><button className="black-button" disabled={importBusy} onClick={()=>void finishImport()}><FiCheck/> {importBusy?"저장 중...":"레시피 등록하기"}</button><button className="text-link" onClick={()=>setImportOpen(true)}>대표 사진 다시 선택</button></div>}
   {error&&<div className="error-banner">{error}</div>}
  </>}
  {screen==="editor"&&draft&&<div className="editor"><div className="editor-header"><button aria-label="뒤로" onClick={back}><FiArrowLeft size={23}/></button><h2>{recipes.some(r=>r.id===draft.id)?"레시피 수정":"레시피 등록"}</h2></div>
    <label className="field">레시피명<input value={draft.title} onChange={e=>setDraft({...draft,title:cleanRecipeTitle(e.target.value)})} placeholder="예: 두부조림" maxLength={70}/><small className="muted">한글과 띄어쓰기만 입력 가능합니다.</small></label>
    <h3>블로그 대표 사진 선택</h3><button className="add-outline" disabled={importBusy||!draft.sourceUrl} onClick={()=>void reloadPhotos()}>{importBusy?"사진 가져오는 중...":"블로그 사진 다시 가져오기"}</button>{draft.imageCandidates?.length? <div className="import-photos" style={{display:"grid",gridTemplateColumns:"repeat(3,minmax(0,1fr))",gap:8,maxHeight:420,overflowY:"auto"}}>{draft.imageCandidates.map(photo=><button type="button" key={photo} aria-pressed={draft.imageUrl===photo} onClick={()=>setDraft({...draft,imageUrl:photo})}><img src={photo} style={{width:"100%",aspectRatio:"1 / 1",objectFit:"cover"}} alt="대표 사진 후보" referrerPolicy="no-referrer" loading="lazy" onError={()=>setDraft(prev=>prev?{...prev,imageCandidates:prev.imageCandidates?.filter(p=>p!==photo),imageUrl:prev.imageUrl===photo?"":prev.imageUrl}:prev)}/><span>{draft.imageUrl===photo?"선택됨":"선택"}</span></button>)}</div>:null}<label className="field">대표 사진 URL<input value={draft.imageUrl} onChange={e=>setDraft({...draft,imageUrl:e.target.value})} placeholder="https://... (선택)"/></label>
    {draft.imageUrl&&<div className="editor-image"><img src={draft.imageUrl} alt="대표 사진 미리보기" onError={e=>{e.currentTarget.style.display="none"}}/></div>}
    <label className="field">원본 URL<input value={draft.sourceUrl} onChange={e=>setDraft({...draft,sourceUrl:e.target.value})} placeholder="레시피 원본 URL (선택)"/></label>
    <div className="two-fields"><label className="field">조리 시간(분)<input type="number" min="1" max="999" value={draft.minutes} onChange={e=>setDraft({...draft,minutes:Number(e.target.value)})}/></label><label className="field">기준 인분<input type="number" min="1" max="30" value={draft.servings} onChange={e=>setDraft({...draft,servings:Number(e.target.value)})}/></label></div>
    <label className="field">카테고리<select value={draft.category} onChange={e=>setDraft({...draft,category:e.target.value})}>{categoryOptions.map(c=><option key={c}>{c}</option>)}</select></label>
    <h3>재료</h3>{draft.ingredients.map((ing,i)=><div className="ingredient-edit" key={ing.id}><input aria-label={"재료 "+(i+1)} placeholder="재료명" value={ing.name} onChange={e=>setDraft({...draft,ingredients:draft.ingredients.map(j=>j.id===ing.id?{...j,name:e.target.value}:j)})}/><input aria-label="양" type="number" min="0" step="any" value={ing.amount??""} onChange={e=>setDraft({...draft,ingredients:draft.ingredients.map(j=>j.id===ing.id?{...j,amount:e.target.value===""?null:Number(e.target.value)}:j)})}/><input aria-label="단위" placeholder="단위" value={ing.unit} onChange={e=>setDraft({...draft,ingredients:draft.ingredients.map(j=>j.id===ing.id?{...j,unit:e.target.value}:j)})}/><button aria-label="재료 삭제" onClick={()=>setDraft({...draft,ingredients:draft.ingredients.filter(j=>j.id!==ing.id)})}><FiX/></button></div>)}<button className="add-outline" onClick={()=>setDraft({...draft,ingredients:[...draft.ingredients,{id:crypto.randomUUID(),name:"",amount:1,unit:"개"}]})}><FiPlus/> 재료 추가</button>
    <h3>만드는 법</h3>{draft.steps.map((step,i)=><div className="step-edit" key={i}><span>{String(i+1).padStart(2,"0")}</span><textarea rows={2} aria-label={"조리 단계 "+(i+1)} value={step} placeholder="조리 과정을 입력하세요." onChange={e=>setDraft({...draft,steps:draft.steps.map((s,n)=>n===i?e.target.value:s)})}/><button aria-label="단계 삭제" onClick={()=>setDraft({...draft,steps:draft.steps.filter((_,n)=>n!==i)})}><FiX/></button></div>)}<button className="add-outline" onClick={()=>setDraft({...draft,steps:[...draft.steps,""]})}><FiPlus/> 단계 추가</button>
    <label className="field">내 메모<textarea rows={5} value={draft.memo} onChange={e=>setDraft({...draft,memo:e.target.value})} placeholder="나만의 조리 팁을 기록하세요."/></label>
    {error&&<div className="error-banner">{error}</div>}
    <button className="black-button save-button" disabled={busy||!validRecipeTitle(draft.title)||draft.servings<0||draft.minutes<0} onClick={()=>void persist({...draft,title:draft.title.trim(),steps:draft.steps.filter(Boolean),ingredients:draft.ingredients.filter(i=>i.name.trim())})}>{busy?"저장 중...":"변경사항 저장"}</button>
   </div>}
  {importOpen&&<div className="modal-backdrop"><div className="modal" role="dialog" aria-modal="true" aria-labelledby="import-title"><div className="modal-header"><h2 id="import-title">{imported?"대표 사진 선택":"레시피 가져오기"}</h2><button disabled={importBusy||categoryBusy} aria-label="닫기" onClick={()=>{setImportOpen(false);}}><FiX size={21}/></button></div>
 {imported?<><p className="modal-note">{imported.title} · 재료 {imported.ingredients.length}개 · 조리 단계 {imported.steps.length}개 · 사진 {imported.imageCandidates?.length||0}장</p><button className="add-outline" disabled={importBusy} onClick={()=>void reloadPhotos()}>{importBusy?"사진 가져오는 중...":"블로그 사진 다시 가져오기"}</button><div className="import-photos" style={{display:"grid",gridTemplateColumns:"repeat(3,minmax(0,1fr))",gap:8,maxHeight:420,overflowY:"auto"}}>{imported.imageCandidates?.map((photo,i)=><div key={photo}><button type="button" disabled={importBusy} aria-pressed={imported.imageUrl===photo} onClick={()=>setImported({...imported,imageUrl:photo})}><img src={photo} style={{width:"100%",aspectRatio:"1 / 1",objectFit:"cover"}} alt={"사진 "+(i+1)} referrerPolicy="no-referrer" loading="lazy" onError={()=>setImported(prev=>prev?{...prev,imageCandidates:prev.imageCandidates?.filter(p=>p!==photo),imageUrl:prev.imageUrl===photo?"":prev.imageUrl}:prev)}/><span>{imported.imageUrl===photo?"선택됨":"사진 "+(i+1)}</span></button></div>)}</div>{!imported.imageCandidates?.length&&<p>가져온 사진이 없습니다.</p>}<button className="cancel-button" disabled={importBusy} onClick={()=>setImported({...imported,imageUrl:""})}>사진 선택 안 함</button><button className="black-button" disabled={importBusy} onClick={reviewImport}>{imported.imageUrl?"선택한 사진으로 계속":"사진 없이 계속"}</button></>:<><label className="field">레시피명<input disabled={importBusy} value={importTitle} onChange={e=>setImportTitle(cleanRecipeTitle(e.target.value))} placeholder="예: 두부조림" maxLength={70}/><small className="muted">한글과 띄어쓰기만 입력 가능합니다.</small></label><div className="field"><div className="category-field-header"><label htmlFor="import-category">카테고리</label><button type="button" className="category-add-link" disabled={importBusy||categoryBusy} aria-expanded={manageCategories} onClick={()=>{setManageCategories(v=>!v);setPendingCategory("");setAddingCategory(false);setNewCategory("");}}><FiChevronDown/> 카테고리 관리</button></div><select id="import-category" disabled={importBusy||categoryBusy} value={importCategory} onChange={e=>setImportCategory(e.target.value)}>{categoryOptions.map(c=><option key={c}>{c}</option>)}</select>{manageCategories&&<div className="category-create"><strong>카테고리 목록</strong>{categoryOptions.filter(c=>c!=="기타").length===0&&<small className="muted">삭제 가능한 카테고리가 없습니다.</small>}{categoryOptions.filter(c=>c!=="기타").map(c=><div className="category-manage-row" key={c}><span>{c}</span><button type="button" disabled={categoryBusy||importBusy} aria-label={c+" 삭제"} onClick={()=>{setCategoryError("");setPendingCategory(c);}}><FiTrash2 size={17}/></button></div>)}<small className="muted">기타는 레시피 보존을 위해 삭제할 수 없습니다.</small>{!addingCategory&&<button type="button" className="add-outline" disabled={categoryBusy||importBusy} onClick={()=>setAddingCategory(true)}><FiPlus/> 카테고리 추가</button>}{addingCategory&&<div className="category-create"><label htmlFor="new-category">새 카테고리명</label><input id="new-category" maxLength={30} disabled={categoryBusy} value={newCategory} onChange={e=>setNewCategory(e.target.value)} placeholder="예: 우리집 집밥"/><div className="category-create-actions"><button type="button" className="add-outline" disabled={categoryBusy} onClick={()=>{setAddingCategory(false);setNewCategory("");}}>취소</button><button type="button" className="black-button" disabled={categoryBusy||!newCategory.trim()} onClick={()=>void addCategory()}>{categoryBusy?"저장 중...":"추가하기"}</button></div></div>}</div>}{categoryError&&!pendingCategory&&<small className="modal-error" role="alert">{categoryError}</small>}</div><label className="field">레시피 URL<input disabled={importBusy} value={url} onChange={e=>{setUrl(e.target.value);setImportError("");}} placeholder="https://blog.naver.com/..."/></label><button className="black-button" disabled={importBusy||categoryBusy||addingCategory||!!pendingCategory||!validRecipeTitle(importTitle)} onClick={()=>void importFromUrl()}>{importBusy?"블로그 레시피 분석 중...":"등록하기"}</button></>}{importError&&<p className="modal-error" role="alert">{importError}</p>}<button className="cancel-button" disabled={importBusy||categoryBusy} onClick={()=>{setImportOpen(false);}}>취소</button></div></div>}

 {importOpen&&pendingCategory&&<CategoryDeleteAlert name={pendingCategory} busy={categoryBusy} error={categoryError} cancel={()=>{setPendingCategory("");setCategoryError("");}} confirm={()=>void deleteCategory(pendingCategory)}/>}
 </main>;
}
function MemoEditor({value,busy,save}:{value:string;busy:boolean;save:(v:string)=>void}){const [memo,setMemo]=useState(value);useEffect(()=>setMemo(value),[value]);return <div className="memo-editor"><textarea value={memo} rows={8} onChange={e=>setMemo(e.target.value)} placeholder="나만의 조리 팁을 기록하세요."/><button className="black-button" disabled={busy} onClick={()=>save(memo)}>{busy?"저장 중...":"메모 저장"}</button></div>;}

function CategoryDeleteAlert({name,busy,error,cancel,confirm}:{name:string;busy:boolean;error:string;cancel:()=>void;confirm:()=>void}){
 const ref=useRef<HTMLDialogElement>(null);
 useEffect(()=>{const dialog=ref.current;if(dialog&&!dialog.open)dialog.showModal();return()=>{if(dialog?.open)dialog.close();};},[]);
 return <dialog ref={ref} className="category-delete-alert" aria-labelledby="category-delete-title" aria-describedby="category-delete-description" onCancel={e=>{e.preventDefault();if(!busy)cancel();}}><div className="category-alert-icon"><FiTrash2 size={25}/></div><h2 id="category-delete-title">카테고리를 삭제할까요?</h2><p id="category-delete-description"><strong>{name}</strong> 카테고리를 삭제합니다.<br/>저장된 레시피는 기타로 이동합니다.</p>{error&&<p className="modal-error" role="alert">{error}</p>}<div className="category-alert-actions"><button type="button" autoFocus disabled={busy} onClick={cancel}>취소</button><button type="button" disabled={busy} onClick={confirm}>{busy?"삭제 중...":"삭제하기"}</button></div></dialog>;
}
