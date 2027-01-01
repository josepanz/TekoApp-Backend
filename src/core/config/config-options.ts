import { ConfigModuleOptions } from '@nestjs/config';
import { APP_CONFIG } from './config-loader';
import { ENV_VALIDATION } from './env-validation';

export const configOptions: ConfigModuleOptions = {
  isGlobal: true,
  envFilePath: ['.env.local', '.env'],
  load: [ENV_VALIDATION, APP_CONFIG],
};
