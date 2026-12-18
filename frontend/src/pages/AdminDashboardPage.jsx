import { useCallback, useEffect, useState } from 'react';
import { Eye, EyeOff, RefreshCw, Search } from 'lucide-react';
import {
  api,
  formatAppointmentStatus,
  formatDutyStatus,
  formatSpeciality,
  formatTimeShort,
} from '../api/client';
import { useAuth } from '../context/AuthContext';
import { StaffSidebarLayout } from '../components/StaffSidebarLayout';
import { ModalDialog } from '../components/ModalDialog';
import { ToastBar } from '../components/ToastBar';

const SPECIALITIES = ['GENERAL_MEDICINE', 'CARDIOLOGY', 'PEDIATRICS', 'ORTHOPEDICS', 'DERMATOLOGY'];
const STATUSES = ['AVAILABLE', 'ON_BREAK', 'IN_EMERGENCY', 'OFF_DUTY'];

export function AdminDashboardPage() {
  const { user, logout } = useAuth();
  const [doctors, setDoctors] = useState([]);
  const [receptionists, setReceptionists] = useState([]);
  const [receptionistsLoading, setReceptionistsLoading] = useState(false);
  const [detailsMap, setDetailsMap] = useState({});
  const [loading, setLoading] = useState(true);
  const [adminView, setAdminView] = useState('doctors'); // 'doctors' | 'receptionists' | 'audit'
  const [auditLogs, setAuditLogs] = useState([]);
  const [auditLoading, setAuditLoading] = useState(false);
  const [auditFilterId, setAuditFilterId] = useState('');

  // Focused Add Receptionist Modal
  const [recOpen, setRecOpen] = useState(false);
  const [recMode, setRecMode] = useState('promote'); // 'promote' | 'create'
  const [recUserId, setRecUserId] = useState('');
  const [recFullName, setRecFullName] = useState('');
  const [recEmail, setRecEmail] = useState('');
  const [recPhone, setRecPhone] = useState('');
  const [recPassword, setRecPassword] = useState('');
  const [showRecPassword, setShowRecPassword] = useState(false);
  const [recError, setRecError] = useState('');
  const [recSubmitting, setRecSubmitting] = useState(false);

  // Focused Add Doctor Modal (no more cramped left-column form!)
  const [addOpen, setAddOpen] = useState(false);
  const [userId, setUserId] = useState('');
  const [speciality, setSpeciality] = useState('CARDIOLOGY');
  const [roomNumber, setRoomNumber] = useState('');
  const [qualification, setQualification] = useState('');
  const [experienceYears, setExperienceYears] = useState('5');
  const [consultantFee, setConsultantFee] = useState('500');
  const [startTime, setStartTime] = useState('09:00');
  const [endTime, setEndTime] = useState('13:00');
  const [breakStart, setBreakStart] = useState('11:00');
  const [breakEnd, setBreakEnd] = useState('11:30');
  const [submitting, setSubmitting] = useState(false);

  const [toast, setToast] = useState(null);
  const showToast = useCallback((message, type = 'success') => setToast({ message, type }), []);

  useEffect(() => {
    if (!toast) return;
    const t = setTimeout(() => setToast(null), 5000);
    return () => clearTimeout(t);
  }, [toast]);

  const loadDoctors = useCallback(async () => {
    setLoading(true);
    try {
      const list = await api.getDoctors();
      const arr = Array.isArray(list) ? list : [];
      setDoctors(arr);
      const entries = await Promise.all(
        arr.map(async (d) => [d.id, await api.getDoctorById(d.id).catch(() => null)])
      );
      const map = {};
      entries.forEach(([id, detail]) => {
        if (detail) map[id] = detail;
      });
      setDetailsMap(map);
    } catch (err) {
      showToast(err.message, 'error');
    } finally {
      setLoading(false);
    }
  }, [showToast]);

  const loadReceptionists = useCallback(async () => {
    setReceptionistsLoading(true);
    try {
      const list = await api.getReceptionists();
      setReceptionists(Array.isArray(list) ? list : []);
    } catch (err) {
      showToast(err.message, 'error');
    } finally {
      setReceptionistsLoading(false);
    }
  }, [showToast]);

  useEffect(() => {
    loadDoctors();
    loadReceptionists();
  }, [loadDoctors, loadReceptionists]);

  const loadAuditLogs = useCallback(
    async (apptId = '') => {
      setAuditLoading(true);
      try {
        const parsed = apptId && String(apptId).trim() !== '' ? Number(apptId) : undefined;
        const list = await api.getAuditLogs(parsed);
        setAuditLogs(Array.isArray(list) ? list : []);
      } catch (err) {
        showToast(err.message, 'error');
      } finally {
        setAuditLoading(false);
      }
    },
    [showToast]
  );

  useEffect(() => {
    if (adminView === 'audit') {
      loadAuditLogs(auditFilterId);
    }
  }, [adminView, loadAuditLogs]);

  const handlePromoteDoctor = async (e) => {
    e.preventDefault();
    setSubmitting(true);
    try {
      const created = await api.createDoctor({
        userId: Number(userId),
        speciality,
        roomNumber: roomNumber.trim(),
        qualification: qualification.trim(),
        experienceYears: Number(experienceYears),
        consultantFee: Number(consultantFee),
        startTime: `${startTime}:00`,
        endTime: `${endTime}:00`,
        breakStart: breakStart ? `${breakStart}:00` : null,
        breakEnd: breakEnd ? `${breakEnd}:00` : null,
      });
      showToast(`Added ${created.fullName} in Room ${created.roomNumber}.`);
      setAddOpen(false);
      setUserId('');
      setRoomNumber('');
      setQualification('');
      await loadDoctors();
    } catch (err) {
      showToast(err.message, 'error');
    } finally {
      setSubmitting(false);
    }
  };

  const handleSubmitReceptionist = async (e) => {
    e.preventDefault();
    setRecError('');
    setRecSubmitting(true);
    try {
      if (recMode === 'promote') {
        const promoted = await api.promoteToReceptionist(Number(recUserId));
        showToast(`Promoted ${promoted.fullName} (#${promoted.id}) to Receptionist.`);
        setRecUserId('');
      } else {
        const created = await api.createReceptionist({
          fullName: recFullName.trim(),
          email: recEmail.trim(),
          phone: recPhone.trim(),
          password: recPassword,
        });
        showToast(`Created Receptionist account for ${created.fullName} (#${created.id}).`);
        setRecFullName('');
        setRecEmail('');
        setRecPhone('');
        setRecPassword('');
        setShowRecPassword(false);
      }
      setRecOpen(false);
      await loadReceptionists();
    } catch (err) {
      setRecError(err.message);
      showToast(err.message, 'error');
    } finally {
      setRecSubmitting(false);
    }
  };

  const handleStatusChange = async (doctorId, doctorName, status) => {
    try {
      await api.updateDoctorStatus(doctorId, status);
      showToast(`Updated ${doctorName} status to ${formatDutyStatus(status)}.`);
      await loadDoctors();
    } catch (err) {
      showToast(err.message, 'error');
    }
  };

  return (
    <StaffSidebarLayout activeKey="admin" user={user} roleLabel="HOSPITAL ADMIN" onLogout={logout}>
      <div className="flex flex-col gap-6">
        {/* Header + Top-Right + Add Doctor Trigger — Figma v2 Screen 06 */}
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div className="flex flex-col gap-1">
            <h1 className="text-[26px] font-bold tracking-[-0.02em] text-[#141413]">Hospital Operations</h1>
            <p className="text-[13px] text-[#5c5a55]">
              Manage outpatient doctors, duty status, and appointment activity history.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2.5">
            <button
              type="button"
              onClick={() => setRecOpen(true)}
              className="px-5 py-2.5 rounded-full border border-[#1b4332] bg-white hover:bg-[#f3f1ec] text-[13px] font-semibold text-[#1b4332] transition-colors"
            >
              + Add Receptionist
            </button>
            <button
              type="button"
              onClick={() => setAddOpen(true)}
              className="px-5 py-2.5 rounded-full bg-[#1b4332] hover:bg-[#133124] text-[13px] font-semibold text-[#f8f7f4] transition-colors"
            >
              + Add Doctor
            </button>
          </div>
        </div>

        {/* Clean Pill Switcher + Filter Controls */}
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="bg-[#f3f1ec] p-1 rounded-full inline-flex gap-1">
            <button
              type="button"
              onClick={() => setAdminView('doctors')}
              className={`px-4 py-2 rounded-full text-[13px] transition-colors ${
                adminView === 'doctors'
                  ? 'bg-white text-[#141413] font-bold'
                  : 'text-[#5c5a55] font-medium hover:text-[#141413]'
              }`}
            >
              Doctors Roster ({doctors.length})
            </button>
            <button
              type="button"
              onClick={() => setAdminView('receptionists')}
              className={`px-4 py-2 rounded-full text-[13px] transition-colors ${
                adminView === 'receptionists'
                  ? 'bg-white text-[#141413] font-bold'
                  : 'text-[#5c5a55] font-medium hover:text-[#141413]'
              }`}
            >
              Receptionists ({receptionists.length})
            </button>
            <button
              type="button"
              onClick={() => setAdminView('audit')}
              className={`px-4 py-2 rounded-full text-[13px] transition-colors ${
                adminView === 'audit'
                  ? 'bg-white text-[#141413] font-bold'
                  : 'text-[#5c5a55] font-medium hover:text-[#141413]'
              }`}
            >
              Activity History
            </button>
          </div>

          {adminView === 'doctors' ? (
            <button
              type="button"
              onClick={loadDoctors}
              className="inline-flex items-center gap-1.5 text-[12px] font-semibold text-[#1b4332] hover:underline"
            >
              <RefreshCw className="w-3.5 h-3.5" /> Refresh Roster
            </button>
          ) : adminView === 'receptionists' ? (
            <button
              type="button"
              onClick={loadReceptionists}
              className="inline-flex items-center gap-1.5 text-[12px] font-semibold text-[#1b4332] hover:underline"
            >
              <RefreshCw className="w-3.5 h-3.5" /> Refresh Receptionists
            </button>
          ) : (
            <form
              onSubmit={(e) => {
                e.preventDefault();
                loadAuditLogs(auditFilterId);
              }}
              className="flex flex-wrap items-center gap-2"
            >
              <label htmlFor="audit-appt-filter" className="sr-only">
                Filter by Appointment ID
              </label>
              <div className="relative">
                <Search className="w-3.5 h-3.5 text-[#8c8982] absolute left-3 top-1/2 -translate-y-1/2" />
                <input
                  id="audit-appt-filter"
                  type="number"
                  min={1}
                  placeholder="Appointment #"
                  value={auditFilterId}
                  onChange={(e) => setAuditFilterId(e.target.value)}
                  className="h-[36px] w-[155px] pl-8 pr-3 rounded-full border border-[#d4cfc5] bg-white text-[12px] text-[#141413]"
                />
              </div>
              <button
                type="submit"
                className="h-[36px] px-4 rounded-full bg-[#1b4332] hover:bg-[#133124] text-[#f8f7f4] text-[12px] font-semibold"
              >
                Filter
              </button>
              {auditFilterId && (
                <button
                  type="button"
                  onClick={() => {
                    setAuditFilterId('');
                    loadAuditLogs('');
                  }}
                  className="h-[36px] px-3 rounded-full border border-[#d4cfc5] bg-white text-[#5c5a55] text-[12px] font-semibold"
                >
                  Clear
                </button>
              )}
              <button
                type="button"
                onClick={() => loadAuditLogs(auditFilterId)}
                aria-label="Refresh activity history"
                className="p-2 rounded-full bg-white border border-[#e8e5df] text-[#5c5a55] hover:text-[#141413]"
              >
                <RefreshCw className="w-3.5 h-3.5" />
              </button>
            </form>
          )}
        </div>

        {/* Full-Width Data Table */}
        {adminView === 'receptionists' ? (
          receptionistsLoading ? (
            <div className="h-52 bg-white border border-[#e8e5df] rounded-[16px] animate-pulse" />
          ) : receptionists.length === 0 ? (
            <div className="bg-white border border-[#e8e5df] rounded-[16px] p-12 text-center flex flex-col items-center gap-2">
              <p className="text-[16px] font-bold text-[#141413]">No receptionists assigned yet</p>
              <p className="text-[13px] text-[#5c5a55]">
                Click + Add Receptionist above to promote an existing patient account by ID or create a new front-desk login.
              </p>
            </div>
          ) : (
            <div className="bg-white border border-[#e8e5df] rounded-[16px] overflow-hidden">
              <div className="queue-table-wrapper">
                <table className="queue-table">
                  <thead>
                    <tr>
                      <th scope="col">USER #</th>
                      <th scope="col">RECEPTIONIST</th>
                      <th scope="col">EMAIL</th>
                      <th scope="col">PHONE</th>
                      <th scope="col">ROLE</th>
                    </tr>
                  </thead>
                  <tbody>
                    {receptionists.map((rec) => (
                      <tr key={rec.id} className="bg-white hover:bg-[#faf9f6]">
                        <th scope="row" className="font-mono font-bold text-[13px] text-[#141413] whitespace-nowrap">
                          #{rec.id}
                        </th>
                        <td data-label="Receptionist" className="text-[14px] font-bold text-[#141413]">
                          {rec.fullName}
                        </td>
                        <td data-label="Email" className="text-[13px] text-[#5c5a55]">
                          {rec.email}
                        </td>
                        <td data-label="Phone" className="font-mono text-[13px] text-[#5c5a55]">
                          {rec.phone || '—'}
                        </td>
                        <td data-label="Role">
                          <span className="inline-flex items-center px-2.5 py-1 rounded-full bg-[#e6f0eb] text-[#1b4332] text-[11px] font-bold">
                            {rec.role}
                          </span>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          )
        ) : adminView === 'audit' ? (
          auditLoading ? (
            <div className="h-52 bg-white border border-[#e8e5df] rounded-[16px] animate-pulse" />
          ) : auditLogs.length === 0 ? (
            <div className="bg-white border border-[#e8e5df] rounded-[16px] p-12 text-center flex flex-col gap-1.5">
              <p className="text-[15px] font-bold text-[#141413]">No activity recorded yet</p>
              <p className="text-[13px] text-[#5c5a55]">
                {auditFilterId
                  ? `No status updates found for Appointment #${auditFilterId}.`
                  : 'Bookings, calls, completions, cancellations, and doctor switches appear here automatically.'}
              </p>
            </div>
          ) : (
            <div className="bg-white border border-[#e8e5df] rounded-[16px] overflow-hidden">
              <div className="queue-table-wrapper">
                <table className="queue-table">
                  <thead>
                    <tr>
                      <th scope="col">APPT #</th>
                      <th scope="col">STATUS CHANGE</th>
                      <th scope="col">UPDATED BY</th>
                      <th scope="col">NOTE</th>
                      <th scope="col">TIME</th>
                    </tr>
                  </thead>
                  <tbody>
                    {auditLogs.map((entry) => (
                      <tr key={entry.id} className="bg-white hover:bg-[#faf9f6]">
                        <th scope="row" className="font-mono font-bold text-[13px] text-[#141413] whitespace-nowrap">
                          #{entry.appointmentId}
                        </th>
                        <td data-label="Status Change" className="whitespace-nowrap">
                          <span className="inline-flex items-center gap-1.5 text-[12px] font-semibold">
                            <span className="text-[#8c8982]">
                              {entry.fromStatus ? formatAppointmentStatus(entry.fromStatus) : 'New'}
                            </span>
                            <span className="text-[#d4cfc5]">→</span>
                            <span className="text-[#1b4332]">{formatAppointmentStatus(entry.toStatus)}</span>
                          </span>
                        </td>
                        <td data-label="Updated By" className="text-[13px] text-[#141413]">
                          {entry.changedBy}
                        </td>
                        <td data-label="Note" className="text-[13px] text-[#5c5a55]">
                          {entry.reason || '—'}
                        </td>
                        <td
                          data-label="Time"
                          className="font-mono text-[11px] text-[#8c8982] whitespace-nowrap"
                        >
                          {entry.changedAt
                            ? new Date(entry.changedAt).toLocaleString([], {
                                dateStyle: 'medium',
                                timeStyle: 'short',
                              })
                            : '—'}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          )
        ) : loading ? (
          <div className="h-52 bg-white border border-[#e8e5df] rounded-[16px] animate-pulse" />
        ) : doctors.length === 0 ? (
          <div className="bg-white border border-[#e8e5df] rounded-[16px] p-12 text-center flex flex-col items-center gap-2">
            <p className="text-[16px] font-bold text-[#141413]">No doctors registered yet</p>
            <p className="text-[13px] text-[#5c5a55]">
              Have a staff member create an account first, then click + Add Doctor above.
            </p>
          </div>
        ) : (
          <div className="bg-white border border-[#e8e5df] rounded-[16px] overflow-hidden">
            <div className="queue-table-wrapper">
              <table className="queue-table">
                <thead>
                  <tr>
                    <th scope="col">DOCTOR</th>
                    <th scope="col">DEPARTMENT</th>
                    <th scope="col">ROOM</th>
                    <th scope="col">HOURS &amp; QUOTAS</th>
                    <th scope="col">DUTY STATUS</th>
                  </tr>
                </thead>
                <tbody>
                  {doctors.map((d) => {
                    const detail = detailsMap[d.id];
                    return (
                      <tr key={d.id} className="bg-white hover:bg-[#faf9f6]">
                        <th scope="row" className="text-[14px] font-bold text-[#141413]">
                          <div>{d.fullName}</div>
                          <div className="text-[12px] font-normal text-[#8c8982]">
                            {d.qualification} · {d.experienceYears} yrs · ₹{Number(d.consultantFee || 0).toFixed(0)}
                          </div>
                        </th>
                        <td data-label="Department" className="text-[13px] font-medium text-[#5c5a55]">
                          {formatSpeciality(d.speciality)}
                        </td>
                        <td data-label="Room" className="font-mono text-[13px] font-bold text-[#141413]">
                          {d.roomNumber}
                        </td>
                        <td data-label="Hours & Quotas" className="font-mono text-[12px] text-[#5c5a55]">
                          {detail
                            ? `${formatTimeShort(detail.startTime)}–${formatTimeShort(detail.endTime)} · ${detail.onlinePreBookTokenPerDay} / ${detail.onlineOnDayTokenPerDay} / ${detail.offlineToken}`
                            : '—'}
                        </td>
                        <td data-label="Duty Status">
                          <select
                            aria-label={`Change duty status for ${d.fullName}`}
                            name={`doctorStatus-${d.id}`}
                            value={d.status}
                            onChange={(e) => handleStatusChange(d.id, d.fullName, e.target.value)}
                            className="med-select-pill"
                          >
                            {STATUSES.map((st) => (
                              <option key={st} value={st}>
                                {formatDutyStatus(st)}
                              </option>
                            ))}
                          </select>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </div>
        )}
      </div>

      {/* Focused Add Doctor Modal */}
      <ModalDialog
        open={addOpen}
        onClose={() => setAddOpen(false)}
        title="Add Doctor Profile"
        subtitle="Assign a registered staff account to a unique OPD room and consultation hours."
      >
        <form onSubmit={handlePromoteDoctor} className="flex flex-col gap-3.5">
          <div className="grid grid-cols-2 gap-3">
            <div className="flex flex-col gap-1">
              <label htmlFor="adm-userid" className="text-[12px] font-semibold text-[#5c5a55]">
                Registered User ID
              </label>
              <input
                id="adm-userid"
                type="number"
                min={1}
                required
                placeholder="e.g. 2"
                value={userId}
                onChange={(e) => setUserId(e.target.value)}
                className="h-[40px] rounded-[10px] border border-[#d4cfc5] bg-[#faf9f6] px-3 text-[13px]"
              />
            </div>
            <div className="flex flex-col gap-1">
              <label htmlFor="adm-room" className="text-[12px] font-semibold text-[#5c5a55]">
                Room Number
              </label>
              <input
                id="adm-room"
                type="text"
                required
                placeholder="R-102"
                value={roomNumber}
                onChange={(e) => setRoomNumber(e.target.value)}
                className="h-[40px] rounded-[10px] border border-[#d4cfc5] bg-[#faf9f6] px-3 text-[13px]"
              />
            </div>
          </div>

          <div className="flex flex-col gap-1">
            <label htmlFor="adm-spec" className="text-[12px] font-semibold text-[#5c5a55]">
              Department
            </label>
            <select
              id="adm-spec"
              name="speciality"
              value={speciality}
              onChange={(e) => setSpeciality(e.target.value)}
              className="med-select w-full"
            >
              {SPECIALITIES.map((sp) => (
                <option key={sp} value={sp}>
                  {formatSpeciality(sp)}
                </option>
              ))}
            </select>
          </div>

          <div className="flex flex-col gap-1">
            <label htmlFor="adm-qual" className="text-[12px] font-semibold text-[#5c5a55]">
              Qualification
            </label>
            <input
              id="adm-qual"
              type="text"
              required
              placeholder="MD, DM Cardiology"
              value={qualification}
              onChange={(e) => setQualification(e.target.value)}
              className="h-[40px] rounded-[10px] border border-[#d4cfc5] bg-[#faf9f6] px-3 text-[13px]"
            />
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div className="flex flex-col gap-1">
              <label htmlFor="adm-exp" className="text-[12px] font-semibold text-[#5c5a55]">
                Experience (years)
              </label>
              <input
                id="adm-exp"
                type="number"
                min={0}
                required
                value={experienceYears}
                onChange={(e) => setExperienceYears(e.target.value)}
                className="h-[40px] rounded-[10px] border border-[#d4cfc5] bg-[#faf9f6] px-3 text-[13px]"
              />
            </div>
            <div className="flex flex-col gap-1">
              <label htmlFor="adm-fee" className="text-[12px] font-semibold text-[#5c5a55]">
                Consultation fee (₹)
              </label>
              <input
                id="adm-fee"
                type="number"
                min={0}
                required
                value={consultantFee}
                onChange={(e) => setConsultantFee(e.target.value)}
                className="h-[40px] rounded-[10px] border border-[#d4cfc5] bg-[#faf9f6] px-3 text-[13px]"
              />
            </div>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div className="flex flex-col gap-1">
              <label htmlFor="adm-start" className="text-[12px] font-semibold text-[#5c5a55]">
                Start time
              </label>
              <input
                id="adm-start"
                type="time"
                required
                value={startTime}
                onChange={(e) => setStartTime(e.target.value)}
                className="h-[40px] rounded-[10px] border border-[#d4cfc5] bg-[#faf9f6] px-3 text-[13px]"
              />
            </div>
            <div className="flex flex-col gap-1">
              <label htmlFor="adm-end" className="text-[12px] font-semibold text-[#5c5a55]">
                End time
              </label>
              <input
                id="adm-end"
                type="time"
                required
                value={endTime}
                onChange={(e) => setEndTime(e.target.value)}
                className="h-[40px] rounded-[10px] border border-[#d4cfc5] bg-[#faf9f6] px-3 text-[13px]"
              />
            </div>
            <div className="flex flex-col gap-1">
              <label htmlFor="adm-bstart" className="text-[12px] font-semibold text-[#5c5a55]">
                Break start (optional)
              </label>
              <input
                id="adm-bstart"
                type="time"
                value={breakStart}
                onChange={(e) => setBreakStart(e.target.value)}
                className="h-[40px] rounded-[10px] border border-[#d4cfc5] bg-[#faf9f6] px-3 text-[13px]"
              />
            </div>
            <div className="flex flex-col gap-1">
              <label htmlFor="adm-bend" className="text-[12px] font-semibold text-[#5c5a55]">
                Break end (optional)
              </label>
              <input
                id="adm-bend"
                type="time"
                value={breakEnd}
                onChange={(e) => setBreakEnd(e.target.value)}
                className="h-[40px] rounded-[10px] border border-[#d4cfc5] bg-[#faf9f6] px-3 text-[13px]"
              />
            </div>
          </div>

          <div className="flex justify-end gap-2.5 pt-2">
            <button
              type="button"
              onClick={() => setAddOpen(false)}
              className="px-5 py-2.5 rounded-full border border-[#d4cfc5] text-[13px] font-semibold text-[#141413]"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={submitting}
              className="px-6 py-2.5 rounded-full bg-[#1b4332] hover:bg-[#133124] disabled:opacity-60 text-[13px] font-semibold text-[#f8f7f4]"
            >
              {submitting ? 'Creating...' : 'Create Doctor Profile'}
            </button>
          </div>
        </form>
      </ModalDialog>

      {/* Focused Add Receptionist Modal */}
      <ModalDialog
        open={recOpen}
        onClose={() => {
          setRecOpen(false);
          setRecError('');
        }}
        title="Add Receptionist"
        subtitle="Promote an existing registered patient account by User ID or create a new front-desk login."
      >
        <form onSubmit={handleSubmitReceptionist} className="flex flex-col gap-3.5">
          {recError && (
            <div
              role="alert"
              className="rounded-[10px] border border-[#f5c2c7] bg-[#fdf2f2] px-3.5 py-2.5 text-[13px] font-medium text-[#9b1c1c]"
            >
              {recError}
            </div>
          )}
          <fieldset className="flex flex-col gap-2">
            <legend className="text-[12px] font-semibold text-[#5c5a55]">Onboarding method</legend>
            <div className="grid grid-cols-2 gap-2">
              <label
                htmlFor="rec-mode-promote"
                className={`flex items-center gap-2 px-3 py-2 rounded-[10px] border text-[13px] font-semibold cursor-pointer transition-colors ${
                  recMode === 'promote'
                    ? 'border-[#1b4332] bg-[#e6f0eb] text-[#1b4332]'
                    : 'border-[#d4cfc5] bg-[#faf9f6] text-[#5c5a55]'
                }`}
              >
                <input
                  id="rec-mode-promote"
                  type="radio"
                  name="recMode"
                  value="promote"
                  checked={recMode === 'promote'}
                  onChange={() => {
                    setRecMode('promote');
                    setRecError('');
                  }}
                  className="accent-[#1b4332]"
                />
                Promote by User ID
              </label>
              <label
                htmlFor="rec-mode-create"
                className={`flex items-center gap-2 px-3 py-2 rounded-[10px] border text-[13px] font-semibold cursor-pointer transition-colors ${
                  recMode === 'create'
                    ? 'border-[#1b4332] bg-[#e6f0eb] text-[#1b4332]'
                    : 'border-[#d4cfc5] bg-[#faf9f6] text-[#5c5a55]'
                }`}
              >
                <input
                  id="rec-mode-create"
                  type="radio"
                  name="recMode"
                  value="create"
                  checked={recMode === 'create'}
                  onChange={() => {
                    setRecMode('create');
                    setRecError('');
                  }}
                  className="accent-[#1b4332]"
                />
                Create New Account
              </label>
            </div>
          </fieldset>

          {recMode === 'promote' ? (
            <div className="flex flex-col gap-1">
              <label htmlFor="rec-userid" className="text-[12px] font-semibold text-[#5c5a55]">
                Registered Patient User ID <span aria-hidden="true">*</span>
              </label>
              <input
                id="rec-userid"
                name="userId"
                type="text"
                inputMode="numeric"
                pattern="[1-9][0-9]*"
                required
                placeholder="e.g. 5"
                aria-describedby="rec-userid-help"
                value={recUserId}
                onChange={(e) => setRecUserId(e.target.value)}
                className="h-[42px] rounded-[10px] border border-[#d4cfc5] bg-[#faf9f6] px-3 text-[14px]"
              />
              <span id="rec-userid-help" className="text-[12px] text-[#8c8982]">
                Upgrades a registered PATIENT account to RECEPTIONIST without modifying doctors or admins.
              </span>
            </div>
          ) : (
            <div className="flex flex-col gap-3">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div className="flex flex-col gap-1">
                  <label htmlFor="rec-name" className="text-[12px] font-semibold text-[#5c5a55]">
                    Full name <span aria-hidden="true">*</span>
                  </label>
                  <input
                    id="rec-name"
                    name="fullName"
                    type="text"
                    autoComplete="name"
                    required
                    placeholder="Priya Nair"
                    value={recFullName}
                    onChange={(e) => setRecFullName(e.target.value)}
                    className="h-[42px] rounded-[10px] border border-[#d4cfc5] bg-[#faf9f6] px-3 text-[14px]"
                  />
                </div>

                <div className="flex flex-col gap-1">
                  <label htmlFor="rec-phone" className="text-[12px] font-semibold text-[#5c5a55]">
                    Phone number <span aria-hidden="true">*</span>
                  </label>
                  <input
                    id="rec-phone"
                    name="phone"
                    type="tel"
                    autoComplete="tel"
                    maxLength={20}
                    required
                    placeholder="9876543210"
                    value={recPhone}
                    onChange={(e) => setRecPhone(e.target.value)}
                    className="h-[42px] rounded-[10px] border border-[#d4cfc5] bg-[#faf9f6] px-3 text-[14px]"
                  />
                </div>
              </div>

              <div className="flex flex-col gap-1">
                <label htmlFor="rec-email" className="text-[12px] font-semibold text-[#5c5a55]">
                  Email <span aria-hidden="true">*</span>
                </label>
                <input
                  id="rec-email"
                  name="email"
                  type="email"
                  autoComplete="email"
                  autoCorrect="off"
                  autoCapitalize="none"
                  spellCheck={false}
                  required
                  placeholder="desk@clinic.com"
                  value={recEmail}
                  onChange={(e) => setRecEmail(e.target.value)}
                  className="h-[42px] rounded-[10px] border border-[#d4cfc5] bg-[#faf9f6] px-3 text-[14px]"
                />
              </div>

              <div className="flex flex-col gap-1">
                <label htmlFor="rec-password" className="text-[12px] font-semibold text-[#5c5a55]">
                  Password <span aria-hidden="true">*</span>
                </label>
                <div className="relative">
                  <input
                    id="rec-password"
                    name="password"
                    type={showRecPassword ? 'text' : 'password'}
                    autoComplete="new-password"
                    minLength={8}
                    required
                    aria-describedby="rec-password-help"
                    value={recPassword}
                    onChange={(e) => setRecPassword(e.target.value)}
                    className="h-[42px] w-full rounded-[10px] border border-[#d4cfc5] bg-[#faf9f6] pl-3 pr-11 text-[14px]"
                  />
                  <button
                    type="button"
                    aria-pressed={showRecPassword}
                    aria-label={showRecPassword ? 'Hide password' : 'Show password'}
                    onClick={() => setShowRecPassword((prev) => !prev)}
                    className="absolute right-2 top-1/2 -translate-y-1/2 p-2 rounded-[8px] text-[#5c5a55] hover:text-[#141413]"
                  >
                    {showRecPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                  </button>
                </div>
                <span id="rec-password-help" className="text-[12px] text-[#8c8982]">
                  At least 8 characters.
                </span>
              </div>
            </div>
          )}

          <div className="flex justify-end gap-2.5 pt-2">
            <button
              type="button"
              onClick={() => {
                setRecOpen(false);
                setRecError('');
              }}
              className="px-5 py-2.5 rounded-full border border-[#d4cfc5] text-[13px] font-semibold text-[#141413]"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={recSubmitting}
              className="px-6 py-2.5 rounded-full bg-[#1b4332] hover:bg-[#133124] disabled:opacity-60 text-[13px] font-semibold text-[#f8f7f4]"
            >
              {recSubmitting
                ? recMode === 'promote'
                  ? 'Promoting...'
                  : 'Creating...'
                : recMode === 'promote'
                  ? 'Promote to Receptionist'
                  : 'Create Receptionist'}
            </button>
          </div>
        </form>
      </ModalDialog>

      <ToastBar toast={toast} onDismiss={() => setToast(null)} />
    </StaffSidebarLayout>
  );
}
