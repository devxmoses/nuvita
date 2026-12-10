export function Stars({ rating, className = '' }: { rating: number; className?: string }) {
    const pct = `${Math.max(0, Math.min(5, rating)) * 20}%`;
    return (
        <span className={`stars ${className}`} style={{ '--pct': pct } as React.CSSProperties} role="img" aria-label={`Rated ${rating.toFixed(1)} out of 5`} />
    );
}
