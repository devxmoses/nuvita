# Nuvita technical support

How customer and vendor problems are handled on Nuvita: the tools in the app,
the policies behind them, and the incidents that shaped them.

Support works at two levels:

- **In the product.** Customers open tickets from their account or from an
  order. Agents work a prioritised queue with first-response targets, look up
  customers and orders, check system health, and escalate to the right team.
- **In these documents.** Priority rules, runbooks for the problems customers
  actually hit, escalation rules, canned replies, and root-cause write-ups of
  real incidents.

| Document | What it is for |
|---|---|
| [sla-and-priority.md](sla-and-priority.md) | How a ticket gets its priority, and how fast each priority must be answered |
| [runbooks.md](runbooks.md) | Symptom → checks → fix, for every recurring problem |
| [escalation.md](escalation.md) | When to keep a ticket, when to escalate, and what to hand over |
| [macros.md](macros.md) | Canned replies and the house style they follow |
| [incidents.md](incidents.md) | Root-cause analyses of real incidents in this codebase |

## What this shows

| Support skill | Where to see it |
|---|---|
| Triage and prioritisation | Priority from impact × urgency, with response targets: [sla-and-priority.md](sla-and-priority.md) |
| Troubleshooting from symptom to root cause | Five real incidents, three reported by customers: [incidents.md](incidents.md) |
| Using logs and tools to diagnose | Support references that match API log lines; customer, order and system status lookups: [runbooks.md](runbooks.md) |
| Knowing when and how to escalate | Named teams, and what to hand over so the customer never repeats themselves: [escalation.md](escalation.md) |
| Clear customer communication | House style and canned replies: [macros.md](macros.md) |
| Preventing repeat problems | Every incident ends in a change that stops it recurring |

**Short on time?** Read [incidents.md](incidents.md) first. NUV-INC-03 (pages
that failed until reloaded) shows the full path from a vague customer report to
a root cause, a fix and a prevention.

---

## The support desk in the app

Sign in as **`support@nuvita.test`** (password `nuvita-demo`) and open
**`/support`**. Admins can use it too.

| Screen | What an agent does there |
|---|---|
| **Ticket queue** (`/support`) | Works tickets most urgent first: by priority, then by how soon the first response is due. Each row shows a response-time badge (*Due in 3h*, *Due in 7m*, *Overdue 6h*), and the header shows open tickets, overdue responses, median first response and the percentage answered within target over 30 days. Views: open, unassigned, mine, waiting on customer, escalated, resolved. Search by `SUP-1001`, subject or customer. |
| **Ticket** (`/support/tickets/:id`) | Reads the conversation; replies with a canned reply (placeholders must be filled before it can send); adds internal notes the customer never sees; changes status, priority and assignee; escalates to Engineering, Payments, Vendor operations or Trust & safety. The side panel shows the customer, the linked order and recent orders, so nobody has to ask the customer to repeat themselves. |
| **Customers** (`/support/customers`) | Finds an account by email or name and opens a customer view: orders with every vendor's shipment, addresses, tickets, notifications, what is in the cart, how many devices are signed in, and, for vendors, whether payouts are set up. |
| **Orders** (`/support/orders`) | Looks up the reference the customer quotes (`NV-1A2B3C`): each vendor's shipment and status, the payment attempts and their Stripe ids, each vendor's payout state, and any tickets about the order. |
| **System status** (`/support/status`) | Answers *"is it us?"*: database latency, email, payout and maintenance queue backlogs and failures, storage, and payments mode, each probed live with a timeout. |

The customer's side:

- **Account › Help & support** lists their requests, with statuses worded from
  their side: *Received*, *In progress*, *Awaiting your reply*.
- **"Problem with this order?"** on every order page opens a ticket with the
  order already attached.
- The new-ticket form asks only what support needs to act: what it's about,
  **how badly it affects them** (this sets the priority), which order, and the
  error's support reference if there was one.
- When an agent replies, the customer gets an in-app notification, delivered
  live if they're online.
- Error pages and failed requests show a **support reference**. It's the API's
  request id, which appears on every log line for that request. Error pages
  also link straight to a new ticket with the reference filled in.

## Roles

| Role | Can |
|---|---|
| Customer | Open, reply to and close their own tickets; never sees internal notes or other customers' tickets (a stranger's ticket id returns 404, not 403) |
| Support agent (`isSupport`) | Everything on the support desk; no catalogue, vendor-approval or payout powers |
| Admin | Everything an agent can do, plus the admin console |

## Demo data

The seed creates a queue that shows every state:

| Ticket | What it demonstrates |
|---|---|
| SUP-1001 | P1 payment problem, unanswered, close to its 1-hour target; quotes an error reference |
| SUP-1002 | Delivery question answered with the *vendor does not deliver here* macro; waiting on the customer |
| SUP-1003 | P3 website problem quoting a support reference; **overdue** |
| SUP-1004 | Damaged item linked to an order, **escalated** to vendor operations, with an internal note |
| SUP-1005 | A vendor asking why payouts are held |
| SUP-1006–1008 | Resolved and closed history, so the response-time figures have something to measure |
