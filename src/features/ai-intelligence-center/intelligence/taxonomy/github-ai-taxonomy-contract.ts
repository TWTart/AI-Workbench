import "server-only";

export const GITHUB_AI_SUPPORTED_CATEGORY_SLUGS = Object.freeze([
  "ai-art",
  "video-generation",
  "ai-coding",
  "agent",
  "automation",
  "skill-discovery",
] as const);

export type GithubAiCategorySlug =
  (typeof GITHUB_AI_SUPPORTED_CATEGORY_SLUGS)[number];

export type GithubAiTaxonomyTextSignalType =
  | "repository-name"
  | "description";

export type GithubAiTaxonomyExactSignalType =
  | "github-topic"
  | "language";

export type GithubAiTaxonomyTextRuleDefinition<
  Category extends string = string,
> = Readonly<{
  id: string;
  category: Category;
  signal: GithubAiTaxonomyTextSignalType;
  matcher: "contains-phrase";
  terms: readonly string[];
  weight: number;
}>;

export type GithubAiTaxonomyExactRuleDefinition<
  Category extends string = string,
> = Readonly<{
  id: string;
  category: Category;
  signal: GithubAiTaxonomyExactSignalType;
  matcher: "exact";
  terms: readonly string[];
  weight: number;
}>;

export type GithubAiTaxonomyProfileRuleDefinition<
  Category extends string = string,
  ProfileId extends string = string,
> = Readonly<{
  id: string;
  category: Category;
  signal: "search-profile";
  matcher: "exact";
  terms: readonly ProfileId[];
  weight: number;
}>;

export type GithubAiTaxonomyRuleDefinition<
  Category extends string = string,
  ProfileId extends string = string,
> =
  | GithubAiTaxonomyTextRuleDefinition<Category>
  | GithubAiTaxonomyExactRuleDefinition<Category>
  | GithubAiTaxonomyProfileRuleDefinition<Category, ProfileId>;

export type GithubAiTaxonomyCategoryDefinition<
  Category extends string = string,
  ProfileId extends string = string,
> = Readonly<{
  slug: Category;
  displayName: string;
  description: string;
  registryOrder: number;
  rules: readonly GithubAiTaxonomyRuleDefinition<Category, ProfileId>[];
}>;

export type GithubAiTaxonomyClassificationPolicy = Readonly<{
  confidenceAggregation: "capped-sum-distinct-rules";
  maximumConfidence: 1;
  primaryMinimumConfidence: number;
  secondaryMinimumConfidence: number;
  primarySelection: "highest-confidence-then-registry-order";
  secondarySelection: "all-qualified-except-primary";
  multipleTermsInOneRuleCountOnce: true;
  requirePrimaryForSecondary: true;
}>;

export type GithubAiTaxonomyMatchedSignalPolicy = Readonly<{
  maximumSignalsPerCategory: number;
  storesRuleId: true;
  storesSignalType: true;
  storesBoundedEvidenceIdentifier: true;
  storesRawQuery: false;
  storesRawRepositoryText: false;
}>;

export type GithubAiTaxonomyUnclassifiedPolicy = Readonly<{
  representation: "empty-category-set";
  persistedCategoryValue: false;
  confidence: null;
}>;

export type GithubAiTaxonomyRegistryDefinition<
  Version extends string = string,
  Category extends string = string,
  ProfileId extends string = string,
> = Readonly<{
  version: Version;
  semanticContractVersion: "github-ai-intelligence-semantics-v1";
  textNormalization: "unicode-nfkc-lowercase-separators-to-space";
  categories: readonly GithubAiTaxonomyCategoryDefinition<
    Category,
    ProfileId
  >[];
  classificationPolicy: GithubAiTaxonomyClassificationPolicy;
  matchedSignalPolicy: GithubAiTaxonomyMatchedSignalPolicy;
  unclassifiedPolicy: GithubAiTaxonomyUnclassifiedPolicy;
}>;
