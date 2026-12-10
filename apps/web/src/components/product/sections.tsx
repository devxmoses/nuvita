import { Icon } from '../icon';
import type { ProductDetails, ProductKind, Rows } from '@/lib/types';

// Which sections each kind of product shows, in order - the prototype's
// TEMPLATES table. A section with nothing to say is skipped.
type Key = 'overview' | 'ingredients' | 'nutrition' | 'usage' | 'composition' | 'analysis' | 'feeding' | 'dosage' | 'withdrawal' | 'application' | 'specs' | 'stocking' | 'inbox';
const TEMPLATES: Record<ProductKind, [Key, string][]> = {
    FOOD: [['overview', 'Overview'], ['ingredients', 'Ingredients & allergens'], ['nutrition', 'Nutrition'], ['specs', 'Details']],
    BEVERAGE: [['overview', 'Overview'], ['ingredients', 'Ingredients'], ['nutrition', 'Nutrition'], ['specs', 'Details']],
    SUPPLEMENT: [['overview', 'Overview'], ['nutrition', 'Supplement facts'], ['ingredients', 'Ingredients'], ['usage', 'Directions & warnings']],
    WELLNESS: [['overview', 'Overview'], ['ingredients', 'Ingredients (INCI)'], ['usage', 'How to use'], ['specs', 'Details']],
    PETFOOD: [['overview', 'Overview'], ['composition', 'Composition'], ['analysis', 'Guaranteed analysis'], ['feeding', 'Feeding guide']],
    PET: [['overview', 'Overview'], ['specs', 'Specifications']],
    FEED: [['overview', 'Overview'], ['composition', 'Composition'], ['analysis', 'Analytical constituents'], ['feeding', 'Feeding rates'], ['specs', 'Specifications']],
    VET: [['overview', 'Overview'], ['composition', 'Active ingredients'], ['dosage', 'Dosage & administration'], ['withdrawal', 'Withdrawal periods'], ['specs', 'Product information']],
    AGRI: [['overview', 'Overview'], ['composition', 'Composition'], ['application', 'Application rates'], ['specs', 'Specifications']],
    EQUIPMENT: [['overview', 'Overview'], ['specs', 'Technical specifications'], ['inbox', 'In the box'], ['usage', 'Setup & use']],
    LIVE: [['overview', 'Overview'], ['stocking', 'Care & stocking guide'], ['specs', 'Specifications']],
    GENERAL: [['overview', 'Overview'], ['specs', 'Details']],
};

function KvTable({ rows, head }: { rows: Rows; head?: [string, string] }) {
    return (
        <div className="rounded-lg border border-line overflow-hidden max-w-2xl">
            <table className="w-full text-sm">
                {head && <thead><tr className="bg-sunk text-xs text-ink-3 text-left"><th className="px-4 py-2.5 font-semibold">{head[0]}</th><th className="px-4 py-2.5 font-semibold text-right">{head[1]}</th></tr></thead>}
                <tbody className="divide-y divide-line">
                    {rows.map(([k, v]) => <tr key={k}><th scope="row" className="px-4 py-2.5 text-left font-normal text-ink-2 w-1/2">{k}</th><td className="px-4 py-2.5 text-right font-medium tabular">{v}</td></tr>)}
                </tbody>
            </table>
        </div>
    );
}

const Prose = ({ text }: { text: string }) => <p className="text-[15px] leading-relaxed text-ink-2 max-w-prose">{text}</p>;
const Warn = ({ text, tone = 'warning' }: { text: string; tone?: 'warning' | 'danger' }) => (
    <div className={`mt-4 flex gap-3 p-4 rounded-lg text-sm max-w-2xl ${tone === 'danger' ? 'bg-danger-50' : 'bg-warning-50'}`}>
        <Icon name="alert" className={`w-5 h-5 flex-none ${tone === 'danger' ? 'text-danger' : 'text-warning'}`} />
        <p className="text-ink leading-relaxed">{text}</p>
    </div>
);

