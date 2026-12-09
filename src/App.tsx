import { useEffect, useState, type FormEvent } from "react";
import { addGoal, countGoals, parseDoc, toggleGoal } from "./doc";
import { loadDoc, saveDoc } from "./storage";

function downloadMarkdown(doc: string) {
  const url = URL.createObjectURL(new Blob([doc], { type: "text/markdown" }));
  const a = document.createElement("a");
  a.href = url;
  a.download = "qdoc.md";
  a.click();
  URL.revokeObjectURL(url);
}

const HEADING_STYLES = ["text-3xl", "text-2xl", "text-xl", "text-lg", "text-base", "text-base"];

export function App() {
  const [doc, setDoc] = useState(loadDoc);
  const [editing, setEditing] = useState(false);
  const [newGoal, setNewGoal] = useState("");

  useEffect(() => saveDoc(doc), [doc]);

  const { done, total } = countGoals(doc);
  const button = "rounded-md px-3 py-1.5 text-sm";

  function submitGoal(e: FormEvent) {
    e.preventDefault();
    setDoc(addGoal(doc, newGoal));
    setNewGoal("");
  }

  return (
    <main className="mx-auto flex min-h-dvh max-w-2xl flex-col gap-4 px-6 py-10 font-serif text-gray-900">
      <header className="flex items-center justify-between font-sans">
        <h1 className="text-xl font-bold tracking-tight">qdoc</h1>
        <div className="flex items-center gap-3">
          <span className="text-sm text-gray-500" aria-label="Progress">
            {done}/{total} done
          </span>
          <button
            onClick={() => setEditing(!editing)}
            className={`${button} border border-gray-300 hover:bg-gray-100`}
          >
            {editing ? "Done editing" : "Edit text"}
          </button>
          <button
            onClick={() => downloadMarkdown(doc)}
            className={`${button} bg-gray-900 text-white hover:bg-gray-700`}
          >
            Download .md
          </button>
        </div>
      </header>
      {editing ? (
        <textarea
          aria-label="Document"
          value={doc}
          onChange={(e) => setDoc(e.target.value)}
          className="min-h-[60dvh] w-full flex-1 resize-none bg-transparent text-lg leading-relaxed outline-none"
        />
      ) : (
        <>
          <div className="flex flex-col gap-1 text-lg leading-relaxed">
            {parseDoc(doc).map((block) => {
              switch (block.kind) {
                case "heading":
                  return (
                    <h2
                      key={block.index}
                      className={`mt-4 font-bold ${HEADING_STYLES[block.level - 1]}`}
                    >
                      {block.text}
                    </h2>
                  );
                case "goal":
                  return (
                    <label key={block.index} className="flex cursor-pointer items-center gap-3">
                      <input
                        type="checkbox"
                        checked={block.done}
                        onChange={() => setDoc(toggleGoal(doc, block.index))}
                        className="size-4 accent-gray-900"
                      />
                      <span className={block.done ? "text-gray-400 line-through" : ""}>
                        {block.text}
                      </span>
                    </label>
                  );
                case "text":
                  return <p key={block.index}>{block.text}</p>;
                case "blank":
                  return null;
              }
            })}
          </div>
          <form onSubmit={submitGoal} className="flex gap-2 font-sans">
            <input
              aria-label="New goal"
              placeholder="Add a goal…"
              value={newGoal}
              onChange={(e) => setNewGoal(e.target.value)}
              className="flex-1 border-b border-gray-300 bg-transparent py-1 outline-none focus:border-gray-900"
            />
            <button type="submit" className={`${button} border border-gray-300 hover:bg-gray-100`}>
              Add goal
            </button>
          </form>
        </>
      )}
    </main>
  );
}
