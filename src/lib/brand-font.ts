import { readFile } from "node:fs/promises";
import path from "node:path";

/** Anton (SIL Open Font License, see assets/fonts/OFL.txt), the brand's headline font, for generated
 *  images: the same lettering as the website and the app. */
export async function anton() {
  return readFile(path.join(process.cwd(), "assets/fonts/Anton-Regular.ttf"));
}
