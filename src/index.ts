#!/usr/bin/env node

import { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import { StdioServerTransport } from "@modelcontextprotocol/sdk/server/stdio.js";
import { loadConfig } from "./config.js";
import { TodoistApi } from "./api.js";
import { registerTaskTools } from "./tools/tasks.js";
import { registerProjectTools } from "./tools/projects.js";
import { registerSectionTools } from "./tools/sections.js";
import { registerLabelTools } from "./tools/labels.js";
import { registerCommentTools } from "./tools/comments.js";
import { registerReminderTools } from "./tools/reminders.js";
import { registerFilterTools } from "./tools/filters.js";
import { registerStatsTools } from "./tools/stats.js";

const config = loadConfig();
const api = new TodoistApi(config.apiToken);

const server = new McpServer({
  name: "todoist-mcp",
  version: "0.1.0",
});

registerTaskTools(server, api);
registerProjectTools(server, api);
registerSectionTools(server, api);
registerLabelTools(server, api);
registerCommentTools(server, api);
registerReminderTools(server, api);
registerFilterTools(server, api);
registerStatsTools(server, api);

const transport = new StdioServerTransport();
await server.connect(transport);
