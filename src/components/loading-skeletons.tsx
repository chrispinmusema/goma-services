import { Skeleton } from './ui/skeleton';

function LoadingFrame({ label, children, className = '' }: { label: string; children: React.ReactNode; className?: string }) {
  return <div role="status" aria-label={label} aria-busy="true" className={className}>{children}<span className="sr-only">{label}</span></div>;
}

export function ProfessionalCardsSkeleton() {
  return <LoadingFrame label="Chargement des professionnels" className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
    {Array.from({length:6},(_,index)=><div key={index} className="rounded-2xl border border-[#e4ebf3] bg-white p-5 shadow-sm"><div className="flex items-center gap-3"><Skeleton className="h-12 w-12 shrink-0 rounded-full bg-[#e8eef6]"/><div className="flex-1 space-y-2"><Skeleton className="h-4 w-3/4 bg-[#e8eef6]"/><Skeleton className="h-3 w-1/2 bg-[#edf1f6]"/></div></div><div className="mt-5 space-y-2"><Skeleton className="h-3 w-full bg-[#edf1f6]"/><Skeleton className="h-3 w-11/12 bg-[#edf1f6]"/><Skeleton className="h-3 w-2/3 bg-[#edf1f6]"/></div><div className="mt-4 flex gap-2"><Skeleton className="h-6 w-24 rounded-full bg-[#e8eef6]"/><Skeleton className="h-6 w-20 rounded-full bg-[#e8eef6]"/></div><div className="mt-5 border-t border-[#edf1f6] pt-4"><Skeleton className="h-8 w-28 rounded-full bg-[#e8eef6]"/></div></div>)}
  </LoadingFrame>;
}

export function ProfessionalProfileSkeleton() {
  return <LoadingFrame label="Chargement du profil professionnel" className="mx-auto grid max-w-[1500px] gap-5 px-4 py-8 lg:grid-cols-[minmax(0,2fr)_minmax(340px,.92fr)] sm:px-7">
    <section className="rounded-[24px] border border-[#dce5f2] bg-white p-5 shadow-sm sm:p-8"><div className="flex items-center gap-5"><Skeleton className="h-24 w-24 shrink-0 rounded-full bg-[#e8eef6] sm:h-32 sm:w-32"/><div className="flex-1 space-y-3"><Skeleton className="h-7 w-3/4 bg-[#e8eef6]"/><Skeleton className="h-4 w-1/2 bg-[#edf1f6]"/><Skeleton className="h-4 w-2/3 bg-[#edf1f6]"/></div></div><div className="mt-6 grid gap-3 sm:grid-cols-3">{Array.from({length:3},(_,i)=><Skeleton key={i} className="h-24 rounded-2xl bg-[#edf2fa]"/>)}</div>{Array.from({length:3},(_,i)=><div key={i} className="mt-7 space-y-3"><Skeleton className="h-5 w-40 bg-[#e8eef6]"/><Skeleton className="h-3 w-full bg-[#edf1f6]"/><Skeleton className="h-3 w-5/6 bg-[#edf1f6]"/></div>)}</section>
    <section className="rounded-[24px] border border-[#dce5f2] bg-white p-6 shadow-sm"><Skeleton className="h-4 w-32 bg-[#e8eef6]"/><Skeleton className="mt-3 h-7 w-3/4 bg-[#e8eef6]"/><Skeleton className="mt-6 h-12 w-full rounded-xl bg-[#edf1f6]"/><Skeleton className="mt-4 h-32 w-full rounded-xl bg-[#edf1f6]"/><Skeleton className="mt-5 h-12 w-full rounded-xl bg-[#e8eef6]"/></section>
  </LoadingFrame>;
}

export function AccountWorkspaceSkeleton() {
  return <LoadingFrame label="Chargement de votre espace" className="mx-auto max-w-[1060px] space-y-5 px-4 py-10 sm:px-7"><div className="space-y-3"><Skeleton className="h-3 w-36 bg-[#e8eef6]"/><Skeleton className="h-9 w-72 max-w-full bg-[#e8eef6]"/><Skeleton className="h-4 w-96 max-w-full bg-[#edf1f6]"/></div><Skeleton className="h-14 w-full rounded-xl bg-[#e8eef6]"/><Skeleton className="h-11 w-64 max-w-full rounded-lg bg-[#e8eef6]"/>{Array.from({length:3},(_,i)=><div key={i} className="rounded-2xl border border-[#e4ebf3] bg-white p-5"><Skeleton className="h-5 w-1/3 bg-[#e8eef6]"/><Skeleton className="mt-3 h-3 w-4/5 bg-[#edf1f6]"/><Skeleton className="mt-2 h-3 w-2/3 bg-[#edf1f6]"/></div>)}</LoadingFrame>;
}

