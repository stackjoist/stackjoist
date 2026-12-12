import {
  Body,
  Controller,
  Delete,
  Get,
  HttpCode,
  Param,
  Patch,
  Post,
  Query,
} from '@nestjs/common';
import {
  type CreateNoteInput,
  createNoteSchema,
  type ListNotesQuery,
  listNotesQuerySchema,
  noteIdSchema,
  type UpdateNoteInput,
  updateNoteSchema,
} from './note.schemas.js';
import { type NoteDto, type NotePage, NotesService } from './notes.service.js';

// Every input is validated by the global StandardSchemaValidationPipe (src/app.setup.ts)
// against the schema given here; invalid input never reaches the service.
@Controller('api/notes')
export class NotesController {
  constructor(private readonly notes: NotesService) {}

  @Get()
  list(
    @Query({ schema: listNotesQuerySchema }) query: ListNotesQuery,
  ): Promise<NotePage> {
    return this.notes.list(query);
  }

  @Get(':id')
  get(@Param('id', { schema: noteIdSchema }) id: string): Promise<NoteDto> {
    return this.notes.get(id);
  }

  @Post()
  create(
    @Body({ schema: createNoteSchema }) input: CreateNoteInput,
  ): Promise<NoteDto> {
    return this.notes.create(input);
  }

  @Patch(':id')
  update(
    @Param('id', { schema: noteIdSchema }) id: string,
    @Body({ schema: updateNoteSchema }) input: UpdateNoteInput,
  ): Promise<NoteDto> {
    return this.notes.update(id, input);
  }

  @Delete(':id')
  @HttpCode(204)
  remove(@Param('id', { schema: noteIdSchema }) id: string): Promise<void> {
    return this.notes.remove(id);
  }
}
