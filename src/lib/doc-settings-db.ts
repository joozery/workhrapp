import { cache } from "react";
import { collections } from "./mongodb";
import { documentSettingsId, mergeDocSettings, type DocSettings } from "./doc-settings";

/** Letterhead / signature / wording HR configured in the dashboard (defaults until they save). */
export const getDocSettings = cache(async (branchId?: string): Promise<DocSettings> => {
  const { settings } = await collections();
  const defaultDocs = mergeDocSettings(await settings.findOne({ _id: documentSettingsId() }));
  if (!branchId) return defaultDocs;
  const branchDocs = await settings.findOne({ _id: documentSettingsId(branchId) });
  return branchDocs ? mergeDocSettings(branchDocs, defaultDocs) : defaultDocs;
});
