import { defineConfig } from '@playwright/test';

process.loadEnvFile('.dev.vars');

export default defineConfig({ testDir: 'tests', testMatch: '*.live.ts', fullyParallel: true });
