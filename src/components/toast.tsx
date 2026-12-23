/**
 * The toast (REQ-2.6): text only, no button. It sits above the phone tab bar and is announced to
 * screen readers (role="status"). The region is always in the page so the announcement works.
 */
export function Toast({ message }: { message: string | null }) {
  return (
    <div
      role="status"
      aria-live="polite"
      className="pointer-events-none fixed inset-x-0 bottom-36 z-[60] flex justify-center px-5 md:bottom-20"
    >
      {message ? (
        <p
          data-toast
          className="max-w-md rounded-2xl bg-[#0a1a30] px-5 py-3 text-center text-sm font-semibold text-white shadow-xl ring-1 ring-white/30"
        >
          {message}
        </p>
      ) : null}
    </div>
  );
}
