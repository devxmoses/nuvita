export default function ProductLoading() {
    return (
        <div className="max-w-shell mx-auto px-4 md:px-6 pt-10 grid lg:grid-cols-2 gap-12" aria-busy="true" aria-label="Loading product">
            <div className="skel aspect-square rounded-xl" />
            <div className="space-y-4"><div className="skel h-4 w-24" /><div className="skel h-10 w-4/5" /><div className="skel h-5 w-40" /><div className="skel h-24" /><div className="skel h-12" /></div>
        </div>
    );
}
