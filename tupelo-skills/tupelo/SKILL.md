---
name: tupelo
description: Set Honey's project intensity or global default through the Tupelo alias.
argument-hint: "[lite|full|off|ultra] or default <mode>"
disable-model-invocation: true
allowed-tools: Bash(node:*)
---

# Tupelo — Honey command alias

`/tupelo <mode>` and `/honey <mode>` share the same state. Modes are `lite`,
`full`, `off`, and the existing Honey-compatible `ultra`. Empty arguments select
`full`. `default <mode>` changes the global fallback; a project override keeps
precedence. Both names keep the antirez writing profile and seven checks active,
including at `off`.

The user typed: $ARGUMENTS

When every word the user typed is made of letters only, run this command once,
with those words in place of `<words>`, each inside its own single quotes, and
nothing else on the line. With no words, run it with nothing in place of
`<words>`. Otherwise run nothing and answer with the usage line
`usage: /tupelo [lite|full|off|ultra] or /tupelo default <mode>`.

```sh
node -e "require('module').runMain(process.argv[1]=process.argv[1].split(String.fromCharCode(92)).join('/'))" "${CLAUDE_PLUGIN_ROOT}/hooks/tupelo-mode.mjs" <words>
```

The words reach Honey's existing state program as arguments, never as shell
text. The program accepts only the forms above, as Pi's `/tupelo` does: for
anything else it prints the usage line, exits 2 and leaves the state as it was.

Use the command output as the result. For a project choice, answer
`Honey mode: <mode>.` and apply that chat intensity. For `default <mode>`, answer
`Honey default: <mode>.` and keep any existing project override. For the usage
line, show it and change nothing. The writing profile continues to govern code,
comments, documentation and reviews.

In Claude Code the qualified names are `/tupelo-honey:tupelo` and
`/tupelo-honey:honey`; short names work when the host resolves them uniquely.
Pi registers both short names natively through `pi-extension.ts`.
