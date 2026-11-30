# UI Components

## Marketplace View

WebView-based marketplace with tiles, search, and filters.

### Architecture

```mermaid
graph TD
    A["Webview (HTML/JS)<br/>Search | Filters | Bundle Tiles"] 
    B["MarketplaceViewProvider<br/>(TypeScript)"]
    C["RegistryManager"]
    
    A -->|postMessage| B
    B --> C
```

### Message Types

| Message | Direction | Purpose |
|---------|-----------|---------|
| `bundlesLoaded` | Host → Webview | Send bundle data |
| `refresh` | Webview → Host | Refresh bundle list |
| `install` | Webview → Host | Install bundle |
| `installVersion` | Webview → Host | Install specific version |
| `update` | Webview → Host | Update bundle |
| `uninstall` | Webview → Host | Uninstall bundle |
| `openDetails` | Webview → Host | Open bundle details |
| `openPromptFile` | Webview → Host | Open prompt file |
| `getVersions` | Webview → Host | Get available versions |
| `toggleAutoUpdate` | Webview → Host | Toggle auto-update |
| `openSourceRepository` | Webview → Host | Open source repo |
| `openExternalLink` | Webview → Host | Open a README link externally (prompts user) |

### Interaction Flow

1. User opens Marketplace
2. `resolveWebviewView()` called
3. `searchBundles({})` fetches bundles
4. `postMessage({type: 'bundlesLoaded'})` sends to webview
5. Webview renders tiles
6. User clicks Install → `postMessage({type: 'install'})`
7. Host calls `RegistryManager.installBundle()`
8. Success → refresh tiles with installed badge

### README Rendering

Bundle README markdown is rendered to HTML in the details panel via `markdown-it` and sanitized with `sanitize-html` (`getMarkdownRender`). Links (`<a>`) are preserved and tagged with a `data-external-link` attribute. The details webview intercepts clicks on these links and sends an `openExternalLink` message; the host then prompts the user for confirmation before opening the URL with `vscode.env.openExternal`. Images remain HTTPS-only to match the webview CSP; links may use `https`, `http`, or `mailto`.

### Progressive Loading on Source Sync

Sources sync in parallel (`Promise.allSettled`), and each fires `RegistryManager.onSourceSynced` as its bundles are cached — large skills sources stream multiple partial batches as they parse. The marketplace renders bundles as soon as **any** source has cached them, rather than waiting for all sources to finish. Two mechanisms cooperate in `MarketplaceViewProvider`:

- **`handleSourceSynced` throttle (leading + trailing, 500ms)** — the leading edge renders immediately when a burst starts; the trailing edge picks up whatever arrived during the window. This rate-limits renders to avoid flicker when a source streams many partial batches.
- **`loadBundles` coalescing** — `loadBundles` reads the full cache (`searchBundles({ cacheOnly: true })`) and posts one `bundlesLoaded` message. If it is called while a load is already in flight (e.g. the throttle's trailing edge racing the 100ms bootstrap load or the webview's self-`refresh`), it sets a pending flag and re-runs exactly once when the current load finishes, instead of dropping the request. This guarantees the latest cache always renders — without it, the first source's bundles could stay hidden until a later source re-armed the throttle.

## Tree View

Hierarchical view displaying profiles, bundles, and sources with two view modes: "All Hubs" and "Favorites".

### Structure

The tree view has two modes controlled by `toggleViewMode()`:

#### All Hubs Mode (Default)
```mermaid
graph TD
    A["📁 Shared Profiles"] 
    B["📦 Installed Bundles"]
    C["📁 Sources"]
    
    A --> D["Hub Name 1"]
    A --> E["Hub Name 2"]
    D --> F["📁 Folder (if nested)"]
    D --> G["🔷 Profile Name"]
    F --> H["🔷 Nested Profile"]
    G --> I["📦 Profile Bundle"]
    
    B --> J["✅ bundle-name (v1.0.0)"]
    B --> K["⬆️ updatable-bundle (v1.0.0 → v1.1.0)"]
    B --> L["🔄 auto-update-bundle (v1.0.0)"]
    
    C --> M["📡 source-name"]
    C --> N["➕ Add Source..."]
```

#### Favorites Mode
```mermaid
graph TD
    A["⭐ Favorites"]
    B["📦 Installed Bundles"] 
    C["📁 Sources"]
    
    A --> D["Active Profile"]
    A --> E["Hub Name (favorites only)"]
    A --> F["📁 Local Profiles"]
    A --> G["➕ Create New Profile..."]
    
    D --> H["🔷 Current Active Profile"]
    D --> I["None"]
    
    E --> J["⭐ 🔷 Favorited Hub Profile"]
    F --> K["🔷 Local Profile"]
    
    B --> L["✅ bundle-name (v1.0.0)"]
    C --> M["📡 source-name"]
```

