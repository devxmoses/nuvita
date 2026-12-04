import { Injectable, Logger, OnModuleInit } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { formatMoney } from './money';

interface ResendClient {
    emails: {
        send(args: { from: string; to: string; subject: string; html: string }): Promise<{
            error: { name: string; message: string } | null;
        }>;
    };
}

export interface SendArgs {
    to: string;
    subject: string;
    html: string;
}

interface Line {
    name: string;
    quantity: number;
    unitPrice: number;
}

@Injectable()
export class MailService implements OnModuleInit {
    private readonly logger = new Logger(MailService.name);
    private resend?: ResendClient;
    private from!: string;

    constructor(private readonly config: ConfigService) {}

    async onModuleInit() {
        const apiKey = this.config.get<string>('RESEND_API_KEY');
        this.from = this.config.get<string>('MAIL_FROM') ?? 'Nuvita <onboarding@resend.dev>';

        if (!apiKey) {
            this.logger.warn('RESEND_API_KEY is not set - emails will be logged, not sent');
            return;
        }

        const { Resend } = await import('resend');
        this.resend = new Resend(apiKey);
    }

    async send({ to, subject, html }: SendArgs): Promise<void> {
        if (!this.resend) {
            this.logger.log(`[mail:dry-run] to=${to} subject="${subject}"`);
            return;
        }

        const { error } = await this.resend.emails.send({ from: this.from, to, subject, html });

        // Resend reports failures in the body rather than by rejecting, so an
        // unchecked call looks successful forever. Throwing hands the job back to
        // BullMQ, which is what applies the backoff and the retry budget.
        if (error) {
            throw new Error(`Resend rejected the message: ${error.name} - ${error.message}`);
        }
    }

    // Templates are plain functions returning strings. A templating engine earns its
    // place when non-developers edit the copy; until then this keeps the dependency
    // count down and stays trivially unit-testable.
    private layout(body: string) {
        return `<!doctype html>
<html><body style="font-family:system-ui,-apple-system,Segoe UI,sans-serif;color:#1a1a1a;line-height:1.5">
<div style="max-width:560px;margin:0 auto;padding:24px">
<h1 style="font-size:20px;margin:0 0 16px">Nuvita</h1>
${body}
<p style="color:#6b7280;font-size:12px;margin-top:32px">
Nuvita - nutrition and wellness commerce, for every species.
</p>
</div></body></html>`;
    }

    private lineTable(lines: Line[]) {
        const rows = lines
            .map(
                (line) => `<tr>
<td style="padding:6px 0">${this.escape(line.name)} &times; ${line.quantity}</td>
<td style="padding:6px 0;text-align:right">${formatMoney(line.unitPrice * line.quantity)}</td>
</tr>`,
            )
            .join('');

        return `<table style="width:100%;border-collapse:collapse;font-size:14px">${rows}</table>`;
    }

    // Product names are vendor-supplied, so they are untrusted in an HTML context.
    // Without this a vendor could name a product "<script>..." and have it rendered
    // in every buyer's mail client.
    private escape(value: string) {
        return value
            .replace(/&/g, '&amp;')
            .replace(/</g, '&lt;')
            .replace(/>/g, '&gt;')
            .replace(/"/g, '&quot;')
            .replace(/'/g, '&#39;');
    }

    renderOrderConfirmation(data: {
        name: string;
        orderId: string;
        itemsTotal: number;
        deliveryTotal: number;
        total: number;
        lines: Line[];
    }) {
        return this.layout(`
<p>Thanks ${this.escape(data.name)}, your order is confirmed.</p>
${this.lineTable(data.lines)}
<hr style="border:none;border-top:1px solid #e5e7eb;margin:16px 0">
<table style="width:100%;font-size:14px">
<tr><td>Items</td><td style="text-align:right">${formatMoney(data.itemsTotal)}</td></tr>
<tr><td>Delivery</td><td style="text-align:right">${formatMoney(data.deliveryTotal)}</td></tr>
<tr><td><strong>Total</strong></td><td style="text-align:right"><strong>${formatMoney(data.total)}</strong></td></tr>
</table>
<p style="color:#6b7280;font-size:12px">Order reference ${this.escape(data.orderId)}</p>`);
    }

    renderVendorNewOrder(data: {
        name: string;
        vendorName: string;
        vendorOrderId: string;
        subtotal: number;
        deliveryFee: number;
        lines: Line[];
    }) {
        return this.layout(`
<p>${this.escape(data.name)}, ${this.escape(data.vendorName)} has a new order to fulfil.</p>
${this.lineTable(data.lines)}
<hr style="border:none;border-top:1px solid #e5e7eb;margin:16px 0">
<table style="width:100%;font-size:14px">
<tr><td>Subtotal</td><td style="text-align:right">${formatMoney(data.subtotal)}</td></tr>
<tr><td>Delivery</td><td style="text-align:right">${formatMoney(data.deliveryFee)}</td></tr>
</table>
<p style="color:#6b7280;font-size:12px">Vendor order ${this.escape(data.vendorOrderId)}</p>`);
    }

    renderOrderStatus(data: { name: string; orderId: string; vendorName: string; status: string }) {
        return this.layout(`
<p>${this.escape(data.name)}, your items from ${this.escape(data.vendorName)} are now
<strong>${this.escape(data.status.toLowerCase())}</strong>.</p>
<p style="color:#6b7280;font-size:12px">Order reference ${this.escape(data.orderId)}</p>`);
    }

    renderVendorApproved(data: { name: string; vendorName: string }) {
        return this.layout(`
<p>${this.escape(data.name)}, ${this.escape(data.vendorName)} has been approved.</p>
<p>Your storefront and its products are now visible to shoppers. Add delivery zones
before your first order, or checkout will refuse addresses you have not priced.</p>`);
    }
}
