import { defineMessageUnion } from "foldkit/message";

export const Message = defineMessageUnion({
  ClickedCopyInstall: {},
  SucceededCopyInstall: {},
  FailedCopyInstall: {},
  CompletedWaitBeforeCopyReset: {},
});

export type PageMessage = typeof Message.Type;
