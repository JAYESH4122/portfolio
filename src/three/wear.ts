import { NoColorSpace, RepeatWrapping, TextureLoader } from "three";

/** Fine scratches and dull patches: what keeps the black surfaces from looking like plastic. */
export async function loadWear() {
  const map = await new TextureLoader().loadAsync("/images/wear.webp");
  map.wrapS = map.wrapT = RepeatWrapping;
  map.colorSpace = NoColorSpace;
  map.anisotropy = 8;
  return map;
}
