import 'dotenv/config';
import { z } from 'zod';

const envSchema = z.object({
  PORT: z
    .string()
    .default('3000')
    .transform((val) => parseInt(val, 10)),
  NODE_ENV: z.enum(['development', 'production', 'test']).default('development'),
  KAMASUTA_BASE_URL: z.string().url({
    message: 'KAMASUTA_BASE_URL must be a valid URL',
  }),
  KAMASUTA_EMAIL: z.string().min(1, {
    message: 'KAMASUTA_EMAIL is required',
  }),
  KAMASUTA_PASSWORD: z.string().min(1, {
    message: 'KAMASUTA_PASSWORD is required',
  }),
  DATABASE_URL: z.string().min(1, {
    message: 'DATABASE_URL is required',
  }),
  ANALYTICS_IP_HASH_SECRET: z.string().optional(),
  JWT_ACCESS_SECRET: z.string().optional(),
  JWT_REFRESH_SECRET: z.string().optional(),
});

const parsedEnv = envSchema.safeParse(process.env);

if (!parsedEnv.success) {
  console.error('Invalid environment variables:');
  console.error(parsedEnv.error.flatten().fieldErrors);
  process.exit(1);
}

export const config = parsedEnv.data;
