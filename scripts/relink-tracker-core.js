#!/usr/bin/env node

import { linkLocalTrackerCore } from './package-shared.js';

try {
  linkLocalTrackerCore();
} catch (error) {
  console.error(`❌ ${error.message}`);
  process.exit(1);
}
