// src/tools/sections.ts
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

export function registerSectionTools(server: McpServer, api: TodoistApi): void {
  server.tool("list_sections", "List sections, optionally filtered by project",
    { project_id: z.string().optional().describe("Filter by project ID") },
    async (params) => {
      try {
        const query = params.project_id ? { project_id: params.project_id } : undefined;
        const sections = await api.get("/sections", query);
        return jsonText(sections);
      } catch (err) { return errorResult(err); }
    }
  );

  server.tool("create_section", "Create a new section in a project",
    { name: z.string().describe("Section name"), project_id: z.string().describe("Project ID") },
    async ({ name, project_id }) => {
      try {
        const section = await api.post("/sections", { name, project_id });
        return jsonText(section);
      } catch (err) { return errorResult(err); }
    }
  );

  server.tool("update_section", "Update a section's name",
    { section_id: z.string().describe("The section ID"), name: z.string().describe("New section name") },
    async ({ section_id, name }) => {
      try {
        const section = await api.post(`/sections/${section_id}`, { name });
        return jsonText(section);
      } catch (err) { return errorResult(err); }
    }
  );

  server.tool("delete_section", "Delete a section permanently",
    { section_id: z.string().describe("The section ID") },
    async ({ section_id }) => {
      try {
        await api.del(`/sections/${section_id}`);
        return jsonText({ status: "deleted", section_id });
      } catch (err) { return errorResult(err); }
    }
  );
}
