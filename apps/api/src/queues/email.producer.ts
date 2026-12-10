import { Injectable, Logger } from '@nestjs/common';
import { InjectQueue } from '@nestjs/bullmq';
import { Queue } from 'bullmq';
import {
    EmailJob,
    OrderConfirmationPayload,
    OrderStatusChangedPayload,
    QUEUE_EMAIL,
    VendorApprovedPayload,
    VendorNewOrderPayload,
} from './queue-names';

@Injectable()
export class EmailProducer {
    private readonly logger = new Logger(EmailProducer.name);

    constructor(@InjectQueue(QUEUE_EMAIL) private readonly queue: Queue) {}

    private async enqueue(name: string, data: object, jobId: string) {
        try {
            await this.queue.add(name, data, { jobId });
        } catch (error) {
            this.logger.error(`failed to enqueue ${name} (${jobId}): ${(error as Error).message}`);
        }
    }

    orderConfirmation(payload: OrderConfirmationPayload) {
        return this.enqueue(EmailJob.OrderConfirmation, payload, `order-confirm-${payload.orderId}`);
    }

    vendorNewOrder(payload: VendorNewOrderPayload) {
        return this.enqueue(
            EmailJob.VendorNewOrder,
            payload,
            `vendor-new-order-${payload.vendorOrderId}`,
        );
    }

    orderStatusChanged(payload: OrderStatusChangedPayload) {
        return this.enqueue(
            EmailJob.OrderStatusChanged,
            payload,
            `order-status-${payload.vendorOrderId}-${payload.status}`,
        );
    }

    vendorApproved(payload: VendorApprovedPayload) {
        return this.enqueue(EmailJob.VendorApproved, payload, `vendor-approved-${payload.vendorId}`);
    }
}
