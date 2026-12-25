import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { NoscriptNotice } from "@/components/noscript-notice";
import { AppShell } from "@/components/app-shell";
import { SiteHeader } from "@/components/site-header";
import { SiteFooter } from "@/components/site-footer";
import Home from "./page";

// Renders the real components, so deleting a link, a step or the noscript text fails a test.
describe("landing page (REQ-1.1)", () => {
  const html = renderToStaticMarkup(<Home />);

  it("shows the headline as the page heading", () => {
    expect(html).toMatch(
      /<h1[^>]*>Plans change\. Your day doesn(&#x27;|')t have to\.<\/h1>/,
    );
  });

  it("shows the umbrella line", () => {
    expect(html).toContain("Your always-on travel companion");
  });

  it("shows the 3 steps in order", () => {
    const items = html.match(/<li /g) ?? [];
    expect(items).toHaveLength(3);
    const first = html.indexOf("Add your trip");
    const second = html.indexOf("Follow your day");
    const third = html.indexOf("Plans change?");
    expect(first).toBeGreaterThan(-1);
    expect(second).toBeGreaterThan(first);
    expect(third).toBeGreaterThan(second);
  });

  it("shows the logo, then the umbrella line, then the headline", () => {
    const logo = html.search(/role="img"[^>]*aria-label="Let(&#x27;|')s Go\?"/);
    const umbrella = html.indexOf("Your always-on travel companion");
    const headline = html.indexOf("<h1");
    expect(logo).toBeGreaterThan(-1);
    expect(umbrella).toBeGreaterThan(logo);
    expect(headline).toBeGreaterThan(umbrella);
  });

  it("builds the logo from two slices of the train photo, both decorative", () => {
    const images = html.match(/<img[^>]*hero-steam-train[^>]*>/g) ?? [];
    expect(images).toHaveLength(2);
    for (const image of images) expect(image).toContain('alt=""');
  });

  it("does not show a separate value statement", () => {
    expect(html).not.toContain("Get a checked Plan B");
  });

  it("numbers the steps 1 to 3 with the shared label", () => {
    expect(html).toMatch(/Step(<!-- --> | )(<!-- -->)?1/);
    expect(html).toMatch(/Step(<!-- --> | )(<!-- -->)?3/);
  });

  it("has one button that opens the Create trip screen", () => {
    expect(html).toMatch(/<a [^>]*href="\/trips\/new"[^>]*>Start a trip<\/a>/);
  });

  it("shows the privacy note right after the button", () => {
    const button = html.indexOf("Start a trip</a>");
    const note = html.indexOf(
      "No account needed. Your trip is deleted at the latest 3 months after it ends.",
    );
    expect(button).toBeGreaterThan(-1);
    expect(note).toBeGreaterThan(button);
  });

  it("has no tab bar", () => {
    expect(html).not.toContain("<nav");
  });
});

describe("header, footer and noscript message", () => {
  it("header shows the brand and links to the landing page", () => {
    const html = renderToStaticMarkup(<SiteHeader />);
    expect(html).toMatch(/<a [^>]*href="\/"[^>]*>/);
    expect(html).toMatch(/aria-label="Let(&#x27;|')s Go\?"/);
    expect(html).toContain("<header");
  });

  it("footer links to the privacy page", () => {
    const html = renderToStaticMarkup(<SiteFooter />);
    expect(html).toMatch(/<a [^>]*href="\/privacy"[^>]*>Privacy<\/a>/);
  });
  it("footer links to the system dashboard (REQ-5.2)", () => {
    const html = renderToStaticMarkup(<SiteFooter />);
    expect(html).toMatch(/<a [^>]*href="\/system"[^>]*>System<\/a>/);
  });

  it("noscript message has the REQ-1.1 wording", () => {
    const html = renderToStaticMarkup(<NoscriptNotice />);
    expect(html).toContain("<noscript>");
    expect(html).toMatch(/Please enable JavaScript to use Let(&#x27;|')s Go\?/);
  });
});

describe("shell around every page", () => {
  const html = renderToStaticMarkup(
    <AppShell>
      <main>page content</main>
    </AppShell>,
  );

  it("has the noscript notice, header, content and footer, in that order", () => {
    const order = ["<noscript>", "<header", "page content", "<footer"].map(
      (part) => html.indexOf(part),
    );
    expect(order.every((position) => position > -1)).toBe(true);
    expect([...order].sort((a, b) => a - b)).toEqual(order);
  });

  it("has the Privacy and System links on any page and no tab bar", () => {
    expect(html).toMatch(/<a [^>]*href="\/privacy"[^>]*>Privacy<\/a>/);
    expect(html).toMatch(/<a [^>]*href="\/system"[^>]*>System<\/a>/);
    expect(html).not.toContain("<nav");
  });
});
