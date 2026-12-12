import { describe, expect, it } from 'vitest';
import {
  createNoteSchema,
  listNotesQuerySchema,
  noteIdSchema,
  updateNoteSchema,
} from './note.schemas.js';

describe('note schemas', () => {
  it('trims the title and rejects unknown fields', () => {
    expect(createNoteSchema.parse({ title: '  Hi  ' })).toEqual({
      title: 'Hi',
    });
    expect(
      createNoteSchema.safeParse({ title: 'Hi', id: 'mine' }).success,
    ).toBe(false);
  });

  it('rejects blank and oversized titles', () => {
    expect(createNoteSchema.safeParse({ title: '   ' }).success).toBe(false);
    expect(createNoteSchema.safeParse({ title: 'x'.repeat(201) }).success).toBe(
      false,
    );
  });

  it('requires at least one field to update', () => {
    expect(updateNoteSchema.safeParse({}).success).toBe(false);
    expect(updateNoteSchema.parse({ body: '' })).toEqual({ body: '' });
  });

  it('accepts only UUIDs as ids', () => {
    expect(noteIdSchema.safeParse('not-a-uuid').success).toBe(false);
    expect(
      noteIdSchema.safeParse('3f2504e0-4f89-41d3-9a0c-0305e82c3301').success,
    ).toBe(true);
  });

  it('coerces and bounds pagination', () => {
    expect(listNotesQuerySchema.parse({})).toEqual({ page: 1, limit: 20 });
    expect(listNotesQuerySchema.parse({ page: '2', limit: '5' })).toEqual({
      page: 2,
      limit: 5,
    });
    expect(listNotesQuerySchema.safeParse({ limit: '101' }).success).toBe(
      false,
    );
    expect(listNotesQuerySchema.safeParse({ page: '0' }).success).toBe(false);
  });
});
