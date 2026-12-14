// Canned replies for the most common Nuvita tickets. They are starting points:
// the agent edits the placeholders before sending. Written to the house style
// in technical-support/macros.md: what happened, what we did, what you need to do.
export interface Macro {
    id: string;
    title: string;
    category: string;
    body: string;
}

export const MACROS: Macro[] = [
    {
        id: 'vendor-does-not-deliver',
        title: 'A vendor does not deliver to the address',
        category: 'DELIVERY',
        body: `Hi {first_name},

Thanks for getting in touch. Each vendor on Nuvita ships its own part of an order, and {vendor} doesn't deliver to {city} yet. That's why checkout flagged that part of your cart.

You can either choose another saved address that {vendor} covers, or remove those items and check out the rest - the other vendors are unaffected.

I've passed {city} on to {vendor} as a requested area.`,
    },
    {
        id: 'payment-pending',
        title: 'Order placed but still awaiting payment',
        category: 'PAYMENT',
        body: `Hi {first_name},

Your order {order_ref} is placed and its stock is reserved, but the payment didn't complete, so the vendors haven't started on it yet.

Open the order from Account › Orders and choose "Pay now" to finish. You haven't been charged twice: a card is only charged once the payment succeeds.`,
    },
    {
        id: 'where-is-my-shipment',
        title: 'Where is my shipment?',
        category: 'ORDER',
        body: `Hi {first_name},

Your order {order_ref} ships in {shipment_count} separate parts, one per vendor, so they can arrive on different days. Right now: {shipment_status}.

You'll get a notification each time a vendor updates its part. If anything hasn't moved by {date}, reply here and I'll chase the vendor directly.`,
    },
    {
        id: 'payout-held',
        title: 'Vendor: payouts are on hold',
        category: 'VENDOR',
        body: `Hi {first_name},

Your earnings are safe - they're held because Stripe hasn't finished verifying your payout account yet. Once it's verified, everything owed is released automatically.

Open Vendor portal › Payouts & statements and choose "Continue Stripe setup" to see what Stripe still needs.`,
    },
    {
        id: 'cannot-sign-in',
        title: 'Customer cannot sign in',
        category: 'ACCOUNT',
        body: `Hi {first_name},

Sorry you're locked out. A few quick checks: the email is the one you registered with, there's no space before or after it, and caps lock is off. After 5 attempts in a minute we pause sign-ins briefly to protect your account - wait one minute and try again.

If it still fails, reply with the time you tried and I'll look up exactly what happened.`,
    },
    {
        id: 'site-error-reference',
        title: 'Error page with a support reference',
        category: 'TECHNICAL',
        body: `Hi {first_name},

Thank you for including the reference {request_id} - it let me find exactly what happened on our side. {explanation}

{resolution} If you see that page again, the reference on it is all I need.`,
    },
    {
        id: 'escalated-to-engineering',
        title: 'Escalated to engineering',
        category: 'TECHNICAL',
        body: `Hi {first_name},

I've reproduced the problem and passed it to our engineering team with the details, so you won't need to explain it again. In the meantime, {workaround}.

I'll update you by {date}, even if there's no fix yet.`,
    },
];
