# Escalation

The goal: the right team gets the problem once, with everything it needs, and
the customer never has to explain it twice.

## Keep it, or escalate?

| Keep and own | Escalate immediately |
|---|---|
| A known issue with a runbook | Suspected security problem: compromised account, phishing, data shown to the wrong person |
| Questions about how something works | Many customers affected, or System status shows something down |
| One customer's settings, address or access | Money taken incorrectly and Stripe doesn't explain it |
| Anything you can fix **and verify** within the response target | The fix needs access or authority you don't have |

## Where it goes

| Team | Send them |
|---|---|
| **Engineering** | Errors with a support reference, pages that fail, broken layouts, failing queues, storage or upload faults |
| **Payments** | Charges that don't match orders, sync that doesn't fix a paid-but-pending order, failed payouts after a retry |
| **Vendor operations** | Late or damaged shipments, vendors not responding, delivery-area requests |
| **Trust & safety** | Account takeover signs, repeated sign-out loops on one device, fraud, abusive behaviour |

Escalating in the app: **Escalate to** → choose the team → **Escalate**. The
ticket moves to *Escalated* and stays in the queue under that view. You still
own the customer conversation.

## The escalation package

Add it as an **internal note** at the moment you escalate:

1. **One line of impact:** who is affected and how badly ("1 customer blocked
   from paying, P1").
2. **Reproduction:** what the customer did, the order reference, and the
   support reference or log line.
3. **What you ruled out, and how** ("System status green; Stripe shows the
   intent succeeded; sync did not update the order").
4. **What you told the customer**, and when you promised the next update.

## While it's escalated

- Send the customer the *escalated to engineering* macro, with a workaround if
  there is one.
- Update them **by the time you promised**, even if the only news is that
  there's no news yet.
- When the team fixes it, *you* close the loop: confirm with the customer in
  their own words, then resolve the ticket.
