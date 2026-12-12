# Priority and response targets

Priority is **impact × urgency**. The customer tells us the impact when they
open a ticket ("How is it affecting you?"). The category carries the urgency:
money and access problems get worse by the hour, a product question does not.

The rule is implemented in `apps/api/src/support/sla.ts`, and this page
describes the same table. If the two ever disagree, the code is what customers
experience, so fix this page.

## The matrix

| Impact (customer's answer) | Payment, refund, account | Order, delivery | Vendor, technical, other |
|---|---|---|---|
| **I can't continue** (BLOCKED) | **P1** | **P2** | **P2** |
| **Something is wrong** (DEGRADED) | **P2** | **P2** | **P3** |
| **I have a question** (QUESTION) | **P3** | **P4** | **P4** |

Agents can change the priority. Raise it when:
- many customers report the same thing;
- money has left the customer's account;
- there is any sign of a security problem.

Lower it when the customer was more alarmed than affected. Re-prioritising an
unanswered ticket moves its response target to the new priority's, counted
from when the ticket was opened.

## First-response targets

| Priority | Meaning | First response within |
|---|---|---|
| P1 · Critical | Blocked from paying, charged incorrectly, locked out | **1 hour** |
| P2 · High | An order or delivery is going wrong right now | **4 hours** |
| P3 · Normal | Something works badly, there is a workaround | **24 hours** |
| P4 · Low | A question | **72 hours** |

What counts as a response: the **first public reply from an agent**. Internal
notes don't count, because the customer can't see them. Neither does
reassigning or re-prioritising.

The queue shows each unanswered ticket's clock:

| Badge | Meaning |
|---|---|
| *Due in 3h* (grey) | On track |
| *Due in 25m* (amber) | **At risk**: the last quarter of the window |
| *Overdue 6h* (red) | **Breached**: the target has passed |
| *Response met* (green) | Answered within target |

The queue header reports, for the last 30 days, the **median first response**
and the **percentage answered within target**. These are the two numbers to
review each week.

## Status flow

```
NEW ──agent replies──▶ WAITING_ON_CUSTOMER ──customer replies──▶ OPEN ──agent replies──▶ …
 │                                                                │
 └──────────────── escalate (choose a team) ──▶ ESCALATED ◀──────┘
                                                    │
                              RESOLVED ◀────────────┘ (agent: fixed, customer can still reply)
                                 │
                              CLOSED   (customer: "my problem is solved", or agent)
```

The status follows the conversation automatically:
- a customer reply reopens the ticket;
- an agent's public reply hands it to the customer.

The queue therefore always shows whose turn it is. A closed ticket takes no
more replies; the customer opens a new one and quotes the old reference.
