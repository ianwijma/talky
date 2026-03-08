# Talky

A local, privacy-focused speech-to-text application built with Electron and Bun.

## Features

- **100% Local Processing** - Your voice data never leaves your device (when using Whisper.cpp or Vosk engines)
- **Cross-Platform** - Works on macOS and Linux
- **TUI Friendly** - Works great in terminal environments
- **Configurable Hotkey** - Default: `Ctrl+Shift+Space`
- **Multiple STT Engines**:
  - **Whisper.cpp** (Recommended) - High accuracy, works completely offline
  - **Vosk** - Faster, lighter weight alternative
  - **Web Speech API** - Browser-based fallback (may require internet)

## Installation

### Prerequisites

- [Bun](https://bun.sh) >= 1.0
- Node.js >= 18 (for native modules)

### Build from Source

```bash
# Clone the repository
git clone https://github.com/ianwijma/talky.git
cd talky

# Install dependencies
bun install

# Build the application
bun run build

# Run the application
bun run start
```

### Create Distribution Package

```bash
# macOS
bun run package:mac

# Linux
bun run package:linux
```

## Usage

1. **First Launch**: You'll be guided through a setup wizard to:
   - Choose your preferred STT engine
   - Download the required model (if needed)
   - Grant necessary permissions (macOS)

2. **Recording**:
   - Press `Ctrl+Shift+Space` (or your configured hotkey) to start recording
   - Speak clearly into your microphone
   - Press the same hotkey again to stop recording
   - The transcribed text will be inserted at your cursor position

3. **Settings**:
   - Click the system tray icon and select "Settings"
   - Configure engine, language, hotkey, and overlay preferences

## Privacy

| Engine | Data Processing | Network Required |
|--------|-----------------|------------------|
| Whisper.cpp | 100% on-device | Only for model download |
| Vosk | 100% on-device | Only for model download |
| Web Speech API | Varies by OS | May require internet |

**Recommendation**: For maximum privacy, use Whisper.cpp or Vosk engines.

## Development

```bash
# Run in development mode
bun run dev

# Type check
bun run typecheck

# Clean build artifacts
bun run clean
```

## Project Structure

```
talky/
├── src/
│   ├── main/           # Electron main process
│   ├── renderer/       # React UI components
│   ├── engines/        # STT engine implementations
│   └── shared/         # Shared types and constants
├── resources/          # App icons and assets
└── dist/               # Build output
```

## License

MIT License - see [LICENSE](LICENSE) for details.

## Contributing

Contributions are welcome! Please feel free to submit a Pull Request.
