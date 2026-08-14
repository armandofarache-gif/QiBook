import { Injectable } from '@nestjs/common';
import type { Notification } from '../entities';
import type { NotificationQuery, NotificationRepository } from '../repositories';

function clone<T>(value: T): T {
  return JSON.parse(JSON.stringify(value)) as T;
}

@Injectable()
export class InMemoryNotificationRepository implements NotificationRepository {
  private readonly byId = new Map<string, Notification>();

  async findById(id: string): Promise<Notification | undefined> {
    const found = this.byId.get(id);
    return found ? clone(found) : undefined;
  }

  async create(notification: Notification): Promise<Notification> {
    this.byId.set(notification.id, clone(notification));
    return clone(notification);
  }

  async update(id: string, patch: Partial<Notification>): Promise<Notification> {
    const existing = this.byId.get(id);
    if (!existing) throw new Error(`Notification ${id} not found`);
    const updated = { ...existing, ...clone(patch) };
    this.byId.set(id, updated);
    return clone(updated);
  }

  async listPending(limit: number): Promise<Notification[]> {
    return [...this.byId.values()]
      .filter((n) => n.status === 'pending')
      .sort((a, b) => a.createdAt.localeCompare(b.createdAt))
      .slice(0, limit)
      .map(clone);
  }

  async list(query?: NotificationQuery): Promise<Notification[]> {
    return [...this.byId.values()]
      .filter((n) => {
        if (query?.userId && n.userId !== query.userId) return false;
        if (query?.channel && n.channel !== query.channel) return false;
        if (query?.type && n.type !== query.type) return false;
        if (query?.status && n.status !== query.status) return false;
        return true;
      })
      .sort((a, b) => b.createdAt.localeCompare(a.createdAt))
      .map(clone);
  }
}
