import fs from 'node:fs';
import path from 'node:path';

const root = process.cwd();
const configPath = path.join(root, 'BRANDING_CONFIG.json');
const config = JSON.parse(fs.readFileSync(configPath, 'utf8'));
const appName = String(config.appName || 'All Optics').trim();
const shortName = String(config.shortName || appName).trim();
const iconPath = String(config.iconPath || 'public/icons/icon.svg').replace(/\\/g, '/');
const publicIcon = iconPath.startsWith('public/') ? `/${iconPath.slice('public/'.length)}` : iconPath;

const brandingJs = `export const BRANDING = {\n  appName: ${JSON.stringify(appName)},\n  shortName: ${JSON.stringify(shortName)},\n  iconPath: ${JSON.stringify(publicIcon)},\n};\n`;
fs.mkdirSync(path.join(root, 'src/config'), { recursive: true });
fs.writeFileSync(path.join(root, 'src/config/branding.js'), brandingJs, 'utf8');

const manifestPath = path.join(root, 'public/manifest.json');
const manifest = JSON.parse(fs.readFileSync(manifestPath, 'utf8'));
manifest.name = appName;
manifest.short_name = shortName;
manifest.icons = [
  { src: publicIcon, sizes: 'any', type: publicIcon.endsWith('.svg') ? 'image/svg+xml' : 'image/png', purpose: 'any maskable' },
];
fs.writeFileSync(manifestPath, `${JSON.stringify(manifest, null, 2)}\n`, 'utf8');

const indexPath = path.join(root, 'index.html');
let index = fs.readFileSync(indexPath, 'utf8');
index = index.replace(/<title>.*?<\/title>/s, `<title>${appName}</title>`);
index = index.replace(/<meta name="application-name" content=".*?"\s*\/?>/s, `<meta name="application-name" content="${appName}" />`);
index = index.replace(/<link rel="icon" href=".*?"\s*\/?>/s, `<link rel="icon" href="${publicIcon}" />`);
fs.writeFileSync(indexPath, index, 'utf8');

console.log(`Branding updated: ${appName}`);
