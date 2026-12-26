import "obsidian";

/*
 * Town Forge reads `app.plugins` to detect its companion plugins — Randomness,
 * Templater, Heraldry Weaver, TTRPG Tools: Maps — for the set-up checklist and
 * the export button. That property is real but undeclared in Obsidian's public
 * typings, so without this augmentation every use is a compile error (14 of
 * them) and the checklist code can't be type-checked at all.
 *
 * Types only. Narrow deliberately: these are the two members actually used, so
 * a typo in either is still caught.
 */
declare module "obsidian" {
  interface App {
    plugins: {
      /** Every installed plugin's manifest, keyed by plugin id. */
      manifests: Record<string, { id: string; name: string; version: string } | undefined>;
      /** Instances of *enabled* plugins only, keyed by plugin id. */
      plugins: Record<string, CompanionPlugin | undefined>;
    };
  }

  /**
   * The parts of other people's plugins Town Forge touches. We don't own these
   * shapes, so everything is optional and has to be checked before use.
   */
  interface CompanionPlugin {
    /** Randomness. */
    api?: {
      tables?: () => Promise<unknown[]> | unknown[];
      portraits?: { available: () => Promise<boolean> | boolean };
    };
    settings?: {
      /** Templater. */
      ignore_folders_on_creation?: { folder: string }[];
      trigger_on_file_creation?: boolean;
      /** TTRPG Tools: Maps. */
      icons?: { key: string }[];
    };
    save_settings?: () => unknown;
    saveSettings?: () => unknown;
  }
}
