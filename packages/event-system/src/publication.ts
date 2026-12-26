import type { Event } from "@narrative/domain";

export type EventSubscriber = (event: Event) => void | Promise<void>;

export interface PublicationReport {
  /** Successful (event, subscriber) deliveries during this call. */
  readonly delivered: number;
  /** Failed delivery attempts during this call. */
  readonly failed: number;
  /** Failed notifications retained for a later retry. */
  readonly pending: number;
}

export interface PublicationFailure {
  readonly eventId: string;
  readonly subscriberIndex: number;
  readonly attempts: number;
  readonly error: unknown;
}

export interface EventPublisher {
  publish(events: readonly Event[]): Promise<PublicationReport>;
}

interface PendingNotification {
  readonly event: Event;
  readonly subscriberIndex: number;
  readonly attempts: number;
  readonly error: unknown;
}

/**
 * Post-commit publication boundary. Delivery is at-least-once per subscriber
 * only when a failed notification is retried; duplicates are possible and no
 * exactly-once guarantee is made. Failed deliveries are retained in memory and
 * reported, never silently discarded. Durable events remain the recovery log.
 */
export class InMemoryEventPublisher implements EventPublisher {
  private readonly subscribers: EventSubscriber[] = [];
  private pendingNotifications: PendingNotification[] = [];

  subscribe(subscriber: EventSubscriber): () => void {
    this.subscribers.push(subscriber);
    return () => {
      const index = this.subscribers.indexOf(subscriber);
      if (index >= 0) {
        this.subscribers.splice(index, 1);
      }
    };
  }

  subscriberCount(): number {
    return this.subscribers.length;
  }

  pendingCount(): number {
    return this.pendingNotifications.length;
  }

  pendingFailures(): readonly PublicationFailure[] {
    return this.pendingNotifications.map((notification) => ({
      eventId: notification.event.id,
      subscriberIndex: notification.subscriberIndex,
      attempts: notification.attempts,
      error: notification.error,
    }));
  }

  async publish(events: readonly Event[]): Promise<PublicationReport> {
    const attempts: PendingNotification[] = [];
    for (const event of events) {
      for (
        let subscriberIndex = 0;
        subscriberIndex < this.subscribers.length;
        subscriberIndex += 1
      ) {
        attempts.push({ event, subscriberIndex, attempts: 0, error: null });
      }
    }
    return this.deliver(attempts, true);
  }

  async retryPending(): Promise<PublicationReport> {
    const retry = this.pendingNotifications;
    this.pendingNotifications = [];
    return this.deliver(retry, false);
  }

  private async deliver(
    notifications: readonly PendingNotification[],
    appendFailures: boolean,
  ): Promise<PublicationReport> {
    let delivered = 0;
    let failed = 0;
    const stillPending: PendingNotification[] = appendFailures
      ? [...this.pendingNotifications]
      : [];

    for (const notification of notifications) {
      const subscriber = this.subscribers[notification.subscriberIndex];
      if (subscriber === undefined) {
        // The subscriber unsubscribed; there is no longer a delivery target.
        continue;
      }
      try {
        await subscriber(notification.event);
        delivered += 1;
      } catch (error) {
        failed += 1;
        stillPending.push({
          event: notification.event,
          subscriberIndex: notification.subscriberIndex,
          attempts: notification.attempts + 1,
          error,
        });
      }
    }

    this.pendingNotifications = stillPending;
    return { delivered, failed, pending: this.pendingNotifications.length };
  }
}
