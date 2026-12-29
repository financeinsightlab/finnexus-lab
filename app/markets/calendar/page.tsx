import React from 'react';
import type { Metadata } from 'next';
import CalendarClient from './CalendarClient';

export const metadata: Metadata = {
  alternates: { canonical: '/markets/calendar' },
  title: 'Economic Calendar India & Global Macro Events | RBI, Fed, CPI',
  description:
    'Explore examples of Indian and global economic events: RBI policy, Fed decisions, CPI, GDP and employment releases. Educational schedule, not a live data feed.',
};

export default function CalendarPage() {
  return (
    <div className="space-y-4">
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-neutral-800/80 pb-3">
        <div>
          <div className="flex items-center gap-2 text-xs font-mono text-neutral-400">
            <span>TERMINAL</span>
            <span>/</span>
            <span className="text-cyan-400">ECONOMIC CALENDAR</span>
          </div>
          <h1 className="text-xl sm:text-2xl font-bold tracking-tight text-white mt-1">
            Global Economic Calendar & Central Bank Schedules
          </h1>
        </div>
        <div className="flex items-center gap-2 text-xs font-mono text-neutral-400">
          <span className="px-2 py-0.5 bg-neutral-900 border border-neutral-800 text-neutral-300 rounded">
            Scheduled Releases
          </span>
          <span className="text-cyan-400 font-semibold">• IST SYNCHRONIZED</span>
        </div>
      </div>

      <p className="text-sm text-content-secondary max-w-3xl">An economic calendar organizes scheduled macroeconomic announcements, including central bank decisions, inflation and employment. This educational view is an illustrative schedule; confirm actual dates and times with official releases before making a decision.</p>
      <CalendarClient />
    </div>
  );
}

