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
   * FREE mode (no WhatsApp Business API): the draw still happens on the server,
   * and each person gets a ready WhatsApp (wa.me) link with their secret card inside.
   * The web app walks the organiser through the links one tap at a time.
   * Body: { people: [{ name, phone }] }
   */
  @Post('draws')
  createDraw(@Body() body: SendCardsBody, @Headers('x-app-secret') secret?: string) {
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
    const cardBase = process.env.CARD_BASE_URL || 'https://edison1399.github.io/Christmas-friend/card.html';
    const assignments: any[] = this.draws.draw(people);
    const cards = assignments.map((a) => {
      const suffix = this.draws.encodeCard(a.cardNumber, a.friendName);
      const cardUrl = `${cardBase}#${suffix}`;
      const msg = `\uD83C\uDF84 Christmas Friend! Scratch your secret card to reveal your Christmas Friend: ${cardUrl} (One-time view - once you reveal it, the card becomes invalid.)`;
      return {
        to: a.person.name,
        phone: a.person.phone,
        cardUrl,
        waLink: a.person.phone ? `https://wa.me/${a.person.phone}?text=${encodeURIComponent(msg)}` : null,
      };
    });
    return { total: cards.length, cards };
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
