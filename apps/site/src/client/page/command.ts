import * as Effect from "effect/Effect";
import * as Schema from "effect/Schema";
import { Command } from "foldkit";

import { Message } from "./message.js";

class ClipboardFailure extends Schema.TaggedError<
  ClipboardFailure,
  { readonly brand: unique symbol }
>()(
  "ClipboardFailure",
  { cause: Schema.Unknown },
) {}

export const CopyInstall = Command.define("CopyInstall", {
  args: { text: Schema.String },
  execute: ({ text }) =>
    Effect.tryPromise({
      try: () => navigator.clipboard.writeText(text),
      catch: (cause) => new ClipboardFailure({ cause }),
    }).pipe(
      Effect.match({
        onFailure: () => Message.FailedCopyInstall(),
        onSuccess: () => Message.SucceededCopyInstall(),
      }),
    ),
  messages: [Message.FailedCopyInstall, Message.SucceededCopyInstall],
});

export const WaitBeforeCopyReset = Command.define("WaitBeforeCopyReset", {
  execute: Effect.sleep("2 seconds").pipe(
    Effect.as(Message.CompletedWaitBeforeCopyReset()),
  ),
  messages: [Message.CompletedWaitBeforeCopyReset],
});
