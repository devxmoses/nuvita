import Link from 'next/link';

export function LogoMark({ size = 28, light = false }: { size?: number; light?: boolean }) {
    return (
        <svg width={size} height={size} viewBox="4.5 5 22 22" aria-hidden="true">
            <g transform="translate(-1.2 0)">
                <path d="M8.5 23.5V9.5l13 14v-6.5" fill="none" stroke={light ? '#fff' : '#1f4d3a'} strokeWidth="2.9" strokeLinecap="round" strokeLinejoin="round" />
                <path d="M21.5 17c-1.6-4.6.4-8.4 5.2-9.6 1.2 4.7-1 8.4-5.2 9.6Z" fill="#3e9a68" />
                <path d="M21.6 16.6c.6-2.4 1.9-4.6 4-6.4" fill="none" stroke="#fff" strokeWidth=".9" strokeLinecap="round" />
            </g>
        </svg>
    );
}

export function Logo({ href = '/', suffix }: { href?: string; suffix?: string }) {
    return (
        <Link href={href} className="flex items-center gap-2 flex-none" aria-label="Nuvita home">
            <LogoMark />
            <span className="font-display text-[22px] font-semibold tracking-tight">Nuvita</span>
            {suffix && <span className="badge badge-brand ml-1">{suffix}</span>}
        </Link>
    );
}
