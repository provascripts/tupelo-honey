// See design notes in tupelo.mjs. We keep the family table beside its lexer.

import assert from "node:assert/strict";
// One row per language family of SPEC.md: the extensions it covers, its
// comment openers with the lexer state each one enters, and its string quotes.
// lex() tries the openers in row order.
export const FAMILIES = {
  slash: {
    extensions: "c h cc cpp hpp java js mjs cjs ts tsx jsx go rs swift kt cs zig php",
    openers: [{ marker: "//", state: "line-comment" }, { marker: "/*", state: "block-comment" }],
    quotes: "\"'`",
  },
  hash: {
    extensions: "sh bash rb pl",
    openers: [{ marker: "#", state: "line-comment" }],
    quotes: "\"'",
  },
  py: {
    extensions: "py",
    openers: [{ marker: "#", state: "line-comment" }],
    quotes: "\"'",
  },
  dash: {
    extensions: "sql lua hs",
    openers: [{ marker: "--", state: "line-comment" }],
    quotes: "\"'",
  },
};
export const FAMILY_OF = Object.fromEntries(Object.values(FAMILIES)
  .flatMap((family) => family.extensions.split(" ").map((extension) => [extension, family])));

/* Return the extension of `filePath`: the text after the last "." of the
 * file name, lower-cased, or "" when the name has no ".". */
export function extensionOf(filePath) {
  const name = filePath.split(/[\\/]/).pop();
  const dot = name.lastIndexOf(".");
  if (dot < 0) return "";
  return name.slice(dot + 1).toLowerCase();
}

/* Split `source` (already "\n"-only) into Line records, see the Design comment.
 * `extension` must be a known lower-case extension: it selects the comment
 * markers and string delimiters, and "py" alone enables triple quotes.
 *
 * The lexer is a four-state machine over characters:
 *
 *     code -> line-comment on the family marker ("//", "#" or "--");
 *             back to code on "\n"
 *     code -> block-comment on "/*" (slash only); back to code on star-slash
 *     code -> string on a quote; back to code on its closer, or on "\n" for
 *             a " or ' string (backtick and triple quotes span lines)
 *
 * Inside a string a backslash escapes the next character, except a newline:
 * an unclosed " or ' string still ends at the end of its line. */
export function lex(source, extension) {
  const family = FAMILY_OF[extension];
  const lines = [];
  let line = { pieces: [], code: "", bare: "" };
  let state = "code";
  let closer = "";
  let multiline = false;
  let i = 0;

  // Why: "#!" would open a comment in the hash family; SPEC makes it code.
  if (source.startsWith("#!")) {
    i = source.indexOf("\n");
    if (i < 0) i = source.length;
    line.code = line.bare = source.slice(0, i);
  }

  while (i < source.length) {
    const ch = source[i];

    // 1: A newline closes the Line; only block comments and multi-line
    // strings carry their state over to the next one.
    if (ch === "\n") {
      lines.push(line);
      line = { pieces: [], code: "", bare: "" };
      if (state === "line-comment") state = "code";
      if (state === "string" && !multiline) state = "code";
      if (state === "block-comment") line.pieces.push("");
      i++;
      continue;
    }

    // 2: Comment bodies accumulate into the current piece of the line.
    if (state === "line-comment" || state === "block-comment") {
      if (state === "block-comment" && source.startsWith("*/", i)) {
        state = "code";
        i += 2;
      } else {
        line.pieces[line.pieces.length - 1] += ch;
        i++;
      }
      continue;
    }

    // 3: String contents count as code but never as bare text.
    if (state === "string") {
      const escapesNext = ch === "\\" && i + 1 < source.length && source[i + 1] !== "\n";
      if (escapesNext) {
        line.code += source.slice(i, i + 2);
        i += 2;
      } else if (source.startsWith(closer, i)) {
        line.code += closer;
        i += closer.length;
        state = "code";
      } else {
        line.code += ch;
        i++;
      }
      continue;
    }

    // 4: In code, look for a comment opener, then a string opener.
    const opener = family.openers.find((row) => source.startsWith(row.marker, i));
    if (opener !== undefined) {
      state = opener.state;
      line.pieces.push("");
      line.bare += " ";
      i += opener.marker.length;
      continue;
    }
    if (family.quotes.includes(ch)) {
      closer = ch;
      if (extension === "py" && source.startsWith(ch.repeat(3), i)) closer = ch.repeat(3);
      multiline = closer.length === 3 || ch === "`";
      state = "string";
      line.code += closer;
      line.bare += " ";
      i += closer.length;
      continue;
    }
    line.code += ch;
    line.bare += ch;
    i++;
  }
  lines.push(line);

  assert.equal(lines.length, source.split("\n").length, "one lexer record per source line");
  return lines.map(({ pieces, code, bare }) => ({
    comment: pieces.map((piece) => piece.replace(/^[\s*]+/, "").trim()).filter(Boolean).join(" "),
    hasComment: pieces.length > 0,
    code,
    bare,
  }));
}