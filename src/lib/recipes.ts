import { collection, deleteDoc, doc, getDocs, orderBy, query, setDoc } from "firebase/firestore";
import { getFirebaseDb } from "./firebase";
export type Ingredient = { id: string; name: string; amount: number | null; unit: string };
export type Recipe = { id: string; title: string; category: string; minutes: number; servings: number; imageUrl: string; imageCandidates?: string[]; sourceUrl: string; memo: string; ingredients: Ingredient[]; steps: string[]; favorite: boolean; createdAt: number; updatedAt: number };
const path = (uid: string) => collection(getFirebaseDb(),"users",uid,"recipes");
export async function loadRecipes(uid: string): Promise<Recipe[]> {
 const s = await getDocs(query(path(uid),orderBy("updatedAt","desc")));
 return s.docs.map(d => ({...d.data(),id:d.id} as Recipe));
}
export async function saveRecipe(uid:string,recipe:Recipe):Promise<void>{
 await setDoc(doc(path(uid),recipe.id),recipe);
}
export async function removeRecipe(uid:string,id:string):Promise<void>{
 await deleteDoc(doc(path(uid),id));
}
export function blankRecipe():Recipe { const now=Date.now();return {id:crypto.randomUUID(),title:"",category:"반찬",minutes:20,servings:2,imageUrl:"",sourceUrl:"",memo:"",ingredients:[{id:crypto.randomUUID(),name:"",amount:1,unit:"개"}],steps:[""],favorite:false,createdAt:now,updatedAt:now}; }
