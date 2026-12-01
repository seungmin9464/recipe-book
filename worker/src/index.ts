import { importRecipe } from "./recipe-import";
/**
 * Recipe Book Kakao OAuth -> Firebase custom-token bridge.
 * Deploy to the existing Cloudflare Worker "recipe-book-auth".
 * Security: OAuth state cookie, HTTPS redirects, no untrusted return_url,
 * Firebase service-account private key stays in Worker secrets.
 */
type Env = {
 AI?: {run(model:string,input:Record<string,unknown>):Promise<unknown>};
 KAKAO_REST_API_KEY: string;
 KAKAO_CLIENT_SECRET: string;
 KAKAO_REDIRECT_URI: string;
 APP_ORIGIN: string;
 FIREBASE_PROJECT_ID: string;
 FIREBASE_SERVICE_ACCOUNT_EMAIL: string;
 FIREBASE_PRIVATE_KEY: string;
};
function base64url(data:Uint8Array):string {
 let str="";for(const b of data)str+=String.fromCharCode(b);
 return btoa(str).replace(/\+/g,"-").replace(/\//g,"_").replace(/=+$/,"");
}
const encode=(value:unknown)=>base64url(new TextEncoder().encode(JSON.stringify(value)));
const response=(message:string,status=400)=>new Response(message,{status,headers:{"content-type":"text/plain; charset=utf-8","cache-control":"no-store"}});
function cookie(name:string,value:string,maxAge:number):string{
 return name+"="+encodeURIComponent(value)+"; Path=/auth/kakao; Max-Age="+maxAge+"; Secure; HttpOnly; SameSite=Lax";
}
function readCookie(request:Request,name:string):string|undefined{
 const raw=request.headers.get("cookie")||"";
 const found=raw.split(";").map(s=>s.trim()).find(s=>s.startsWith(name+"="));
 try{return found?decodeURIComponent(found.slice(name.length+1)):undefined;}catch{return undefined;}
}
function appUrl(env:Env):URL{
 const url=new URL(env.APP_ORIGIN);
 if(url.protocol!=="https:")throw Error("APP_ORIGIN requires HTTPS");
 return url;
}
function callbackRedirect(env:Env,params:Record<string,string>):Response{
 const uri=appUrl(env);
 uri.pathname=uri.pathname.replace(/\/$/,"")+"/auth/callback/";
 uri.hash=new URLSearchParams(params).toString();
 return Response.redirect(uri,302);
}
async function mintToken(env:Env,uid:string):Promise<string>{
 const now=Math.floor(Date.now()/1000);
 const head=encode({alg:"RS256",typ:"JWT"});
 const body=encode({
  iss:env.FIREBASE_SERVICE_ACCOUNT_EMAIL,sub:env.FIREBASE_SERVICE_ACCOUNT_EMAIL,
  aud:"https://identitytoolkit.googleapis.com/google.identity.identitytoolkit.v1.IdentityToolkit",
  iat:now,exp:now+3600,uid
 });
 const input=head+"."+body;
 const raw=env.FIREBASE_PRIVATE_KEY.replace(/\\n/g,"\n").replace(/-----BEGIN PRIVATE KEY-----/,"").replace(/-----END PRIVATE KEY-----/,"").replace(/\s/g,"");
 const binary=atob(raw);
 const bytes=Uint8Array.from(binary,c=>c.charCodeAt(0));
 const key=await crypto.subtle.importKey("pkcs8",bytes,{name:"RSASSA-PKCS1-v1_5",hash:"SHA-256"},false,["sign"]);
 const sig=await crypto.subtle.sign("RSASSA-PKCS1-v1_5",key,new TextEncoder().encode(input));
 return input+"."+base64url(new Uint8Array(sig));
}
export default {
 async fetch(request:Request,env:Env):Promise<Response>{
  const url=new URL(request.url);
  if(url.pathname==="/api/recipe/import")return importRecipe(request,env);
  if(url.pathname==="/health")return response("ok",200);
  if(url.pathname==="/auth/kakao/start"){
   if(!env.KAKAO_REST_API_KEY||!env.KAKAO_REDIRECT_URI)return response("Worker secrets are not configured",503);
   const state=base64url(crypto.getRandomValues(new Uint8Array(32)));
   const auth=new URL("https://kauth.kakao.com/oauth/authorize");
   auth.searchParams.set("client_id",env.KAKAO_REST_API_KEY);
   auth.searchParams.set("redirect_uri",env.KAKAO_REDIRECT_URI);
   auth.searchParams.set("response_type","code");
   auth.searchParams.set("state",state);
   return new Response(null,{status:302,headers:{"location":auth.toString(),"set-cookie":cookie("recipe_oauth_state",state,600),"cache-control":"no-store"}});
  }
  if(url.pathname==="/auth/kakao/callback"){
   const state=url.searchParams.get("state");
   const code=url.searchParams.get("code");
   const valid=!!state&&!!code&&state===readCookie(request,"recipe_oauth_state");
   const clear=cookie("recipe_oauth_state","",0);
   if(!valid){
    const result=callbackRedirect(env,{error:"invalid_state"});
    const headers=new Headers(result.headers);headers.set("set-cookie",clear);return new Response(null,{status:302,headers});
   }
   try{
    const params=new URLSearchParams({
     grant_type:"authorization_code",client_id:env.KAKAO_REST_API_KEY,
     redirect_uri:env.KAKAO_REDIRECT_URI,code:code!
    });
    if(env.KAKAO_CLIENT_SECRET)params.set("client_secret",env.KAKAO_CLIENT_SECRET);
    const issued=await fetch("https://kauth.kakao.com/oauth/token",{method:"POST",headers:{"content-type":"application/x-www-form-urlencoded"},body:params});
    if(!issued.ok)throw Error("Kakao token exchange failed");
    const token=await issued.json() as {access_token?:string};
    if(!token.access_token)throw Error("Missing Kakao token");
    const profile=await fetch("https://kapi.kakao.com/v2/user/me",{headers:{authorization:"Bearer "+token.access_token}});
    if(!profile.ok)throw Error("Kakao profile request failed");
    const user=await profile.json() as {id?:number|string};
    if(!user.id)throw Error("Missing Kakao user id");
    const firebaseToken=await mintToken(env,"kakao:"+String(user.id));
    const result=callbackRedirect(env,{token:firebaseToken});
    const headers=new Headers(result.headers);headers.set("set-cookie",clear);headers.set("referrer-policy","no-referrer");
    return new Response(null,{status:302,headers});
   }catch{
    const result=callbackRedirect(env,{error:"login_failed"});
    const headers=new Headers(result.headers);headers.set("set-cookie",clear);
    return new Response(null,{status:302,headers});
   }
  }
  return response("Not found",404);
 }
};
