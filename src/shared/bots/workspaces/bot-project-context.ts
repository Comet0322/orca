export function normalizeBotProjectUpdate<
  T extends { projectId?: string | null; projectSecretGrants?: string[] }
>(existingProjectId: string | null | undefined, updates: T): T {
  return updates.projectId !== undefined &&
    updates.projectId !== (existingProjectId ?? null) &&
    updates.projectSecretGrants === undefined
    ? { ...updates, projectSecretGrants: [] }
    : updates
}
