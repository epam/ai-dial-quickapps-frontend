/**
 * DIAL Core can return a display name either as a plain string or as a
 * per-locale dictionary (e.g. `{ en: "...", fr: "..." }`) when the entity
 * was published with translations. Resolve with `getLocalizedText`.
 */
export type LocalizedText = string | Record<string, string>;

/** A `LocalizedText` field that may be absent, e.g. an optional General-step value. */
export type MaybeLocalizedText = string | LocalizedText | undefined;

export enum ApplicationStatus {
  Deployed = 'DEPLOYED',
  Deploying = 'DEPLOYING',
  Undeployed = 'UNDEPLOYED',
  Undeploying = 'UNDEPLOYING',
  Failed = 'FAILED',
  Redeployed = 'REDEPLOYED',
  Redeploying = 'REDEPLOYING',
}

export enum ToolsetAuthType {
  OAuth = 'OAUTH',
  ApiKey = 'API_KEY',
  None = 'NONE',
}

export enum ToolsetAuthStatus {
  SignedIn = 'SIGNED_IN',
  SignedOut = 'SIGNED_OUT',
  Failed = 'FAILED',
}

export interface ToolsetAuthSettings {
  authenticationType: ToolsetAuthType;
  /** Status at the level that applies: the user's own for public toolsets, the workspace's for private ones. */
  authStatus?: ToolsetAuthStatus;
  /** The user's personal credentials, when chat-api reported them. */
  userStatus?: ToolsetAuthStatus;
  /** The organization-wide credentials, when chat-api reported them. */
  globalStatus?: ToolsetAuthStatus;
  apiKeyHeader?: string;
}

export enum ToolsetCredentialsLevel {
  Global = 'GLOBAL',
  User = 'USER',
}

/** The loosely typed entity shape the form helpers read model/agent capabilities from. */
export interface DialAIEntityModel {
  applicationTypeSchemaId?: string;
  mcp?: boolean;
  features?: { mcp?: boolean };
  [key: string]: unknown;
}

export enum DialEntityType {
  Model = 'model',
  Application = 'application',
  Toolset = 'toolset',
  Skill = 'skill',
}

export interface DialModel {
  id: string;
  reference: string;
  name: LocalizedText;
  type: DialEntityType.Model | DialEntityType.Application;
  version?: string;
  iconUrl?: string;
  applicationTypeSchemaId?: string;
  mcp?: boolean;
  topics?: string[];
  features?: {
    temperature?: boolean;
    tools?: boolean;
    systemPrompt?: boolean;
    mcp?: boolean;
  };
  functionStatus?: ApplicationStatus;
  description?: string;
  updatedAt?: string | number;
  isUserFavorite?: boolean;
  isStarred?: boolean;
  inputAttachmentTypes?: string[];
  [key: string]: unknown;
}

export type ModelsMap = Record<string, DialModel>;

export interface DialToolset {
  id: string;
  reference: string;
  name: LocalizedText;
  type: DialEntityType.Toolset;
  version?: string;
  iconUrl?: string;
  mcp?: boolean;
  features?: { mcp?: boolean };
  authSettings?: ToolsetAuthSettings;
  description?: string;
  topics?: string[];
  updatedAt?: string | number;
  isUserFavorite?: boolean;
  isStarred?: boolean;
  [key: string]: unknown;
}

export type ToolsetsMap = Record<string, DialToolset>;

/** Defaults of the application type schema that the editor form edits. */
export interface ApplicationSchemaDefaults {
  deploymentId?: string;
  temperature?: number;
  conversationStarters?: {
    introText?: string;
    autoSubmit?: boolean;
    chatMessageInputDisabled?: boolean;
  };
  addAttachment?: boolean;
  webFetch?: boolean;
}

export interface DialApp {
  id: string;
  name: string;
  type?: string;
  applicationProperties?: unknown;
  applicationTypeSchemaId?: string;
  schemaDefaults?: ApplicationSchemaDefaults;
  mcp?: boolean;
  features?: { mcp?: boolean };
  sharedWithMe?: boolean;
  isShared?: boolean;
  [key: string]: unknown;
}

export interface AppSettings {
  dialCoreExternalUrl?: string;
  isCodeInterpreterEnabled?: boolean;
  isWebFetchEnabled?: boolean;
  isAddAttachmentEnabled?: boolean;
  allowedOrigins?: string[];
  defaultModelId?: string;
  dialAdminHost?: string;
  dialChatHost?: string;
}

export interface DialSkill {
  id: string;
  reference: string;
  name: string;
  type: DialEntityType.Skill;
  description?: string;
  /** DIAL Core bucket and bucket-relative path, used to address the skill's files. */
  bucket?: string;
  path?: string;
  /** Not in chat-api's skill metadata yet; set only when the listing supplies it. */
  version?: string;
  tags?: string[];
  updatedAt?: string | number;
  author?: string;
  isMy?: boolean;
  canEdit?: boolean;
  sharedWithMe?: boolean;
  isUserFavorite?: boolean;
  isStarred?: boolean;
  [key: string]: unknown;
}

export type SkillsMap = Record<string, DialSkill | undefined>;
