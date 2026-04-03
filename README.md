# Todoist MCP Server

MCP server that exposes Todoist REST API v1 as 35 tools for AI assistants.

## Setup

1. Get your API token from [Todoist Integrations Settings](https://app.todoist.com/app/settings/integrations/developer)

2. Create config file:

```bash
mkdir -p ~/.todoist-mcp
echo '{"apiToken": "your-token-here"}' > ~/.todoist-mcp/config.json
```

Or set the environment variable:

```bash
export TODOIST_API_TOKEN="your-token-here"
```

3. Build:

```bash
npm install
npm run build
```

## Usage with Claude Code

Add to your Claude Code MCP config:

```json
{
  "mcpServers": {
    "todoist": {
      "command": "node",
      "args": ["/path/to/lars-todoist-mcp/dist/index.js"]
    }
  }
}
```

## Available Tools

**Tasks:** list_tasks, get_task, create_task, update_task, close_task, reopen_task, delete_task, quick_add_task, search_tasks

**Projects:** list_projects, get_project, create_project, update_project, delete_project, archive_project

**Sections:** list_sections, create_section, update_section, delete_section

**Labels:** list_labels, create_label, update_label, delete_label

**Comments:** list_comments, create_comment, update_comment, delete_comment

**Reminders:** list_reminders, create_reminder, delete_reminder

**Filters:** list_filters, create_filter, update_filter, delete_filter

**Stats:** get_productivity_stats, get_activity_log

## Development

```bash
npm test          # run tests
npm run test:watch # run tests in watch mode
npm run build     # compile TypeScript
npm start         # run the server
```
