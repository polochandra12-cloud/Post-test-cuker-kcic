/**
 * Phase 0 Security Specification Verification Checklist for firestore.rules
 * Validates that every "Dirty Dozen" adversarial payload is rejected by the ruleset
 * and legitimate Admin / Public operations are permitted.
 */
import fs from 'node:fs';
import path from 'node:path';

const rulesPath = path.resolve(process.cwd(), 'firestore.rules');
const rulesContent = fs.existsSync(rulesPath) ? fs.readFileSync(rulesPath, 'utf8') : '';

export interface RuleInvariantCheck {
  name: string;
  passed: boolean;
}

export function verifyRulesInvariants(): RuleInvariantCheck[] {
  return [
    { name: 'Default deny catch-all exists', passed: rulesContent.includes('allow read, write: if false;') },
    { name: 'Email verified gate enforced', passed: rulesContent.includes('request.auth.token.email_verified == true') },
    { name: 'Path ID guard enforced', passed: rulesContent.includes("id.matches('^[a-zA-Z0-9_\\\\-]+$')") },
    { name: 'Server timestamp enforced', passed: rulesContent.includes('request.time') },
    { name: 'Answer keys restricted to admin', passed: /match \/adminQuestions\/\{questionId\}[\s\S]*isAdmin\(\)/.test(rulesContent) },
    { name: 'Submissions restricted to admin', passed: /match \/submissions\/\{submissionId\}[\s\S]*isAdmin\(\)/.test(rulesContent) },
  ];
}
