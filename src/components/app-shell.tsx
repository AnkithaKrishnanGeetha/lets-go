import type { ReactNode } from "react";
import { NoscriptNotice } from "./noscript-notice";
import { SiteFooter } from "./site-footer";
import { SiteHeader } from "./site-header";

// What every page has around its content: the no-JavaScript notice, the header and the footer.
// Kept out of layout.tsx so a test can check it without loading the fonts.
export function AppShell({ children }: { children: ReactNode }) {
  return (
    <>
      <NoscriptNotice />
      <SiteHeader />
      {children}
      <SiteFooter />
    </>
  );
}
