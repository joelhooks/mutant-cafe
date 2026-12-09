import type { Update } from "foldkit";

import { CopyInstall, WaitBeforeCopyReset } from "./command.js";
import { Message } from "./message.js";
import type { PageMessage } from "./message.js";
import { CopyStatus, installSnippet } from "./model.js";
import type { PageModel } from "./model.js";

type Return = Update.Return<PageModel, PageMessage>;

const withCopy = (model: PageModel, copyInstall: typeof CopyStatus.Type): PageModel => ({
  ...model,
  copyInstall,
});

export const update = (model: PageModel, message: PageMessage): Return =>
  Message.match<Return>(message, {
    ClickedCopyInstall: () => {
      const text = installSnippet(model);
      return text === undefined || CopyStatus.guards.Copying(model.copyInstall)
        ? { model }
        : {
            model: withCopy(model, CopyStatus.Copying()),
            commands: [CopyInstall({ text })],
          };
    },
    SucceededCopyInstall: () =>
      CopyStatus.guards.Copying(model.copyInstall)
        ? { model: withCopy(model, CopyStatus.Copied()), commands: [WaitBeforeCopyReset()] }
        : { model },
    FailedCopyInstall: () =>
      CopyStatus.guards.Copying(model.copyInstall)
        ? { model: withCopy(model, CopyStatus.Failed()), commands: [WaitBeforeCopyReset()] }
        : { model },
    CompletedWaitBeforeCopyReset: () => ({ model: withCopy(model, CopyStatus.Idle()) }),
  });
