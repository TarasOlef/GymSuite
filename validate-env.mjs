import fs from 'fs';
import path from 'path';
import url from 'url';

const __dirname = path.dirname(url.fileURLToPath(import.meta.url));
const envPath = path.join(__dirname, '.env.local');

console.log("🔍 SRE Diagnostics: Checking .env.local for Supabase Variables...\n");

if (!fs.existsSync(envPath)) {
  console.error("❌ ERROR: .env.local file not found in project root.");
  process.exit(1);
}

const content = fs.readFileSync(envPath, 'utf8');
const lines = content.split('\n');

let hasUrl = false;
let hasAnonKey = false;
let errors = 0;

lines.forEach((line, index) => {
  const trimmed = line.trim();
  if (!trimmed || trimmed.startsWith('#')) return;

  const [key, ...valueParts] = trimmed.split('=');
  const value = valueParts.join('=');
  
  if (key === 'NEXT_PUBLIC_SUPABASE_URL' || key === 'NEXT_PUBLIC_SUPABASE_ANON_KEY') {
    if (key === 'NEXT_PUBLIC_SUPABASE_URL') hasUrl = true;
    if (key === 'NEXT_PUBLIC_SUPABASE_ANON_KEY') hasAnonKey = true;

    // Check for trailing spaces
    if (line.endsWith(' ') || line.endsWith('\r') || line.endsWith('\t')) {
      console.warn(`⚠️ Warning: '${key}' on line ${index + 1} has trailing whitespace or carriage returns. This breaks Edge runtime Parsing.`);
      errors++;
    }
    
    // Check for unnecessary quotes
    if ((value.startsWith('"') && value.endsWith('"')) || (value.startsWith("'") && value.endsWith("'"))) {
      console.warn(`⚠️ Warning: '${key}' on line ${index + 1} has surrounding quotes. Next.js sometimes handles these literally causing auth to fail.`);
      errors++;
    }
  }
});

if (!hasUrl) {
  console.error("❌ ERROR: NEXT_PUBLIC_SUPABASE_URL is missing.");
  errors++;
}
if (!hasAnonKey) {
  console.error("❌ ERROR: NEXT_PUBLIC_SUPABASE_ANON_KEY is missing.");
  errors++;
}

console.log("----------------------------------------");
if (errors === 0) {
  console.log("✅ SUCCESS: .env.local validation passed! Safe for Edge Runtime.");
} else {
  console.log(`⚠️ Completed with ${errors} warnings/errors. Please fix them to avoid parsing issues in Turbopack/Edge.`);
}
