import type { ReactNode } from "react";

export const inlineInput =
  "w-full rounded bg-transparent px-1 py-0.5 outline-none hover:bg-gray-100 focus:bg-gray-100 focus-visible:ring-2 focus-visible:ring-gray-400";
export const smallButton =
  "rounded px-2 py-1 font-sans text-sm text-gray-500 hover:bg-gray-100 hover:text-gray-900 focus-visible:ring-2 focus-visible:ring-gray-400 outline-none";

export const cursorCls = (on: boolean) => (on ? "ring-2 ring-blue-600 bg-blue-50" : "");
export const rowCls = (on: boolean) => (on ? "bg-blue-50/60" : "");

// Cursor position inside a section: row index within the section and cell within the row.
export type Focus = { index: number; cell: number } | null;

export function Section({
  title,
  children,
  aside,
}: {
  title: string;
  children: ReactNode;
  aside?: ReactNode;
}) {
  return (
    <section className="flex flex-col gap-3">
      <div className="flex items-baseline justify-between border-b border-gray-200 pb-1">
        <h2 className="text-2xl font-bold tracking-tight">{title}</h2>
        {aside}
      </div>
      {children}
    </section>
  );
}

export type Update = (
  fn: (q: import("../quarter").Quarter) => import("../quarter").Quarter,
) => void;
