import { expressMongoose } from './express-mongoose/recipe.js';
import { nestjsPrisma } from './nestjs-prisma/recipe.js';
import { nextjs } from './nextjs/recipe.js';
import type { Recipe } from './types.js';
import { viteReact } from './vite-react/recipe.js';

/** Recipes shipped with this version. Recipes are added here only once verified (see docs/TASKS.md). */
export const recipes: readonly Recipe[] = [expressMongoose, viteReact, nextjs, nestjsPrisma];
