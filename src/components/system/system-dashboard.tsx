"use client";

import { useState } from "react";
import { cardStyle, photoText } from "@/components/card-style";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { ApiClientError, getSystemStatus } from "@/lib/apiClient";
import type { SystemStatus } from "@/shared/systemApi";
import { SystemFigures } from "./system-figures";

type View =
  | { kind: "idle" }
  | { kind: "loading" }
  | { kind: "error"; message: string }
  | { kind: "shown"; status: SystemStatus };

/**
 * Can this key be sent in a header at all? Only visible ASCII characters (what a generated key
 * contains). Anything else (emoji, spaces, accents) would make the browser refuse the request,
 * which looks like a network error; such a key can never be right, so it is "Wrong key".
 */
export function isSendableKey(key: string): boolean {
  return /^[\x21-\x7E]+$/.test(key);
}

/** The message for a failed "Show": a 404 means the key is wrong (or the dashboard is off). */
export function systemErrorMessage(error: unknown): string {
  if (error instanceof ApiClientError) {
    return error.status === 404 ? "Wrong key" : error.message;
  }
  return "Something went wrong. Please try again.";
}

/**
 * System dashboard screen (REQ-5.2): the owner key form, then the figures. The key stays only in
 * this component's memory: a reload asks for it again. It goes to the API in a header, never the URL.
 */
export function SystemDashboard() {
  const [key, setKey] = useState("");
  const [view, setView] = useState<View>({ kind: "idle" });
  const loading = view.kind === "loading";

  async function onSubmit(event: React.FormEvent) {
    event.preventDefault();
    if (!isSendableKey(key)) {
      setView({ kind: "error", message: "Wrong key" });
      return;
    }
    setView({ kind: "loading" });
    try {
      setView({ kind: "shown", status: await getSystemStatus(key) });
    } catch (error) {
      setView({ kind: "error", message: systemErrorMessage(error) });
    }
  }

  return (
    <main className="flex flex-1 flex-col bg-[#07111f] px-4 py-8">
      <div className="mx-auto flex w-full max-w-3xl flex-col gap-4">
        <h1 className={`text-2xl ${photoText}`}>System</h1>
        <form
          onSubmit={onSubmit}
          className={`${cardStyle} flex flex-col gap-3 p-5 sm:flex-row sm:items-end`}
        >
          <div className="flex flex-1 flex-col gap-1.5">
            <Label htmlFor="owner-key">Owner key</Label>
            <Input
              id="owner-key"
              type="password"
              autoComplete="off"
              value={key}
              onChange={(e) => setKey(e.target.value)}
              disabled={loading}
              className="h-11"
            />
          </div>
          <Button type="submit" disabled={loading} className="h-11 px-6">
            {loading ? "Loading…" : "Show"}
          </Button>
        </form>
        {view.kind === "error" && (
          <p
            role="alert"
            className={`${cardStyle} p-4 text-sm font-semibold text-red-700`}
          >
            {view.message}
          </p>
        )}
        {view.kind === "shown" && <SystemFigures status={view.status} />}
      </div>
    </main>
  );
}
