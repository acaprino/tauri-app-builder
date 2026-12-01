import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";

const skills = JSON.parse(readFileSync(new URL("./skills.json", import.meta.url), "utf8"));
const policy = readFileSync(new URL("./policy.md", import.meta.url), "utf8");
const serverRoot = fileURLToPath(new URL("./skills/tauri-app-builder", import.meta.url));
const place = (value) => value.replaceAll("<package_root>", () => serverRoot);
const servers = [
  {
    "name": "tauri",
    "command": "npx",
    "args": [
      "-y",
      "@hypothesi/tauri-mcp-server@0.13.2"
    ],
    "env": {}
  }
].map((server) => ({...server, args: server.args.map(place),
  env: Object.fromEntries(Object.entries(server.env).map(([key, value]) => [key, place(value)]))}));

export default {
  id: "tauri-app-builder",
  async setup(ctx) {
    await ctx.skill.transform((editor) => {
      for (const skill of skills) {
        editor.add({...skill, path: fileURLToPath(new URL(skill.path, import.meta.url))});
      }
    });
    const appendPolicy = (event) => {
      if (!event.system.some((part) => part.type === "text" && part.text === policy)) {
        event.system.push({type: "text", text: policy});
      }
    };
    for (const kind of ["context", "compaction", "generate", "title"]) {
      await ctx.session.hook(kind, appendPolicy);
    }
    await ctx.mcp.transform((editor) => {
      for (const {name, command, args, env} of servers) {
        editor.set(name, {type: "local", command: [command, ...args], environment: env});
      }
    });
  },
};
