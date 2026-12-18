// Claude Code's PreToolUse hook (.claude/settings.json). It refuses any change to a file named
// .env, which holds the user's secrets: the user edits it, not the agent.
//
// Edit, Write and NotebookEdit are refused by the file's path. A shell command can change a file
// in too many ways to tell an edit from a read, so a Bash or PowerShell command that names a .env
// file is refused whatever it does. Reading .env is denied anyway (permissions in settings.json).
// This goes by name: a script that builds the name itself isn't caught.

import { readFileSync } from 'node:fs'
import path from 'node:path'

const { tool_name: tool, tool_input: toolInput = {} } = JSON.parse(readFileSync(0, 'utf8'))

const isEnvFile = (file) => path.basename(file.replaceAll('\\', '/')) === '.env'

// The command's words, split on spaces, quotes and the shell's operators, so `> .env`,
// `'.env'` and `--env-file=.env` each give the word `.env`.
const namesEnvFile = (command) => command.split(/[\s'"`;&|<>()=]+/).some((word) => word && isEnvFile(word))

const refused =
  tool === 'Bash' || tool === 'PowerShell'
    ? namesEnvFile(toolInput.command ?? '')
    : isEnvFile(toolInput.file_path ?? toolInput.notebook_path ?? '')

if (refused) {
  console.log(
    JSON.stringify({
      hookSpecificOutput: {
        hookEventName: 'PreToolUse',
        permissionDecision: 'deny',
        permissionDecisionReason:
          ".env holds the user's secrets, so this project's hook refuses any change to it, and any shell command that names it. Ask the user to make the change.",
      },
    }),
  )
}
