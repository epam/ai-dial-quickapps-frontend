export enum ToolsetTypes {
  DialMcp = 'dial-mcp',
  DialApp = 'dial-app',
  DialDeployment = 'dial-deployment',
  CodeInterpreter = 'predefined',
}

export enum DialDeploymentToolsetToolTypes {
  DialDeploymentSimple = 'dial-deployment-simple',
}

export enum DialDeploymentToolsetName {
  Default = 'dial-deployment-tool-set',
}

export enum CodeInterpreterTemplate {
  PyInterpreter = 'py_interpreter',
}

export enum SkillRefType {
  DialSkill = 'dial-skill',
}

export enum TimestampInjectionStrategy {
  ToolCall = 'tool_call',
}

export enum AttachmentStrategyType {
  LazyOnDemand = 'lazy_on_demand',
}

export enum SystemPromptType {
  Custom = 'custom',
}

export enum ContextType {
  File = 'file',
}

export interface OrchestratorAttachmentStrategy {
  type: AttachmentStrategyType.LazyOnDemand;
}

export interface RepresentationToolingFeature {
  add_attachment: true;
}

export interface WebFetchFeature {
  enabled: boolean;
}

interface FileContext {
  url: string;
  type: ContextType.File;
}

export interface DialDeploymentSimpleTool {
  type: DialDeploymentToolsetToolTypes.DialDeploymentSimple;
  deployment_id: string;
}

export interface DialDeploymentToolset {
  name: DialDeploymentToolsetName.Default;
  type: ToolsetTypes.DialDeployment;
  tools: DialDeploymentSimpleTool[];
}

export enum DialAppTransportType {
  MCP = 'mcp',
  ChatCompletion = 'chat-completion',
}

export interface DialAppToolset {
  name: string;
  deployment_id: string;
  type?: ToolsetTypes.DialApp;
  transport?: DialAppTransportType;
}

export interface MCPToolset {
  name?: string;
  type?: ToolsetTypes.DialMcp;
  deployment_id: string;
  description?: string;
}

export interface CodeInterpreterToolset {
  template_name: CodeInterpreterTemplate.PyInterpreter;
  type: ToolsetTypes.CodeInterpreter;
}

interface UnknownTool extends Record<string, unknown> {
  type?: string;
}

export interface UnknownToolset extends Record<string, unknown> {
  type?: string;
  tools?: UnknownTool[];
}

export type AnyToolset =
  DialDeploymentToolset | MCPToolset | CodeInterpreterToolset | DialAppToolset | UnknownToolset;

export interface ConversationStarter {
  title: string;
  text: string;
}

export interface ConversationStarters {
  intro_text?: string;
  chat_message_input_disabled?: boolean;
  auto_submit?: boolean;
  starters: ConversationStarter[];
}

export interface DialSkillRef {
  type: SkillRefType.DialSkill;
  url: string;
}

// `display_name` and parameter keys other than `temperature` are opaque to this app: it never
// offers UI to author them, only preserves whatever a hand-authored manifest already carries.
export interface OrchestratorDeploymentEntry {
  deployment_id: string;
  default?: boolean;
  display_name?: string;
  parameters?: Record<string, unknown>;
}

export interface QuickApp2Config {
  orchestrator: {
    // Omitted once `deployments` is written instead; never both are present at once.
    deployment?: {
      deployment_id: string;
      parameters?: {
        temperature: number;
      };
    };
    // Written instead of `deployment` once an author has attached additional models; never both.
    deployments?: OrchestratorDeploymentEntry[];
    system_prompt: {
      type: SystemPromptType.Custom;
      variables: object;
      content: string;
    };
    attachment_strategy?: OrchestratorAttachmentStrategy | null;
  };
  contexts: FileContext[];
  tool_sets: AnyToolset[];
  conversation_starters: ConversationStarters | null;
  input_attachment_types?: string[];
  max_input_attachments?: number;
  skills?: DialSkillRef[];
  features?: {
    timestamp?: {
      injection_strategy: TimestampInjectionStrategy.ToolCall;
    } | null;
    /** Not edited by the UI; kept only so a stored value round-trips unchanged on save. */
    dial_files?: object | null;
    representation_tooling?: RepresentationToolingFeature | null;
    web_fetch?: WebFetchFeature | null;
  };
}
