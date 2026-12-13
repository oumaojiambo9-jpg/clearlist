import { existsSync } from 'node:fs';
import { loadEnvFile } from 'node:process';

if (!process.env.VERCEL && existsSync('.env')) loadEnvFile();
