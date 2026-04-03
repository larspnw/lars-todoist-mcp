import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import { loadConfig } from "../src/config.js";
import * as fs from "node:fs";

vi.mock("node:fs");

describe("loadConfig", () => {
  const originalEnv = process.env;

  beforeEach(() => {
    process.env = { ...originalEnv };
    delete process.env.TODOIST_API_TOKEN;
  });

  afterEach(() => {
    process.env = originalEnv;
    vi.restoreAllMocks();
  });

  it("loads token from config file", () => {
    vi.mocked(fs.existsSync).mockReturnValue(true);
    vi.mocked(fs.readFileSync).mockReturnValue(
      JSON.stringify({ apiToken: "config-file-token" })
    );

    const config = loadConfig();
    expect(config.apiToken).toBe("config-file-token");
  });

  it("falls back to env var when config file missing", () => {
    vi.mocked(fs.existsSync).mockReturnValue(false);
    process.env.TODOIST_API_TOKEN = "env-token";

    const config = loadConfig();
    expect(config.apiToken).toBe("env-token");
  });

  it("throws when no config file and no env var", () => {
    vi.mocked(fs.existsSync).mockReturnValue(false);

    expect(() => loadConfig()).toThrow(
      "No API token found"
    );
  });

  it("throws when config file has no apiToken field", () => {
    vi.mocked(fs.existsSync).mockReturnValue(true);
    vi.mocked(fs.readFileSync).mockReturnValue(JSON.stringify({}));

    expect(() => loadConfig()).toThrow(
      "No API token found"
    );
  });
});
