# 🦆 Quest Forge for Eclipse Theia

A game master's workbench for duck-themed tabletop role-playing games, built on the
[Eclipse Theia Platform](https://theia-ide.org). It shows that Theia is a toolkit for
domain-specific tools and not only an IDE. Every panel is a small Theia extension.

The sample campaign, **The Great Breadcrumb Heist**, is in [`campaign/`](campaign).

## Run it

```bash
npm install          # Node 20+; native modules are approved in package.json "allowScripts"
npm run build        # compiles the quest-forge extension and bundles the browser app
npm start            # http://localhost:3000 with campaign/ as the workspace
```

To let other people on your network open it, for example an audience on their phones, run
`npm start --workspace browser-app -- --hostname 0.0.0.0`.

### Desktop app (macOS)

```bash
npm run build:electron        # compiles the extension and bundles the desktop app
npm run start:electron        # runs the desktop app from the build
npm run package:electron      # builds the DMG in electron-app/dist/
```

The desktop app bundles the sample campaign. On first launch it copies it to
`~/Documents/Quest Forge/The Great Breadcrumb Heist` and opens it. After that, it reopens the
last workspace. The build is unsigned and only for local use. Before giving it to others, set
a signing `identity` in [`electron-app/electron-builder.yml`](electron-app/electron-builder.yml)
and notarize it, or Gatekeeper will block it on other Macs. Both apps keep their settings in
`~/.quest-forge`.

`npm install` doesn't download Electron itself. If `npm run start:electron` reports a missing
Electron binary, run `node node_modules/electron/install.js` once.

### AI setup

For the `@NPC` agent you need an Anthropic API key. Set it in one of these ways:

- **Quest → Set Anthropic API Key…** in the app. It saves the key to your user settings.
- Add it to `~/.quest-forge/settings.json` yourself (**Preferences: Open Settings (JSON)**):
  ```json
  { "ai-features.anthropic.AnthropicApiKey": "sk-ant-..." }
  ```
- Set `ANTHROPIC_API_KEY` and accept the consent prompt. A desktop app started from Finder or
  the Dock doesn't see variables from your shell profile, so start it from a terminal in that case.

The key is stored in plain text. Theia 1.77 hides AI settings from the Settings editor and moves
them to the AI Configuration view in `@theia/ai-ide`. Quest Forge leaves that package out because
it adds IDE coding agents, so use the options above instead. The agent uses the
`default/universal` model alias, which resolves to Claude Opus 5.5.

## What's inside

| Feature | Theia API it shows | Source |
|---|---|---|
| `.quest` language: headings, dice, NPC mentions, encounters | TextMate grammar via `LanguageGrammarDefinitionContribution` | [`language/quest-grammar-contribution.ts`](quest-forge/src/browser/language/quest-grammar-contribution.ts) |
| Hover a die to roll it, 🎲 and ⚔️ code lenses, `@` NPC completion | Monaco language providers | [`language/quest-language-features.ts`](quest-forge/src/browser/language/quest-language-features.ts) |
| Dice Log and the last roll in the status bar | `OutputChannelManager`, `StatusBar` | [`dice/dice-log.ts`](quest-forge/src/browser/dice/dice-log.ts) |
| Encounter validator: deadly, hard and trivial fights, unknown NPCs, odd dice | `ProblemManager` markers, shown in the Problems view and as squiggles | [`validator/encounter-validator.ts`](quest-forge/src/browser/validator/encounter-validator.ts) |
| Initiative tracker with turn order, HP and round counter | `ReactWidget`, `AbstractViewContribution`, commands, keybindings, menus | [`initiative/`](quest-forge/src/browser/initiative) |
| Duck sheets: a form editor for `*.duck.json` that auto-saves to the JSON file | `WidgetOpenHandler`, `FileService` | [`sheets/`](quest-forge/src/browser/sheets) |
| `@NPC` chat agent that reads dossiers, looks up the party and rolls NPC checks | Theia AI: `AbstractStreamParsingChatAgent`, `ToolProvider` | [`npc/`](quest-forge/src/browser/npc) |
| "Pond at Dusk" theme, Quest menu, no IDE clutter (no debug, SCM or terminal) | `MonacoThemingService`, app `package.json` | [`branding/pond-theme.ts`](quest-forge/src/browser/branding/pond-theme.ts), [`browser-app/package.json`](browser-app/package.json) |

## 5-minute demo script

1. **The pitch.** "This is Theia, and it is not an IDE." Point at the Quest menu, the theme
   and the absence of debug and Git panels.
2. **Dice.** In `sessions/01-the-great-breadcrumb-heist.quest`, hover `d20+1` to preview a roll.
   Then click a 🎲 lens and watch the **Dice Log** and the status bar. Roll `3dQ`, the Quack Die.
3. **Validation.** Open the Problems view: *The Heron's Shadow* is **DEADLY**. Delete one
   `Heron Squire` from the `foes:` line and the error drops to a warning as you type.
   Press `Ctrl+Z` to undo.
4. **Cross-file reactions.** Open `party/sir-waddlesworth.duck.json`, which opens as a form,
   and click **Level +**. The encounter becomes "hard" and the code lens label updates. Click
   **JSON** to show it's the same file.
5. **Combat.** Click **⚔️ Start encounter** above an encounter. The initiative tracker fills,
   the Dice Log shows the order, and `Cmd/Ctrl+Alt+N` or the status bar advances turns.
   Shift-click `−` to deal 5 damage.
6. **AI.** In the AI Chat, NPC is the default agent:
   *"Grimble, where did you get these royal crumbs?"* Then try *"Pip tries to con Madame Mallard
   into handing over her vault key."* The agent loads the dossier, rolls the NPC's Insight
   check, which shows up in the Dice Log, and guards the secrets.

Keyboard: `Cmd/Ctrl+Alt+R` rolls dice, and `Cmd/Ctrl+Alt+N` moves to the next turn.

## Project layout

```
quest-forge/     the Theia extension (ESM, TypeScript)
  src/common/    dice engine and .quest parser (no Theia dependencies)
  src/browser/   frontend contributions, widgets, the AI agent and tools
  src/node/      backend contribution that seeds the sample campaign in the desktop app
browser-app/     the Theia browser application (package.json is the app definition)
electron-app/    the Theia desktop application and its electron-builder packaging
campaign/        the sample workspace: sessions, party sheets and NPC dossiers
```

## License

Copyright (C) 2026 Ivar Grimstad and others.

Quest Forge is licensed under the [Eclipse Public License 2.0](LICENSE)
(`SPDX-License-Identifier: EPL-2.0`). This covers the source code, the sample campaign in
`campaign/` and the icons.
