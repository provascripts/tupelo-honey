---
name: tupelo
description: Set the Honey project mode or default, only on request.
triggers: [user]
disable-model-invocation: true
---

# tupelo: set Honey's intensity

Run this only when the user explicitly invokes the command. Both names share
Honey's state. Accept one of `lite`, `full`, `off`, `ultra`, or `default`
followed by one of those modes, ignoring case and extra spaces. No words selects `full`.

Run Node with the absolute path of `tupelo/scripts/tupelo-mode.mjs` next to
these skills (the `tupelo` skill contains the runner). Use the current project's
working directory. Pass only the literal, validated mode words as separate
arguments; if using a shell, quote the runner path and each word for that shell.
Do not run anything for other input: show `usage: /tupelo [lite|full|off|ultra]`
or `/tupelo default <mode>` and leave state unchanged.

Report the command output or failure. For a project change, apply the selected
chat intensity in this conversation. A default change does not replace a
project override. The runner persists the same state as Claude Code and Pi;
without a host hook, a later conversation does not automatically read it.
At every setting, keep the writing profile and checks where the host loads them.
