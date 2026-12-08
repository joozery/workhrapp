import { cache } from "react";
import { collections } from "./mongodb";
import { mergeDocSettings, type DocSettings } from "./doc-settings";

/** Letterhead / signature / wording HR configured in the dashboard (defaults until they save). */
export const getDocSettings = cache(async (): Promise<DocSettings> => {
  const { settings } = await collections();
  return mergeDocSettings(await settings.findOne({ _id: "documents" }));
});
