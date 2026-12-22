import { neighbors, search } from "./pathfinding";

const maze = [
  ".............",
  ".##.##.##.##.",
  "......#......",
  ".#.##...##.#.",
  "...#..#..#...",
  ".#.##...##.#.",
  "......#......",
  ".##.##.##.##.",
  ".............",
];

export const cols = maze[0].length;
export const rows = maze.length;
export const walls = Uint8Array.from(maze.join("").split("").map(c => Number(c === "#")));
export const limit = 32;
export const initial = { player: cols * 4, runner: cols * 5 - 1, steps: 0, route: [] as number[] };

export function route(start: number, goal: number) {
  if (walls[goal] !== 0 || start === goal) return [];
  return search({ cols, rows, walls, start, goal }, "astar").path.slice(1);
}

export function advance(state: typeof initial) {
  if (!state.route.length || state.player === state.runner || state.steps >= limit) return state;
  const [player, ...rest] = state.route;
  const steps = state.steps + 1;
  let runner = state.runner;
  // The runner chooses the safest next tile by maze distance, every other step.
  if (player !== runner && steps % 2 === 0) {
    let distance = -1;
    for (const next of neighbors(runner, cols, rows)) {
      if (walls[next] || next === player) continue;
      const d = route(player, next).length;
      if (d > distance) {
        distance = d;
        runner = next;
      }
    }
  }
  return { player, runner, steps, route: player === runner || steps === limit ? [] : rest };
}
