#!/usr/bin/env node

import { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import { StdioServerTransport } from "@modelcontextprotocol/sdk/server/stdio.js";
import { loadConfig } from "./config.js";
import { TodoistApi } from "./api.js";

const config = loadConfig();
const api = new TodoistApi(config.apiToken);

const server = new McpServer({
  name: "todoist-mcp",
  version: "0.1.0",
});

// Tools will be registered here by each tool module

const transport = new StdioServerTransport();
await server.connect(transport);
