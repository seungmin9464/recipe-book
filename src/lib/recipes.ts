import { addDoc, collection, deleteDoc, doc, onSnapshot, orderBy, query, serverTimestamp, updateDoc, type Unsubscribe } from "firebase/firestore";
import { ref, uploadBytes, getDownloadURL } from "firebase/storage";
import { database, storage } from "./firebase";
import type { Recipe, RecipeInput } from "@/types/recipe";
function list(uid: string) { return collection(database(), "users", uid, "recipes"); }
export function subscribeRecipes(uid: string, next: (r: Recipe[]) => void, fail: (message: string) => void): Unsubscribe {
  const q = query(list(uid), orderBy("createdAt", "desc"));
  return onSnapshot(q, snapshot => {
    next(snapshot.docs.map(d => ({ ...d.data(), id: d.id } as Recipe)));
  }, err => fail(err.message));
}
export async function addRecipe(uid: string, input: RecipeInput) {
  return addDoc(list(uid), { ...input, createdAt: serverTimestamp(), updatedAt: serverTimestamp() });
}
export async function editRecipe(uid: string, id: string, input: RecipeInput) {
  return updateDoc(doc(database(), "users", uid, "recipes", id), { ...input, updatedAt: serverTimestamp() });
}
export async function removeRecipe(uid: string, id: string) {
  return deleteDoc(doc(database(), "users", uid, "recipes", id));
}
export async function toggleFavorite(uid: string, recipe: Recipe) {
  return updateDoc(doc(database(), "users", uid, "recipes", recipe.id), { favorite: !recipe.favorite, updatedAt: serverTimestamp() });
}
export async function uploadRecipePhoto(uid: string, photo: File): Promise<string> {
  if (!["image/jpeg", "image/png", "image/webp"].includes(photo.type)) throw new Error("JPG, PNG, WEBP 사진만 업로드할 수 있습니다.");
  if (photo.size > 5 * 1024 * 1024) throw new Error("사진은 최대 5MB까지 업로드할 수 있습니다.");
  const ext = photo.type === "image/png" ? "png" : photo.type === "image/webp" ? "webp" : "jpg";
  const path = ref(storage(), "users/" + uid + "/recipes/" + crypto.randomUUID() + "." + ext);
  await uploadBytes(path, photo, { contentType: photo.type });
  return getDownloadURL(path);
}
