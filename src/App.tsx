import { useEffect, useState } from "react";
import { loadDoc, saveDoc } from "./storage";

function downloadMarkdown(doc: string) {
  const url = URL.createObjectURL(new Blob([doc], { type: "text/markdown" }));
  const a = document.createElement("a");
  a.href = url;
  a.download = "qdoc.md";
  a.click();
  URL.revokeObjectURL(url);
}

export function App() {
  const [doc, setDoc] = useState(loadDoc);

  useEffect(() => saveDoc(doc), [doc]);

  return (
    <main className="mx-auto flex min-h-dvh max-w-2xl flex-col gap-4 px-6 py-10 font-serif text-gray-900">
      <header className="flex items-center justify-between font-sans">
        <h1 className="text-xl font-bold tracking-tight">qdoc</h1>
        <button
          onClick={() => downloadMarkdown(doc)}
          className="rounded-md bg-gray-900 px-3 py-1.5 text-sm text-white hover:bg-gray-700"
        >
          Download .md
        </button>
      </header>
      <textarea
        aria-label="Document"
        value={doc}
        onChange={(e) => setDoc(e.target.value)}
        className="min-h-[60dvh] w-full flex-1 resize-none bg-transparent text-lg leading-relaxed outline-none"
      />
    </main>
  );
}