export function ProductSections({ kind, description, badges, details, rx, categorySlug }: {
    kind: ProductKind; description: string | null; badges: string[]; details: ProductDetails | null; rx: boolean; categorySlug?: string;
}) {
    const d = details ?? {};
    const fishery = categorySlug?.startsWith('fishery');
    const render = (key: Key): React.ReactNode => {
        switch (key) {
            case 'overview':
                return <>{description && <Prose text={description} />}{badges.length > 0 && <ul className="mt-4 flex flex-wrap gap-2">{badges.map((b) => <li key={b} className="badge badge-neutral !h-6 !px-2.5">{b}</li>)}</ul>}</>;
            case 'ingredients':
                return d.ingredients || d.allergens ? <>{d.ingredients && <p className="text-sm leading-relaxed text-ink-2 max-w-prose">{d.ingredients}</p>}{d.allergens && <p className="mt-3 text-sm"><b className="font-semibold">Allergens:</b> {d.allergens}</p>}</> : null;
            case 'nutrition':
                return d.nutrition ? <><p className="text-xs text-ink-3 mb-2">Per {d.nutrition.per}</p><KvTable rows={d.nutrition.rows} /></> : null;
            case 'usage':
                return d.usage || d.warnings ? <>{d.usage && <Prose text={d.usage} />}{d.warnings && <Warn text={d.warnings} />}</> : null;
            case 'composition':
                return d.composition ? <p className="text-sm leading-relaxed text-ink-2 max-w-prose">{d.composition}</p> : null;
            case 'analysis':
                return d.analysis ? <KvTable rows={d.analysis} /> : null;
            case 'feeding':
                return d.feeding ? <>
                    <KvTable rows={d.feeding} head={kind === 'FEED' ? ['Animal / stage', 'Rate'] : ['Body weight', 'Daily amount']} />
                    <p className="mt-2 text-xs text-ink-3">{fishery ? 'Guidelines only. Feed what the fish eat within 5 minutes, and feed less when the water is cold or oxygen is low.' : 'Guidelines only. Adjust for activity, body condition and forage quality. Always provide fresh water.'}</p>
                    {d.warnings && <Warn text={d.warnings} />}
                </> : null;
            case 'dosage':
                return d.dosage ? <><KvTable rows={d.dosage} />{d.warnings && <Warn text={d.warnings} tone={rx ? 'danger' : 'warning'} />}</> : null;
            case 'withdrawal':
                return d.withdrawal
                    ? <><KvTable rows={d.withdrawal} head={['Product', 'Withdrawal']} /><p className="mt-2 text-xs text-ink-3">Animals must not be slaughtered for human consumption, nor milk or eggs supplied, during the withdrawal period.</p></>
                    : <p className="text-sm text-ink-3">Not applicable for companion animal products.</p>;
            case 'application':
                return d.application ? <><KvTable rows={d.application} head={['Crop / use', 'Rate']} />{d.warnings && <Warn text={d.warnings} />}</> : null;
            case 'specs':
                return d.specs ? <KvTable rows={Object.entries(d.specs)} /> : null;
            case 'stocking':
                return d.stocking ? <><KvTable rows={d.stocking} head={fishery ? ['Pond / system', 'Stocking density'] : ['Need', 'Recommendation']} />{d.warnings && <Warn text={d.warnings} />}</> : null;
            case 'inbox':
                return d.inBox ? <ul className="grid sm:grid-cols-2 gap-2 max-w-2xl">{d.inBox.map((item) => <li key={item} className="flex items-center gap-2 text-sm"><Icon name="check" className="w-4 h-4 text-brand" />{item}</li>)}</ul> : null;
        }
    };

    const sections = (TEMPLATES[kind] ?? TEMPLATES.GENERAL)
        .map(([key, title]) => ({ key, title, body: render(key) }))
        .filter((s) => s.body);

    return (
        <div>
            <nav className="tabbar sticky top-[108px] md:top-[152px] z-10 bg-paper/95 backdrop-blur" aria-label="Product information">
                {sections.map((s, i) => <a key={s.key} href={`#sec-${s.key}`} className={`tab ${i === 0 ? 'font-semibold text-ink' : ''}`}>{s.title}</a>)}
                <a href="#reviews" className="tab">Reviews</a>
            </nav>
            <div className="divide-y divide-line">
                {sections.map((s) => (
                    <section key={s.key} id={`sec-${s.key}`} className="py-8 scroll-mt-[200px]" aria-labelledby={`h-${s.key}`}>
                        <h2 id={`h-${s.key}`} className="text-lg font-semibold mb-4">{s.title}</h2>
                        {s.body}
                    </section>
                ))}
            </div>
        </div>
    );
}
