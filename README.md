# Tauri App Builder has moved to Imago

[Imago](https://github.com/acaprino/imago) is the only source for the agent plugin, generator, desktop shell and native window library. This repository no longer ships a plugin or a marketplace.

## Switch to Imago

1. Remove the plugin and the marketplace source `acaprino/tauri-app-builder` from your host.
2. Follow the [Imago App Builder installation guide](https://github.com/acaprino/imago/blob/main/docs/app-builder.md#install-the-agent-plugin) to add `acaprino/imago`. For Muro, open `tauri-app-builder.mp` from the [Imago release](https://github.com/acaprino/imago/releases/latest).
3. Enable one instance of the `tauri` MCP server.

Use [Imago App Builder](https://github.com/acaprino/imago/blob/main/docs/app-builder.md) to create a desktop app or choose a Sigrid or web profile for mobile.
