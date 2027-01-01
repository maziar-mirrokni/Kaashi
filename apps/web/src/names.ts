// Helpers for the names and messages the schema editor shows.

import { MAX_NAME_LENGTH, type SchemaIssue } from '@kaashi/shared';

/**
 * Suggests a name for a label, following the schema format's name rules:
 * "Contact e-mail" becomes `contact_e_mail`. A label that starts with a digit
 * keeps it, and the validator then reports the name as invalid.
 */
export function nameFromLabel(label: string): string {
  return label
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '') // drop accents: "Café" -> "Cafe"
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '_')
    .replace(/^_+|_+$/g, '')
    .slice(0, MAX_NAME_LENGTH)
    .replace(/_+$/, '');
}

/**
 * Rewrites a validator message for people: `fields[0]` becomes "field 1" and
 * `options[0]` "option 1".
 */
export function readableMessage(message: string): string {
  const text = message
    .replace(/fields\[(\d+)\]/g, (_, index: string) => `field ${Number(index) + 1}`)
    .replace(/options\[(\d+)\]/g, (_, index: string) => `option ${Number(index) + 1}`);
  if (text.startsWith('"" is not a valid name')) {
    return 'Enter a name';
  }
  if (text === 'must be true') {
    return 'This must be checked';
  }
  return text.charAt(0).toUpperCase() + text.slice(1);
}

/** Issues grouped by path, with readable messages; one message per path. */
export function issuesByPath(issues: readonly SchemaIssue[]): Map<string, string> {
  const byPath = new Map<string, string>();
  for (const issue of issues) {
    if (!byPath.has(issue.path)) {
      byPath.set(issue.path, readableMessage(issue.message));
    }
  }
  return byPath;
}
