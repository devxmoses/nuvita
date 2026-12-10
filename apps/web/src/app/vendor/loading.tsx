export default function DashLoading() {
    return (
        <div aria-busy="true" aria-label="Loading">
            <div className="skel h-7 w-64" />
            <div className="mt-6 grid grid-cols-2 lg:grid-cols-4 gap-3">{Array.from({ length: 4 }, (_, i) => <div key={i} className="skel h-24" />)}</div>
            <div className="mt-6 skel h-72" />
        </div>
    );
}
