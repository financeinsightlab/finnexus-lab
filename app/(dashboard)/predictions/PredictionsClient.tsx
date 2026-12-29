"use client"

import { useState, useMemo } from 'react'
import { useSession } from 'next-auth/react'
import Link from 'next/link'
import HeroBackground from '@/components/ui/HeroBackground'
import type { PublicPrediction } from '@/lib/predictions'
import { createCommunityPrediction } from '@/actions/community-predictions'
import { VerificationBadge } from '@/components/ui/VerificationBadge'
import CommentsSection from '@/components/comments/CommentsSection'

const LEDGER_HREF = '/predictions/ledger'

interface PredictionStats {
  total: number
  confirmed: number
  incorrect: number
  pending: number
  partial: number
}

interface PredictionsClientProps {
  predictions: PublicPrediction[]
  sectors: string[]
  stats: PredictionStats
}

const STATUS_CONFIG = {
  CONFIRMED: { label: 'Confirmed', bg: 'bg-success-muted', text: 'text-success', border: 'border-success/30', dot: '🟢' },
  INCORRECT: { label: 'Incorrect', bg: 'bg-error-muted', text: 'text-error', border: 'border-error/30', dot: '🔴' },
  PARTIAL: { label: 'Partial', bg: 'bg-warning-muted', text: 'text-warning', border: 'border-warning/30', dot: '🟡' },
  PENDING: { label: 'Pending', bg: 'bg-info-muted', text: 'text-info', border: 'border-info/30', dot: '⏳' },
} as const

function slugify(str: string) {
  return (str ?? '').toLowerCase().replace(/\s+/g, '-').replace(/[^a-z0-9-]/g, '')
}

