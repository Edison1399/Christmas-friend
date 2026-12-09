import { Module } from '@nestjs/common';
import { WhatsAppService } from './whatsapp/whatsapp.service';
import { DrawsController } from './draws/draws.controller';
import { DrawsService } from './draws/draws.service';

@Module({
  controllers: [DrawsController],
  providers: [WhatsAppService, DrawsService],
})
export class AppModule {}
