// Each of the first three rounds balances engine position within both sizes.
// The last two reverse each other to keep cold-order bias small in five rounds.
const small = 10_000;
const large = 100_000;

export const engines = ['lumen', 'direct', 'lwc'];

export const orderings = [
  [['lumen', small], ['direct', small], ['lwc', small], ['direct', large], ['lwc', large], ['lumen', large]],
  [['lumen', large], ['direct', large], ['lwc', large], ['lwc', small], ['lumen', small], ['direct', small]],
  [['direct', small], ['lwc', small], ['lumen', small], ['lwc', large], ['lumen', large], ['direct', large]],
  [['direct', large], ['lumen', large], ['lwc', large], ['lwc', small], ['direct', small], ['lumen', small]],
  [['lumen', small], ['direct', small], ['lwc', small], ['lwc', large], ['lumen', large], ['direct', large]],
];