export function AdminPanelSkeleton() {
  return <LoadingFrame label="Chargement des informations d’administration" className="mt-5 space-y-3"><Skeleton className="h-12 w-full rounded-xl bg-[#edf1f6]"/>{Array.from({length:6},(_,i)=><div key={i} className="grid grid-cols-4 gap-3 rounded-xl border border-[#e5ebf2] bg-white p-4"><Skeleton className="h-4 bg-[#e8eef6]"/><Skeleton className="h-4 bg-[#edf1f6]"/><Skeleton className="h-4 bg-[#edf1f6]"/><Skeleton className="h-8 rounded-lg bg-[#e8eef6]"/></div>)}</LoadingFrame>;
}

export function MessagesPageSkeleton() {
  return <LoadingFrame label="Chargement de vos messages" className="mx-auto max-w-[1240px] px-4 py-8 sm:px-7"><div className="mb-5 space-y-3"><Skeleton className="h-3 w-36 bg-[#e8eef6]"/><Skeleton className="h-8 w-56 bg-[#e8eef6]"/></div><div className="grid min-h-[65vh] overflow-hidden rounded-[22px] border border-[#dbe5ef] bg-white lg:grid-cols-[330px_minmax(0,1fr)]"><aside className="space-y-3 border-r border-[#e8edf3] bg-[#f8fafd] p-4">{Array.from({length:5},(_,i)=><div key={i} className="flex items-center gap-3 rounded-xl p-2"><Skeleton className="h-10 w-10 shrink-0 rounded-full bg-[#e8eef6]"/><div className="flex-1 space-y-2"><Skeleton className="h-3 w-2/3 bg-[#e8eef6]"/><Skeleton className="h-3 w-full bg-[#edf1f6]"/></div></div>)}</aside><section className="hidden flex-col justify-between p-5 lg:flex"><div className="flex items-center gap-3 border-b border-[#edf1f6] pb-4"><Skeleton className="h-10 w-10 rounded-full bg-[#e8eef6]"/><Skeleton className="h-4 w-40 bg-[#e8eef6]"/></div><div className="space-y-4 py-6"><Skeleton className="h-14 w-2/3 rounded-2xl bg-[#edf1f6]"/><Skeleton className="ml-auto h-14 w-1/2 rounded-2xl bg-[#e8eef6]"/><Skeleton className="h-16 w-3/5 rounded-2xl bg-[#edf1f6]"/></div><Skeleton className="h-12 w-full rounded-xl bg-[#edf1f6]"/></section></div></LoadingFrame>;
}

export function MapSkeleton() {
  return <LoadingFrame label="Chargement de la carte" className="relative h-full w-full overflow-hidden bg-[#e9eff5]"><div className="absolute inset-0 animate-pulse opacity-60" style={{backgroundImage:'linear-gradient(35deg, transparent 47%, #d5e0e9 48%, #d5e0e9 50%, transparent 51%), linear-gradient(145deg, transparent 42%, #d5e0e9 43%, #d5e0e9 45%, transparent 46%)',backgroundSize:'210px 170px'}}/><Skeleton className="absolute left-[18%] top-[28%] h-8 w-8 rounded-full bg-[#dae5f2]"/><Skeleton className="absolute left-[62%] top-[54%] h-8 w-8 rounded-full bg-[#dae5f2]"/><div className="absolute inset-x-0 top-0 flex justify-between p-4"><Skeleton className="h-14 w-64 max-w-[65vw] rounded-2xl bg-white/80"/><Skeleton className="h-11 w-11 rounded-2xl bg-white/80"/></div><span className="absolute bottom-5 left-1/2 -translate-x-1/2 rounded-full bg-white/90 px-4 py-2 text-xs font-semibold text-[#637789] shadow-sm">Chargement de la carte…</span></LoadingFrame>;
}
