import Link from 'next/link';
import type { Metadata } from 'next';

export const metadata: Metadata = { title: 'Help & returns' };

const FAQ = [
    ['How does delivery work with several vendors?', 'Your order is split into one shipment per vendor. Each vendor prices delivery to your address, ships its own part and updates its status, so you can track every package separately.'],
    ['Why can’t a vendor deliver to my address?', 'Vendors publish the cities they serve. If one does not cover your address, checkout tells you which, and you can choose another address or remove its items.'],
    ['Can I cancel an order?', 'Yes, while it is still pending payment. Once a vendor has accepted its part, contact the vendor through your order page.'],
    ['What is the returns policy?', 'Unopened items can be returned within 30 days. Perishables and cold-chain products are covered if they arrive damaged. Live animals cannot be returned once delivered.'],
    ['How are prescription products handled?', 'Prescription veterinary products are verified with your vet by the vendor’s pharmacist before they ship.'],
    ['Who can leave a review?', 'Only customers whose order containing the product was delivered, so every review is a verified purchase.'],
];

export default function HelpPage() {
    return (
        <div className="max-w-3xl mx-auto px-4 md:px-6 pt-10">
            <h1 className="font-display text-4xl">Help & returns</h1>
            <p className="mt-2 text-ink-3">Answers to the questions shoppers ask most.</p>
            <div className="mt-6 panel p-5 flex flex-wrap items-center gap-4 bg-brand-50 border-brand-100">
                <span className="flex-1 min-w-[220px]"><b className="block">Still need help?</b><span className="text-sm text-ink-2">Open a request and a real person will reply. Critical payment and sign-in problems are answered within an hour.</span></span>
                <Link href="/account/support/new" className="btn btn-primary">Contact support</Link>
            </div>
            <div className="mt-8 panel divide-line">
                {FAQ.map(([q, a]) => (
                    <details key={q} className="group p-5">
                        <summary className="list-none cursor-pointer font-semibold flex justify-between gap-4">{q}<span className="text-ink-3 group-open:rotate-45 transition">+</span></summary>
                        <p className="mt-3 text-sm text-ink-2 leading-relaxed">{a}</p>
                    </details>
                ))}
            </div>
        </div>
    );
}
