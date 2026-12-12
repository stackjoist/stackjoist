import { Controller, Get, Res } from '@nestjs/common';
import type { Response } from 'express';
import { PrismaService } from '../prisma/prisma.service.js';

/**
 * `/health` answers whether the process is alive (liveness).
 * `/health/ready` also checks the database, for load balancers and orchestrators (readiness).
 */
@Controller('health')
export class HealthController {
  constructor(private readonly prisma: PrismaService) {}

  @Get()
  live(): { status: string } {
    return { status: 'ok' };
  }

  @Get('ready')
  async ready(
    @Res({ passthrough: true }) res: Response,
  ): Promise<{ status: string }> {
    const ready = await this.prisma.isReady();
    res.status(ready ? 200 : 503);
    return { status: ready ? 'ready' : 'not_ready' };
  }
}
