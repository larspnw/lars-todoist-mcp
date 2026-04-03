import * as fs from "node:fs";
import * as path from "node:path";
import * as os from "node:os";

export interface Config {
  apiToken: string;
}

const CONFIG_PATH = path.join(os.homedir(), ".todoist-mcp", "config.json");

export function loadConfig(): Config {
  if (fs.existsSync(CONFIG_PATH)) {
    const raw = fs.readFileSync(CONFIG_PATH, "utf-8");
    const parsed = JSON.parse(raw);
    if (parsed.apiToken) {
      return { apiToken: parsed.apiToken };
    }
  }

  const envToken = process.env.TODOIST_API_TOKEN;
  if (envToken) {
    return { apiToken: envToken };
  }

  throw new Error(
    "No API token found. Create ~/.todoist-mcp/config.json with {\"apiToken\": \"your-token\"} or set TODOIST_API_TOKEN env var."
  );
}
