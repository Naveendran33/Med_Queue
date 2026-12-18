import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { RefreshCw, ArrowLeft } from 'lucide-react';
import { api, formatSpeciality, formatToken } from '../api/client';
import { BrandLogo } from '../components/BrandLogo';
import { StatusBadge } from '../components/StatusBadge';
import { ROLE_HOME, useAuth } from '../context/AuthContext';

export function PublicTvBoardPage() {
  const { user } = useAuth();
  const [boards, setBoards] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [now, setNow] = useState(() => new Date());

  const loadBoard = useCallback(async () => {
    try {
      const data = await api.getPublicWaitingBoard();
      setBoards(Array.isArray(data) ? data : []);
      setError('');
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadBoard();
    const poll = setInterval(loadBoard, 5000);
    const clock = setInterval(() => setNow(new Date()), 1000);
    return () => {
      clearInterval(poll);
      clearInterval(clock);
    };
  }, [loadBoard]);

  const timeLabel = now.toLocaleTimeString('en-US', {
    hour: '2-digit',
    minute: '2-digit',
    hour12: true,
  });

  const dateLabel = now
    .toLocaleDateString('en-US', {
      weekday: 'short',
      month: 'short',
      day: '2-digit',
    })
    .toUpperCase();

  return (
    <div className="min-h-screen bg-[#0e1110] text-[#f8f7f4] px-6 sm:px-10 lg:px-14 py-9 flex flex-col justify-between gap-8">
      {/* Warm Obsidian Header — Figma v2 Screen 07 */}
      <header className="flex flex-wrap items-center justify-between gap-4">
        <BrandLogo dark size="lg" label="MedQueue · Live OPD Waiting Board" />

        <div className="flex items-center gap-4">
          <button
            type="button"
            onClick={loadBoard}
            aria-label="Refresh waiting board"
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-full bg-[#171b19] hover:bg-[#1f2623] border border-[#262c29] text-[12px] font-semibold text-[#e8f0ec] transition-colors"
          >
            <RefreshCw className="w-3.5 h-3.5" aria-hidden="true" />
            Live
          </button>
          <Link
            to={user ? ROLE_HOME[user.role] || '/patient' : '/login'}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-full bg-[#171b19] hover:bg-[#1f2623] border border-[#262c29] text-[12px] font-semibold text-[#f8f7f4] transition-colors"
          >
            <ArrowLeft className="w-3.5 h-3.5" aria-hidden="true" />
            {user ? 'Back to Portal' : 'Sign In'}
          </Link>
          <span className="font-mono font-bold text-[16px] sm:text-[18px] text-[#8c8982] tabular-nums pl-2">
            {timeLabel} · {dateLabel}
          </span>
        </div>
      </header>

      {/* Main Bays Grid */}
      <main className="flex-1 flex flex-col justify-center">
        {error && (
          <div role="alert" className="mb-6 bg-[#fdecec] text-[#c92a2a] rounded-[12px] px-5 py-3.5 text-[13px] font-semibold">
            {error}
          </div>
        )}

        {loading ? (
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            {[1, 2, 3, 4].map((n) => (
              <div key={n} className="bg-[#171b19] border border-[#262c29] rounded-[16px] h-[290px] animate-pulse" />
            ))}
          </div>
        ) : boards.length === 0 ? (
          <div className="bg-[#171b19] border border-[#262c29] rounded-[16px] p-14 text-center">
            <p className="text-[18px] font-bold text-[#f8f7f4]">No active outpatient rooms right now</p>
            <p className="text-[13px] text-[#8c8982] mt-1">
              Doctors and live token queues will appear here automatically.
            </p>
          </div>
        ) : (
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            {boards.map((doc) => {
              const isEmergencyNext =
                doc.nextUp?.criticalLevel === 'EMERGENCY' || doc.nowServing?.criticalLevel === 'EMERGENCY';
              const waiting = doc.waitingTokens || [];
              const otherWaiting = waiting.filter((t) => t.appointmentId !== doc.nextUp?.appointmentId);

              return (
                <section
                  key={doc.doctorId}
                  aria-label={`Room ${doc.roomNumber} ${doc.doctorName}`}
                  className={`bg-[#171b19] rounded-[16px] p-7 flex flex-col gap-6 border ${
                    isEmergencyNext ? 'border-[#c92a2a]' : 'border-[#262c29]'
                  }`}
                >
                  <div className="flex items-start justify-between gap-3">
                    <div className="flex flex-col gap-1">
                      <h2 className="text-[22px] font-bold tracking-[-0.02em] text-[#f8f7f4]">{doc.doctorName}</h2>
                      <span className="text-[14px] font-medium text-[#8c8982]">
                        {formatSpeciality(doc.speciality)} · Room {doc.roomNumber}
                      </span>
                    </div>
                    <StatusBadge
                      variant={isEmergencyNext ? 'emergency' : doc.doctorStatus === 'ON_BREAK' ? 'warning' : 'available'}
                      label={
                        isEmergencyNext
                          ? 'Emergency Next'
                          : doc.doctorStatus === 'ON_BREAK'
                            ? 'On Break'
                            : 'In Session'
                      }
                    />
                  </div>

                  {/* Giant Tabular Token Blocks */}
                  <div className="grid grid-cols-2 gap-5">
                    <div className="bg-[#1b4332] rounded-[10px] px-6 py-5 flex flex-col gap-1.5">
                      <span className="font-mono font-bold text-[11px] tracking-wider text-[#e8f0ec]">NOW SERVING</span>
                      <span className="font-mono font-bold text-[52px] sm:text-[56px] leading-none text-[#f8f7f4] tabular-nums">
                        {doc.nowServing ? formatToken(doc.nowServing.tokenNumber) : '—'}
                      </span>
                    </div>

                    <div
                      className={`rounded-[10px] px-6 py-5 flex flex-col gap-1.5 border ${
                        doc.nextUp?.criticalLevel === 'EMERGENCY'
                          ? 'bg-[#c92a2a] border-[#c92a2a]'
                          : 'bg-[#141413] border-[#262c29]'
                      }`}
                    >
                      <span className="font-mono font-bold text-[11px] tracking-wider text-[#f8f7f4]">
                        {doc.nextUp?.criticalLevel === 'EMERGENCY' ? 'NEXT UP · EMERGENCY' : 'NEXT UP'}
                      </span>
                      <span className="font-mono font-bold text-[52px] sm:text-[56px] leading-none text-[#f8f7f4] tabular-nums">
                        {doc.nextUp ? formatToken(doc.nextUp.tokenNumber) : '—'}
                      </span>
                    </div>
                  </div>

                  {/* Compact Waiting Strip */}
                  <div className="flex flex-wrap items-center justify-between gap-2 font-mono text-[13px] text-[#8c8982]">
                    <span>
                      WAITING:{' '}
                      <span className="text-[#f8f7f4] font-medium tracking-wider">
                        {otherWaiting.length > 0
                          ? otherWaiting
                              .slice(0, 6)
                              .map((t) => formatToken(t.tokenNumber))
                              .join('   ')
                          : 'None'}
                      </span>
                    </span>
                    {doc.unattendedTokens?.length > 0 && (
                      <span className="text-[#fef3e6] text-[12px]">
                        {doc.unattendedTokens.length} Missed
                      </span>
                    )}
                  </div>
                </section>
              );
            })}
          </div>
        )}
      </main>

      <footer className="border-t border-[#262c29] pt-5 flex flex-wrap items-center justify-between gap-3 text-[13px] text-[#8c8982]">
        <span>Missed your call? Re-enter at the end of today&apos;s queue once from your account or Reception.</span>
        <span className="font-mono text-[11px] font-bold text-[#fdecec] uppercase tracking-wider">
          Emergency cases are always served first
        </span>
      </footer>
    </div>
  );
}
