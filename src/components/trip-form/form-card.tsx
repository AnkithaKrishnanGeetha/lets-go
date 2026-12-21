import type { ReactNode } from "react";

/** One frosted card of the Create trip form: light glass over the photo, dark text. */
export function FormCard({
  title,
  children,
}: {
  title?: string;
  children: ReactNode;
}) {
  return (
    <section className="flex flex-col gap-4 rounded-3xl border border-white/50 bg-white/60 p-5 text-neutral-900 shadow-sm backdrop-blur-md">
      {title ? <h2 className="text-base font-semibold">{title}</h2> : null}
      {children}
    </section>
  );
}

/** Classes shared by the text, date, time and select boxes of the form (pill, at least 44 px high). */
export const pillControl =
  "min-h-11 w-full rounded-full border border-white/60 bg-white/70 px-4 text-base text-neutral-900 placeholder:text-neutral-500 disabled:opacity-60";