export default function PredictionsClient({ predictions, sectors, stats }: PredictionsClientProps) {
  const { data: session, status: sessionStatus } = useSession()
  const isLoggedIn = sessionStatus === 'authenticated'
  const isAdmin = isLoggedIn && session?.user?.role === 'ADMIN'
  const [activeSector, setActiveSector] = useState('All')
  const [activeStatus, setActiveStatus] = useState('All')

  const officialPredictions = useMemo(() => predictions.filter(p => ["ADMIN", "ANALYST"].includes(p.author?.role || 'MEMBER')), [predictions])
  const communityPredictions = useMemo(() => predictions.filter(p => !["ADMIN", "ANALYST"].includes(p.author?.role || 'MEMBER')), [predictions])

  const filteredOfficial = useMemo(() => {
    return officialPredictions.filter((p) => {
      const sectorOk = activeSector === 'All' || p.sector === activeSector
      const statusOk = activeStatus === 'All' || p.status === activeStatus
      return sectorOk && statusOk
    })
  }, [officialPredictions, activeSector, activeStatus])

  const pct = (n: number) => stats.total === 0 ? '0' : Math.round((n / stats.total) * 100).toString()
  const now = Date.now()

  return (
    <div className="min-h-screen bg-surface-muted text-content-primary">
      {/* ─── Header Stats ─── */}
      <section className="relative overflow-hidden bg-brand-navy border-b border-white/5 py-14">
        <HeroBackground />
        <div className="relative z-10 max-w-[1400px] mx-auto px-6">
          <div className="text-center mb-10">
            <span className="text-[11px] font-bold uppercase tracking-widest text-teal-400 bg-teal-500/10 border border-teal-500/20 px-3 py-1 rounded-full">
              Intelligence Tracking
            </span>
            <h1 className="text-4xl md:text-5xl font-extrabold text-white mt-4 mb-3">
              🎯 Predictions Board
            </h1>
            <p className="text-slate-400 text-lg max-w-2xl mx-auto">
              Browse published forecasts and their recorded outcomes.
            </p>
          </div>

          <div className="grid grid-cols-2 md:grid-cols-4 gap-4 max-w-4xl mx-auto">
            {[
              { label: 'Total Predictions', value: stats.total, sub: 'all time', color: 'text-white' },
              { label: '% Confirmed', value: `${pct(stats.confirmed)}%`, sub: `${stats.confirmed} confirmed`, color: 'text-green-400' },
              { label: '% Incorrect', value: `${pct(stats.incorrect)}%`, sub: `${stats.incorrect} incorrect`, color: 'text-red-400' },
              { label: '% Pending', value: `${pct(stats.pending)}%`, sub: `${stats.pending} open`, color: 'text-yellow-400' },
            ].map((s) => (
              <div key={s.label} className="bg-white/5 border border-white/5 p-5 text-center rounded-2xl backdrop-blur-sm">
                <p className={`text-3xl font-extrabold ${s.color}`}>{s.value}</p>
                <p className="text-[10px] font-bold text-content-secondary uppercase tracking-widest mt-2">{s.label}</p>
                <p className="text-[10px] text-slate-300 mt-0.5">{s.sub}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* ─── Filters ─── */}

      <section className="border-b border-border-subtle bg-surface py-6 lg:sticky lg:top-16 lg:z-40">

        <div className="max-w-[1400px] mx-auto px-6 flex flex-wrap gap-4 items-center">
          <div className="flex gap-2 flex-wrap">
            {['All', 'PENDING', 'CONFIRMED', 'INCORRECT', 'PARTIAL'].map((s) => (
              <button
                key={s}
                onClick={() => setActiveStatus(s)}
                className={`px-3 py-1.5 rounded-lg text-xs font-bold transition-all border ${activeStatus === s ? 'bg-brand-muted text-brand border-brand/30' : 'bg-transparent text-content-secondary border-border hover:bg-surface-raised'}`}
              >
                {s === 'All' ? 'All Status' : STATUS_CONFIG[s as keyof typeof STATUS_CONFIG]?.label ?? s}
              </button>
            ))}
          </div>
          <div className="h-4 border-l border-border-subtle hidden md:block" />
          <div className="flex gap-2 flex-wrap">
            {['All', ...sectors].map((sec) => (
              <button
                key={sec}
                onClick={() => setActiveSector(sec)}
                className={`px-3 py-1.5 rounded-lg text-xs font-bold transition-all border ${activeSector === sec ? 'bg-accent-violet-muted text-accent-violet border-accent-violet/30' : 'bg-transparent text-content-secondary border-border hover:bg-surface-raised'}`}
              >
                {sec}
              </button>
            ))}
          </div>
          <Link
            href={LEDGER_HREF}
            className="ml-auto inline-flex items-center gap-2 px-3 py-1.5 rounded-lg text-xs font-bold transition-all border border-brand/30 bg-brand-muted text-brand hover:bg-brand/15"
          >
            📒 Public Ledger
          </Link>
        </div>
      </section>

      <div className="max-w-[1400px] mx-auto px-6 py-12">
        <div className="grid grid-cols-1 lg:grid-cols-4 gap-8">

          {/* LEFT: OFFICIAL PREDICTIONS */}
          <div className="lg:col-span-3 space-y-8">
            <h2 className="text-xl font-extrabold text-content-primary flex items-center gap-2">
              🏛️ Official Forecasts <span className="text-sm font-medium text-content-muted ml-2">({filteredOfficial.length})</span>
            </h2>

            {filteredOfficial.length === 0 ? (
              <div className="text-center py-16 bg-surface rounded-3xl border border-border-subtle">
                <p className="text-lg font-medium text-content-secondary">No official predictions match your filters.</p>
              </div>
            ) : (
              <div className="grid gap-5 md:grid-cols-2">
                {filteredOfficial.map((p) => {
                  const cfg = STATUS_CONFIG[p.status as keyof typeof STATUS_CONFIG] ?? STATUS_CONFIG.PENDING
                  const resolveMs = p.resolveDate ? new Date(p.resolveDate).getTime() : NaN
                  const daysLeft = !isNaN(resolveMs) ? Math.ceil((resolveMs - now) / 86_400_000) : null
                  const isPast = daysLeft !== null && daysLeft < 0
                  const authorSlug = slugify(p.author?.name || 'Community Member')

                  return (
                    <article key={p.id} className="bg-surface border border-border rounded-2xl p-6 flex flex-col gap-4 shadow-xl hover:border-brand/50 transition-colors">
                      <div className="flex justify-between items-start">
                        <div className="flex items-center gap-2">
                          <VerificationBadge role={p.author?.role || 'MEMBER'} customBadge={p.author.customBadge} />
                          <span className="text-[10px] uppercase font-bold text-content-muted tracking-wider bg-surface-muted px-2 py-0.5 rounded-md border border-border-subtle">{p.sector}</span>
                        </div>
                        <span className={`text-[10px] font-bold px-2 py-0.5 rounded-full border ${cfg.bg} ${cfg.text} ${cfg.border}`}>
                          {cfg.dot} {cfg.label}
                        </span>
                      </div>

                      <p className="text-content-primary font-medium leading-relaxed italic flex-1">
                        &ldquo;{p.claim}&rdquo;
                      </p>

                      <div className="flex items-center justify-between pt-4 border-t border-border-subtle text-xs">
                        <div className="flex items-center gap-2">
                          {p.author.id === 'private' ? (
                            <span className="font-bold text-slate-400">Private analyst</span>
                          ) : (
                            <Link href={`/authors/${authorSlug}`} className="font-bold text-brand hover:text-brand-hover">
                              {p.author?.name || 'Community Member'}
                            </Link>
                          )}
                        </div>
                        <span className={isPast ? 'text-error font-mono font-bold' : 'text-content-secondary font-mono'}>
                          {daysLeft === null ? 'Date TBD' : isPast ? `Resolved ${Math.abs(daysLeft)}d ago` : `${daysLeft}d left`}
                        </span>
                      </div>

                      {p.resolutionNote && (
                        <div className="mt-2 bg-warning-muted border border-warning/20 p-3 rounded-xl">
                          <p className="text-xs text-warning">📝 {p.resolutionNote}</p>
                        </div>
                      )}
                    </article>
                  )
                })}
              </div>
            )}
          </div>

          {/* RIGHT: LIVE COMMUNITY FEED */}
          <div className="lg:col-span-1 space-y-6">
            <h2 className="text-xl font-extrabold text-content-primary flex items-center gap-2">
              👥 Live Community Feed
            </h2>

            {/* Input Form */}
            {sessionStatus === 'loading' ? (
              <div role="status" aria-label="Checking sign-in status" className="h-24 rounded-2xl bg-surface border border-white/10 animate-pulse" />
            ) : isLoggedIn ? (
              <form action={createCommunityPrediction} className="bg-surface p-4 rounded-2xl border border-brand/30 shadow-[0_0_15px_rgba(13,110,110,0.15)] space-y-3">
                <p className="text-xs font-bold text-brand uppercase tracking-widest mb-2">Publish a Prediction</p>
                <textarea
                  name="claim"
                  required
                  placeholder="Drop a live prediction..."
                  rows={2}
                  className="w-full bg-surface-raised border border-border rounded-xl px-3 py-2 text-sm text-content-primary placeholder:text-content-muted focus:outline-none focus-visible:border-brand resize-none"
                />
                <button type="submit" className="w-full bg-primary text-primary-foreground font-bold py-2 rounded-xl text-xs hover:bg-primary-hover transition-colors">
                  Send to Feed →
                </button>
              </form>
            ) : (
              <div className="bg-surface p-4 rounded-2xl border border-border-subtle text-center">
                <p className="text-xs text-content-secondary">Log in to post directly to the live prediction feed.</p>
              </div>
            )}

            {/* Community Feed Scrolling Container */}

            <div className="relative h-[min(80dvh,50rem)] max-h-[min(80dvh,50rem)] overflow-hidden bg-surface rounded-2xl border border-border-subtle py-4 shrink-0">

              {/* Fade out edges */}
              <div className="absolute top-0 w-full h-10 bg-gradient-to-b from-surface-muted to-transparent z-10 pointer-events-none" />
              <div className="absolute bottom-0 w-full h-10 bg-gradient-to-t from-surface-muted to-transparent z-10 pointer-events-none" />


              <div className="ui-scroll-region min-h-0 flex flex-col gap-4 overflow-y-auto h-full px-4 scrollbar-thin scrollbar-thumb-white/10 scrollbar-track-transparent" data-lenis-prevent>

                {/* Scrollable List without duplicates */}
                {communityPredictions.map((p) => (
                  <div key={p.id} className="bg-surface-raised border border-border-subtle rounded-xl p-4 shrink-0 relative group">
                    <div className="flex justify-between items-center mb-2">
                      <span className="font-bold text-content-primary text-xs">{p.author?.name || 'Community Member'}</span>
                      <VerificationBadge role={p.author?.role || 'MEMBER'} customBadge={p.author.customBadge} />
                    </div>
                    <p className="text-sm text-content-secondary italic mb-2">"{p.claim}"</p>
                    <div className="flex justify-between items-center text-[10px] text-content-muted font-mono">
                      <span>{new Date(p.createdAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}</span>
                      <span className="text-brand">{p.status}</span>
                    </div>

                    {/* Admin Delete Action for live feed */}
                    {isAdmin && (
                      <button
                        onClick={async () => {
                          if (!confirm("Delete this community prediction?")) return;
                          const formData = new FormData();
                          formData.append("id", p.id);
                          const { deletePredictionAction } = await import('@/app/admin/predictions/actions');
                          await deletePredictionAction(formData);
                        }}
                        className="absolute top-2 right-2 text-xs font-bold bg-red-500/10 text-red-400 px-2 py-0.5 rounded-md opacity-0 group-hover:opacity-100 transition-opacity"
                      >
                        Delete
                      </button>
                    )}

                    {/* Threaded discussion (Pillar D) */}
                    <div className="mt-4 border-t border-border-subtle pt-2">
                      <CommentsSection
                        predictionId={p.id}
                        isLoggedIn={isLoggedIn}
                        heading="Discussion"
                      />
                    </div>
                  </div>
                ))}

                {communityPredictions.length === 0 && (
                  <div className="text-center py-20">
                    <p className="text-content-muted text-sm">No community predictions yet. Be the first!</p>
                  </div>
                )}
              </div>
            </div>

          </div>

        </div>
      </div>
    </div>
  )
}
