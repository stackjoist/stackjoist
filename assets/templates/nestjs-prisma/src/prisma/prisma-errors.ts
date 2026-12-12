import { Prisma } from '../generated/prisma/client.js';

/** P2025: the record an update or delete needed does not exist. */
export function isRecordNotFound(error: unknown): boolean {
  return (
    error instanceof Prisma.PrismaClientKnownRequestError &&
    error.code === 'P2025'
  );
}
