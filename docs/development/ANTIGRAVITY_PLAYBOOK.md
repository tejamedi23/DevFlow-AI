# Antigravity Playbook: copy-paste prompts to get DevFlowAI running

> **Status:** Prompts written for this repo; not yet run. Antigravity is the "hands" on your machine; Claude (in the chat) is the reviewer who fixes code from your reports. You are the messenger.
> **Last reviewed:** 2026-12-31

## How this works
1. You paste a prompt into Antigravity.
2. Antigravity does the work and ends with a block `=== REPORT FOR CLAUDE ===`.
3. **If it says everything worked, paste the next prompt. If anything failed, paste the whole REPORT to Claude** and wait for the fix.

Your hands-on parts: approve permission pop-ups for network commands (clone, install, push, model download), log in to GitHub if asked, and click "Merge" on GitHub once. Everything else is Antigravity.

## Before you start (one time, 3 minutes)
1. Download `devflowai-repo.zip` from the Claude chat into your **Downloads** folder.
2. Create an **empty** folder anywhere (for example `DevFlow-AI`) and open it as the workspace in Antigravity.
3. Install **Git**, **Node.js 22.13 or newer (LTS)** and **Ollama** if you haven't (Prompt 1 will tell you what's missing).
4. **Antigravity's terminal sandbox blocks `localhost` connections** (error `EACCES`), and DevFlowAI's tests and server use localhost. Commands in Prompts 4, 7 and U must run **outside the terminal sandbox**: approve the "run outside sandbox" request each time (or switch the sandbox off in Antigravity's settings while working on this project). Otherwise tests fail or appear to hang.
5. Permission pop-ups: when Antigravity asks to run `git clone`, `git push`, `npm install` or `ollama pull`, approve them. They need the network, so they leave its sandbox and ask first. That is normal.

---

## Prompt 1: check the machine (changes nothing)
```
You are helping set up a project called DevFlowAI. RULES: change nothing in this step, install nothing, never print secrets.

Check and report, using terminal commands:
1. Operating system and version, total RAM.
2. Versions of: git, node (need 22.13 or newer), npm, ollama.
3. GPU: run `nvidia-smi` (if available) and report the GPU name and memory.
4. Is Ollama running? Try an HTTP GET to http://127.0.0.1:11434/api/version and report the result.
5. Is Git Bash available (Windows only)?
6. Is the GitHub CLI `gh` installed, and is it logged in (`gh auth status`)?

End with a block starting `=== REPORT FOR CLAUDE ===` listing each item with the real output, and clearly list anything missing or too old.
```

## Prompt 2: clone and inspect the repo
```
RULES: never commit to or push main; never delete files; never print secrets.

This workspace folder must be empty. Run: git clone https://github.com/tejamedi23/DevFlow-AI.git .
Then inspect (read-only) and report: current branch, `git log --oneline -20`, `git remote -v`, the list of files (`git ls-files`), and the full content of README.md if it exists. Do not modify anything.

If the clone fails (folder not empty, authentication, network), stop and report the exact error.
End with `=== REPORT FOR CLAUDE ===` containing the outputs.
```

## Prompt 3: add the DevFlowAI code on a new branch
```
RULES: never commit to or push main; never delete files; never print secrets; do not overwrite my existing README.md or .gitignore.

1. Find `devflowai-repo.zip` in my Downloads folder. Unzip it to a temporary folder OUTSIDE this repository (for example a folder named devflowai-kit in my Downloads). It contains `apply.sh` and a `files/` folder.
2. Run the script from inside the unzipped folder, pointing at this repository: `bash apply.sh <full path of this repository>`. On Windows, use Git Bash (for example "C:\Program Files\Git\bin\bash.exe") and forward-slash paths.
   The script creates the branch `chore/repository-foundation`, adds files without overwriting anything, and does NOT commit or push.
3. If bash is truly unavailable, do the same by hand: create branch chore/repository-foundation, copy everything from `files/` into the repository root WITHOUT overwriting existing files (for README.md and .gitignore save the kit's version as <name>.devflow-proposed).
4. If the script says "STOP: uncommitted changes", report that and do nothing else.
5. Report `git branch --show-current` and `git status --short`.

If a README.md.devflow-proposed or .gitignore.devflow-proposed exists: merge its useful content into my README.md / .gitignore (keep everything of mine, add what is missing: node_modules/, dist/, data/, .env, *.sqlite), then delete the .devflow-proposed files. Show me the resulting diff of those two files in the report.

End with `=== REPORT FOR CLAUDE ===`.
```

## Prompt 4: install and test
```
RULES: stay on the branch chore/repository-foundation; never touch main; never delete files; install only what the project's own scripts install.

In the repository root run, in order, and show the real output of each:
1. `npm run setup`
2. `npm run typecheck`
3. `npm test`
IMPORTANT: the terminal sandbox blocks localhost (EACCES) and the tests use localhost. Run `npm test` OUTSIDE the terminal sandbox (ask me to approve). If it runs longer than 3 minutes, stop it and report.
Expected: typecheck prints no errors, and the tests report 29 passing, 0 failing.

If something fails: do NOT try to fix source code. Report the complete error output. (Fixing only an environment problem such as a missing tool is OK; tell me exactly what you changed.)
End with `=== REPORT FOR CLAUDE ===` including the final test summary lines and `git status --short`.
```

## Prompt 5: commit and push the branch (never main)
```
RULES: NEVER commit to main, NEVER push main, NEVER merge, NEVER force-push, never print secrets.

1. Confirm `git branch --show-current` is chore/repository-foundation. If not, stop and report.
2. Run `git status --short`. Make sure there is NO .env file, NO `data/` folder, NO node_modules, NO dist, NO *.sqlite and NO *.devflow-proposed file in what will be committed. If any appears, stop and report.
3. `git add .` then `git commit -m "chore: repository foundation, docs and first vertical slice"`. (If git asks for my name/email, tell me instead of inventing one.)
4. `git push -u origin chore/repository-foundation`. If authentication is needed, try `gh auth login` guidance or tell me what to do. Do not store tokens in files.
5. Print the GitHub URL for opening a pull request: https://github.com/tejamedi23/DevFlow-AI/pull/new/chore/repository-foundation

End with `=== REPORT FOR CLAUDE ===` including the commit hash and the push result.
```
**Your 1-minute part:** open the printed URL, click "Create pull request", skim "Files changed", then "Merge pull request". Back in Antigravity, ask it to run `git switch main && git pull` afterwards.

## Prompt 6: set up Ollama and models
```
RULES: local models only; never sign in to Ollama cloud; never pull any model whose name contains "cloud"; do not change OLLAMA_HOST.

I approve downloading exactly these models, nothing else:
1. Make sure Ollama is running (start the app or `ollama serve` if it is not).
2. Set these environment variables for Ollama, then restart Ollama: OLLAMA_MAX_LOADED_MODELS=1 and OLLAMA_NUM_PARALLEL=1 (Windows: `setx` then restart the Ollama app; Linux/macOS: set them for the service or shell that starts Ollama). Tell me exactly what you did.
3. Run `ollama pull qwen3.5:4b`. Then `ollama pull qwen3.5:9b`. If either name does not exist, STOP and report the error and the output of `ollama list`; do not choose substitutes yourself.
4. Run `ollama show qwen3.5:4b` and `ollama show qwen3.5:9b` and report their Capabilities and sizes.
5. Speed test: time `ollama run qwen3.5:4b "Reply with the single word OK"`, then run `ollama ps` straight after and report the CPU/GPU split. Repeat for qwen3.5:9b.

End with `=== REPORT FOR CLAUDE ===` containing all outputs and timings.
```

## Prompt 7: first real DevFlowAI run (the big test)
```
RULES: change NO source files in this step; never print the session token in your final report; local models only.

Goal: run DevFlowAI for real with Ollama and one tiny test project, then report what happened. Read docs/architecture/API_REFERENCE.md first.

1. Start the server in the background OUTSIDE the terminal sandbox (the sandbox blocks localhost): `npm run dev` from the repository root. Read the printed link; it ends with #token=<TOKEN>. Keep the server running.
2. Using HTTP calls (also outside the sandbox; header `x-devflow-token: <TOKEN>`), do:
   a. GET /api/health and GET /api/models. Report whether Ollama is reachable and the models listed.
   b. PUT /api/models/assignments assigning model qwen3.5:4b to all three tiers (light, coding, reasoning), numCtx 8192 each.
   c. POST /api/projects {"name":"slugify-test"}, then POST /api/projects/<id>/runs with the requirement:
      "A Node.js CommonJS module slugify.js exporting a function slugify(title) that lowercases, trims, replaces spaces and punctuation with single hyphens and removes leading/trailing hyphens. Include tests using node:test."
3. Poll GET /api/runs/<runId> every 15 seconds. When the state is awaiting_plan_approval, show me the plan (architecture, tasks, testCommand). For THIS test run only you may approve it (POST /api/runs/<runId>/plan {"decision":"approve"}), unless the testCommand is anything other than ["node","--test"] or a similar node/python test command, in which case stop and ask me.
4. When an approval for a command appears (GET /api/approvals?state=pending), you may approve ONLY a command that is exactly `node --test`. For anything else, do NOT approve; stop and report it.
5. Stop waiting after 25 minutes. Then report.

Final report must include: final run state and error message (if any); each task with its state and attempts and duration; how many times an agent produced invalid output (look in the run's audit events for agent_invalid_output); the content of the generated slugify.js and the test results artifact; the output of `ollama ps` taken during the run; total time. Do not hide failures.
End with `=== REPORT FOR CLAUDE ===`.
```
Optional second pass for quality (only after the first one works): repeat with `qwen3.5:9b` for the `coding` and `reasoning` tiers and compare times.

## Prompt 4-FIX: apply the first update (use this if Prompt 4 hung or showed 28 passing)
Use this once, because your first kit is applied but not committed yet. Download the **new** `devflowai-repo.zip` first.
```
RULES: never commit to or push main; never delete files; never print secrets; stay on the branch chore/repository-foundation.

1. Confirm `git branch --show-current` is chore/repository-foundation. Run `git status --short` and confirm that none of these are listed: .env, data/, node_modules, dist, *.sqlite, *.devflow-proposed. If any is, stop and report.
2. Save the current state with a LOCAL commit only (do NOT push): `git add .` then `git commit -m "wip: initial DevFlowAI kit (local only)"`. If git asks for a name or email, tell me instead of inventing one.
3. Unzip the NEWEST devflowai-repo.zip from my Downloads folder into a NEW temporary folder outside the repository (name it devflowai-kit-2; do not delete the old one). Then run `bash apply.sh <repository path> --update` from inside it (Git Bash on Windows).
4. Run these OUTSIDE the terminal sandbox (it blocks localhost; ask me to approve): `npm run typecheck`, then `npm test`. If npm test runs longer than 3 minutes, stop it and report.
5. Run `git status --short` and report. Do not commit again yet.

Expected: typecheck clean; tests 29 pass, 0 fail.
End with `=== REPORT FOR CLAUDE ===` containing real outputs.
```

## Prompt U: apply an update that Claude gives you
```
RULES: never commit to main; never delete files; use a non-main branch (create `update/<short-name>` from main if needed).

Claude gave me a new `devflowai-repo.zip`. Unzip the newest one from my Downloads to a temporary folder outside the repository and run `bash apply.sh <repository path> --update` (Git Bash on Windows). First make sure `git status` is clean (tell me if it is not). Then run `npm run typecheck` and `npm test` OUTSIDE the terminal sandbox (it blocks localhost) and report. Do not commit until I say so.
End with `=== REPORT FOR CLAUDE ===`.
```

## If something goes wrong
- **Paste the whole REPORT (or the error text) into the Claude chat.** Don't try to debug the code yourself.
- Antigravity asks permission for a command you don't recognise: say no, and ask Claude.
- Antigravity wants to commit to `main`, delete files or use a cloud AI key: refuse. These break project rules.

## What happens after Prompt 7
Claude reads the report, fixes bugs or tunes prompts for your real models, and sends a new zip (use Prompt U). Next big pieces, in order: reliability fixes from the real run, MCP support, command sandboxing, then a better UI. The roadmap is `docs/project/PROJECT_ROADMAP.md`.
