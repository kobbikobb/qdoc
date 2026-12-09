import { HELP, QUICK_START } from "../vim/help";

export function HelpOverlay({ onClose }: { onClose: () => void }) {
  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Keyboard help"
      className="fixed inset-0 z-30 flex items-end justify-center bg-black/40 p-2 sm:items-center sm:p-4"
      onClick={onClose}
    >
      <div
        className="max-h-[75dvh] w-full max-w-3xl overflow-auto sm:max-h-full rounded-lg bg-white p-6 font-sans shadow-xl"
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
        <section className="mb-6 rounded bg-gray-50 p-3">
          <h3 className="mb-1 font-semibold">Quick start</h3>
          <dl className="grid grid-cols-[auto_1fr] gap-x-4 gap-y-1 text-sm">
            {QUICK_START.map(([keys, desc]) => (
              <div key={keys} className="contents">
                <dt className="font-mono text-gray-900">{keys}</dt>
                <dd className="text-gray-700">{desc}</dd>
              </div>
            ))}
          </dl>
        </section>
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
