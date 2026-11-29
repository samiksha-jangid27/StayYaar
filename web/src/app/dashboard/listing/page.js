import { Suspense } from "react";
import Editor from "./editor";
export const metadata = { title: "Manage your stay" };
export default function Page() {
  return (
    <Suspense
      fallback={
        <main id="main" className="container">
          <p>Opening the studio…</p>
        </main>
      }
    >
      <Editor />
    </Suspense>
  );
}
