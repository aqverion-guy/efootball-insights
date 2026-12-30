import { readFileSync } from 'fs';
import { dirname, resolve } from 'path';
import { fileURLToPath } from 'url';
import { initializeApp, getApps, getApp } from 'firebase-admin/app';
import { getAuth } from 'firebase-admin/auth';

const configPath = resolve(dirname(fileURLToPath(import.meta.url)), '../../firebase-applet-config.json');
const firebaseConfig = JSON.parse(readFileSync(configPath, 'utf-8')) as { projectId: string };

const adminApp = getApps().length
  ? getApp()
  : initializeApp({
      projectId: firebaseConfig.projectId,
    });

export const adminAuth = getAuth(adminApp);
