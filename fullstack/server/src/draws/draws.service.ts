import { Injectable } from '@nestjs/common';

export interface Person {
  name: string;
  phone: string | null;
}

@Injectable()
export class DrawsService {
  /** Encode the card payload (card number + hidden friend name) for the URL fragment. */
  encodeCard(cardNumber: number, friendName: string): string {
    const raw = `${cardNumber}:${friendName}`;
    return Buffer.from(raw, 'utf8')
      .toString('base64')
      .replace(/\+/g, '-')
      .replace(/\//g, '_')
      .replace(/=+$/, '');
  }

  /** Random assignment where nobody draws their own name (derangement). */
  draw(people: Person[]): Person[] {
    const names = people.map((p) => p.name);
    let friends: string[];
    let guard = 0;
    do {
      friends = this.shuffle([...names]);
      guard++;
    } while (friends.some((f, i) => f === names[i]) && guard < 500);
    return friends.map((friendName, i) => ({ friendName, cardNumber: i + 1, person: people[i] })) as any;
  }

  private shuffle<T>(arr: T[]): T[] {
    for (let i = arr.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [arr[i], arr[j]] = [arr[j], arr[i]];
    }
    return arr;
  }
}
