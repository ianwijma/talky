# Build and Test Commands

## Build Commands

```bash
# Full build
bun run build

# Build main process only
bun run build:main

# Build preload script only
bun run build:preload

# Build renderer (UI) only
bun run build:renderer

# Build styles only
bun run build:styles
```

## Development Commands

```bash
# Run in development mode
bun run dev

# Run with debug mode (opens DevTools)
bun run debug

# Start the built application
bun run start

# Type checking
bun run typecheck

# Clean build artifacts
bun run clean
```

**Note for Linux:** The native whisper module requires `LD_PRELOAD` for libstdc++. The `scripts/run-dev.sh` wrapper handles this automatically.

## Package Commands

```bash
# Package for current platform
bun run package

# Package for macOS
bun run package:mac

# Package for Linux
bun run package:linux
```

## Testing

Currently, the project uses manual testing. Automated tests may be added in the future.

## Code Style

- TypeScript with strict mode enabled
- React functional components with hooks
- Tailwind CSS for styling
- No comments in code unless explicitly requested
