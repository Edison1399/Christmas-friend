import { Body, Controller, Get, Headers, HttpException, HttpStatus, Post } from '@nestjs/common';
import { DrawsService, Person } from './draws.service';
import { WhatsAppService } from '../whatsapp/whatsapp.service';

interface SendCardsBody {
  people: Person[];
}

@Controller('api')
export class DrawsController {
  constructor(
    private readonly draws: DrawsService,
    private readonly whatsapp: WhatsAppService,
  ) {}

  @Get('health')
  health() {
    return { ok: true, whatsappConfigured: this.whatsapp.configured };
  }

  /**
   * One tap sends a secret card to EVERY person.
   * Body: { people: [{ name, phone }] } - phone in international format (digits only, e.g. 919876543210).
   * The draw happens here on the server, so no browser ever sees who got whom.
   */
  @Post('send-cards')
  async sendCards(@Body() body: SendCardsBody, @Headers('x-app-secret') secret?: string) {
    const required = process.env.APP_SECRET;
    if (required && secret !== required) {
      throw new HttpException('Wrong or missing app secret', HttpStatus.UNAUTHORIZED);
    }
    const people = (body?.people || []).filter((p) => p && p.name && p.name.trim().length > 0);
    if (people.length < 3) {
      throw new HttpException('At least 3 people are needed', HttpStatus.BAD_REQUEST);
    }
    const seen = new Set<string>();
    for (const p of people) {
      const key = p.name.trim().toLowerCase();
      if (seen.has(key)) throw new HttpException(`Duplicate name: ${p.name}`, HttpStatus.BAD_REQUEST);
      seen.add(key);
    }
    const noPhone = people.filter((p) => !p.phone);
    if (noPhone.length > 0) {
      throw new HttpException(
        `Missing WhatsApp number for: ${noPhone.map((p) => p.name).join(', ')}`,
        HttpStatus.BAD_REQUEST,
      );
    }

    const assignments: any[] = this.draws.draw(people);
    const results = [];
    for (const a of assignments) {
      const suffix = this.draws.encodeCard(a.cardNumber, a.friendName);
      const r = await this.whatsapp.sendCard(a.person.phone, a.person.name, suffix);
      results.push({
        to: a.person.name,
        phone: a.person.phone,
        delivered: r.ok,
        messageId: r.messageId,
        error: r.error,
      });
    }
    return {
      total: results.length,
      delivered: results.filter((r) => r.delivered).length,
      results,
    };
  }
}
