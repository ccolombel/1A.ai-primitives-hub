# Marketplace

Open it from the Activity Bar, or open the Command Palette (`Ctrl+Shift+P` on
Windows/Linux or `Cmd+Shift+P` on macOS) and run
**AI Primitives Hub: Focus On Marketplace View**.

## Browsing

- **Search** — Filter by name, description, tags, and indexed primitive content
- **Filter by Type** — Prompts, Instructions, Chat Modes, Agents
- **Filter by Tags** — Multiple tags use OR logic
- **Filter by Source** — Show bundles from specific repositories
- **Installed Only** — Show only installed bundles

If no active hub is configured, the Marketplace shows a hub setup banner
even when a manually added source already provides skills or bundles.
For previously completed or interrupted setup, click **Configure Hub** to choose
a hub. The banner appears after your existing skill and bundle cards.
Adding a standalone source does not configure a hub. The banner is cleared once
a hub is active and setup is complete.
If a hub is already active but setup was interrupted, the banner acknowledges
the configured hub; click **Configure Hub** to resume setup.

The marketplace builds the primitive index on demand when you search. To start a
rebuild explicitly, open the Command Palette and run **AI Primitives Hub:
Rebuild Primitive Index**. The index is also rebuilt automatically after source
syncs and bundle installation changes. `awesome-copilot` and
`awesome-copilot-plugin` sources are intentionally excluded from primitive
indexing; they remain available to the regular bundle catalog.

## Installing

1. Click bundle tile to view details
2. Click **Install** (or **Update** if newer version exists)
3. Badge shows "✓ Installed" with version

## Evaluation Quality (Prototype)

Bundles with evaluated primitives show an **Evaluated** badge on their marketplace card. It draws the share of checks met without the skill and with it (for example 71% → 95%); hover over the badge to see how it was measured.

Click on a bundle to open its **Quality** section. It answers three questions, each with a number and a small chart:
- **Does it help?** The share of checks met with the skill and without it, with the range over the trials.
- **Is it used at the right time?** How often the agent picked the skill when it should, and when it should not (when measured).
- **Is this version better?** The change since the previous version, and which answer a blind judge preferred.

Below them, a line says how it was measured (cases, trials, model, tool), followed by **Open full report** and **Open eval cases**.

> Screenshot placeholder: the bundle details panel showing the Quality section with its three tiles: "Does it help?" with the with/without range chart, "Is it used at the right time?" with the triggering dots, and "Is this version better?" with the versions on one axis and the blind comparison bar.

> **Note:** This is a prototype. Results come from LLM-graded runs with one model, aggregated over one or more independent trials; treat them as indicative.

## Updates

- **Check for updates:** Right-click a bundle and select **Check for Updates**.
- **Update all:** Open the Command Palette (`Ctrl+Shift+P` on Windows/Linux or
  `Cmd+Shift+P` on macOS) and run **AI Primitives Hub: Update All Bundles**.

Auto-update settings in `File → Preferences → Settings → AI Primitives Hub`:

| Setting | Default |
|---------|---------|
| `updateCheck.enabled` | `true` |
| `updateCheck.frequency` | `daily` |
| `updateCheck.autoUpdate` | `false` |

## Uninstalling

Marketplace → Installed checkbox → Click bundle → Uninstall

## See Also

- [Sources](./sources.md) — Add prompt sources
- [Configuration](./configuration.md) — Extension settings
