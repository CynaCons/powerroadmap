#!/usr/bin/env bash
# Copies the MCP server into $1, the folder bundle.mjs packs. Run from the repository root.
set -euo pipefail
cp mcp/agent-bridge/server.mjs mcp/agent-bridge/frames.mjs LICENSE "$1/"