### Components

| Component | Responsibility |
|-----------|---------------|
| **RegistryTreeProvider** | Main tree data provider implementing `vscode.TreeDataProvider<RegistryTreeItem>` |
| **RegistryTreeItem** | Individual tree nodes extending `vscode.TreeItem` with type, data, and context |
| **TreeItemType** | Enum defining 20+ node types (profiles, hubs, bundles, sources, folders, etc.) |

### Key Features

#### View Mode Toggle
- **All Hubs Mode**: Shows all imported hubs and their profiles
- **Favorites Mode**: Shows only favorited profiles, active profile section, and local profiles
- Toggle via `promptRegistry.toggleProfileView` command in view title

#### Bundle Status Indicators
- **✅**: Installed bundle (up-to-date)
- **⬆️**: Update available
- **🔄**: Auto-update enabled
- Version display shows current version or "current → latest" when updates available

#### Hub Source Loading Progress
- `LoadHubSourcesOptions.onProgress` reports bounded, monotonic source-work percentages. Registration-only loads use one unit per declaration; progressive loads reserve two fixed units per declaration (registration and sync). Skips, updates and registration failures settle the unused sync unit; sync failures also settle their work. Empty hubs report 0% then 100%. Observer exceptions are isolated from loading.
- `HubManager.getHubLoadingProgress()` and `onHubLoadingProgressChanged` expose transient per-hub state for import, activation and source reloads. Run tokens reject stale updates/cleanup from overlapping runs; completion/failure clears state even when callers do not await the final milestone.
- `RegistryTreeProvider` coalesces progress refreshes with its existing leading/trailing throttle. Hub rows show whole-number percentage text in the description after the label, leaving the hub icon unchanged. `[Active]` remains visible throughout loading for the selected hub (for example, `[Active] 25%`); the active context value remains unchanged for menu actions. Recreated rows remove the percentage once progress is absent.
- Both All Hubs and Favorites apply `[Active]` and the `hub_active` menu context before appending progress. Active-hub changes refresh immediately, including when source loading is disabled or no sources are available; the provider disposes this subscription with its other listeners.
- After deleting an active hub, `HubManager` selects a remaining hub. If replacement listing or activation fails, it clears the deleted hub's stale selection through `setActiveHub()` so active-change observers are notified, without clearing a different concurrent selection. Successful storage deletion always emits `onHubDeleted`, even if replacement recovery fails. Bulk hub deletion is serialized so a promoted hub cannot remain selected after its subsequent deletion.

#### Profile Organization
- **Hub Profiles**: Organized by hub with folder structure support
- **Local Profiles**: User-created profiles stored locally
- **Active Profile**: Special section showing currently active profile
- **Favorites**: Star-marked hub profiles for quick access

#### Context Menus
Extensive right-click menus defined in `package.json` with context-sensitive actions:

| Context Value | Available Actions |
|---------------|-------------------|
| `profile`, `profile-active` | Activate, Deactivate, Edit, Export, Delete |
| `hub_profile` | Activate, Deactivate, Edit, Export, Delete, Toggle Favorite, Open Repository |
| `installed_bundle_*` | View, Update, Check Updates, Enable/Disable Auto-Update, Uninstall, Open Repository |
| `source` | Edit, Sync, Remove, Toggle, Open Repository |
| `hub` | Sync, Delete, Open Repository |

### Implementation Details

#### Tree Data Provider
- Implements `vscode.TreeDataProvider<RegistryTreeItem>`
- Registered as `promptRegistryExplorer` in `package.json`
- Supports collapse/expand states and refresh events
- Throttled refresh on source sync events (leading + trailing, 500ms); `refresh()` fires `onDidChangeTreeData` so VS Code re-queries lazily

#### Event Handling
Listens to multiple registry and hub manager events:
- Bundle events: installed, uninstalled, updated
- Profile events: activated, deactivated, created, updated, deleted
- Source events: added, removed, updated, synced
- Hub events: imported, deleted, synced, favorites changed, active hub changed, loading progress changed (throttled)

#### Update Detection
- Tracks available updates via `onUpdatesDetected()`
- Maps bundle IDs to `UpdateCheckResult` objects
- Updates tree icons and descriptions when updates available
- Integrates with auto-update preferences

