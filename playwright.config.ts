import { defineConfig } from '@playwright/test';
export default defineConfig({
 testDir:'./tests/e2e/u1', fullyParallel:false, workers:1, retries:0,
 use:{baseURL:'http://127.0.0.1:3000', headless:true, channel:'chrome'},
 webServer:{command:'bun tests/u1-server.ts',url:'http://127.0.0.1:3000',timeout:45000,reuseExistingServer:false}
});
