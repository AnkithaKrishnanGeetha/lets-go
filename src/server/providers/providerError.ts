import "server-only";

/** An error from an outside provider. `code` is short and never contains content or keys. */
export class ProviderError extends Error {
  constructor(
    readonly code: string,
    message: string,
  ) {
    super(message);
    this.name = "ProviderError";
  }
}
