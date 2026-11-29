/* We exercise the layer's paths and actual hook commands because a manifest
 * can be valid JSON while its installation remains broken. Honey owns the
 * rest of the tree; these tests also run in a git-free release archive. */
import assert from "node:assert/strict";
import {readFileSync, readdirSync, existsSync, statSync, mkdtempSync, rmSync} from "node:fs";
import {dirname, resolve, relative, sep} from "node:path";
import {fileURLToPath} from "node:url";
import {spawnSync} from "node:child_process";
import test from "node:test";

const ROOT = fileURLToPath(new URL("../", import.meta.url));
const read = path => readFileSync(resolve(ROOT, path), "utf8");
const json = path => JSON.parse(read(path));
const PRECEDENCE = [
    "These rules take precedence over Honey's levers.",
    "Honey's brevity governs chat; comments and documentation keep the full voice of rule 6 at every intensity.",
    "In every review, Honey's included, a redundant comment repeats its own line of code or holds commented-out code; Guide comments stay."
];
function files(path) {
    if (!statSync(path).isDirectory()) return [path];
    return readdirSync(path, {withFileTypes: true}).flatMap(entry => files(resolve(path, entry.name)));
}
// Because Honey has its own docs and tests, we enumerate only the layer's positions.
function layerFiles() {
    const roots = [
        ".gitattributes", "CLAUDE.md", "CONTRIBUTING.md", "pi-extension.ts",
        ".claude-plugin/icon.png", "assets/logo.jpg", "bin/tupelo-honey",
        "agents/hive-craft-scout.md", "agents/hive-craft-reviewer.md",
        "hooks/tupelo-hooks.json", "hooks/tupelo.mjs", "hooks/lexer.mjs", "hooks/profile.txt", "hooks/tupelo-mode.mjs",
        "docs/SPEC.md", "docs/provenance.md", "docs/writing-reference.md", "tupelo-skills",
        "scripts/build-tupelo-commands.mjs"
    ];
    const tests = readdirSync(resolve(ROOT, "tests")).filter(name => name.endsWith(".test.mjs"))
        .map(name => "tests/" + name);
    return [...roots, ...tests].flatMap(path => files(resolve(ROOT, path)));
}
const forbidden = text => (text.toLowerCase().match(/[a-z]+(?:'[a-z]+)?/g) || [])
    .filter(word => ["not", "never", "no", "don't", "avoid", "without"].includes(word));

// Why 844 words: over 138 measured sessions the thinking before the first
// write followed the text the model wrote, not the length of the
// instructions, and the model copies the profile's own prose into its
// comments. The profile keeps only sentences measured changing the modules
// it produces; a longer profile with an extra test rule made 14 of 15 tests
// fail on a correct module. The cap guards against unmeasured growth.
test("the affirmative profile has eleven rules, precedence and at most 844 words", () => {
    const profile = read("hooks/profile.txt"), normalized = profile.replace(/\s+/g, " ").trim();
    assert.ok(profile.trim().split(/\s+/).length <= 844);
    assert.equal((profile.match(/^\d+\. /gm) || []).length, 11);
    assert.deepEqual(forbidden(profile), []);
    for (const sentence of PRECEDENCE) assert.ok(normalized.includes(sentence), sentence);
    assert.ok(profile.trimEnd().length < 10000);
});
// Why these phrases: measured sessions put comment words in file headers
// and numbered step titles instead of inside bodies, wrote flat helper
// chains instead of one cohesive work function, and filled half of a
// session's tool calls with test rounds. Each phrase carries one fix.
test("the profile keeps the fixes for header size, work function and test rounds", () => {
    const normalized = read("hooks/profile.txt").replace(/\s+/g, " ");
    for (const phrase of ['"Left out on purpose" in three lines at most. Other files point to it.',
        "keeps the loop and cases together, as raxGenericInsert does",
        'Repeat the noun instead of "its"; give a purpose with "to".',
        "In the same turn as the module, write a short program comparing results with a simple reference; build and run it in one command, fix what fails at most twice"])
        assert.ok(normalized.includes(phrase), phrase);
    assert.doesNotMatch(normalized, /\/\* 2: \.\.\. \*\//);
});
// Why these phrases: the measured gap with antirez is in shape, not amount.
// Inside bodies antirez writes 44% labels of five words or fewer and 2.4
// comments per function, where the model wrote 1% and 0.8; every antirez
// program has 7-18% of functions past 40 lines, the model 1%. The facts, the
// Bad/Good pairs and the pre-write check carry that shape, and the skills
// load on demand: loading them first changed nothing measurable. Word rules
// ("every", "slows") stay out: with them the voice got worse.
test("the profile keeps its shape: measured facts, Bad/Good pairs and the pre-write check", () => {
    const normalized = read("hooks/profile.txt").replace(/\s+/g, " ");
    for (const phrase of ["Four facts, measured on eight of antirez's programs, shape rules 5 and 6 and the layout:",
        "In every program 7 to 18 percent of the functions pass 40 lines",
        "half the comments are labels of five words or fewer, one above every step",
        "Bad: add() calls find_slot(), grow_once() and link_node(), one caller each.",
        "Good: /* Make space in the original node. */ ... /* Fix parent link. */ ... /* Go up to parent. */",
        "Before writing a source file, check four things:"])
        assert.ok(normalized.includes(phrase), phrase);
    assert.doesNotMatch(normalized, /Load the craft-design/);
    assert.doesNotMatch(normalized, /"every" for "each"|"slows" for "would slow"/);
});
// Why these phrases: without the layout fact the model put a function's
// brace on its own line and split one-statement guards over two lines
// (antirez: 0.7 lone braces and 0.6 split guards per 100 lines). Relaid as
// antirez lays out C, the same modules fell from 1691 to 1509 lines and
// still passed the hidden tests. With the fact, 15 of 16 measured modules
// kept split guards under one per 100 lines, as antirez does, against none
// without it, and 8 of 16 had no lone brace against 1 of 16.
// With the sds sentence 7 of 8 key-value log modules kept one block per
// element, as the correct reference does, against 4 of 8 without it, and
// held 15% fewer bytes. ENOENT comes from a measured defect: a module read
// a failed fopen as an empty log and failed the hidden open-under-faults
// test; with the sentence 8 of 8 modules checked ENOENT, without it 5.
test("the profile keeps the layout, sds's one allocation and djb's ENOENT check", () => {
    const normalized = read("hooks/profile.txt").replace(/\s+/g, " ");
    for (const phrase of ["The brace that opens a function sits on the signature line, and a guard of one statement takes one line, `if (sh == NULL) return NULL;`",
        "A size fixed at creation takes one allocation for the header and the data, as sds does.",
        "Only ENOENT from fopen means the file is absent; any other failure to open or read is an error, as djb warns."])
        assert.ok(normalized.includes(phrase), phrase);
});
// Why these phrases: in 48 measured sessions, 31 of the 33 tests that failed
// on correct modules called a function with a NULL the task text leaves
// open; one more counted blocks after a failed put and one used a constant
// the task's header lacks. Rule 9 leaves an undefined argument to an assert
// at most, and rule 11 keeps tests on what the text defines. With both
// sentences, tests passing such a NULL fell from 8 of 12 to 1 of 12. Neither
// sentence names an author: they come from measured data, not from a
// source. Longer test rules killed no more mutants, so they stay out, as do
// the Cachegrind percentage, "privileged code small" and "craft-verify has
// a C harness".
test("the profile keeps tests and defence on the contract", () => {
    const normalized = read("hooks/profile.txt").replace(/\s+/g, " ");
    for (const phrase of ["one the contract leaves open, such as NULL where the text admits none, is the caller's bug and gets at most an assert.",
        "The program passes only arguments the text defines and uses only names the task's header declares; it counts blocks or calls only where the task promises a count."])
        assert.ok(normalized.includes(phrase), phrase);
    assert.doesNotMatch(normalized, /craft-verify has a C harness|Cachegrind|privileged code/);
});
test("the layer ships no header cards", () => {
    assert.equal(existsSync(resolve(ROOT, "hooks/cards")), false);
    assert.doesNotMatch(read("hooks/tupelo.mjs"), /cards/);
    assert.doesNotMatch(read("hooks/lexer.mjs"), /card:/);
});
test("every relative Markdown link in the layer resolves inside the package", () => {
    const broken = [];
    const documents = [...layerFiles(), resolve(ROOT, "README.md"), resolve(ROOT, "CHANGELOG.md")];
    for (const path of documents.filter(path => path.endsWith(".md"))) {
        const source = readFileSync(path, "utf8").replace(/^\s*(`{3,}|~{3,})[^\n]*\n[\s\S]*?^\s*\1\s*$/gm, "").replace(/`+[^`\n]*`+/g, "");
        const links = [...source.matchAll(/!?\[[^\]\n]*\]\((<?[^)\s]+>?)(?:\s+"[^"]*")?\)/g)]
            .map(match => match[1].replace(/^<|>$/g, ""));
        for (const link of links) {
            if (/^(?:[a-z]+:|#)/i.test(link)) continue;
            const destination = resolve(dirname(path), decodeURIComponent(link.split(/[?#]/)[0]));
            if (relative(ROOT, destination).startsWith(`..${sep}`) || !existsSync(destination)) broken.push(`${relative(ROOT, path)} -> ${link}`);
        }
    }
    assert.deepEqual(broken, [], broken.join("\n"));
});
test("the manifests declare only existing layer paths and a single Pi key", () => {
    const metadata = json("package.json"), plugin = json(".claude-plugin/plugin.json");
    const marketplace = json(".claude-plugin/marketplace.json");
    assert.deepEqual(Object.keys(plugin).sort(), ["name", "version", "description", "author", "homepage", "repository", "license", "keywords", "hooks", "skills"].sort());
    assert.equal(plugin.name, "tupelo-honey");
    assert.equal(plugin.homepage, "https://github.com/provascripts/tupelo-honey");
    assert.equal(plugin.repository, marketplace.plugins[0].repository);
    assert.equal(plugin.version, marketplace.metadata.version);
    assert.equal(plugin.version, marketplace.plugins[0].version);
    assert.equal((read("package.json").match(/"pi"\s*:/g) || []).length, 1);
    assert.equal(Object.hasOwn(metadata, "type"), false);
    assert.equal(Object.hasOwn(metadata, "peerDependencies"), false);
    assert.deepEqual(metadata.pi, {
        extensions: ["./pi-extension.ts"],
        skills: ["./tupelo-skills/craft-design", "./tupelo-skills/craft-code", "./tupelo-skills/craft-review", "./tupelo-skills/craft-verify"],
        prompts: ["./agents/hive-craft-scout.md", "./agents/hive-craft-reviewer.md"]
    });
    for (const path of [plugin.hooks, plugin.skills, marketplace.plugins[0].source,
        ...metadata.pi.extensions, ...metadata.pi.skills, ...metadata.pi.prompts,
        ".claude-plugin/icon.png", "assets/logo.jpg", "hooks/tupelo-hooks.json"]) {
        assert.ok(existsSync(resolve(ROOT, path)), path);
    }
});
test("every configured layer hook executes and returns the specified response", context => {
    const shell = spawnSync("sh", ["-c", "exit 0"], {encoding: "utf8"});
    if (shell.error?.code === "ENOENT") return context.skip("sh is absent from PATH");
    assert.ifError(shell.error);
    assert.equal(shell.status, 0, shell.stderr);
    const profile = read("hooks/profile.txt").trimEnd(), source = read("hooks/tupelo-hooks.json");
    const hooks = JSON.parse(source).hooks;
    const expectedCommand = `node -e "require('module').runMain(process.argv[1]=process.argv[1].split(String.fromCharCode(92)).join('/'))" "${"${CLAUDE_PLUGIN_ROOT}"}/hooks/tupelo.mjs"`;
    assert.deepEqual(Object.keys(hooks), ["SessionStart", "SubagentStart", "PostToolUse"]);
    for (const [name, registrations] of Object.entries(hooks)) {
        assert.equal((source.match(new RegExp('"' + name + '"', "g")) || []).length, 1);
        for (const registration of registrations) {
            if (name === "PostToolUse") assert.equal(registration.matcher, "Edit|Write|MultiEdit");
            for (const hook of registration.hooks) {
                assert.equal(hook.command, expectedCommand);
                const event = {hook_event_name: name};
                if (name === "PostToolUse") Object.assign(event, {tool_name: "Write", tool_input: {file_path: "probe.c", content: "int probe; // TODO check"}});
                const command = hook.command.replaceAll("${CLAUDE_PLUGIN_ROOT}", ROOT.replaceAll("\\", "/"));
                const result = spawnSync("sh", ["-c", command], {input: JSON.stringify(event), encoding: "utf8", env: {...process.env, CLAUDE_PLUGIN_DATA: ""}});
                assert.ifError(result.error);
                assert.equal(result.status, 0, result.stderr);
                assert.equal(result.stderr, "");
                const reply = JSON.parse(result.stdout);
                assert.equal(reply.hookSpecificOutput.hookEventName, name);
                if (name === "PostToolUse") assert.match(reply.hookSpecificOutput.additionalContext, /probe\.c: \[TODO\]/);
                else assert.equal(reply.hookSpecificOutput.additionalContext, profile);
                assert.equal(reply.systemMessage, name === "SessionStart" ? "tupelo-honey: profile and checks active" : undefined);
            }
        }
    }
});
// A skill is copied alone into bundles and workspaces: a relative link that
// leaves its folder breaks there or names the host project's own file.
test("skills link only inside themselves and point excerpts to NOTICE", () => {
    for (const name of readdirSync(resolve(ROOT, "tupelo-skills"))) {
        const home = resolve(ROOT, "tupelo-skills", name);
        for (const file of files(home).filter(path => path.endsWith(".md"))) {
            const text = readFileSync(file, "utf8");
            assert.doesNotMatch(text, /see LICENSE/, file);
            // Diagrams in code can look like links; only prose links count.
            const prose = text.replace(/```[\s\S]*?```/g, "").replace(/`[^`\n]*`/g, "");
            for (const [, target] of prose.matchAll(/\]\(([^)#\s]+)[^)]*\)/g)) {
                if (/^[a-z]+:/.test(target)) continue;
                const linked = resolve(dirname(file), target);
                assert.ok(linked.startsWith(home + sep) && existsSync(linked), `${relative(ROOT, file)} -> ${target}`);
            }
        }
    }
});

test("the shipped skill and header additions remain present", () => {
    const design = read("tupelo-skills/craft-design/SKILL.md");
    assert.match(design, /Settle the scope/);
    assert.match(design, /branches or functions/);
    assert.match(design, /five parts/);
    assert.match(read("tupelo-skills/craft-code/SKILL.md"), /Defend like antirez/);
    // The voice models are verbatim antirez comments from revisions that
    // predate commits co-authored by a model; provenance names each source.
    const code = read("tupelo-skills/craft-code/SKILL.md");
    const section = code.split("## Voice, from the source")[1].split("## Defend like antirez")[0];
    const voice = section.split("```c")[1].split("```")[0];
    assert.equal((voice.match(/^\/\*/gm) || []).length, 8);
    // The second block holds the inner-comment models, indented as they sit
    // inside function bodies in rax, sds and kilo.
    const inner = section.split("```c")[2].split("```")[0];
    assert.equal((inner.match(/^ +\/\*/gm) || []).length, 8);
    assert.equal((inner.match(/^\/\*/gm) || []).length, 0);
    const provenance = read("docs/provenance.md");
    for (const source of ["rax.c:78–80", "846–847,855–899,1076–1077,1172–1173,1200–1201",
        "sds.c:93–94,99–100,189–192,198–203,230,540–541", "kilo.c:186–196,536–537,737–738,836–837",
        "linenoise.c:189–192,261–263", "dump1090.c:394–399,686–688", "chatlib.c:132–143",
        "e26268de5e56bfaad773786471844578fe9f7f4b", "0c3bb23eb447d4ae47c7013346fa6fa97482bb1d"])
        assert.ok(provenance.includes(source), source);
    // NOTICE carries the original notices, so they travel with every bundle
    // that copies the excerpts or Pi's path resolution.
    const notice = read("NOTICE");
    for (const header of ["rax.c               Copyright", "kilo/kilo.c", "linenoise/linenoise.c",
        "dump1090/dump1090.c", "smallchat/smallchat-server.c", "Copyright (c) 2026 Earendil Inc."])
        assert.ok(notice.includes(header), header);
    assert.match(code, /chatMalloc/);
    const moves = read("tupelo-skills/craft-design/references/moves.md");
    assert.equal((moves.match(/^## \d+\./gm) || []).length, 6);
    for (const match of moves.matchAll(/```c\n([\s\S]*?)\n```/g)) assert.ok(match[1].split("\n").length <= 25);
    for (const language of ["c", "cpp", "rust", "zig", "python", "typescript", "java", "go"]) {
        const header = read(`tupelo-skills/craft-design/references/header-${language}.md`);
        assert.match(header, /[Aa]ssum/);
        assert.match(header, /Left out on purpose/);
    }
});
test("removed layer components stay outside Honey's own tree", () => {
    for (const path of ["tupelo-skills/craft-standard", "docs/upstream", "docs/evidence",
        "hooks/levers.txt", "skills/tupelo", "docs/HONEY-LICENSE", "tests/index.js"]) assert.equal(existsSync(resolve(ROOT, path)), false, path);
});
// Why no !`...` line: Claude Code puts $ARGUMENTS into such a line as text,
// so the shell would read the user's words as code, and Honey's state
// program saves "full" for a mode it does not know, so "/tupelo of" switched
// brevity on. The words now go to tupelo-mode.mjs as quoted arguments, and
// it rejects what Pi rejects with the state unchanged.
test("Claude's Tupelo alias passes the words as arguments and rejects what Pi rejects", context => {
    const alias = read("tupelo-skills/tupelo/SKILL.md");
    assert.match(alias, /^name: tupelo$/m);
    assert.match(alias, /^disable-model-invocation: true$/m);
    assert.match(alias, /default <mode>/);
    assert.doesNotMatch(alias, /^!`/m);
    assert.match(read("skills/honey/SKILL.md"), /default <mode>/);
    assert.equal(json("package.json").pi.skills.some(path => path.endsWith("/tupelo")), false);
    const command = alias.match(/^node .+ <words>$/m)?.[0];
    assert.ok(command, "the alias shows one command line ending in <words>");
    assert.match(command, /"\$\{CLAUDE_PLUGIN_ROOT\}\/hooks\/tupelo-mode\.mjs" <words>$/);

    const shell = spawnSync("sh", ["-c", "exit 0"], {encoding: "utf8"});
    if (shell.error?.code === "ENOENT") return context.skip("sh is absent from PATH");
    assert.ifError(shell.error);
    const directory = mkdtempSync(resolve(ROOT, "tests/.commands-"));
    const env = {...process.env, CLAUDE_CONFIG_DIR: directory, CLAUDE_PROJECT_DIR: directory};
    // Claude Code writes the plugin root into the skill text, as we do here.
    const line = words => command.replace("${CLAUDE_PLUGIN_ROOT}", ROOT.replace(/[\\/]$/, ""))
        .replace("<words>", words.map(word => "'" + word + "'").join(" "));
    const state = () => readdirSync(directory, {recursive: true}).sort()
        .map(name => resolve(directory, name)).filter(path => statSync(path).isFile())
        .map(path => path + "=" + readFileSync(path, "utf8"));
    try {
        for (const words of [["lite"], ["full"], ["off"], ["ultra"], ["default", "lite"], ["DEFAULT", "Full"], []]) {
            const result = spawnSync("sh", ["-c", line(words)], {env, encoding: "utf8"});
            assert.ifError(result.error);
            assert.equal(result.status, 0, result.stderr);
            assert.equal(result.stderr, "");
            assert.equal(result.stdout.trim(), words.length ? words.join(" ").toLowerCase() : "full");
        }
        // A typo, a missing or extra word, and shell text, which stays one argument.
        for (const words of [["of"], ["foo"], ["default"], ["lite", "extra"], ["default", "of"],
            ["full; echo INJECTED"], ["$(echo full)"]]) {
            const before = state();
            const result = spawnSync("sh", ["-c", line(words)], {env, encoding: "utf8"});
            assert.ifError(result.error);
            assert.equal(result.status, 2, words.join(" "));
            assert.match(result.stderr, /^usage:/);
            assert.equal(result.stdout, "");
            assert.deepEqual(state(), before);
        }
    } finally { rmSync(directory, {recursive: true, force: true}); }
});
test("the two agents retain complete affirmative handoff contracts", () => {
    const body = source => source.split(/^---\s*$/m)[2].trim();
    for (const name of ["hive-craft-scout", "hive-craft-reviewer"]) {
        const source = read("agents/" + name + ".md");
        for (const field of ["name", "description", "tools", "model"]) assert.match(source, new RegExp("^" + field + ":", "m"));
        assert.deepEqual(forbidden(body(source)), []);
        const sample = body(source).match(/^```\n(.+)\n```$/m);
        assert.ok(sample, name + " must include its complete JSON handoff");
        const payload = JSON.parse(sample[1]);
        for (const table of name.endsWith("scout") ? [payload.mods, payload.syms, payload.gaps] : [payload]) {
            assert.equal(table.n, table.r.length);
            assert.equal(table.c[0], "id");
            assert.equal(new Set(table.r.map(row => row[0])).size, table.n);
        }
        if (name.endsWith("reviewer")) {
            assert.equal(payload.positive_lost, 0);
            assert.equal(payload.net_loc, payload.r.reduce((sum, row) => sum + row[payload.c.indexOf("loc")], 0));
        } else assert.match(source, /## Boundaries/);
    }
    assert.match(read("agents/hive-craft-reviewer.md"), /tupelo-honey check/);
});
// Why /opah runs only on request: ordinary sessions should not stop to
// measure, and no measured first-draft module failed for speed, so the
// profile carries no optimization rule.
test("the opah command runs only on request and keeps a change only when the same load shows it pays", () => {
    const opah = read("tupelo-skills/opah/SKILL.md");
    assert.match(opah, /^name: opah$/m);
    assert.match(opah, /^disable-model-invocation: true$/m);
    assert.match(opah, /\$ARGUMENTS/);
    const normalized = opah.replace(/\s+/g, " ");
    for (const phrase of ["Measure the code as it is.", "Find the cost that dominates.",
        "Change the representation, not the details.", "Measure again with the same load and the same build",
        "Keep the change only if the tests pass", "report that no change pays",
        "Keep a way back before the first change", "restore the code from the copy or the commit",
        "propose it and wait for a yes", "If the contract names none, ask which one",
        "test a crash inside a batch: the file must still load", "Rehash incrementally",
        "Not when only the total time matters", "only above a threshold", "Not when updates are frequent",
        "we keep a gain under 1.2 times only when the user asks for them"])
        assert.ok(normalized.includes(phrase), phrase);
    assert.doesNotMatch(read("hooks/profile.txt"), /opah|cachegrind|benchmark/i);
});
test("the layer contains exactly 67 source files and an executable launcher", () => {
    assert.equal(new Set(layerFiles()).size, 67);
    if (process.platform !== "win32") assert.equal(statSync(resolve(ROOT, "bin/tupelo-honey")).mode & 0o777, 0o755);
});
