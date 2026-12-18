import { useCallback, useEffect, useMemo, useState } from 'react';
import { RefreshCw } from 'lucide-react';
import {
  api,
  formatAppointmentStatus,
  formatDutyStatus,
  formatSpeciality,
  formatToken,
  getTodayISO,
} from '../api/client';
import { useAuth } from '../context/AuthContext';
import { StaffSidebarLayout } from '../components/StaffSidebarLayout';
import { StatusBadge } from '../components/StatusBadge';
import { ModalDialog } from '../components/ModalDialog';
import { ToastBar } from '../components/ToastBar';

const DOCTOR_STATUSES = ['AVAILABLE', 'ON_BREAK', 'IN_EMERGENCY', 'OFF_DUTY'];

export function ReceptionistDeskPage() {
  const { user, logout } = useAuth();
  const today = useMemo(() => getTodayISO(), []);

  const [doctors, setDoctors] = useState([]);
  const [allQueues, setAllQueues] = useState({});
  const [selectedDoctorId, setSelectedDoctorId] = useState(null);
  const [availability, setAvailability] = useState(null);

  // Registration modal ('OFFLINE' | 'EMERGENCY' | null)
  const [registerModalMode, setRegisterModalMode] = useState(null);
  const [patientName, setPatientName] = useState('');
  const [phone, setPhone] = useState('');
  const [age, setAge] = useState('');
  const [gender, setGender] = useState('Male');
  const [pregnant, setPregnant] = useState(false);
  const [reason, setReason] = useState('');
  const [submitting, setSubmitting] = useState(false);

  // Switch Doctor modal (Receptionist only)
  const [switchTarget, setSwitchTarget] = useState(null);
  const [switchNewDoctorId, setSwitchNewDoctorId] = useState('');
  const [actionBusy, setActionBusy] = useState(false);

  const [toast, setToast] = useState(null);
  const showToast = useCallback((message, type = 'success') => setToast({ message, type }), []);

  useEffect(() => {
    if (!toast) return;
    const t = setTimeout(() => setToast(null), 5000);
    return () => clearTimeout(t);
  }, [toast]);

  const loadAll = useCallback(async () => {
    try {
      const list = await api.getDoctors();
      const arr = Array.isArray(list) ? list : [];
      setDoctors(arr);

      let activeId = selectedDoctorId;
      if (!activeId && arr.length > 0) {
        activeId = arr[0].id;
        setSelectedDoctorId(activeId);
      }

      const entries = await Promise.all(
        arr.map(async (d) => [d.id, await api.getDoctorQueue(d.id, today).catch(() => null)])
      );
      const qMap = {};
      entries.forEach(([id, q]) => {
        if (q) qMap[id] = q;
      });
      setAllQueues(qMap);

      if (activeId) {
        const avail = await api.checkAvailability(activeId, today).catch(() => null);
        setAvailability(avail);
      }
    } catch (err) {
      showToast(err.message, 'error');
    }
  }, [selectedDoctorId, today, showToast]);

  useEffect(() => {
    loadAll();
    const poll = setInterval(loadAll, 8000);
    return () => clearInterval(poll);
  }, [loadAll]);

  useEffect(() => {
    if (!selectedDoctorId) return;
    api
      .checkAvailability(selectedDoctorId, today)
      .then(setAvailability)
      .catch(() => setAvailability(null));
  }, [selectedDoctorId, today]);

  const selectedDoctor = useMemo(
    () => doctors.find((d) => d.id === selectedDoctorId) || doctors[0] || null,
    [doctors, selectedDoctorId]
  );

  const selectedQueue = selectedDoctor ? allQueues[selectedDoctor.id] : null;

  const kpis = useMemo(() => {
    const waitingCount = selectedQueue?.waitingTokens?.length || 0;
    const emergCount =
      (selectedQueue?.waitingTokens?.filter((t) => t.criticalLevel === 'EMERGENCY').length || 0) +
      (selectedQueue?.nowServing?.criticalLevel === 'EMERGENCY' ? 1 : 0);
    return {
      nowServing: selectedQueue?.nowServing ? formatToken(selectedQueue.nowServing.tokenNumber) : '—',
      waiting: String(waitingCount).padStart(2, '0'),
      emergencies: String(emergCount).padStart(2, '0'),
      offlineLeft: availability
        ? `${String(availability.offlineRemaining).padStart(2, '0')} / ${String(availability.offlineTotal).padStart(2, '0')}`
        : '—',
    };
  }, [selectedQueue, availability]);

  const orderedRows = useMemo(() => {
    if (!selectedQueue) return [];
    const list = [];
    if (selectedQueue.nowServing) {
      list.push({ ...selectedQueue.nowServing, rowRole: 'NOW_SERVING' });
    }
    (selectedQueue.waitingTokens || []).forEach((t, idx) => {
      list.push({ ...t, rowRole: idx === 0 ? 'NEXT_UP' : 'WAITING' });
    });
    (selectedQueue.unattendedTokens || []).forEach((t) => {
      list.push({ ...t, rowRole: 'UNATTENDED' });
    });
    return list;
  }, [selectedQueue]);

  const handleGenderChange = (val) => {
    setGender(val);
    if (val.toLowerCase() === 'male') setPregnant(false);
  };

  const handleRegisterSubmit = async (e) => {
    e.preventDefault();
    if (!selectedDoctor || !registerModalMode) return;
    setSubmitting(true);
    try {
      const payload = {
        doctorId: selectedDoctor.id,
        appointmentDate: today,
        patientName: patientName.trim(),
        phone: phone.trim(),
        age: Number(age),
        gender,
        pregnant: gender.toLowerCase() === 'male' ? false : pregnant,
        reason: reason.trim() || undefined,
      };
      const created =
        registerModalMode === 'EMERGENCY' ? await api.bookEmergency(payload) : await api.bookOffline(payload);

      showToast(
        registerModalMode === 'EMERGENCY'
          ? `Emergency Token ${formatToken(created.tokenNumber)} issued for ${created.patientName} — prioritized at #1.`
          : `Walk-in Token ${formatToken(created.tokenNumber)} issued for ${created.patientName}.`
      );
      setRegisterModalMode(null);
      setPatientName('');
      setPhone('');
      setAge('');
      setReason('');
      setPregnant(false);
      await loadAll();
    } catch (err) {
      showToast(err.message, 'error');
    } finally {
      setSubmitting(false);
    }
  };

  const handleDoctorStatusChange = async (doctorId, status) => {
    setActionBusy(true);
    try {
      await api.updateDoctorStatus(doctorId, status);
      showToast(`Updated doctor status to ${formatDutyStatus(status)}.`);
      await loadAll();
    } catch (err) {
      showToast(err.message, 'error');
    } finally {
      setActionBusy(false);
    }
  };

  const handleMarkUnattended = async (appointmentId) => {
    setActionBusy(true);
    try {
      const res = await api.markUnattended(appointmentId);
      showToast(`Token ${formatToken(res.tokenNumber)} marked unattended.`);
      await loadAll();
    } catch (err) {
      showToast(err.message, 'error');
    } finally {
      setActionBusy(false);
    }
  };

  const handleRequeueLast = async (appointmentId) => {
    setActionBusy(true);
    try {
      const res = await api.requeueLast(appointmentId);
      showToast(`Token ${formatToken(res.tokenNumber)} placed at the end of today's queue.`);
      await loadAll();
    } catch (err) {
      showToast(err.message, 'error');
    } finally {
      setActionBusy(false);
    }
  };

  const handleConfirmSwitch = async (e) => {
    e.preventDefault();
    if (!switchTarget || !switchNewDoctorId) return;
    setActionBusy(true);
    try {
      const res = await api.switchDoctor(switchTarget.appointmentId, Number(switchNewDoctorId));
      showToast(`Switched to ${res.doctorName} (Room ${res.roomNumber}) — New Token ${formatToken(res.tokenNumber)}.`);
      setSwitchTarget(null);
      setSwitchNewDoctorId('');
      await loadAll();
    } catch (err) {
      showToast(err.message, 'error');
    } finally {
      setActionBusy(false);
    }
  };

  return (
    <StaffSidebarLayout activeKey="reception" user={user} roleLabel={user?.role} onLogout={logout}>
      <div className="flex flex-col gap-6">
        {/* Header + Modal Triggers (+ Walk-In / + Emergency) — Figma v2 Screen 04 */}
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div className="flex flex-col gap-1">
            <h1 className="text-[26px] font-bold tracking-[-0.02em] text-[#141413]">Front Desk Queue</h1>
            <p className="text-[13px] text-[#5c5a55]">
              {today}
              {selectedDoctor
                ? ` · ${selectedDoctor.fullName} · ${formatSpeciality(selectedDoctor.speciality)} · Room ${selectedDoctor.roomNumber}`
                : ' · Select a doctor to manage today’s queue'}
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            <button
              type="button"
              disabled={!selectedDoctor}
              onClick={() => setRegisterModalMode('OFFLINE')}
              className="px-4 py-2.5 rounded-full bg-white border border-[#d4cfc5] hover:bg-[#f3f1ec] disabled:opacity-50 text-[13px] font-semibold text-[#141413] transition-colors"
            >
              + Walk-In Token
            </button>
            <button
              type="button"
              disabled={!selectedDoctor}
              onClick={() => setRegisterModalMode('EMERGENCY')}
              className="px-4 py-2.5 rounded-full bg-[#c92a2a] hover:bg-[#a61e1e] disabled:opacity-50 text-[13px] font-semibold text-[#f8f7f4] transition-colors"
            >
              + Emergency Token
            </button>
            <button
              type="button"
              onClick={loadAll}
              aria-label="Refresh queue"
              className="p-2.5 rounded-full bg-white border border-[#e8e5df] text-[#5c5a55] hover:text-[#141413]"
            >
              <RefreshCw className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* Doctor Switcher Pills + Quick Duty Status Selector */}
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-2" role="group" aria-label="Select doctor queue">
            {doctors.map((d) => {
              const active = selectedDoctor?.id === d.id;
              return (
                <button
                  key={d.id}
                  type="button"
                  onClick={() => setSelectedDoctorId(d.id)}
                  className={`px-4 py-2 rounded-full text-[12px] transition-colors ${
                    active
                      ? 'bg-[#1b4332] text-[#f8f7f4] font-semibold'
                      : 'bg-white border border-[#e8e5df] text-[#141413] font-medium hover:border-[#d4cfc5]'
                  }`}
                >
                  {d.fullName} ({d.roomNumber})
                </button>
              );
            })}
          </div>

          {selectedDoctor && (
            <div className="flex items-center gap-2">
              <label htmlFor="desk-doc-status" className="text-[12px] font-medium text-[#5c5a55]">
                Doctor status:
              </label>
              <select
                id="desk-doc-status"
                name="doctorStatus"
                disabled={actionBusy}
                value={selectedDoctor.status}
                onChange={(e) => handleDoctorStatusChange(selectedDoctor.id, e.target.value)}
                className="med-select-pill"
              >
                {DOCTOR_STATUSES.map((st) => (
                  <option key={st} value={st}>
                    {formatDutyStatus(st)}
                  </option>
                ))}
              </select>
            </div>
          )}
        </div>

        {/* Unified 4-Metric Hairline Strip */}
        <section
          aria-label="Queue summary metrics"
          className="bg-white border border-[#e8e5df] rounded-[16px] grid grid-cols-2 lg:grid-cols-4 divide-y lg:divide-y-0 lg:divide-x divide-[#e8e5df]"
        >
          <div className="px-6 py-4 flex flex-col gap-1">
            <span className="font-mono font-bold text-[11px] text-[#8c8982] uppercase">Now Serving</span>
            <span className="font-mono font-bold text-[24px] text-[#1b4332] tabular-nums">{kpis.nowServing}</span>
          </div>
          <div className="px-6 py-4 flex flex-col gap-1">
            <span className="font-mono font-bold text-[11px] text-[#8c8982] uppercase">Waiting in Line</span>
            <span className="font-mono font-bold text-[24px] text-[#141413] tabular-nums">{kpis.waiting}</span>
          </div>
          <div className="px-6 py-4 flex flex-col gap-1">
            <span className="font-mono font-bold text-[11px] text-[#8c8982] uppercase">Active Emergencies</span>
            <span className="font-mono font-bold text-[24px] text-[#c92a2a] tabular-nums">{kpis.emergencies}</span>
          </div>
          <div className="px-6 py-4 flex flex-col gap-1">
            <span className="font-mono font-bold text-[11px] text-[#8c8982] uppercase">Walk-In Quota Left</span>
            <span className="font-mono font-bold text-[24px] text-[#141413] tabular-nums">{kpis.offlineLeft}</span>
          </div>
        </section>

        {/* Full-Width Live Ordered Queue Table */}
        <section
          aria-label="Live ordered queue"
          className="bg-white border border-[#e8e5df] rounded-[16px] overflow-hidden"
        >
          {orderedRows.length === 0 ? (
            <div className="p-12 text-center flex flex-col gap-1.5">
              <p className="text-[15px] font-bold text-[#141413]">No active tokens for this doctor today</p>
              <p className="text-[13px] text-[#5c5a55]">
                Use + Walk-In Token or + Emergency Token above to register a front-desk patient.
              </p>
            </div>
          ) : (
            <div className="queue-table-wrapper">
              <table className="queue-table">
                <thead>
                  <tr>
                    <th scope="col">TOKEN</th>
                    <th scope="col">PATIENT</th>
                    <th scope="col">PRIORITY</th>
                    <th scope="col">STATUS</th>
                    <th scope="col">FRONT DESK ACTIONS</th>
                  </tr>
                </thead>
                <tbody>
                  {orderedRows.map((row) => {
                    const isEm = row.criticalLevel === 'EMERGENCY';
                    return (
                      <tr key={row.appointmentId} className={isEm ? 'bg-[#fdecec]' : 'bg-white hover:bg-[#faf9f6]'}>
                        <th
                          scope="row"
                          className={`font-mono font-bold text-[15px] whitespace-nowrap ${
                            isEm ? 'text-[#c92a2a]' : 'text-[#141413]'
                          }`}
                        >
                          {formatToken(row.tokenNumber)}
                        </th>
                        <td data-label="Patient" className="text-[14px] font-semibold text-[#141413]">
                          {row.patientName || 'Walk-in Patient'}
                        </td>
                        <td data-label="Priority">
                          {isEm ? (
                            <StatusBadge variant="emergency" label="Emergency" />
                          ) : row.missedReentry ? (
                            <StatusBadge variant="warning" label="Late Re-Entry" />
                          ) : (
                            <span className="text-[13px] text-[#5c5a55]">Normal</span>
                          )}
                        </td>
                        <td
                          data-label="Status"
                          className={`text-[13px] ${
                            row.rowRole === 'NOW_SERVING'
                              ? 'font-bold text-[#1b4332]'
                              : isEm
                                ? 'font-bold text-[#c92a2a]'
                                : 'font-medium text-[#5c5a55]'
                          }`}
                        >
                          {row.rowRole === 'NEXT_UP'
                            ? 'Next Up (#1)'
                            : row.rowRole === 'WAITING' && row.missedReentry
                              ? 'Waiting (End)'
                              : formatAppointmentStatus(row.status)}
                        </td>
                        <td data-label="Actions">
                          <div className="flex flex-wrap items-center gap-3 text-[12px] font-semibold">
                            {row.status === 'UN_ATTENDED' && !row.missedReentry && (
                              <button
                                type="button"
                                disabled={actionBusy}
                                onClick={() => handleRequeueLast(row.appointmentId)}
                                className="text-[#1b4332] hover:underline disabled:opacity-50"
                              >
                                Requeue Last
                              </button>
                            )}
                            {user?.role === 'RECEPTIONIST' &&
                              (row.status === 'BOOKED' || row.status === 'UN_ATTENDED') && (
                                <button
                                  type="button"
                                  onClick={() => {
                                    setSwitchTarget(row);
                                    setSwitchNewDoctorId('');
                                  }}
                                  className="text-[#1b4332] hover:underline"
                                >
                                  Switch Doctor
                                </button>
                              )}
                            {(row.status === 'IN_CONSULTATION' || row.status === 'BOOKED') && (
                              <button
                                type="button"
                                disabled={actionBusy}
                                onClick={() => handleMarkUnattended(row.appointmentId)}
                                className="text-[#b45309] hover:underline disabled:opacity-50"
                              >
                                Mark Unattended
                              </button>
                            )}
                          </div>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
        </section>
      </div>

      {/* Focused Walk-In / Emergency Registration Modal */}
      <ModalDialog
        open={Boolean(registerModalMode)}
        onClose={() => setRegisterModalMode(null)}
        title={registerModalMode === 'EMERGENCY' ? 'Issue Emergency Token' : 'Register Walk-In Token'}
        subtitle={
          selectedDoctor
            ? `${selectedDoctor.fullName} · Room ${selectedDoctor.roomNumber} · ${
                registerModalMode === 'EMERGENCY'
                  ? 'Bypasses daily offline cap and jumps straight to #1'
                  : 'Uses today’s front-desk walk-in quota'
              }`
            : ''
        }
      >
        <form onSubmit={handleRegisterSubmit} className="flex flex-col gap-4">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
            <div className="flex flex-col gap-1">
              <label htmlFor="desk-name" className="text-[12px] font-semibold text-[#5c5a55]">
                Patient name
              </label>
              <input
                id="desk-name"
                type="text"
                required
                placeholder="Suresh Patel"
                value={patientName}
                onChange={(e) => setPatientName(e.target.value)}
                className="h-[42px] rounded-[10px] border border-[#d4cfc5] bg-[#faf9f6] px-3.5 text-[14px] text-[#141413] focus:bg-white focus:border-[#1b4332]"
              />
            </div>
            <div className="flex flex-col gap-1">
              <label htmlFor="desk-phone" className="text-[12px] font-semibold text-[#5c5a55]">
                Phone number
              </label>
              <input
                id="desk-phone"
                type="tel"
                required
                placeholder="9876543210"
                value={phone}
                onChange={(e) => setPhone(e.target.value)}
                className="h-[42px] rounded-[10px] border border-[#d4cfc5] bg-[#faf9f6] px-3.5 text-[14px] text-[#141413] focus:bg-white focus:border-[#1b4332]"
              />
            </div>
            <div className="flex flex-col gap-1">
              <label htmlFor="desk-age" className="text-[12px] font-semibold text-[#5c5a55]">
                Age
              </label>
              <input
                id="desk-age"
                type="number"
                min={0}
                max={120}
                required
                placeholder="45"
                value={age}
                onChange={(e) => setAge(e.target.value)}
                className="h-[42px] rounded-[10px] border border-[#d4cfc5] bg-[#faf9f6] px-3.5 text-[14px] text-[#141413] focus:bg-white focus:border-[#1b4332]"
              />
            </div>
            <div className="flex flex-col gap-1">
              <label htmlFor="desk-gender" className="text-[12px] font-semibold text-[#5c5a55]">
                Gender
              </label>
              <select
                id="desk-gender"
                name="gender"
                value={gender}
                onChange={(e) => handleGenderChange(e.target.value)}
                className="med-select w-full"
              >
                <option value="Male">Male</option>
                <option value="Female">Female</option>
                <option value="Other">Other</option>
              </select>
            </div>
          </div>

          {gender.toLowerCase() !== 'male' && (
            <label className="inline-flex items-center gap-2 text-[13px] font-medium text-[#141413]">
              <input
                type="checkbox"
                checked={pregnant}
                onChange={(e) => setPregnant(e.target.checked)}
                className="w-4 h-4 rounded"
              />
              Patient is pregnant
            </label>
          )}

          <div className="flex flex-col gap-1">
            <label htmlFor="desk-reason" className="text-[12px] font-semibold text-[#5c5a55]">
              Clinical note / reason (optional)
            </label>
            <input
              id="desk-reason"
              type="text"
              placeholder={registerModalMode === 'EMERGENCY' ? 'Acute chest pain triage' : 'Walk-in checkup'}
              value={reason}
              onChange={(e) => setReason(e.target.value)}
              className="h-[42px] rounded-[10px] border border-[#d4cfc5] bg-[#faf9f6] px-3.5 text-[14px] text-[#141413] focus:bg-white focus:border-[#1b4332]"
            />
          </div>

          <div className="flex justify-end gap-2.5 pt-2">
            <button
              type="button"
              onClick={() => setRegisterModalMode(null)}
              className="px-5 py-2.5 rounded-full border border-[#d4cfc5] text-[13px] font-semibold text-[#141413]"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={submitting}
              className={`px-6 py-2.5 rounded-full text-[13px] font-semibold text-[#f8f7f4] disabled:opacity-60 ${
                registerModalMode === 'EMERGENCY'
                  ? 'bg-[#c92a2a] hover:bg-[#a61e1e]'
                  : 'bg-[#1b4332] hover:bg-[#133124]'
              }`}
            >
              {submitting
                ? 'Issuing...'
                : registerModalMode === 'EMERGENCY'
                  ? 'Issue Emergency Token (#1)'
                  : 'Issue Walk-In Token'}
            </button>
          </div>
        </form>
      </ModalDialog>

      {/* Switch Doctor Modal (Receptionist Only) */}
      <ModalDialog
        open={Boolean(switchTarget)}
        onClose={() => setSwitchTarget(null)}
        title="Switch Doctor"
        subtitle={
          switchTarget
            ? `Reassign Token ${formatToken(switchTarget.tokenNumber)} (${switchTarget.patientName || 'Patient'})`
            : ''
        }
      >
        <form onSubmit={handleConfirmSwitch} className="flex flex-col gap-4">
          <div className="flex flex-col gap-1.5">
            <label htmlFor="desk-switch-doc" className="text-[12px] font-semibold text-[#5c5a55]">
              Select destination doctor
            </label>
            <select
              id="desk-switch-doc"
              name="newDoctorId"
              required
              value={switchNewDoctorId}
              onChange={(e) => setSwitchNewDoctorId(e.target.value)}
              className="med-select w-full"
            >
              <option value="">Choose a doctor...</option>
              {doctors
                .filter((d) => !selectedDoctor || d.id !== selectedDoctor.id)
                .map((d) => (
                  <option key={d.id} value={d.id}>
                    {d.fullName} · {formatSpeciality(d.speciality)} · Room {d.roomNumber} ({formatDutyStatus(d.status)})
                  </option>
                ))}
            </select>
          </div>

          <div className="flex justify-end gap-2.5 pt-2">
            <button
              type="button"
              onClick={() => setSwitchTarget(null)}
              className="px-5 py-2.5 rounded-full border border-[#d4cfc5] text-[13px] font-semibold text-[#141413]"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={actionBusy || !switchNewDoctorId}
              className="px-6 py-2.5 rounded-full bg-[#1b4332] hover:bg-[#133124] disabled:opacity-60 text-[13px] font-semibold text-[#f8f7f4]"
            >
              {actionBusy ? 'Switching...' : 'Confirm Switch'}
            </button>
          </div>
        </form>
      </ModalDialog>

      <ToastBar toast={toast} onDismiss={() => setToast(null)} />
    </StaffSidebarLayout>
  );
}
