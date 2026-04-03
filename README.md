# Todoist MCP Server

An MCP (Model Context Protocol) server that exposes the Todoist REST API v1 as 35 tools for AI assistants like Claude. Manage your tasks, projects, labels, and more through natural conversation.

## Prerequisites

- Node.js 18+ (uses built-in `fetch`)
- A [Todoist](https://todoist.com) account
- A Todoist API token

## Setup

### 1. Clone and build

```bash
git clone https://github.com/larspnw/lars-todoist-mcp.git
cd lars-todoist-mcp
npm install
npm run build
```

### 2. Get your Todoist API token

1. Log in to [Todoist](https://todoist.com) (web or desktop app)
2. Go to **Settings** > **Integrations** > **Developer** ([direct link](https://app.todoist.com/app/settings/integrations/developer))
3. Your **API token** is displayed at the top of the page — copy it
4. Keep this token secret. It grants full access to your Todoist account.

> If you don't see the Developer tab, go to **Settings** > **Integrations** and scroll down to find the developer/API token section.

### 3. Configure the API token

**Option A: Config file (recommended)**

```bash
mkdir -p ~/.todoist-mcp
echo '{"apiToken": "your-token-here"}' > ~/.todoist-mcp/config.json
chmod 600 ~/.todoist-mcp/config.json
```

**Option B: Environment variable**

```bash
export TODOIST_API_TOKEN="your-token-here"
```

The server checks the config file first, then falls back to the environment variable.

### 4. Add to Claude Code

Add the server to your Claude Code MCP configuration at `~/.claude/settings.json`:

```json
{
  "mcpServers": {
    "todoist": {
      "command": "node",
      "args": ["/absolute/path/to/lars-todoist-mcp/dist/index.js"]
    }
  }
}
```

Or add it to a project-level `.mcp.json` file:

```json
{
  "mcpServers": {
    "todoist": {
      "command": "node",
      "args": ["/absolute/path/to/lars-todoist-mcp/dist/index.js"]
    }
  }
}
```

Restart Claude Code after adding the configuration.

## Available Tools (35)

### Tasks (9 tools)

| Tool | Description |
|------|-------------|
| `list_tasks` | List tasks, optionally filtered by project, section, label, or filter query |
| `get_task` | Get a single task by ID |
| `create_task` | Create a new task with content, due date, priority, labels, etc. |
| `update_task` | Update an existing task's fields |
| `close_task` | Mark a task as complete |
| `reopen_task` | Reopen a completed task |
| `delete_task` | Permanently delete a task |
| `quick_add_task` | Create a task using natural language (e.g. "Buy milk tomorrow p1 #Shopping") |
| `search_tasks` | Search tasks using Todoist filter syntax (e.g. "today & p1", "overdue") |

### Projects (6 tools)

| Tool | Description |
|------|-------------|
| `list_projects` | List all projects |
| `get_project` | Get a single project by ID |
| `create_project` | Create a new project with name, color, and optional parent |
| `update_project` | Update a project's name or color |
| `delete_project` | Permanently delete a project |
| `archive_project` | Archive a project |

### Sections (4 tools)

| Tool | Description |
|------|-------------|
| `list_sections` | List sections, optionally filtered by project |
| `create_section` | Create a new section in a project |
| `update_section` | Rename a section |
| `delete_section` | Permanently delete a section |

### Labels (4 tools)

| Tool | Description |
|------|-------------|
| `list_labels` | List all personal labels |
| `create_label` | Create a new label |
| `update_label` | Update a label's name or color |
| `delete_label` | Permanently delete a label |

### Comments (4 tools)

| Tool | Description |
|------|-------------|
| `list_comments` | List comments on a task or project |
| `create_comment` | Add a comment to a task or project |
| `update_comment` | Update a comment's text |
| `delete_comment` | Permanently delete a comment |

### Reminders (3 tools)

| Tool | Description |
|------|-------------|
| `list_reminders` | List all reminders |
| `create_reminder` | Create a reminder for a task (supports natural language dates) |
| `delete_reminder` | Delete a reminder |

### Filters (4 tools)

| Tool | Description |
|------|-------------|
| `list_filters` | List all saved filters |
| `create_filter` | Create a saved filter with a query |
| `update_filter` | Update a filter's name or query |
| `delete_filter` | Permanently delete a filter |

### Stats (2 tools)

| Tool | Description |
|------|-------------|
| `get_productivity_stats` | Get karma score, streaks, and daily/weekly goal stats |
| `get_activity_log` | Get recent activity entries, optionally filtered by event type |

## Example Usage

Once configured, you can ask Claude things like:

- "What tasks do I have due today?"
- "Create a task to review the PR tomorrow with priority 1 in my Work project"
- "Show me all tasks labeled urgent"
- "Mark task XYZ as complete"
- "Add a section called 'In Progress' to my Work project"
- "What's my productivity karma?"

## Architecture

```
MCP Client (Claude) <--stdio/JSON-RPC--> todoist-mcp-server <--HTTPS--> Todoist REST API v1
```

- **Transport:** stdio (JSON-RPC)
- **API:** Todoist REST API v1 (`https://api.todoist.com/api/v1`)
- **Auth:** Bearer token via config file or env var
- **Error handling:** Friendly messages for auth errors, automatic retry on rate limits (429)

## Development

```bash
npm test            # run tests
npm run test:watch  # run tests in watch mode
npm run build       # compile TypeScript
npm start           # run the server
```

### Project Structure

```
src/
├── index.ts          # Entry point, MCP server setup, tool registration
├── config.ts         # Config file / env var loading
├── api.ts            # Todoist REST API client (fetch wrapper)
└── tools/
    ├── tasks.ts      # Task tools (9)
    ├── projects.ts   # Project tools (6)
    ├── sections.ts   # Section tools (4)
    ├── labels.ts     # Label tools (4)
    ├── comments.ts   # Comment tools (4)
    ├── reminders.ts  # Reminder tools (3)
    ├── filters.ts    # Filter tools (4)
    └── stats.ts      # Stats tools (2)
```

## License

MIT
