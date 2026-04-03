// src/tools/projects.ts
import { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import { z } from "zod";
import { TodoistApi } from "../api.js";

function jsonText(data: unknown) {
  return { content: [{ type: "text" as const, text: JSON.stringify(data, null, 2) }] };
}

function errorResult(err: unknown) {
  const message = err instanceof Error ? err.message : String(err);
  return { isError: true, content: [{ type: "text" as const, text: message }] };
}

export function registerProjectTools(server: McpServer, api: TodoistApi): void {
  server.tool(
    "list_projects",
    "List all projects",
    {},
    async () => {
      try {
        const projects = await api.get("/projects");
        return jsonText(projects);
      } catch (err) {
        return errorResult(err);
      }
    }
  );

  server.tool(
    "get_project",
    "Get a single project by ID",
    { project_id: z.string().describe("The project ID") },
    async ({ project_id }) => {
      try {
        const project = await api.get(`/projects/${project_id}`);
        return jsonText(project);
      } catch (err) {
        return errorResult(err);
      }
    }
  );

  server.tool(
    "create_project",
    "Create a new project",
    {
      name: z.string().describe("Project name"),
      color: z.string().optional().describe("Project color"),
      parent_id: z.string().optional().describe("Parent project ID"),
    },
    async (params) => {
      try {
        const body: Record<string, unknown> = { name: params.name };
        if (params.color) body.color = params.color;
        if (params.parent_id) body.parent_id = params.parent_id;
        const project = await api.post("/projects", body);
        return jsonText(project);
      } catch (err) {
        return errorResult(err);
      }
    }
  );

  server.tool(
    "update_project",
    "Update an existing project",
    {
      project_id: z.string().describe("The project ID"),
      name: z.string().optional().describe("New project name"),
      color: z.string().optional().describe("New project color"),
    },
    async ({ project_id, ...fields }) => {
      try {
        const body: Record<string, unknown> = {};
        for (const [k, v] of Object.entries(fields)) {
          if (v !== undefined) body[k] = v;
        }
        const project = await api.post(`/projects/${project_id}`, body);
        return jsonText(project);
      } catch (err) {
        return errorResult(err);
      }
    }
  );

  server.tool(
    "delete_project",
    "Delete a project permanently",
    { project_id: z.string().describe("The project ID") },
    async ({ project_id }) => {
      try {
        await api.del(`/projects/${project_id}`);
        return jsonText({ status: "deleted", project_id });
      } catch (err) {
        return errorResult(err);
      }
    }
  );

  server.tool(
    "archive_project",
    "Archive a project",
    { project_id: z.string().describe("The project ID") },
    async ({ project_id }) => {
      try {
        await api.post(`/projects/${project_id}/archive`);
        return jsonText({ status: "archived", project_id });
      } catch (err) {
        return errorResult(err);
      }
    }
  );
}
