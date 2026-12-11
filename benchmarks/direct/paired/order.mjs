const count = 100_000;
const leaders = ['prior', 'direct', 'direct', 'prior'];
export const orderings = Array.from({ length: 12 }, (_, index) => {
  const first = leaders[index % leaders.length];
  const next = first === 'prior' ? 'direct' : 'prior';
  return [[first, count], [next, count]];
});
