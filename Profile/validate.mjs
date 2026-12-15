import fs from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const CARDS_DIR = path.join(__dirname, 'cards');
const CONFIG_PATH = path.join(__dirname, 'config.json');

function getExpectedCards(config) {
  const baseNames = [
    'hero',
    'about',
    'tech-stack',
    'stats-overview',
    'stats-languages',
    'streak',
    'projects-heading',
    'project-shodhcode',
    'project-shree-academy',
    'project-llm-security',
    'project-repositories',
    'achievements',
    'connect-heading',
    'connect-github',
    'connect-linkedin',
    'connect-email',
    'footer'
  ];

  if (config.connect?.resume?.url && config.connect.resume.url.trim() !== '') {
    baseNames.push('connect-resume');
  }

  const files = [];
  for (const name of baseNames) {
    files.push(`${name}-dark.svg`, `${name}-light.svg`);
  }
  return files;
}

function validateSvgContent(filename, content) {
  const errors = [];

  if (!content.trim().startsWith('<svg')) {
    errors.push('Does not start with <svg');
  }
  if (!content.trim().endsWith('</svg>')) {
    errors.push('Does not end with </svg>');
  }
  if (!content.includes('xmlns="http://www.w3.org/2000/svg"')) {
    errors.push('Missing xmlns="http://www.w3.org/2000/svg"');
  }
  if (!/viewBox="0 0 \d+ \d+"/.test(content)) {
    errors.push('Missing or invalid viewBox');
  }
  if (/<script[\s>]/i.test(content) || /javascript:/i.test(content)) {
    errors.push('Contains forbidden JavaScript');
  }
  if (/<image[\s>]/i.test(content)) {
    errors.push('Contains external/embedded <image> tag');
  }
  if (/@import\s+url/i.test(content)) {
    errors.push('Contains external @import url');
  }
  if (!content.includes('@font-face') || !content.includes('data:font/')) {
    errors.push('Missing embedded base64 @font-face');
  }
  if (!content.includes('@keyframes')) {
    errors.push('Missing CSS @keyframes animations');
  }
  if (!content.includes('prefers-reduced-motion')) {
    errors.push('Missing @media (prefers-reduced-motion: reduce)');
  }

  // Check for raw unescaped ampersands outside XML entities
  const withoutEntities = content.replace(/&(amp|lt|gt|quot|apos|#\d+|#x[0-9a-fA-F]+);/g, '');
  if (withoutEntities.includes('&')) {
    errors.push('Contains unescaped "&" character');
  }

  return errors;
}

async function main() {
  const config = JSON.parse(await fs.readFile(CONFIG_PATH, 'utf8'));
  const expectedFiles = getExpectedCards(config);

  let hasError = false;
  let validatedCount = 0;

  for (const file of expectedFiles) {
    const filePath = path.join(CARDS_DIR, file);
    try {
      const content = await fs.readFile(filePath, 'utf8');
      const errors = validateSvgContent(file, content);
      const sizeKb = (Buffer.byteLength(content, 'utf8') / 1024).toFixed(1);
      if (errors.length > 0) {
        hasError = true;
        console.error(`FAIL ${file} (${sizeKb} KB): ${errors.join('; ')}`);
      } else {
        validatedCount++;
        console.log(`PASS ${file} (${sizeKb} KB)`);
      }
    } catch (err) {
      hasError = true;
      console.error(`MISSING ${file}: ${err.message}`);
    }
  }

  console.log(`\nValidated ${validatedCount}/${expectedFiles.length} SVG cards.`);
  if (hasError) {
    process.exitCode = 1;
  }
}

main();
