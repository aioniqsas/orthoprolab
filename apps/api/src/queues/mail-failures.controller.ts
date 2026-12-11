import { Controller, Get, Query, UseGuards } from '@nestjs/common';
import { Roles } from '../auth/roles.decorator.js';
import { RolesGuard } from '../auth/roles.guard.js';
import { MailQueueService } from './mail-queue.service.js';

/** Lets an administrator see mails that exhausted every retry. */
@Controller('correos')
@UseGuards(RolesGuard)
@Roles('administrador')
export class MailFailuresController {
  constructor(private readonly mail: MailQueueService) {}

  @Get('fallidos')
  fallidos(@Query('limit') limit?: string) {
    const n = Number.parseInt(limit ?? '', 10);
    return this.mail.listFailed(Number.isFinite(n) ? n : undefined);
  }
}
