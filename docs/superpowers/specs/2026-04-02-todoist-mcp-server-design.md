# Todoist MCP Server — Design Spec

## Overview

A personal productivity MCP server that exposes the Todoist REST API v1 as MCP tools. Built in TypeScript, communicates over stdio, and lets an LLM (Claude, etc.) manage tasks, projects, labels, and more in the user's Todoist account.

## Architecture

Single-process Node.js MCP server using `@modelcontextprotocol/sdk`, communicating over stdio with JSON-RPC.

```
┌─────────────┐    stdio    ┌──────────────────┐    HTTPS    ┌─────────────┐
│  MCP Client │ <---------> │  todoist-mcp-srv │ ----------> │ Todoist API │
│  (Claude)   │   JSON-RPC  │                  │   REST v1   │             │
└─────────────┘             └──────────────────┘             └─────────────┘
```

### Project Structure

```
lars-todoist-mcp/
├── src/
│   ├── index.ts          # Entry point, MCP server setup
│   ├── config.ts         # Config file loading (~/.todoist-mcp/config.json)
│   ├── api.ts            # Todoist REST client (thin fetch wrapper)
│   └── tools/
│       ├── tasks.ts      # Task tools
│       ├── projects.ts   # Project tools
│       ├── sections.ts   # Section tools
│       ├── labels.ts     # Label tools
│       ├── comments.ts   # Comment tools
│       ├── reminders.ts  # Reminder tools
│       ├── filters.ts    # Filter tools
│       └── stats.ts      # Stats/activity tools
├── package.json
├── tsconfig.json
└── README.md
```

### Authentication

Config file at `~/.todoist-mcp/config.json`:

```json
{
  "apiToken": "your-todoist-api-token"
}
```

Falls back to `TODOIST_API_TOKEN` env var if config file doesn't exist.

## API Client

Thin wrapper around `fetch` in `api.ts`:

- Sets `Authorization: Bearer <token>` and `Content-Type: application/json` on all requests
- Base URL: `https://api.todoist.com/api/v1`
- Methods: `get(path, params?)`, `post(path, body?)`, `delete(path)`
- Returns parsed JSON on success
- On failure, throws structured error with Todoist `error_tag`, `error_code`, and message

## MCP Tools (35 total)

### Tasks (9 tools)

| Tool | Description | Key Params |
|------|-------------|------------|
| `list_tasks` | List tasks, optionally filtered | `project_id?`, `section_id?`, `label?`, `filter?` |
| `get_task` | Get a single task | `task_id` |
| `create_task` | Create a new task | `content`, `project_id?`, `section_id?`, `labels?`, `priority?`, `due_string?`, `description?` |
| `update_task` | Update an existing task | `task_id`, plus any field to change |
| `close_task` | Complete a task | `task_id` |
| `reopen_task` | Reopen a completed task | `task_id` |
| `delete_task` | Delete a task | `task_id` |
| `quick_add_task` | Natural language task creation | `text` (e.g. "Buy milk tomorrow p1 #Shopping") |
| `search_tasks` | Tasks matching a Todoist filter | `filter` (e.g. "today & p1") |

### Projects (6 tools)

| Tool | Description | Key Params |
|------|-------------|------------|
| `list_projects` | List all projects | — |
| `get_project` | Get a single project | `project_id` |
| `create_project` | Create a project | `name`, `color?`, `parent_id?` |
| `update_project` | Update a project | `project_id`, `name?`, `color?` |
| `delete_project` | Delete a project | `project_id` |
| `archive_project` | Archive a project | `project_id` |

### Sections (4 tools)

| Tool | Description | Key Params |
|------|-------------|------------|
| `list_sections` | List sections | `project_id?` |
| `create_section` | Create a section | `name`, `project_id` |
| `update_section` | Update a section | `section_id`, `name` |
| `delete_section` | Delete a section | `section_id` |

### Labels (4 tools)

| Tool | Description | Key Params |
|------|-------------|------------|
| `list_labels` | List personal labels | — |
| `create_label` | Create a label | `name`, `color?` |
| `update_label` | Update a label | `label_id`, `name?`, `color?` |
| `delete_label` | Delete a label | `label_id` |

### Comments (4 tools)

| Tool | Description | Key Params |
|------|-------------|------------|
| `list_comments` | List comments on a task or project | `task_id` or `project_id` |
| `create_comment` | Add a comment | `content`, `task_id` or `project_id` |
| `update_comment` | Update a comment | `comment_id`, `content` |
| `delete_comment` | Delete a comment | `comment_id` |

### Reminders (3 tools)

| Tool | Description | Key Params |
|------|-------------|------------|
| `list_reminders` | List all reminders | — |
| `create_reminder` | Create a reminder | `task_id`, `due_string?`, `due_date?` |
| `delete_reminder` | Delete a reminder | `reminder_id` |

### Filters (4 tools)

| Tool | Description | Key Params |
|------|-------------|------------|
| `list_filters` | List saved filters | — |
| `create_filter` | Create a filter | `name`, `query` |
| `update_filter` | Update a filter | `filter_id`, `name?`, `query?` |
| `delete_filter` | Delete a filter | `filter_id` |

### Stats & Activity (2 tools)

| Tool | Description | Key Params |
|------|-------------|------------|
| `get_productivity_stats` | Karma, streaks, daily/weekly goals | — |
| `get_activity_log` | Recent activity | `limit?`, `event_type?` |

## Error Handling

- **Auth errors (401):** "Invalid API token. Check ~/.todoist-mcp/config.json"
- **Not found (404):** "Task/project/etc not found with ID: xyz"
- **Rate limits (429):** Read `retry_after`, wait, retry once. If still limited, report to user.
- **Validation errors (400):** Pass through Todoist's human-readable error message.
- **Server errors (500/503):** "Todoist API is temporarily unavailable"

Each tool catches API errors and returns them as MCP tool error responses (not thrown exceptions), so the LLM gets useful context.

## Testing Strategy

- **Unit tests** for `config.ts` — loading, env var fallback, missing file handling
- **Unit tests** for `api.ts` — mocked `fetch`, verify headers, error mapping, 429 retry
- **Integration-style tests** for each tool module — mock the API client, verify endpoints/params and response shaping
- **Test runner:** Vitest

## Dependencies

- `@modelcontextprotocol/sdk` — MCP server framework
- `vitest` (dev) — test runner
- `typescript` (dev) — compiler

No other runtime dependencies. Uses Node.js built-in `fetch`.

## Out of Scope

- Sync API / local state caching
- OAuth flow (personal token only)
- Workspace/team management features
- File uploads
- Webhook subscriptions
