import type { ReactNode, TextareaHTMLAttributes } from "react";
import { TAB_LABEL, type Tab } from "../vim/cursor";

export const inlineInput =
  "w-full rounded bg-transparent placeholder:text-gray-500 px-1 py-0.5 outline-none hover:bg-gray-100 focus:bg-gray-100 focus-visible:ring-2 focus-visible:ring-gray-400";
export const smallButton =
  "rounded px-2 py-1 font-sans text-sm text-gray-600 hover:bg-gray-100 hover:text-gray-900 coarse:min-h-11 coarse:min-w-11 focus-visible:ring-2 focus-visible:ring-gray-400 outline-none";

export const cursorCls = (on: boolean) => (on ? "ring-2 ring-blue-600 bg-blue-50" : "");
export const rowCls = (on: boolean) => (on ? "bg-blue-50/60" : "");

// Cursor position inside a section: row index within the section and cell within the row.
export type Focus = { index: number; cell: number } | null;

export function Section({
  section,
  children,
  aside,
}: {
  section: Tab;
  children: ReactNode;
  aside?: ReactNode;
}) {
  return (
    <section className="flex flex-col gap-3">
      <div className="flex items-baseline justify-between border-b border-gray-200 pb-1">
        <h2
          id={`section-${section}`}
          tabIndex={-1}
          className="scroll-mt-4 text-2xl font-bold tracking-tight"
        >
          {TAB_LABEL[section]}
        </h2>
        {aside}
      </div>
      {children}
    </section>
  );
}

export type Update = (
  fn: (q: import("../quarter").Quarter) => import("../quarter").Quarter,
) => void;

// A single-line field that wraps long text instead of scrolling; Enter never inserts a newline.
export function WrapInput({
  className = "",
  ...props
}: TextareaHTMLAttributes<HTMLTextAreaElement>) {
  return (
    <textarea
      rows={1}
      {...props}
      onKeyDown={(e) => {
        if (e.key === "Enter") e.preventDefault();
        props.onKeyDown?.(e);
      }}
      className={`${inlineInput} resize-none [field-sizing:content] ${className}`}
    />
  );
}
