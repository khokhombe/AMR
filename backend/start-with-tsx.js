#!/usr/bin/env node
import { register } from 'tsconfig-paths';
import './dist/index.js';

register({
  baseUrl: './dist',
  paths: {
    '@/*': ['./*']
  }
});
