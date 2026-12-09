import { HELP } from "../vim/help";

export function HelpOverlay({ onClose }: { onClose: () => void }) {
  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Keyboard help"
      className="fixed inset-0 z-30 flex items-center justify-center bg-black/40 p-4"
      onClick={onClose}
    >
      <div
        className="max-h-full w-full max-w-3xl overflow-auto rounded-lg bg-white p-6 font-sans shadow-xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="mb-4 flex items-center justify-between">
          <h2 className="text-xl font-bold">Keyboard</h2>
          <button
            onClick={onClose}
            aria-label="Close help"
            className="rounded px-2 py-1 text-gray-500 hover:bg-gray-100"
          >
            Esc ✕
          </button>
        </div>
        <div className="grid gap-6 md:grid-cols-2">
          {HELP.map((g) => (
            <section key={g.title}>
              <h3 className="mb-1 font-semibold">{g.title}</h3>
              <dl className="grid grid-cols-[auto_1fr] gap-x-4 gap-y-1 text-sm">
                {g.keys.map(([keys, desc]) => (
                  <div key={keys} className="contents">
                    <dt className="font-mono text-gray-900">{keys}</dt>
                    <dd className="text-gray-600">{desc}</dd>
                  </div>
                ))}
              </dl>
            </section>
          ))}
        </div>
      </div>
    </div>
  );
}
