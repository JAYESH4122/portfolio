import type { Metadata } from "next";
import { ModelViewer } from "@/components/ModelViewer";

/** Review page for the 3D objects. Not linked from the site; removed before launch. */
export const metadata: Metadata = { title: "3D models — review", robots: { index: false, follow: false } };

export default function ModelsPage() {
  return (
    <main id="main" className="work">
      <p className="label">For review — drag to turn</p>
      <h1>3D models</h1>
      <ModelViewer />
    </main>
  );
}
