#!/usr/bin/env bash
# Runs inside the stand-in (see run.sh): the skill comes into the repository of the session, then a website is made there.
set -euo pipefail
echo "node $(node --version), $(google-chrome --version)"; bad=0
mkdir /work; cd /work; git init -q .

echo; echo "== the skill"
curl -fsSL "https://raw.githubusercontent.com/$REPO/$REF/install.sh" | bash -s -- --ref "$REF" --skill-only --no-claude --target .claude/skills
skill="$PWD/.claude/skills/website-studio"; cli="$skill/scripts/site.mjs"
diff <(cd "$skill" && find . -type f | sed 's#^\./##' | LC_ALL=C sort) <(LC_ALL=C sort "$skill/files.txt") && echo "ok   every file is there"

echo; echo "== the tools"
bash "$skill/scripts/bootstrap.sh"
echo "$(node --version) starts it, $(node "$cli" version --json | sed -n 's/.*"node": "\(.*\)".*/v\1/p') does the work"

says() {      # says <words> <command>: the answer must hold these words
  local want="$1" said; shift; said="$(node "$cli" "$@" 2>&1 || true)"
  if grep -Fq -- "$want" <<<"$said"; then echo "ok   $*: $want"; else echo "FAIL $*: no \"$want\" in:"; tail -n 8 <<<"$said"; bad=1; fi
}
echo; echo "== what it says here"
WEBSITE_STUDIO_HOME=/tmp/another says 'taken away afterwards' start
says 'the network settings here do not allow' photos search bakery
says 'the network settings here do not allow example.com' context https://example.com
says '"changed": true' update --fresh --yes --json

echo; echo "== a website"
node /repo/tests/real/first-site.mjs "$skill" "$PWD/try" || bad=1
cp -r try/report/. /results/ 2>/dev/null || true; chmod -R a+rX /results
node "$cli" new "Cloud Bakery" --type local --json | tee /tmp/new.json | head -c 300; echo
if grep -q '"dir": "/work/websites/' /tmp/new.json; then echo "ok   new websites go into the repository"; else echo "FAIL a new website went somewhere else"; bad=1; fi
says 'Settings → Pages' publish try/corner-bakery --to github --yes
node "$cli" publish try/corner-bakery --to folder --out docs; test -s docs/index.html && echo "ok   the finished website is in docs/"
git add -A docs websites; if git status --short | grep -q '\.studio/history\|node_modules'; then echo "FAIL working files would be committed"; git status --short | head; bad=1; else echo "ok   only the website would be committed"; fi
exit "$bad"
