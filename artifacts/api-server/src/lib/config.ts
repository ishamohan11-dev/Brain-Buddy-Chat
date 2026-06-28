import configJson from "../config.json";

export interface AppConfig {
  assistant_name: string;
  welcome_message: string;
  assistant_instructions: string;
  model: string;
  vector_store_id: string;
  suggested_prompts: string[];
}

export const appConfig: AppConfig = configJson as AppConfig;
