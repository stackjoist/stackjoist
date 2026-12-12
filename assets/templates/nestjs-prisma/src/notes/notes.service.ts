import { Injectable, NotFoundException } from '@nestjs/common';
import type { Note } from '../generated/prisma/client.js';
import { isRecordNotFound } from '../prisma/prisma-errors.js';
import { PrismaService } from '../prisma/prisma.service.js';
import type {
  CreateNoteInput,
  ListNotesQuery,
  UpdateNoteInput,
} from './note.schemas.js';

/** The public shape of a note, kept separate from the database model on purpose. */
export interface NoteDto {
  id: string;
  title: string;
  body: string;
  createdAt: string;
  updatedAt: string;
}

export interface NotePage {
  items: NoteDto[];
  page: number;
  limit: number;
  total: number;
}

function toDto(note: Note): NoteDto {
  return {
    id: note.id,
    title: note.title,
    body: note.body,
    createdAt: note.createdAt.toISOString(),
    updatedAt: note.updatedAt.toISOString(),
  };
}

function notFound(): NotFoundException {
  return new NotFoundException('Note not found');
}

@Injectable()
export class NotesService {
  constructor(private readonly prisma: PrismaService) {}

  async list({ page, limit }: ListNotesQuery): Promise<NotePage> {
    const [items, total] = await this.prisma.$transaction([
      this.prisma.note.findMany({
        orderBy: [{ createdAt: 'desc' }, { id: 'desc' }],
        skip: (page - 1) * limit,
        take: limit,
      }),
      this.prisma.note.count(),
    ]);
    return { items: items.map(toDto), page, limit, total };
  }

  async get(id: string): Promise<NoteDto> {
    const note = await this.prisma.note.findUnique({ where: { id } });
    if (!note) throw notFound();
    return toDto(note);
  }

  async create(input: CreateNoteInput): Promise<NoteDto> {
    return toDto(await this.prisma.note.create({ data: input }));
  }

  async update(id: string, input: UpdateNoteInput): Promise<NoteDto> {
    try {
      return toDto(
        await this.prisma.note.update({ where: { id }, data: input }),
      );
    } catch (error) {
      if (isRecordNotFound(error)) throw notFound();
      throw error;
    }
  }

  async remove(id: string): Promise<void> {
    try {
      await this.prisma.note.delete({ where: { id } });
    } catch (error) {
      if (isRecordNotFound(error)) throw notFound();
      throw error;
    }
  }
}
