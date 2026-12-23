#!/usr/bin/env bash
# Website Studio bootstrap for macOS and Linux. Makes sure Node.js 22+ is available, then runs `node site.mjs setup`,
# which gets a small browser for pictures and checks if the computer has none.
#   bash bootstrap.sh
#   bash bootstrap.sh --plan     only show what would be installed
set -euo pipefail

HERE="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
SITE="$HERE/site.mjs"
WS_HOME="${WEBSITE_STUDIO_HOME:-$HOME/.website-studio}"
PLAN=0

while [ $# -gt 0 ]; do
  case "$1" in
    --plan|--plan-only|--dry-run) PLAN=1 ;;
    -h|--help) sed -n '2,5p' "$0"; exit 0 ;;
    *) echo "Unknown option: $1 (try --help)" >&2; exit 2 ;;
  esac
  shift
done

# Behind a proxy (companies, cloud sessions) Node.js must be 22.21 or newer: older ones cannot use one.
NEED="22+"
[ -z "${HTTPS_PROXY:-}${https_proxy:-}${HTTP_PROXY:-}${http_proxy:-}" ] || NEED="22.21+"
node_fits() {
  command -v node >/dev/null 2>&1 || return 1
  NEED="$NEED" node -e 'const [a, b] = process.versions.node.split(".").map(Number); process.exit(process.env.NEED === "22+" ? (a > 21 ? 0 : 1) : a > 23 || (a === 22 && b > 20) ? 0 : 1)' 2>/dev/null
}

fetch() {
  if command -v curl >/dev/null 2>&1; then curl -fsSL "$1" -o "$2"
  elif command -v wget >/dev/null 2>&1; then wget -q "$1" -O "$2"
  else echo "Need curl or wget to download $1" >&2; return 1; fi
}

sha256() {
  if command -v sha256sum >/dev/null 2>&1; then sha256sum "$1" | awk '{print $1}'
  else shasum -a 256 "$1" | awk '{print $1}'; fi
}

add_to_shell_path() {
  local dir="$1" rc line
  case "${SHELL:-}" in */zsh) rc="$HOME/.zshrc" ;; */bash) rc="$HOME/.bashrc" ;; *) rc="$HOME/.profile" ;; esac
  line="export PATH=\"$dir:\$PATH\"  # website-studio node"
  if [ -f "$rc" ] && grep -Fq "# website-studio node" "$rc"; then return; fi
  printf '\n%s\n' "$line" >> "$rc"
  echo "  added $dir to PATH in $rc (new terminals will see it)"
}

# Official Node.js from nodejs.org, checked against SHASUMS256.txt, unpacked into ~/.website-studio/node. No password needed,
# and nothing else on the computer changes. Version 24; Macs before macOS 14 get 22, which still runs there.
install_node_private() {
  local os arch base file sum got tmp line=v24
  case "$(uname -s)" in Darwin) os=darwin ;; Linux) os=linux ;; *) echo "Unsupported OS: $(uname -s)" >&2; return 1 ;; esac
  case "$(uname -m)" in x86_64|amd64) arch=x64 ;; arm64|aarch64) arch=arm64 ;; *) echo "Unsupported CPU: $(uname -m)" >&2; return 1 ;; esac
  if [ "$os" = darwin ] && [ "$(sw_vers -productVersion | cut -d. -f1)" -lt 14 ]; then line=v22; fi
  base="${STUDIO_NODE_MIRROR:-https://nodejs.org/dist/latest-$line.x}"
  tmp="$(mktemp -d)" || return 1
  fetch "$base/SHASUMS256.txt" "$tmp/SHASUMS256.txt" || return 1
  file="$(grep -Eo "node-v[0-9.]+-$os-$arch\.tar\.gz" "$tmp/SHASUMS256.txt" | head -n1 || true)"
  [ -n "$file" ] || { echo "No Node.js build found for $os-$arch." >&2; return 1; }
  sum="$(grep " $file\$" "$tmp/SHASUMS256.txt" | awk '{print $1}')"
  echo "  downloading $file"
  fetch "$base/$file" "$tmp/$file" || return 1
  got="$(sha256 "$tmp/$file")"
  [ "$got" = "$sum" ] || { echo "The Node.js download did not match its checksum. Try again later." >&2; return 1; }
  mkdir -p "$WS_HOME"
  rm -rf "$WS_HOME/node"
  tar -xzf "$tmp/$file" -C "$WS_HOME"
  mv "$WS_HOME/${file%.tar.gz}" "$WS_HOME/node" || return 1
  rm -rf "$tmp"
  export PATH="$WS_HOME/node/bin:$PATH"
  add_to_shell_path "$WS_HOME/node/bin"
}

echo "Website Studio bootstrap ($(uname -s))"
[ -f "$SITE" ] || { echo "site.mjs not found next to this script ($HERE)." >&2; exit 1; }

# Claude's cloud computers carry a second, newer one.
if ! node_fits && [ -x /opt/node24/bin/node ]; then export PATH="/opt/node24/bin:$PATH"; hash -r; fi

fresh=0
if ! node_fits; then
  found="$(node --version 2>/dev/null || echo none)"
  if [ "$PLAN" = 1 ]; then
    echo "  Node.js $NEED is needed (found: $found, about 50 MB); it would be installed first."
    echo "  Run again without --plan to install it."
    exit 0
  fi
  echo "> Installing Node.js (found: $found)"
  fresh=1
  install_node_private || true
  hash -r
  if ! node_fits && command -v brew >/dev/null 2>&1; then
    echo "  that did not work; trying Homebrew"
    brew install node || true
    hash -r
  fi
  node_fits || { echo "Node.js $NEED could not be installed. Install it from https://nodejs.org, then run this again." >&2; exit 1; }
fi
echo "  node $(node --version)"
if [ "$fresh" = 1 ]; then echo "  Programs that are already open do not know it yet. There, write this instead of \"node\": $(command -v node)"; fi

args=(setup)
[ "$PLAN" = 1 ] || args+=(--yes)
exec node "$SITE" "${args[@]}"
