import { hash } from 'node:crypto'

/**
 * Turn a text into a number of 52 bits, to find it again without keeping it. For a million texts, the
 * chance that any two get the same number is about 1 in 9,000.
 */
export function hashText(text: string): number {
  return Number.parseInt(hash('sha1', text, 'hex').slice(0, 13), 16)
}
