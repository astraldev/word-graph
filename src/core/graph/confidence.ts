/**
 * How likely the first answer is right, from 0 to 1, given the scores of all answers, best first. It is
 * high when much supports the first and little supports the second. Squaring the doubt made it match
 * how often common words were right.
 */
export function readConfidence(scores: number[]): number {
  const [first, second = 0] = scores
  if (first === undefined) {
    return 0
  }
  const doubt = (second + 1) / (first + second + 1)
  return 1 - doubt ** 2
}
