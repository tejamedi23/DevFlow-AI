# Guide: put DevFlowAI on GitHub, connect Ollama, add models and tools

> **Status:** Written from tested code, but the Ollama steps have **not** been run on a real machine yet. Part 6 is how we find out.
> **Last reviewed:** 2026-12-10

Repository: https://github.com/tejamedi23/DevFlow-AI. Rule from the project: **nothing goes to `main` without your approval.** Everything below uses a branch and a pull request.

## Part 1. Check your tools
```bash
git --version
node --version      # must be 22.13 or newer (https://nodejs.org, LTS)
npm --version
ollama --version    # install from https://ollama.com/download
```
Windows: run the `bash` commands in **Git Bash** (installed with Git for Windows).

## Part 2. Get the code into your clone
1. Clone (skip if you already have it):
   ```bash
   git clone https://github.com/tejamedi23/DevFlow-AI.git
   cd DevFlow-AI
   ```
2. Unzip `devflowai-repo.zip` **outside** the clone, for example next to it.
3. From the unzipped folder, apply it. The script inspects the repo, creates the branch `chore/repository-foundation`, adds files, and **never commits, pushes or deletes**:
   ```bash
   bash apply.sh /path/to/DevFlow-AI | tee inspection.txt
   ```
   - Already applied the earlier kit? Commit that on the branch first, then run with `--update`:
     `bash apply.sh /path/to/DevFlow-AI --update`
   - Your existing `README.md` and `.gitignore` are never overwritten; the new versions are saved as `*.devflow-proposed` for you to merge by hand, then delete.
4. Install and test:
   ```bash
   cd /path/to/DevFlow-AI
   npm run setup
   npm run typecheck
   npm test            # expect: tests 29, pass 29, fail 0
   ```
   If anything fails, stop and send me the output.

## Part 3. Review, commit, push (on the branch)
```bash
git status                       # new files appear here
git diff                         # changes to existing files (new files are not in diff)
git branch --show-current        # must say chore/repository-foundation, not main
```
Before committing, check that no secrets are included: `git status` must not list `.env`, `data/`, `node_modules/` or `*.sqlite`. (`.gitignore` excludes them.)
```bash
git add .
git commit -m "chore: repository foundation, docs and first vertical slice"
git push -u origin chore/repository-foundation
```
Sign-in when asked: the simplest is the GitHub CLI (`gh auth login`, https://cli.github.com). Otherwise use a personal access token as the password over HTTPS, or an SSH key.

Then open the pull request: GitHub shows a "Compare & pull request" button on the repo page. Read the "Files changed" tab, and **merge it yourself** when satisfied. Also commit the generated `backend/package-lock.json` in a follow-up commit.

Empty repo with no commits at all? GitHub has no `main` to open a pull request against. Create one first by adding a README on github.com ("Add a README"), then `git pull` and repeat Part 2.

Optional hardening: GitHub, Settings, Branches, add a rule requiring pull requests for `main`.

## Part 4. Set up Ollama
1. Start it: the Ollama app on Windows/macOS, or `ollama serve` on Linux. Check: open http://127.0.0.1:11434 in a browser (it says "Ollama is running").
2. For a 16 GB RAM and RTX 2050 machine, limit parallelism before starting Ollama:
   - Linux/macOS: `export OLLAMA_MAX_LOADED_MODELS=1 OLLAMA_NUM_PARALLEL=1`
   - Windows (PowerShell): `setx OLLAMA_MAX_LOADED_MODELS 1` and `setx OLLAMA_NUM_PARALLEL 1`, then quit and restart Ollama.
3. Download models (you run these; DevFlowAI never downloads for you). Starting suggestion, **untested on your hardware**:
   ```bash
   ollama pull qwen3.5:4b     # smaller, faster
   ollama pull qwen3.5:9b     # better, may run partly on CPU with ~4 GB VRAM
   ollama show qwen3.5:9b     # look at "Capabilities"
   ```
   If the 9B model is too slow, use the 4B for every tier. Model names and sizes change; `ollama.com/library` is the source of truth.
4. Stay local: do not sign in to Ollama cloud, and do not pull models whose names end in `cloud`. DevFlowAI blocks them anyway.

## Part 5. Run DevFlowAI
```bash
npm run dev
```
Open the **full link it prints** (it ends with `#token=…`). Then:
1. **Setup** tab: confirm "Ollama … ✓", choose a model for each tier (light, coding, reasoning), keep context at 8192 at first, press Save.
2. **Projects**: create a project, then start a run with a small requirement, for example: "A Node.js module `slugify.js` that turns a title into a URL slug, with tests."
3. Review the plan, then approve. Watch **Live activity**.
4. When a command approval appears (running the tests), read the exact command, then Approve. This runs code a model wrote, on your machine. Only "Trust" a command (Projects page) once you understand it.

## Part 6. First-run checklist (please report the results)
| # | Check | Expected |
|---|---|---|
| 1 | Setup tab shows your models and capabilities | models listed, none marked cloud |
| 2 | Save assignments | "Saved." |
| 3 | Run a tiny requirement | plan appears within a few minutes |
| 4 | `ollama ps` while it runs | model loaded; note the CPU/GPU split |
| 5 | Run finishes or fails with a readable reason | no silent hang |
Send me: your OS, `ollama --version`, `nvidia-smi` memory line, model names, how long step 3 took, and any error text. I will record it in `docs/ai-engine/MODEL_CAPABILITIES.md`.

## Part 7. Adding models, tools and more
**A new model:** `ollama pull <name>`, reload the Setup tab, assign it to a tier. DevFlowAI shows what Ollama reports it can do (completion, tools, vision, thinking). That is a claim about support, not quality, so test it on a small run.

**"Tools" today:** agents do not call Ollama's tool-calling API; they return schema-checked JSON, and only DevFlowAI code touches files and commands (decision D-P14). So a model without tool support still works.

**MCP servers:** not implemented yet (milestone M7). When built, servers will be listed in a config file, disabled by default, and each tool call will need approval. Do not install MCP servers expecting DevFlowAI to use them yet.

**Adding a tool for developers:** 1) add a method to `backend/src/tools/gateway.ts` and classify its risk in `policy.ts`; 2) give the agent permission in `backend/src/agents/specs.ts`; 3) add tests in `backend/tests/`; 4) document it in `docs/integrations/TOOL_EXECUTION.md`.

## Troubleshooting
| Message | Meaning and fix |
|---|---|
| "Cannot reach Ollama" | Ollama is not running, or `OLLAMA_HOST` is wrong. Start it. |
| "No model assigned to the … tier" | Setup tab: assign a model and Save. |
| "Assigned model … is not installed" | Run the `ollama pull` it shows. |
| "Only N MB RAM free" | Close programs, or lower `DEVFLOW_MIN_FREE_MEM_MB`. |
| "could not produce valid output" | The model could not follow the format. Try a bigger model or a smaller requirement. |
| "Missing or invalid token" | Open the exact link printed in the terminal. |
| Tests or server fail with `EACCES`, or `npm test` seems to hang | A terminal sandbox (for example Antigravity's) blocks localhost. Run outside the sandbox. |
| Port in use | Set `DEVFLOW_PORT` to another number. |
| `Command not permitted` | The plan used a command DevFlowAI blocks (shells, deletes, installs, network). Reject the plan with feedback. |
