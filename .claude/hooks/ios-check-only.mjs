// The ios-check subagent's PreToolUse hook on Bash (.claude/agents/ios-check.md, Decision 28).
// ios-check looks at the app and changes no code, and Claude Code can't limit a subagent's Bash to
// some commands through its tool list. So this lets through one `npm run ios -- …` at a time, which
// scripts/ios.mjs keeps to its own simulators and its own copy of the app, and refuses all else.
//
// It's an allow list of whole commands: each word is plain, or in quotes with nothing in them that
// the shell acts on. That leaves out pipes, lists, $( ), variables, > and a second line. If the
// hook itself fails, it refuses too, and if it can't start, the "|| exit 2" after it in the
// subagent's file does. Claude Code runs a project subagent's hooks only once the folder is trusted.

import { readFileSync } from 'node:fs'

/** A plain word, one in single quotes, or one in double quotes without $, ` , \ or !. */
const WORD = /(?:[\w./:,@%+=?#-]+|'[^'\n]*'|"[^"$`\\!\n]*")/
const ALLOWED = new RegExp(`^npm run (?:--silent |-s )?ios(?: --(?: ${WORD.source})+)?$`)

function deny(reason) {
  console.log(
    JSON.stringify({
      hookSpecificOutput: {
        hookEventName: 'PreToolUse',
        permissionDecision: 'deny',
        permissionDecisionReason: `ios-check runs one npm run ios command at a time, so its hook refused this: ${reason}. Use a command such as: npm run ios -- tap iphone 'Add deal'. Put a name with spaces or signs in single quotes, and use no pipes, lists, variables or redirects. To look at a file or a screenshot, use Read.`,
      },
    }),
  )
}

try {
  const { tool_input: toolInput = {} } = JSON.parse(readFileSync(0, 'utf8'))
  const command = (toolInput.command ?? '').trim()
  if (!ALLOWED.test(command)) deny("it isn't a single npm run ios command")
} catch (error) {
  // A bug in this hook refuses the command rather than letting it through unchecked.
  deny(`it couldn't be checked, because the hook failed (${error.message})`)
}
