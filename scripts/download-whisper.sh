#!/bin/bash

WHISPER_VERSION="v1.7.1"
RESOURCES_DIR="$(dirname "$0")/../resources/bin"

mkdir -p "$RESOURCES_DIR"

download_whisper() {
    local platform=$1
    local arch=$2
    local filename=$3
    local output_dir="$RESOURCES_DIR/$platform-$arch"
    
    mkdir -p "$output_dir"
    
    local url="https://github.com/ggerganov/whisper.cpp/releases/download/${WHISPER_VERSION}/${filename}"
    
    echo "Downloading whisper-cli for $platform-$arch..."
    
    if command -v curl &> /dev/null; then
        curl -L -o "$output_dir/whisper-cli" "$url"
    elif command -v wget &> /dev/null; then
        wget -O "$output_dir/whisper-cli" "$url"
    else
        echo "Error: Neither curl nor wget found"
        exit 1
    fi
    
    chmod +x "$output_dir/whisper-cli"
    echo "Downloaded to $output_dir/whisper-cli"
}

echo "Downloading whisper.cpp binaries..."

if [[ "$OSTYPE" == "darwin"* ]]; then
    download_whisper "macos" "arm64" "whisper-cli-arm64"
    download_whisper "macos" "x64" "whisper-cli-x64"
elif [[ "$OSTYPE" == "linux"* ]]; then
    download_whisper "linux" "x64" "whisper-cli-x64"
else
    echo "Unsupported platform: $OSTYPE"
    exit 1
fi

echo "Done!"
