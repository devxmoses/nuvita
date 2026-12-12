# Canned replies

The support desk's **Insert canned reply** menu offers these. They live in
`apps/api/src/support/macros.ts`. The agent's first name, the order reference
and the support reference are filled in automatically. Anything still in
`{braces}` has to be written by the agent: the desk won't send a reply with
an unfilled placeholder.

## House style

Every reply answers three questions, in this order:

1. **What happened**, in plain words, without blame and without jargon.
2. **What we did** about it.
3. **What you need to do**, or "nothing", said clearly.

Also:

- Use the customer's first name. Sign as yourself.
- One idea per paragraph. No "per my last email", no "unfortunately due to
  technical issues".
- Never promise a time you don't control. Promise when you'll **update** them
  instead.
- Never ask for a card number or a password.

## The macros

| Macro | Use when |
|---|---|
| A vendor does not deliver to the address | The checkout quote flags a vendor for the chosen address |
| Order placed but still awaiting payment | The order is PENDING with no succeeded payment |
| Where is my shipment? | Asking about delivery; explains that each vendor ships separately |
| Vendor: payouts are on hold | Vendor statement shows *Held*: Stripe onboarding isn't finished |
| Customer cannot sign in | Lockouts, "too many attempts", wrong email |
| Error page with a support reference | The customer quoted a reference; explain what the logs showed |
| Escalated to engineering | Reproduced, handed over, with a workaround and an update time |

## Example: a good reply

> Hi Dana,
>
> Sorry about that, and thank you for the photo. I've asked the vendor to send
> a replacement bag, and I'll confirm the delivery date here by tomorrow. You
> don't need to return the damaged one.

The first paragraph says what happened, the second what we did, and the last
sentence tells her she needs to do nothing.
