import { useCallback, useEffect, useMemo, useState } from 'react';
import { ArrowRight, RefreshCw } from 'lucide-react';
import {
  api,
  formatDutyStatus,
  formatSpeciality,
  formatTimeShort,
  formatToken,
  getTodayISO,
} from '../api/client';
import { useAuth } from '../context/AuthContext';
import { StaffSidebarLayout } from '../components/StaffSidebarLayout';
import { StatusBadge } from '../components/StatusBadge';
import { ModalDialog } from '../components/ModalDialog';
import { ToastBar } from '../components/ToastBar';

const DUTY_MODES = [
  { key: 'AVAILABLE', label: 'Available' },
  { key: 'ON_BREAK', label: 'On Break' },
  { key: 'IN_EMERGENCY', label: 'Emergency' },
  { key: 'OFF_DUTY', label: 'Off Duty' },
];

export function DoctorConsolePage() {
  const { user, logout } = useAuth();
  const today = useMemo(() => getTodayISO(), []);

  const [doctors, setDoctors] = useState([]);
  const [doctorId, setDoctorId] = useState(null);
  const [doctorDetail, setDoctorDetail] = useState(null);
  const [queue, setQueue] = useState(null);
  const [queueTab, setQueueTab] = useState('waiting'); // 'waiting' | 'unattended'

  // Schedule & Quotas Modal (no longer crowds the consultation stage!)
  const [scheduleOpen, setScheduleOpen] = useState(false);
  const [bookingAvailable, setBookingAvailable] = useState(true);
  const [startTime, setStartTime] = useState('09:00');
  const [endTime, setEndTime] = useState('13:00');
  const [breakStart, setBreakStart] = useState('');
  const [breakEnd, setBreakEnd] = useState('');
  const [preBookQuota, setPreBookQuota] = useState(20);
  const [onDayQuota, setOnDayQuota] = useState(5);
  const [offlineQuota, setOfflineQuota] = useState(5);

  const [busy, setBusy] = useState(false);
  const [savingSchedule, setSavingSchedule] = useState(false);
  const [toast, setToast] = useState(null);
  const showToast = useCallback((message, type = 'success') => setToast({ message, type }), []);

  useEffect(() => {
    if (!toast) return;
    const t = setTimeout(() => setToast(null), 5000);
    return () => clearTimeout(t);
  }, [toast]);

  useEffect(() => {
    (async () => {
      try {
        const list = await api.getDoctors();
        const arr = Array.isArray(list) ? list : [];
        setDoctors(arr);
        if (arr.length > 0) {
          const matched = arr.find(
            (d) => user?.fullName && d.fullName.toLowerCase() === user.fullName.toLowerCase()
          );
          setDoctorId((matched || arr[0]).id);
        }
      } catch (err) {
        showToast(err.message, 'error');
      }
    })();
  }, [user, showToast]);

  const hydrateScheduleForm = useCallback((detail) => {
    if (!detail) return;
    setBookingAvailable(Boolean(detail.bookingAvailable));
    setStartTime(formatTimeShort(detail.startTime) || '09:00');
    setEndTime(formatTimeShort(detail.endTime) || '13:00');
    setBreakStart(formatTimeShort(detail.breakStart) || '');
    setBreakEnd(formatTimeShort(detail.breakEnd) || '');
    setPreBookQuota(detail.onlinePreBookTokenPerDay ?? 20);
    setOnDayQuota(detail.onlineOnDayTokenPerDay ?? 5);
    setOfflineQuota(detail.offlineToken ?? 5);
  }, []);

  const loadDoctorLive = useCallback(
    async (syncForm = false) => {
      if (!doctorId) return;
      try {
        const [detail, q] = await Promise.all([
          api.getDoctorById(doctorId),
          api.getDoctorQueue(doctorId, today),
        ]);
        setDoctorDetail(detail);
        setQueue(q);
        if (syncForm) hydrateScheduleForm(detail);
      } catch (err) {
        showToast(err.message, 'error');
      }
    },
    [doctorId, today, hydrateScheduleForm, showToast]
  );

  useEffect(() => {
    loadDoctorLive(true);
    const poll = setInterval(() => loadDoctorLive(false), 6000);
    return () => clearInterval(poll);
  }, [loadDoctorLive]);

  const handleStatusSwitch = async (newStatus) => {
    if (!doctorId) return;
    setBusy(true);
    try {
      await api.updateDoctorStatus(doctorId, newStatus);
      showToast(`Duty status updated to ${formatDutyStatus(newStatus)}.`);
      await loadDoctorLive(false);
    } catch (err) {
      showToast(err.message, 'error');
    } finally {
      setBusy(false);
    }
  };

  const handleCallNext = async () => {
    if (!doctorId) return;
    setBusy(true);
    try {
      const updated = await api.callNext(doctorId);
      setQueue(updated);
      if (updated.nowServing) {
        showToast(
          `Now serving Token ${formatToken(updated.nowServing.tokenNumber)} (${updated.nowServing.patientName || 'Patient'}).`
        );
      } else {
        showToast('No waiting patients in queue.');
      }
    } catch (err) {
      showToast(err.message, 'error');
    } finally {
      setBusy(false);
    }
  };

  const handleComplete = async () => {
    if (!queue?.nowServing) return;
    setBusy(true);
    try {
      const res = await api.completeAppointment(queue.nowServing.appointmentId);
      showToast(`Completed consultation for Token ${formatToken(res.tokenNumber)}.`);
      await loadDoctorLive(false);
    } catch (err) {
      showToast(err.message, 'error');
    } finally {
      setBusy(false);
    }
  };

  const handleUnattended = async (appointmentId) => {
    setBusy(true);
    try {
      const res = await api.markUnattended(appointmentId);
      showToast(`Token ${formatToken(res.tokenNumber)} marked unattended.`);
      await loadDoctorLive(false);
    } catch (err) {
      showToast(err.message, 'error');
    } finally {
      setBusy(false);
    }
  };

  const handleSaveSchedule = async (e) => {
    e.preventDefault();
    if (!doctorId) return;
    setSavingSchedule(true);
    try {
      const payload = {
        startTime: startTime ? `${startTime}:00` : undefined,
        endTime: endTime ? `${endTime}:00` : undefined,
        breakStart: breakStart ? `${breakStart}:00` : undefined,
        breakEnd: breakEnd ? `${breakEnd}:00` : undefined,
        onlinePreBookTokenPerDay: Number(preBookQuota),
        onlineOnDayTokenPerDay: Number(onDayQuota),
        offlineToken: Number(offlineQuota),
        bookingAvailable,
      };
      const updated = await api.updateDoctorSchedule(doctorId, payload);
      setDoctorDetail(updated);
      hydrateScheduleForm(updated);
      setScheduleOpen(false);
      showToast('Schedule and daily token quotas saved.');
    } catch (err) {
      showToast(err.message, 'error');
    } finally {
      setSavingSchedule(false);
    }
  };

  const waitingTokens = queue?.waitingTokens || [];
  const unattendedTokens = queue?.unattendedTokens || [];
  const nowServing = queue?.nowServing || null;
  const isEmergencyNow = nowServing?.criticalLevel === 'EMERGENCY';

  return (
    <StaffSidebarLayout
      activeKey="doctor"
      user={user}
      roleLabel={doctorDetail ? `DOCTOR · ROOM ${doctorDetail.roomNumber}` : user?.role}
      onLogout={logout}
    >
      <div className="flex flex-col gap-7">
        {/* Top Doctor Header + Duty Switcher + Schedule Modal Button — Figma v2 Screen 05 */}
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div className="flex flex-col gap-1">
            <div className="flex flex-wrap items-center gap-3">
              <h1 className="text-[26px] font-bold tracking-[-0.02em] text-[#141413]">
                {doctorDetail?.fullName || 'Doctor Console'}
              </h1>
              {doctors.length > 1 && user?.role === 'ADMIN' && (
                <select
                  aria-label="Switch active doctor console"
                  name="activeDoctorId"
                  value={doctorId || ''}
                  onChange={(e) => setDoctorId(Number(e.target.value))}
                  className="med-select-pill"
                >
                  {doctors.map((d) => (
                    <option key={d.id} value={d.id}>
                      {d.fullName} ({d.roomNumber})
                    </option>
                  ))}
                </select>
              )}
            </div>
            <p className="text-[13px] text-[#5c5a55]">
              {doctorDetail
                ? `${formatSpeciality(doctorDetail.speciality)} · Room ${doctorDetail.roomNumber} · ${formatTimeShort(
                    doctorDetail.startTime
                  )}–${formatTimeShort(doctorDetail.endTime)} · ${
                    doctorDetail.bookingAvailable ? 'Bookings Open' : 'Bookings Paused'
                  }`
                : 'No doctor profile assigned yet'}
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-3">
            {/* Warm Sand Segmented Duty Switcher */}
            {doctorDetail && (
              <div className="bg-[#f3f1ec] p-1 rounded-full flex flex-wrap gap-1" role="group" aria-label="Duty status">
                {DUTY_MODES.map((m) => {
                  const active = doctorDetail.status === m.key;
                  const activeStyle =
                    m.key === 'IN_EMERGENCY'
                      ? 'bg-[#c92a2a] text-[#f8f7f4]'
                      : m.key === 'ON_BREAK'
                        ? 'bg-[#b45309] text-[#f8f7f4]'
                        : 'bg-[#1b4332] text-[#f8f7f4]';
                  return (
                    <button
                      key={m.key}
                      type="button"
                      disabled={busy}
                      onClick={() => handleStatusSwitch(m.key)}
                      className={`px-3.5 py-1.5 rounded-full text-[12px] transition-colors ${
                        active ? `${activeStyle} font-semibold` : 'text-[#5c5a55] font-medium hover:text-[#141413]'
                      }`}
                    >
                      {m.label}
                    </button>
                  );
                })}
              </div>
            )}

            <button
              type="button"
              disabled={!doctorDetail}
              onClick={() => {
                hydrateScheduleForm(doctorDetail);
                setScheduleOpen(true);
              }}
              className="px-4 py-2 rounded-full bg-white border border-[#d4cfc5] hover:bg-[#f3f1ec] disabled:opacity-50 text-[13px] font-semibold text-[#141413]"
            >
              Schedule &amp; Quotas
            </button>

            <button
              type="button"
              onClick={() => loadDoctorLive(false)}
              aria-label="Refresh queue"
              className="p-2.5 rounded-full bg-white border border-[#e8e5df] text-[#5c5a55] hover:text-[#141413]"
            >
              <RefreshCw className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* Full-Width Warm Charcoal Now Serving Hero */}
        <section
          aria-label="Current patient in consultation"
          className={`rounded-[16px] px-7 sm:px-9 py-8 flex flex-wrap items-center justify-between gap-6 ${
            isEmergencyNow ? 'bg-[#7f1d1d]' : 'bg-[#141413]'
          }`}
        >
          <div className="flex flex-col gap-2.5">
            <span className="font-mono font-bold text-[11px] tracking-[0.08em] text-[#e8f0ec] uppercase">
              {doctorDetail ? `Now serving in Room ${doctorDetail.roomNumber}` : 'Now serving'}
            </span>
            {nowServing ? (
              <div className="flex flex-wrap items-center gap-5">
                <span className="font-mono font-bold text-[52px] sm:text-[58px] leading-none text-[#f8f7f4] tabular-nums">
                  {formatToken(nowServing.tokenNumber)}
                </span>
                <div className="flex flex-col gap-1">
                  <div className="flex items-center gap-2.5">
                    <h2 className="text-[24px] font-bold text-[#f8f7f4]">{nowServing.patientName || 'Patient'}</h2>
                    {isEmergencyNow && <StatusBadge variant="emergency" label="Emergency" />}
                  </div>
                  <p className="text-[13px] text-[#8c8982]">
                    {nowServing.missedReentry ? 'Late Re-Entry Consultation' : 'Active Outpatient Consultation'}
                  </p>
                </div>
              </div>
            ) : (
              <div className="flex flex-col gap-1">
                <span className="font-mono font-bold text-[36px] text-[#8c8982]">Room Clear</span>
                <p className="text-[13px] text-[#8c8982]">
                  {waitingTokens.length > 0
                    ? `${waitingTokens.length} patient${waitingTokens.length === 1 ? '' : 's'} waiting in line.`
                    : 'No patients currently waiting.'}
                </p>
              </div>
            )}
          </div>

          <div className="flex flex-wrap items-center gap-3">
            {nowServing ? (
              <>
                <button
                  type="button"
                  disabled={busy}
                  onClick={handleComplete}
                  className="px-6 py-3 rounded-full bg-[#1b4332] hover:bg-[#133124] disabled:opacity-60 text-[13px] font-semibold text-[#f8f7f4] transition-colors"
                >
                  Complete Consultation
                </button>
                <button
                  type="button"
                  disabled={busy}
                  onClick={() => handleUnattended(nowServing.appointmentId)}
                  className="px-5 py-3 rounded-full border border-[#262c29] hover:bg-white/10 disabled:opacity-60 text-[13px] font-semibold text-[#f8f7f4] transition-colors"
                >
                  Mark Unattended
                </button>
              </>
            ) : (
              <button
                type="button"
                disabled={busy || waitingTokens.length === 0}
                onClick={handleCallNext}
                className="inline-flex items-center gap-2 px-6 py-3 rounded-full bg-[#1b4332] hover:bg-[#133124] disabled:opacity-50 text-[13px] font-semibold text-[#f8f7f4] transition-colors"
              >
                Call Next Patient <ArrowRight className="w-4 h-4" aria-hidden="true" />
              </button>
            )}
          </div>
        </section>

        {/* Clean Single-Column Queue List Below Hero */}
        <section aria-label="Doctor waiting queue" className="flex flex-col gap-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="bg-[#f3f1ec] p-1 rounded-full inline-flex gap-1">
              <button
                type="button"
                onClick={() => setQueueTab('waiting')}
                className={`px-4 py-1.5 rounded-full text-[13px] transition-colors ${
                  queueTab === 'waiting'
                    ? 'bg-white text-[#141413] font-bold'
                    : 'text-[#5c5a55] font-medium hover:text-[#141413]'
                }`}
              >
                Up Next &amp; Waiting ({waitingTokens.length})
              </button>
              <button
                type="button"
                onClick={() => setQueueTab('unattended')}
                className={`px-4 py-1.5 rounded-full text-[13px] transition-colors ${
                  queueTab === 'unattended'
                    ? 'bg-white text-[#141413] font-bold'
                    : 'text-[#5c5a55] font-medium hover:text-[#141413]'
                }`}
              >
                Unattended ({unattendedTokens.length})
              </button>
            </div>

            {!nowServing && waitingTokens.length > 0 && (
              <button
                type="button"
                disabled={busy}
                onClick={handleCallNext}
                className="inline-flex items-center gap-1.5 px-5 py-2.5 rounded-full bg-[#1b4332] hover:bg-[#133124] disabled:opacity-50 text-[13px] font-semibold text-[#f8f7f4]"
              >
                Call Next Patient <ArrowRight className="w-4 h-4" aria-hidden="true" />
              </button>
            )}
          </div>

          {queueTab === 'waiting' ? (
            waitingTokens.length === 0 ? (
              <div className="bg-white border border-[#e8e5df] rounded-[16px] p-10 text-center">
                <p className="text-[14px] font-semibold text-[#5c5a55]">No patients waiting in the queue.</p>
              </div>
            ) : (
              <div className="flex flex-col gap-2.5">
                {waitingTokens.map((item, idx) => {
                  const isEm = item.criticalLevel === 'EMERGENCY';
                  return (
                    <div
                      key={item.appointmentId}
                      className={`rounded-[10px] border px-5 py-4 flex flex-wrap items-center justify-between gap-4 ${
                        isEm ? 'bg-[#fdecec] border-[#c92a2a]' : 'bg-white border-[#e8e5df]'
                      }`}
                    >
                      <div className="flex items-center gap-5">
                        <span
                          className={`font-mono font-bold text-[17px] tabular-nums ${
                            isEm ? 'text-[#c92a2a]' : 'text-[#141413]'
                          }`}
                        >
                          {formatToken(item.tokenNumber)}
                        </span>
                        <div className="flex flex-col gap-0.5">
                          <span className="text-[14px] font-bold text-[#141413]">
                            {item.patientName || 'Patient'}
                          </span>
                          <span className="text-[12px] text-[#5c5a55]">
                            {idx === 0
                              ? 'Next in line'
                              : item.missedReentry
                                ? 'Re-entered at end of today’s queue'
                                : `Position #${idx + 1} in queue`}
                          </span>
                        </div>
                      </div>

                      <div className="flex items-center gap-3">
                        {isEm ? (
                          <StatusBadge variant="emergency" label={idx === 0 ? 'Emergency · Next Up' : 'Emergency'} />
                        ) : item.missedReentry ? (
                          <StatusBadge variant="warning" label="Late Re-Entry" />
                        ) : idx === 0 ? (
                          <StatusBadge variant="available" label="Next Up" />
                        ) : (
                          <span className="text-[12px] font-medium text-[#8c8982]">Waiting</span>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
            )
          ) : unattendedTokens.length === 0 ? (
            <div className="bg-white border border-[#e8e5df] rounded-[16px] p-10 text-center">
              <p className="text-[14px] font-semibold text-[#5c5a55]">No unattended tokens today.</p>
            </div>
          ) : (
            <div className="flex flex-col gap-2.5">
              {unattendedTokens.map((item) => (
                <div
                  key={item.appointmentId}
                  className="bg-white border border-[#e8e5df] rounded-[10px] px-5 py-4 flex items-center justify-between gap-4"
                >
                  <div className="flex items-center gap-5">
                    <span className="font-mono font-bold text-[17px] text-[#b45309]">
                      {formatToken(item.tokenNumber)}
                    </span>
                    <span className="text-[14px] font-bold text-[#141413]">{item.patientName || 'Patient'}</span>
                  </div>
                  <StatusBadge variant="warning" label={item.missedReentry ? 'Re-entry used' : '1-time re-entry open'} />
                </div>
              ))}
            </div>
          )}
        </section>
      </div>

      {/* Focused Schedule & Daily Quotas Modal */}
      <ModalDialog
        open={scheduleOpen}
        onClose={() => setScheduleOpen(false)}
        title="Schedule & Daily Quotas"
        subtitle={
          doctorDetail ? `${doctorDetail.fullName} · Room ${doctorDetail.roomNumber}` : 'Update consultation hours and token limits'
        }
      >
        <form onSubmit={handleSaveSchedule} className="flex flex-col gap-4">
          <label className="flex items-center justify-between bg-[#faf9f6] border border-[#e8e5df] rounded-[10px] px-4 py-3">
            <div>
              <p className="text-[13px] font-bold text-[#141413]">Accepting New Bookings</p>
              <p className="text-[12px] text-[#5c5a55]">Pause to temporarily stop online &amp; walk-in bookings</p>
            </div>
            <input
              type="checkbox"
              checked={bookingAvailable}
              onChange={(e) => setBookingAvailable(e.target.checked)}
              className="w-4 h-4"
            />
          </label>

          <div className="grid grid-cols-2 gap-3.5">
            <div className="flex flex-col gap-1">
              <label htmlFor="sch-start" className="text-[12px] font-semibold text-[#5c5a55]">
                Start time
              </label>
              <input
                id="sch-start"
                type="time"
                required
                value={startTime}
                onChange={(e) => setStartTime(e.target.value)}
                className="h-[40px] rounded-[10px] border border-[#d4cfc5] bg-[#faf9f6] px-3 text-[13px]"
              />
            </div>
            <div className="flex flex-col gap-1">
              <label htmlFor="sch-end" className="text-[12px] font-semibold text-[#5c5a55]">
                End time
              </label>
              <input
                id="sch-end"
                type="time"
                required
                value={endTime}
                onChange={(e) => setEndTime(e.target.value)}
                className="h-[40px] rounded-[10px] border border-[#d4cfc5] bg-[#faf9f6] px-3 text-[13px]"
              />
            </div>
            <div className="flex flex-col gap-1">
              <label htmlFor="sch-bstart" className="text-[12px] font-semibold text-[#5c5a55]">
                Break start (optional)
              </label>
              <input
                id="sch-bstart"
                type="time"
                value={breakStart}
                onChange={(e) => setBreakStart(e.target.value)}
                className="h-[40px] rounded-[10px] border border-[#d4cfc5] bg-[#faf9f6] px-3 text-[13px]"
              />
            </div>
            <div className="flex flex-col gap-1">
              <label htmlFor="sch-bend" className="text-[12px] font-semibold text-[#5c5a55]">
                Break end (optional)
              </label>
              <input
                id="sch-bend"
                type="time"
                value={breakEnd}
                onChange={(e) => setBreakEnd(e.target.value)}
                className="h-[40px] rounded-[10px] border border-[#d4cfc5] bg-[#faf9f6] px-3 text-[13px]"
              />
            </div>
          </div>

          <div className="grid grid-cols-3 gap-3">
            <div className="flex flex-col gap-1">
              <label htmlFor="sch-pre" className="text-[12px] font-semibold text-[#5c5a55]">
                Pre-Book
              </label>
              <input
                id="sch-pre"
                type="number"
                min={0}
                required
                value={preBookQuota}
                onChange={(e) => setPreBookQuota(e.target.value)}
                className="h-[40px] rounded-[10px] border border-[#d4cfc5] bg-[#faf9f6] px-3 font-mono text-[13px]"
              />
            </div>
            <div className="flex flex-col gap-1">
              <label htmlFor="sch-onday" className="text-[12px] font-semibold text-[#5c5a55]">
                On-Day
              </label>
              <input
                id="sch-onday"
                type="number"
                min={0}
                required
                value={onDayQuota}
                onChange={(e) => setOnDayQuota(e.target.value)}
                className="h-[40px] rounded-[10px] border border-[#d4cfc5] bg-[#faf9f6] px-3 font-mono text-[13px]"
              />
            </div>
            <div className="flex flex-col gap-1">
              <label htmlFor="sch-off" className="text-[12px] font-semibold text-[#5c5a55]">
                Walk-In
              </label>
              <input
                id="sch-off"
                type="number"
                min={0}
                required
                value={offlineQuota}
                onChange={(e) => setOfflineQuota(e.target.value)}
                className="h-[40px] rounded-[10px] border border-[#d4cfc5] bg-[#faf9f6] px-3 font-mono text-[13px]"
              />
            </div>
          </div>

          <div className="flex justify-end gap-2.5 pt-2">
            <button
              type="button"
              onClick={() => setScheduleOpen(false)}
              className="px-5 py-2.5 rounded-full border border-[#d4cfc5] text-[13px] font-semibold text-[#141413]"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={savingSchedule}
              className="px-6 py-2.5 rounded-full bg-[#1b4332] hover:bg-[#133124] disabled:opacity-60 text-[13px] font-semibold text-[#f8f7f4]"
            >
              {savingSchedule ? 'Saving...' : 'Save Changes'}
            </button>
          </div>
        </form>
      </ModalDialog>

      <ToastBar toast={toast} onDismiss={() => setToast(null)} />
    </StaffSidebarLayout>
  );
}
