import { Injectable, Logger } from '@nestjs/common';

export interface SendResult {
  ok: boolean;
  messageId?: string;
  error?: string;
}

@Injectable()
export class WhatsAppService {
  private readonly logger = new Logger(WhatsAppService.name);
  private readonly apiVersion = 'v21.0';

  private get phoneNumberId(): string {
    return process.env.WHATSAPP_PHONE_NUMBER_ID || '';
  }
  private get token(): string {
    return process.env.WHATSAPP_TOKEN || '';
  }
  private get templateName(): string {
    return process.env.WHATSAPP_TEMPLATE_NAME || 'christmas_friend_card';
  }
  private get templateLang(): string {
    return process.env.WHATSAPP_TEMPLATE_LANG || 'en';
  }
  private get cardImageUrl(): string {
    return process.env.CARD_IMAGE_URL || '';
  }

  get configured(): boolean {
    return Boolean(this.phoneNumberId && this.token);
  }

  /**
   * Send one Christmas Friend card via an approved WhatsApp template.
   * The template is expected to have:
   *  - an image header (the scratch-card artwork)
   *  - body variable {{1}} = the recipient's name
   *  - a URL button whose link ends with #{{1}} (the secret card suffix)
   */
  async sendCard(toPhone: string, recipientName: string, cardSuffix: string): Promise<SendResult> {
    if (!this.configured) {
      return { ok: false, error: 'WhatsApp is not configured on the server (missing WHATSAPP_TOKEN / WHATSAPP_PHONE_NUMBER_ID).' };
    }
    const components: any[] = [];
    if (this.cardImageUrl) {
      components.push({
        type: 'header',
        parameters: [{ type: 'image', image: { link: this.cardImageUrl } }],
      });
    }
    components.push({
      type: 'body',
      parameters: [{ type: 'text', text: recipientName }],
    });
    components.push({
      type: 'button',
      sub_type: 'url',
      index: '0',
      parameters: [{ type: 'text', text: cardSuffix }],
    });

    const url = `https://graph.facebook.com/${this.apiVersion}/${this.phoneNumberId}/messages`;
    try {
      const res = await fetch(url, {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${this.token}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          messaging_product: 'whatsapp',
          recipient_type: 'individual',
          to: toPhone,
          type: 'template',
          template: {
            name: this.templateName,
            language: { code: this.templateLang },
            components,
          },
        }),
      });
      const data: any = await res.json().catch(() => ({}));
      if (!res.ok) {
        const msg = data?.error?.message || `HTTP ${res.status}`;
        this.logger.warn(`Send to ${toPhone} failed: ${msg}`);
        return { ok: false, error: msg };
      }
      const messageId = data?.messages?.[0]?.id;
      return { ok: true, messageId };
    } catch (e: any) {
      return { ok: false, error: e?.message || 'Network error calling WhatsApp API' };
    }
  }
}