#### Tree Item Types
20+ distinct `TreeItemType` enum values including:
- Root sections: `PROFILES_ROOT`, `HUBS_ROOT`, `FAVORITES_ROOT`, `INSTALLED_ROOT`, `SOURCES_ROOT`
- Profile items: `PROFILE`, `HUB_PROFILE`, `PROFILE_BUNDLE`, `CREATE_PROFILE`
- Bundle items: `INSTALLED_BUNDLE`, `BUNDLE`
- Hub items: `HUB`, `PROFILE_FOLDER`, `LOCAL_PROFILES_FOLDER`
- Source items: `SOURCE`, `ADD_SOURCE`
- Discovery items: `DISCOVER_ROOT`, `DISCOVER_CATEGORY`, etc.

## Evaluation Quality UI (Prototype)

The marketplace displays LLM evaluation results for primitives when the bundle's `deployment-manifest.yml` includes an `evals` property.

### Evaluated Badge

Appears on bundle tiles when evaluation data is present.
- **One primitive with both scores:** a pill labelled "Evaluated", then a small line from the without-skill score (hollow point, e.g. "71%") to the with-skill score (filled point, "95% with skill"). `role="img"` with an `aria-label` such as "Evaluated: 71% of checks met without the skill, 95% with it".
- **No without-skill score:** text, "Evaluated · 87% pass".
- **Multiple primitives:** text, "Evaluated · 2 primitives".
- **Tooltip** (native `title`, shown on hover only): "Eval results: share of checks met, 8 cases × 3 trials · gpt-6-luna, LLM-graded · 2026-11-27" (the trials part only when trials exist).

### Quality Section

Rendered in the bundle details panel when evaluation data is present. Per primitive, a header (id, kind, "v0.2.0 · measured 2026-11-27") and up to three tiles, each answering one question with a number and a chart that has a text alternative:

| Tile | Shown when | Content |
|---|---|---|
| Does it help? | always | With-skill share of checks met, gain in points, a range chart (mean point and lowest–highest trial band) for with and without the skill; a baseline blind result ("Blind judge preferred the skill in 6 of 8") |
| Is it used at the right time? | activation data exists | Picked when it should (dots: filled = picked, dashed = missed) and when it should not (red = wrongly picked); read from session logs, no judge |
| Is this version better? | a previous score exists | Gain vs the previous version, every history entry on the same axis (oldest first), the regression blind result as a wins/ties/losses bar |

Charts share one percent axis that starts at 50%, or at the nearest lower ten below the smallest value shown. Positions are CSS percentages of that axis, so the charts follow any panel width; tiles wrap to fewer columns in a narrow panel. Colors come from the VS Code theme (`--vscode-charts-*`, `--vscode-descriptionForeground`).

Below the tiles:
- **How it was measured:** cases × trials, "graded by an LLM (models)", triggering source, harness, framework, tokens and model API time.
- **Buttons:** "Open full report" (HTTPS only) and "Open eval cases" when `suite.path` is present (set by `eval summarize` from `--evals-file`):
  - Opens local file in workspace if found
  - Uses `gsf.skillEditor.evals` custom editor if installed (wherka extension)
  - Falls back to default text editor if custom editor not available
  - Falls back to GitHub blob URL with confirmation modal if file not found locally
  - Shows info message to open repository in VS Code if no other option available
- **Caveat:** trial count, grading method and prototype status, e.g. "3 trials, one model, LLM-graded. [activation note] Prototype."

### Implementation

**View Model:**
- `eval-quality-view.ts`: Transforms `EvalSummary` into presentation-ready `EvalQualityView`
- Formats numbers, creates caveat/trialsRange lines, describes badge
- Provides chart numbers: `range` (percent mean/min/max per arm), `activationCounts`, `blindCounts`, `previous`, `axisMin`

**Rendering:**
- `eval-quality-section.ts`: Renders HTML for Quality section (tiles, range charts, dots, split bar)
- `marketplace.js` `renderEvalBadge()`: renders the card badge
- HTML-escapes all untrusted content (models, harness, URLs)
- Validates report URLs (HTTPS only)

**Data Flow:**
1. `deployment-manifest.yml` contains `evals` property (embedded by `bundle build --eval-summary`)
2. Marketplace loads manifest with `BundleMetadataReader`
3. View model transforms to `EvalQualityView`
4. Renderer creates HTML for details panel

## See Also

- [Installation Flow](./installation-flow.md) — What happens on install
- [User Guide: Marketplace](../../user-guide/marketplace.md) — User documentation
