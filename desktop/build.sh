#!/usr/bin/env bash
set -euo pipefail
cd "$(dirname "$0")"
cp ../dist/WitchReader.html .
cp ../THIRD_PARTY.txt notices.txt
go mod download
for dep in github.com/jchv/go-webview2 github.com/jchv/go-winloader golang.org/x/sys; do
  printf '\n%s\n' "$dep" >> notices.txt
  file="$(go list -m -f '{{.Dir}}' "$dep")/LICENSE"; if [[ ! -f "$file" ]]; then file="$file.md"; fi; cat "$file" >> notices.txt
done
cat "$(go list -m -f '{{.Dir}}' github.com/jchv/go-webview2)/webviewloader/sdk/LICENSE.txt" >> notices.txt
cat "$(go env GOROOT)/LICENSE" >> notices.txt
go run ./icons
GOOS=windows GOARCH=amd64 CGO_ENABLED=0 go build -trimpath -ldflags="-H windowsgui -s -w" -o ../WitchReader.exe .
