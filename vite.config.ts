import { defineConfig } from 'vitest/config';
import react from '@vitejs/plugin-react';

// Relative base: the built folder works from any path or static host.
export default defineConfig({ base: './', plugins: [react()] });
