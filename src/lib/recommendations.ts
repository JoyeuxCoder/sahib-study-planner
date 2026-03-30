const CONFIDENCE_WEIGHTS: Record<number, number> = {
  1: 5,
  2: 4,
  3: 3,
  4: 2,
  5: 1,
};

export function calculateRecommendedBlocks(
  subjects: { id: string; confidence: number }[],
  totalWeeklyBlocks: number
): Record<string, number> {
  if (subjects.length === 0) return {};
  const totalWeight = subjects.reduce(
    (sum, s) => sum + (CONFIDENCE_WEIGHTS[s.confidence] || 3),
    0
  );
  const result: Record<string, number> = {};
  subjects.forEach((s) => {
    const weight = CONFIDENCE_WEIGHTS[s.confidence] || 3;
    result[s.id] = Math.round((weight / totalWeight) * totalWeeklyBlocks);
  });
  return result;
}
