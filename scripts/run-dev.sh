#!/bin/bash

SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
PROJECT_DIR="$(dirname "$SCRIPT_DIR")"

cd "$PROJECT_DIR"

echo "Building Talky..."
bun run build

echo "Starting Talky..."
if [[ "$OSTYPE" == "linux-gnu"* ]]; then
    echo "Linux detected, setting LD_PRELOAD for native whisper..."
    LD_PRELOAD=/lib/x86_64-linux-gnu/libstdc++.so.6 node_modules/.bin/electron . "$@"
else
    node_modules/.bin/electron . "$@"
fi
