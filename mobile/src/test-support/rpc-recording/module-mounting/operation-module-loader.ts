/** One anchored in-memory source edit, resolved by the caller so the loader needs no mutant table. */
export type OperationMutation = {
  name: string
  /** Suffix of the mounted source file the anchor belongs to. */
  file: string
  before: string
  after: string
}

// Share delivery ambiguity’s WeakSet registry; evaluating another copy would turn marked unknown deliveries into definite failures.
