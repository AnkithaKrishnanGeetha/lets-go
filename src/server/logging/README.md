Shared: structured logging for triage and tests. Built rules: `CLAUDE.md` §5.6, §7.7, §7.8.

- `log(level, event, fields)` writes ONE JSON line. Only allow-listed fields get through (request ID, file, function, durations, status, counts, short codes). Never keys, coordinates, place names, free text or trip content. Text values are cut to 64 characters; `errorCode` must be a known code (`google_*`, Node error codes, standard error names).
- `traced(file, functionName, fn)` wraps a function: logs `enter` and `exit` (debug level) and, if it throws, an `error` line naming the file and function. The error is rethrown unchanged. Wrap every provider and engine function.
- `withRequestId(id, fn)` / `newRequestId()`: everything logged inside `fn` carries the same request ID, so one Plan B request can be followed across files.
- `LOG_LEVEL` (`debug` | `info` | `warn` | `error`, default `info`). Use `debug` for triage and the try-it scripts; errors are always logged.
- Find the failing file: look for the `error` line (`file`, `function`, `errorCode`), or the last `enter` without an `exit` for that request ID.
- Vercel keeps these lines in its runtime logs: filter by `requestId`, `event` or `level`.
