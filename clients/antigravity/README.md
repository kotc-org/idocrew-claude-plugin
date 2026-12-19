# I Do Crew for Antigravity

The Antigravity plugin package for I Do Crew. It gives the Antigravity agent read-only access to your I Do Crew wedding profile, vendor recommendations, matches, approved conversations, notifications, and wedding summary.

## Contents

| File | Purpose |
| --- | --- |
| `plugin.json` | Plugin manifest, version `1.1.0`, with three suggested prompts |
| `mcp_config.json` | Remote MCP server at `https://idocrew-connectors-85059751688.us-east1.run.app/api/mcp` |
| `skills/idocrew/SKILL.md` | Wedding review skill |
| `assets/icon.png` | Plugin logo |

## Install

1. Add this directory as a plugin in Antigravity, or merge `mcp_config.json` into your Antigravity MCP configuration.
2. Sign in with your I Do Crew account when the connector starts OAuth.
3. Approve read-only access.

## Try it

- "Summarize my wedding preferences and vendor match status."
- "Show five recommended photographers within a $5,000 budget."
- "Summarize the latest messages from my approved florist match."

Manage access from the [connector setup page](https://idocrew-connectors-85059751688.us-east1.run.app/connectors). Proprietary. All rights reserved. See the repository `LICENSE`.
