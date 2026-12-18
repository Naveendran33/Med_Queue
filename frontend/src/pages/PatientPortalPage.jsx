import { useCallback, useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { Bell, Check, LogOut, RefreshCw } from 'lucide-react';
import {
  api,
  formatNotificationType,
  formatSlotBucket,
  formatSpeciality,
  formatToken,
  getTodayISO,
} from '../api/client';
import { useAuth } from '../context/AuthContext';
import { BrandLogo } from '../components/BrandLogo';
import { AppointmentStatusBadge, DoctorStatusBadge, StatusBadge } from '../components/StatusBadge';
import { ModalDialog } from '../components/ModalDialog';
import { ToastBar } from '../components/ToastBar';

const SPECIALITIES = [
  { key: '', label: 'All Departments' },
  { key: 'GENERAL_MEDICINE', label: 'General Medicine' },
  { key: 'CARDIOLOGY', label: 'Cardiology' },
  { key: 'PEDIATRICS', label: 'Pediatrics' },
  { key: 'ORTHOPEDICS', label: 'Orthopedics' },
  { key: 'DERMATOLOGY', label: 'Dermatology' },
];

function initialsOf(name) {
  if (!name) return 'U';
  return name
    .trim()
    .split(/\s+/)
    .slice(0, 2)
    .map((p) => p[0]?.toUpperCase() || '')
    .join('');
}

function getBookableDates(days = 3) {
  const result = [];
  const base = new Date();
  for (let offset = 0; offset < days; offset += 1) {
    const d = new Date(base.getFullYear(), base.getMonth(), base.getDate() + offset);
    const y = d.getFullYear();
    const m = String(d.getMonth() + 1).padStart(2, '0');
    const day = String(d.getDate()).padStart(2, '0');
    const iso = `${y}-${m}-${day}`;
    const shortDate = d.toLocaleDateString('en-US', { month: 'short', day: 'numeric' });
    const weekday = d.toLocaleDateString('en-US', { weekday: 'short' });
    const label =
      offset === 0
        ? `Today, ${shortDate}`
        : offset === 1
          ? `Tomorrow, ${shortDate}`
          : `${weekday}, ${shortDate}`;
    result.push({ iso, label });
  }
  return result;
}

export function PatientPortalPage() {
  const { user, logout } = useAuth();
  const bookableDates = useMemo(() => getBookableDates(3), []);
  const today = bookableDates[0].iso || getTodayISO();

  const [activeTab, setActiveTab] = useState('doctors'); // 'doctors' | 'appointments'
  const [speciality, setSpeciality] = useState('');
  const [selectedDate, setSelectedDate] = useState(today);
  const [doctors, setDoctors] = useState([]);
  const [liveMap, setLiveMap] = useState({}); // doctorId -> { availability, queue }
  const [loadingDoctors, setLoadingDoctors] = useState(true);

  const [myAppointments, setMyAppointments] = useState([]);
  const [notifications, setNotifications] = useState([]);

  // Focused Book Token Modal state (eliminates cramped double-column split!)
  const [bookingDoctor, setBookingDoctor] = useState(null);
  const [bookingBucket, setBookingBucket] = useState('PREBOOK');
  const [selectedPatientId, setSelectedPatientId] = useState(null);
  const [patientName, setPatientName] = useState('');
  const [phone, setPhone] = useState('');
  const [age, setAge] = useState('');
  const [gender, setGender] = useState('Female');
  const [pregnant, setPregnant] = useState(false);
  const [reason, setReason] = useState('');
  const [bookingBusy, setBookingBusy] = useState(false);

  // Notifications & Cancel modals
  const [notifOpen, setNotifOpen] = useState(false);
  const [cancelTarget, setCancelTarget] = useState(null);
  const [cancelReason, setCancelReason] = useState('');
  const [actionBusy, setActionBusy] = useState(false);

  const [toast, setToast] = useState(null);
  const showToast = useCallback((message, type = 'success') => setToast({ message, type }), []);

  useEffect(() => {
    if (!toast) return;
    const t = setTimeout(() => setToast(null), 5000);
    return () => clearTimeout(t);
  }, [toast]);

  const loadDoctorsAndLive = useCallback(
    async (spec, dateVal) => {
      setLoadingDoctors(true);
      try {
        const list = await api.getDoctors(spec || undefined);
        const arr = Array.isArray(list) ? list : [];
        setDoctors(arr);

        const entries = await Promise.all(
          arr.map(async (doc) => {
            const [availability, queue] = await Promise.all([
              api.checkAvailability(doc.id, dateVal).catch(() => null),
              api.getDoctorQueue(doc.id, dateVal).catch(() => null),
            ]);
            return [doc.id, { availability, queue }];
          })
        );
        const nextMap = {};
        entries.forEach(([id, data]) => {
          nextMap[id] = data;
        });
        setLiveMap(nextMap);
      } catch (err) {
        showToast(err.message, 'error');
      } finally {
        setLoadingDoctors(false);
      }
    },
    [showToast]
  );

  const loadMyData = useCallback(async () => {
    try {
      const [appts, notifs] = await Promise.all([api.getMyAppointments(), api.getMyNotifications()]);
      setMyAppointments(Array.isArray(appts) ? appts : []);
      setNotifications(Array.isArray(notifs) ? notifs : []);
    } catch (err) {
      showToast(err.message, 'error');
    }
  }, [showToast]);

  useEffect(() => {
    loadDoctorsAndLive(speciality, selectedDate);
  }, [speciality, selectedDate, loadDoctorsAndLive]);

  useEffect(() => {
    loadMyData();
  }, [loadMyData]);

  // Saved patients derived from past appointments under this account
  const savedPatients = useMemo(() => {
    const map = new Map();
    for (const a of myAppointments) {
      if (a.patientId && !map.has(a.patientId)) {
        map.set(a.patientId, { id: a.patientId, name: a.patientName, age: a.patientAge });
      }
    }
    return Array.from(map.values());
  }, [myAppointments]);

  const unreadCount = useMemo(() => notifications.filter((n) => !n.readFlag).length, [notifications]);

  const missedBannerAppt = useMemo(
    () =>
      myAppointments.find(
        (a) => a.status === 'UN_ATTENDED' && a.appointmentDate === today && !a.missedReentry
      ),
    [myAppointments, today]
  );

  const openBookModal = (doctor) => {
    const avail = liveMap[doctor.id]?.availability;
    setBookingDoctor(doctor);
    if (avail && avail.preBookRemaining === 0 && avail.onDayUnlocked && avail.onDayRemaining > 0) {
      setBookingBucket('ONDAY');
    } else {
      setBookingBucket('PREBOOK');
    }
    setSelectedPatientId(savedPatients.length > 0 ? savedPatients[0].id : null);
    setReason('');
  };

  const handleGenderChange = (val) => {
    setGender(val);
    if (val.toLowerCase() === 'male') {
      setPregnant(false);
    }
  };

  const handleBookSubmit = async (e) => {
    e.preventDefault();
    if (!bookingDoctor) return;
    setBookingBusy(true);
    try {
      const payload = {
        doctorId: bookingDoctor.id,
        appointmentDate: selectedDate,
        reason: reason.trim() || undefined,
      };
      if (selectedPatientId) {
        payload.patientId = selectedPatientId;
      } else {
        payload.patientName = patientName.trim();
        payload.phone = phone.trim();
        payload.age = Number(age);
        payload.gender = gender;
        payload.pregnant = gender.toLowerCase() === 'male' ? false : pregnant;
      }

      const booked =
        bookingBucket === 'ONDAY' ? await api.bookOnDay(payload) : await api.bookPreBook(payload);

      showToast(
        `Booked Token ${formatToken(booked.tokenNumber)} with ${booked.doctorName} (${formatSlotBucket(booked.slotBucket)}).`
      );
      setBookingDoctor(null);
      setReason('');
      if (!selectedPatientId) {
        setPatientName('');
        setPhone('');
        setAge('');
        setPregnant(false);
      }
      await Promise.all([loadDoctorsAndLive(speciality, selectedDate), loadMyData()]);
    } catch (err) {
      showToast(err.message, 'error');
    } finally {
      setBookingBusy(false);
    }
  };

  const handleRequeueLast = async (appt) => {
    setActionBusy(true);
    try {
      const updated = await api.requeueLast(appt.id);
      showToast(`Token ${formatToken(updated.tokenNumber)} placed at the end of today's queue.`);
      await Promise.all([loadMyData(), loadDoctorsAndLive(speciality, selectedDate)]);
    } catch (err) {
      showToast(err.message, 'error');
    } finally {
      setActionBusy(false);
    }
  };

  const handleConfirmCancel = async (e) => {
    e.preventDefault();
    if (!cancelTarget) return;
    setActionBusy(true);
    try {
      await api.cancelAppointment(cancelTarget.id, cancelReason.trim() || undefined);
      showToast(`Token ${formatToken(cancelTarget.tokenNumber)} cancelled.`);
      setCancelTarget(null);
      setCancelReason('');
      await Promise.all([loadMyData(), loadDoctorsAndLive(speciality, selectedDate)]);
    } catch (err) {
      showToast(err.message, 'error');
    } finally {
      setActionBusy(false);
    }
  };

  const handleMarkNotifRead = async (id) => {
    try {
      const updated = await api.markNotificationRead(id);
      setNotifications((prev) => prev.map((n) => (n.id === id ? updated : n)));
    } catch (err) {
      showToast(err.message, 'error');
    }
  };

  const bookingAvail = bookingDoctor ? liveMap[bookingDoctor.id]?.availability : null;

  return (
    <div className="min-h-screen bg-[#faf9f6] flex flex-col">
      {/* Clean Single-Line Editorial Top Nav — Figma v2 Screen 02 */}
      <header className="bg-white border-b border-[#e8e5df] px-5 sm:px-10 lg:px-20 h-[68px] flex items-center justify-between gap-4 sticky top-0 z-30">
        <BrandLogo />

        {/* Center Capsule Tabs */}
        <nav
          aria-label="Patient Portal"
          className="bg-white border border-[#e8e5df] p-1 rounded-full flex items-center gap-1"
        >
          <button
            type="button"
            onClick={() => setActiveTab('doctors')}
            className={`px-4 py-1.5 rounded-full text-[13px] transition-colors ${
              activeTab === 'doctors'
                ? 'bg-[#e8f0ec] text-[#1b4332] font-semibold'
                : 'text-[#5c5a55] font-medium hover:text-[#141413]'
            }`}
          >
            Find Doctors
          </button>
          <button
            type="button"
            onClick={() => setActiveTab('appointments')}
            className={`px-4 py-1.5 rounded-full text-[13px] transition-colors ${
              activeTab === 'appointments'
                ? 'bg-[#e8f0ec] text-[#1b4332] font-semibold'
                : 'text-[#5c5a55] font-medium hover:text-[#141413]'
            }`}
          >
            My Tokens ({myAppointments.length})
          </button>
        </nav>

        {/* Right Utility Cluster */}
        <div className="flex items-center gap-3">
          {user?.role === 'ADMIN' && (
            <Link
              to="/admin"
              className="hidden lg:inline-flex px-3.5 py-1.5 rounded-full border border-[#e8e5df] text-[12px] font-semibold text-[#5c5a55] hover:text-[#141413] hover:bg-[#f3f1ec]"
            >
              Admin Panel
            </Link>
          )}
          {user?.role === 'RECEPTIONIST' && (
            <Link
              to="/reception"
              className="hidden lg:inline-flex px-3.5 py-1.5 rounded-full border border-[#e8e5df] text-[12px] font-semibold text-[#5c5a55] hover:text-[#141413] hover:bg-[#f3f1ec]"
            >
              Reception Desk
            </Link>
          )}
          {user?.role === 'DOCTOR' && (
            <Link
              to="/doctor"
              className="hidden lg:inline-flex px-3.5 py-1.5 rounded-full border border-[#e8e5df] text-[12px] font-semibold text-[#5c5a55] hover:text-[#141413] hover:bg-[#f3f1ec]"
            >
              Doctor Console
            </Link>
          )}

          <button
            type="button"
            onClick={() => setNotifOpen(true)}
            aria-label={`Notifications (${unreadCount} unread)`}
            className="relative p-2 rounded-full text-[#141413] hover:bg-[#f3f1ec] transition-colors"
          >
            <Bell className="w-[19px] h-[19px]" />
            {unreadCount > 0 && (
              <span
                aria-hidden="true"
                className="w-2 h-2 rounded-full bg-[#1b4332] absolute top-1.5 right-1.5 ring-2 ring-white"
              />
            )}
          </button>

          <div className="hidden sm:flex items-center gap-2 bg-white border border-[#e8e5df] pl-1.5 pr-3.5 py-1 rounded-full">
            <span className="w-7 h-7 rounded-full bg-[#f3f1ec] text-[#141413] text-[11px] font-bold flex items-center justify-center">
              {initialsOf(user?.fullName)}
            </span>
            <span className="text-[13px] font-medium text-[#141413] whitespace-nowrap">{user?.fullName}</span>
          </div>

          <button
            type="button"
            onClick={logout}
            aria-label="Sign out"
            title="Sign out"
            className="p-2 rounded-full text-[#5c5a55] hover:bg-[#f3f1ec] hover:text-[#141413] transition-colors"
          >
            <LogOut className="w-4 h-4" />
          </button>
        </div>
      </header>

      {/* Calm Full-Width Warm Amber Missed Call Banner */}
      {missedBannerAppt && (
        <div className="bg-[#fef3e6] border-b border-[#f5dfc2] px-5 sm:px-10 lg:px-20 py-3">
          <div className="max-w-[1120px] mx-auto flex flex-wrap items-center justify-between gap-3">
            <p className="text-[13px] font-semibold text-[#b45309]">
              Missed Token {formatToken(missedBannerAppt.tokenNumber)} with {missedBannerAppt.doctorName} — You have 1
              free re-entry to the end of today&apos;s queue.
            </p>
            <button
              type="button"
              disabled={actionBusy}
              onClick={() => handleRequeueLast(missedBannerAppt)}
              className="bg-[#b45309] hover:bg-[#92400e] disabled:opacity-60 text-[#f8f7f4] font-semibold text-[12px] px-4 py-2 rounded-full transition-colors"
            >
              Re-enter Queue
            </button>
          </div>
        </div>
      )}

      {/* Centered Single-Focus Main Content (1120px max) */}
      {activeTab === 'doctors' ? (
        <main className="w-full max-w-[1120px] mx-auto px-5 sm:px-10 py-9 flex flex-col gap-6">
          {/* Editorial Title + Date Picker */}
          <div className="flex flex-wrap items-end justify-between gap-4">
            <div className="flex flex-col gap-1">
              <h1 className="text-[28px] font-bold tracking-[-0.025em] text-[#141413] leading-tight">
                Outpatient Doctors
              </h1>
              <p className="text-[14px] text-[#5c5a55]">
                Select a specialist to view live tokens and book your visit.
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-2.5">
              <div
                className="bg-[#f3f1ec] p-1 rounded-full inline-flex flex-wrap items-center gap-1"
                role="group"
                aria-label="Select visit date (next 3 days)"
              >
                {bookableDates.map((d) => {
                  const active = selectedDate === d.iso;
                  return (
                    <button
                      key={d.iso}
                      type="button"
                      aria-pressed={active}
                      onClick={() => setSelectedDate(d.iso)}
                      className={`px-3.5 py-1.5 rounded-full text-[12.5px] transition-colors whitespace-nowrap ${
                        active
                          ? 'bg-white text-[#141413] font-bold shadow-2xs'
                          : 'text-[#5c5a55] font-medium hover:text-[#141413]'
                      }`}
                    >
                      {d.label}
                    </button>
                  );
                })}
              </div>

              <button
                type="button"
                onClick={() => loadDoctorsAndLive(speciality, selectedDate)}
                aria-label="Refresh doctors and live queue"
                className="p-2.5 rounded-full bg-white border border-[#e8e5df] text-[#5c5a55] hover:text-[#141413] hover:border-[#d4cfc5]"
              >
                <RefreshCw className="w-4 h-4" />
              </button>
            </div>
          </div>

          {/* Department Filter Pills */}
          <div className="flex flex-wrap items-center gap-2.5" role="group" aria-label="Filter by department">
            {SPECIALITIES.map((sp) => {
              const active = speciality === sp.key;
              return (
                <button
                  key={sp.key || 'ALL'}
                  type="button"
                  onClick={() => setSpeciality(sp.key)}
                  className={`px-4 py-2 rounded-full text-[13px] transition-colors ${
                    active
                      ? 'bg-[#1b4332] text-[#f8f7f4] font-semibold'
                      : 'bg-white border border-[#e8e5df] text-[#141413] font-medium hover:border-[#d4cfc5]'
                  }`}
                >
                  {sp.label}
                </button>
              );
            })}
          </div>

          {/* Spacious 2-Column Doctor Cards (NO cramped side booking form!) */}
          {loadingDoctors ? (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
              {[1, 2, 3, 4].map((n) => (
                <div key={n} className="h-[228px] bg-white border border-[#e8e5df] rounded-[16px] animate-pulse" />
              ))}
            </div>
          ) : doctors.length === 0 ? (
            <div className="bg-white border border-[#e8e5df] rounded-[16px] p-12 text-center flex flex-col gap-1.5">
              <p className="text-[16px] font-bold text-[#141413]">
                {speciality ? 'No doctors available in this department' : 'No outpatient doctors available yet'}
              </p>
              <p className="text-[13px] text-[#5c5a55]">
                {speciality
                  ? 'Try selecting All Departments or check back shortly.'
                  : 'Doctors and live token availability will appear here once added.'}
              </p>
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
              {doctors.map((doc) => {
                const live = liveMap[doc.id];
                const avail = live?.availability;
                const queue = live?.queue;
                const nowTok = queue?.nowServing ? formatToken(queue.nowServing.tokenNumber) : '—';
                const nextTok = queue?.nextUp ? formatToken(queue.nextUp.tokenNumber) : '—';
                const bookingPaused = avail && !avail.bookingAvailable;

                return (
                  <article
                    key={doc.id}
                    className="bg-white border border-[#e8e5df] rounded-[16px] p-6 flex flex-col justify-between gap-4 hover:border-[#d4cfc5] transition-colors"
                  >
                    <div className="flex flex-col gap-3">
                      <div className="flex items-start justify-between gap-3">
                        <div className="flex flex-col gap-0.5">
                          <h2 className="text-[18px] font-bold tracking-[-0.015em] text-[#141413]">{doc.fullName}</h2>
                          <span className="text-[13px] font-medium text-[#5c5a55]">
                            {formatSpeciality(doc.speciality)}
                          </span>
                        </div>
                        <DoctorStatusBadge status={doc.status} />
                      </div>

                      <p className="text-[13px] text-[#5c5a55]">
                        {doc.qualification} · {doc.experienceYears} yrs · Room{' '}
                        <span className="font-mono font-medium text-[#141413]">{doc.roomNumber}</span> · ₹
                        {Number(doc.consultantFee || 0).toFixed(0)}
                      </p>

                      {/* Calm Warm Sand Live Strip */}
                      <div className="bg-[#f3f1ec] rounded-[10px] px-3.5 py-2.5 font-mono text-[12px] text-[#141413] flex flex-wrap items-center gap-x-2.5 gap-y-1">
                        <span>
                          <span className="text-[#5c5a55]">NOW SERVING</span>{' '}
                          <strong className="font-bold">{nowTok}</strong>
                        </span>
                        <span className="text-[#8c8982]">·</span>
                        <span>
                          <span className="text-[#5c5a55]">NEXT</span> <strong className="font-bold">{nextTok}</strong>
                        </span>
                        {avail && (
                          <>
                            <span className="text-[#8c8982]">·</span>
                            <span className="text-[#5c5a55]">
                              {avail.preBookRemaining} Pre-Book / {avail.onDayUnlocked ? avail.onDayRemaining : 0}{' '}
                              On-Day left
                            </span>
                          </>
                        )}
                      </div>
                    </div>

                    <button
                      type="button"
                      disabled={bookingPaused}
                      onClick={() => openBookModal(doc)}
                      className="w-full bg-[#1b4332] hover:bg-[#133124] disabled:bg-[#f3f1ec] disabled:text-[#8c8982] text-[#f8f7f4] font-semibold text-[13px] py-2.5 px-5 rounded-full transition-colors"
                    >
                      {bookingPaused ? 'Bookings Paused' : 'Book Token'}
                    </button>
                  </article>
                );
              })}
            </div>
          )}

          {/* Subtle Footer Link to Public TV */}
          <div className="pt-2 flex items-center justify-between text-[13px] text-[#5c5a55]">
            <span>All patient names are hidden on public queues for privacy.</span>
            <Link to="/tv" className="font-semibold text-[#1b4332] hover:text-[#133124]">
              Open Waiting Room TV →
            </Link>
          </div>
        </main>
      ) : (
        /* MY TOKENS TAB */
        <main className="w-full max-w-[1120px] mx-auto px-5 sm:px-10 py-9 flex flex-col gap-6">
          <div className="flex flex-wrap items-end justify-between gap-4">
            <div className="flex flex-col gap-1">
              <h1 className="text-[28px] font-bold tracking-[-0.025em] text-[#141413]">My Tokens</h1>
              <p className="text-[14px] text-[#5c5a55]">
                Track upcoming appointments, re-enter missed queues, or cancel a booking.
              </p>
            </div>
            <button
              type="button"
              onClick={loadMyData}
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-full bg-white border border-[#e8e5df] text-[13px] font-semibold text-[#141413] hover:border-[#d4cfc5]"
            >
              <RefreshCw className="w-3.5 h-3.5" /> Refresh
            </button>
          </div>

          {myAppointments.length === 0 ? (
            <div className="bg-white border border-[#e8e5df] rounded-[16px] p-12 text-center flex flex-col items-center gap-3">
              <p className="text-[16px] font-bold text-[#141413]">No tokens booked yet</p>
              <p className="text-[13px] text-[#5c5a55]">Choose a doctor from Find Doctors to reserve a visit.</p>
              <button
                type="button"
                onClick={() => setActiveTab('doctors')}
                className="bg-[#1b4332] hover:bg-[#133124] text-[#f8f7f4] font-semibold text-[13px] px-5 py-2.5 rounded-full"
              >
                Browse Outpatient Doctors
              </button>
            </div>
          ) : (
            <div className="flex flex-col gap-3.5">
              {myAppointments.map((appt) => {
                const canCancel = appt.status === 'BOOKED' || appt.status === 'UN_ATTENDED';
                const canRequeue =
                  appt.status === 'UN_ATTENDED' && appt.appointmentDate === today && !appt.missedReentry;
                return (
                  <article
                    key={appt.id}
                    className="bg-white border border-[#e8e5df] rounded-[16px] p-6 flex flex-wrap items-center justify-between gap-4"
                  >
                    <div className="flex items-center gap-5 min-w-0">
                      <div className="w-16 h-16 rounded-[12px] bg-[#f3f1ec] flex flex-col items-center justify-center shrink-0">
                        <span className="font-mono text-[10px] font-bold text-[#8c8982]">TOKEN</span>
                        <span className="font-mono text-[20px] font-bold text-[#141413]">
                          {formatToken(appt.tokenNumber)}
                        </span>
                      </div>
                      <div className="flex flex-col gap-1 min-w-0">
                        <div className="flex flex-wrap items-center gap-2">
                          <h2 className="text-[16px] font-bold text-[#141413]">{appt.doctorName}</h2>
                          <AppointmentStatusBadge status={appt.status} />
                          {appt.criticalLevel === 'EMERGENCY' && <StatusBadge variant="emergency" label="Emergency" />}
                        </div>
                        <p className="text-[13px] text-[#5c5a55]">
                          {formatSpeciality(appt.speciality)} · Room{' '}
                          <span className="font-mono font-semibold text-[#141413]">{appt.roomNumber}</span> ·{' '}
                          {appt.appointmentDate} · {formatSlotBucket(appt.slotBucket)}
                        </p>
                        <p className="text-[12px] text-[#8c8982]">
                          Patient: <strong className="text-[#5c5a55]">{appt.patientName}</strong> ({appt.patientAge}{' '}
                          yrs){appt.reason ? ` · ${appt.reason}` : ''}
                        </p>
                      </div>
                    </div>

                    <div className="flex items-center gap-2.5">
                      {canRequeue && (
                        <button
                          type="button"
                          disabled={actionBusy}
                          onClick={() => handleRequeueLast(appt)}
                          className="bg-[#1b4332] hover:bg-[#133124] disabled:opacity-60 text-[#f8f7f4] font-semibold text-[12px] px-4 py-2 rounded-full"
                        >
                          Re-enter Queue
                        </button>
                      )}
                      {canCancel && (
                        <button
                          type="button"
                          onClick={() => {
                            setCancelTarget(appt);
                            setCancelReason('');
                          }}
                          className="bg-white hover:bg-[#fdecec] border border-[#e8e5df] hover:border-[#f5c2c2] text-[#c92a2a] font-semibold text-[12px] px-4 py-2 rounded-full transition-colors"
                        >
                          Cancel Token
                        </button>
                      )}
                    </div>
                  </article>
                );
              })}
            </div>
          )}
        </main>
      )}

      {/* Focused Book Token Modal — Figma v2 Screen 03 */}
      <ModalDialog
        open={Boolean(bookingDoctor)}
        onClose={() => setBookingDoctor(null)}
        title={bookingDoctor ? `Book Token · ${bookingDoctor.fullName}` : 'Book Token'}
        subtitle={
          bookingDoctor
            ? `${formatSpeciality(bookingDoctor.speciality)} · Room ${bookingDoctor.roomNumber} · ${selectedDate} · ₹${Number(
                bookingDoctor.consultantFee || 0
              ).toFixed(0)}`
            : ''
        }
      >
        {bookingDoctor && (
          <form onSubmit={handleBookSubmit} className="flex flex-col gap-5">
            {/* Token Type Selector */}
            <div className="flex flex-col gap-2">
              <span className="font-mono font-bold text-[11px] text-[#8c8982] uppercase tracking-wider">
                Token Type
              </span>
              <div className="grid grid-cols-2 gap-3">
                <button
                  type="button"
                  disabled={bookingAvail && bookingAvail.preBookRemaining === 0}
                  onClick={() => setBookingBucket('PREBOOK')}
                  className={`text-left rounded-[10px] p-3.5 border transition-colors ${
                    bookingBucket === 'PREBOOK'
                      ? 'bg-[#e8f0ec] border-[#1b4332] text-[#1b4332]'
                      : 'bg-[#faf9f6] border-[#e8e5df] text-[#141413] hover:border-[#d4cfc5]'
                  } disabled:opacity-50`}
                >
                  <div className="text-[14px] font-bold">Online Pre-Book</div>
                  <div className="text-[12px] opacity-80 mt-0.5">
                    {bookingAvail
                      ? `${bookingAvail.preBookRemaining} of ${bookingAvail.preBookTotal} remaining`
                      : 'Advance booking'}
                  </div>
                </button>

                <button
                  type="button"
                  disabled={!bookingAvail?.onDayUnlocked || bookingAvail?.onDayRemaining === 0}
                  onClick={() => setBookingBucket('ONDAY')}
                  className={`text-left rounded-[10px] p-3.5 border transition-colors ${
                    bookingBucket === 'ONDAY'
                      ? 'bg-[#e8f0ec] border-[#1b4332] text-[#1b4332]'
                      : 'bg-[#faf9f6] border-[#e8e5df] text-[#141413] hover:border-[#d4cfc5]'
                  } disabled:opacity-50`}
                >
                  <div className="text-[14px] font-bold">Same-Day Token</div>
                  <div className="text-[12px] opacity-80 mt-0.5">
                    {bookingAvail
                      ? bookingAvail.onDayUnlocked
                        ? `${bookingAvail.onDayRemaining} of ${bookingAvail.onDayTotal} remaining`
                        : 'Opens on visit date'
                      : 'Today only'}
                  </div>
                </button>
              </div>
            </div>

            {/* Who is this visit for? */}
            <div className="flex flex-col gap-2">
              <span className="font-mono font-bold text-[11px] text-[#8c8982] uppercase tracking-wider">
                Who is this visit for?
              </span>
              <div className="flex flex-wrap gap-2">
                {savedPatients.map((p) => {
                  const active = selectedPatientId === p.id;
                  return (
                    <button
                      key={p.id}
                      type="button"
                      onClick={() => setSelectedPatientId(p.id)}
                      className={`px-3.5 py-2 rounded-full text-[12px] transition-colors ${
                        active
                          ? 'bg-[#141413] text-[#f8f7f4] font-semibold'
                          : 'bg-white border border-[#d4cfc5] text-[#141413] font-medium hover:bg-[#f3f1ec]'
                      }`}
                    >
                      {p.name} ({p.age})
                    </button>
                  );
                })}
                <button
                  type="button"
                  onClick={() => setSelectedPatientId(null)}
                  className={`px-3.5 py-2 rounded-full text-[12px] transition-colors ${
                    selectedPatientId === null
                      ? 'bg-[#141413] text-[#f8f7f4] font-semibold'
                      : 'bg-white border border-[#d4cfc5] text-[#141413] font-medium hover:bg-[#f3f1ec]'
                  }`}
                >
                  + New Person
                </button>
              </div>
            </div>

            {/* New Patient Fields */}
            {selectedPatientId === null && (
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5 bg-[#faf9f6] border border-[#e8e5df] rounded-[12px] p-4">
                <div className="flex flex-col gap-1">
                  <label htmlFor="bk-name" className="text-[12px] font-semibold text-[#5c5a55]">
                    Patient name
                  </label>
                  <input
                    id="bk-name"
                    type="text"
                    required
                    placeholder="Full name"
                    value={patientName}
                    onChange={(e) => setPatientName(e.target.value)}
                    className="h-[40px] rounded-[10px] border border-[#d4cfc5] bg-white px-3 text-[13px] text-[#141413]"
                  />
                </div>
                <div className="flex flex-col gap-1">
                  <label htmlFor="bk-phone" className="text-[12px] font-semibold text-[#5c5a55]">
                    Phone number
                  </label>
                  <input
                    id="bk-phone"
                    type="tel"
                    required
                    placeholder="9876543210"
                    value={phone}
                    onChange={(e) => setPhone(e.target.value)}
                    className="h-[40px] rounded-[10px] border border-[#d4cfc5] bg-white px-3 text-[13px] text-[#141413]"
                  />
                </div>
                <div className="flex flex-col gap-1">
                  <label htmlFor="bk-age" className="text-[12px] font-semibold text-[#5c5a55]">
                    Age
                  </label>
                  <input
                    id="bk-age"
                    type="number"
                    min={0}
                    max={120}
                    required
                    placeholder="32"
                    value={age}
                    onChange={(e) => setAge(e.target.value)}
                    className="h-[40px] rounded-[10px] border border-[#d4cfc5] bg-white px-3 text-[13px] text-[#141413]"
                  />
                </div>
                <div className="flex flex-col gap-1">
                  <label htmlFor="bk-gender" className="text-[12px] font-semibold text-[#5c5a55]">
                    Gender
                  </label>
                  <select
                    id="bk-gender"
                    name="gender"
                    value={gender}
                    onChange={(e) => handleGenderChange(e.target.value)}
                    className="med-select w-full !bg-white"
                  >
                    <option value="Female">Female</option>
                    <option value="Male">Male</option>
                    <option value="Other">Other</option>
                  </select>
                </div>

                {gender.toLowerCase() !== 'male' && (
                  <label className="sm:col-span-2 inline-flex items-center gap-2 text-[13px] font-medium text-[#141413] pt-1">
                    <input
                      type="checkbox"
                      checked={pregnant}
                      onChange={(e) => setPregnant(e.target.checked)}
                      className="w-4 h-4 rounded"
                    />
                    Patient is pregnant (clinical care flag)
                  </label>
                )}
              </div>
            )}

            <div className="flex flex-col gap-1.5">
              <label htmlFor="bk-reason" className="text-[12px] font-semibold text-[#5c5a55]">
                Reason for visit (optional)
              </label>
              <input
                id="bk-reason"
                type="text"
                placeholder="Routine blood pressure follow-up"
                value={reason}
                onChange={(e) => setReason(e.target.value)}
                className="h-[42px] rounded-[10px] border border-[#d4cfc5] bg-[#faf9f6] px-3.5 text-[14px] text-[#141413] placeholder:text-[#8c8982] focus:bg-white focus:border-[#1b4332]"
              />
            </div>

            <div className="flex items-center justify-end gap-2.5 pt-2">
              <button
                type="button"
                onClick={() => setBookingDoctor(null)}
                className="px-5 py-2.5 rounded-full border border-[#d4cfc5] bg-white text-[13px] font-semibold text-[#141413] hover:bg-[#f3f1ec]"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={bookingBusy}
                className="px-6 py-2.5 rounded-full bg-[#1b4332] hover:bg-[#133124] disabled:opacity-60 text-[13px] font-semibold text-[#f8f7f4]"
              >
                {bookingBusy
                  ? 'Booking...'
                  : bookingBucket === 'ONDAY'
                    ? 'Confirm Same-Day Token'
                    : 'Confirm Pre-Book Token'}
              </button>
            </div>
          </form>
        )}
      </ModalDialog>

      {/* Notifications Modal */}
      <ModalDialog
        open={notifOpen}
        onClose={() => setNotifOpen(false)}
        title="Notifications"
        subtitle={`${unreadCount} unread alert${unreadCount === 1 ? '' : 's'}`}
      >
        {notifications.length === 0 ? (
          <p className="text-[13px] text-[#5c5a55] py-4">No notifications yet.</p>
        ) : (
          <ul className="flex flex-col gap-2.5 max-h-[60vh] overflow-auto pr-1">
            {notifications.map((n) => (
              <li
                key={n.id}
                className={`rounded-[12px] border p-3.5 flex items-start justify-between gap-3 ${
                  n.readFlag ? 'bg-white border-[#e8e5df]' : 'bg-[#e8f0ec] border-[#cfe0d7]'
                }`}
              >
                <div className="flex flex-col gap-1">
                  <span className="font-mono font-bold text-[10px] text-[#1b4332] uppercase">
                    {formatNotificationType(n.type)}
                  </span>
                  <p className="text-[13px] text-[#141413] leading-snug">{n.message}</p>
                </div>
                {!n.readFlag && (
                  <button
                    type="button"
                    onClick={() => handleMarkNotifRead(n.id)}
                    className="inline-flex items-center gap-1 shrink-0 text-[11px] font-semibold text-[#1b4332] hover:bg-white px-2.5 py-1.5 rounded-full"
                  >
                    <Check className="w-3.5 h-3.5" /> Read
                  </button>
                )}
              </li>
            ))}
          </ul>
        )}
      </ModalDialog>

      {/* Cancel Token Modal */}
      <ModalDialog
        open={Boolean(cancelTarget)}
        onClose={() => setCancelTarget(null)}
        title="Cancel Token?"
        subtitle={
          cancelTarget
            ? `Token ${formatToken(cancelTarget.tokenNumber)} with ${cancelTarget.doctorName} on ${cancelTarget.appointmentDate}`
            : ''
        }
      >
        <form onSubmit={handleConfirmCancel} className="flex flex-col gap-4">
          <div className="flex flex-col gap-1.5">
            <label htmlFor="cancel-reason" className="text-[12px] font-semibold text-[#5c5a55]">
              Reason (optional)
            </label>
            <input
              id="cancel-reason"
              type="text"
              placeholder="Unable to visit today"
              value={cancelReason}
              onChange={(e) => setCancelReason(e.target.value)}
              className="h-[42px] rounded-[10px] border border-[#d4cfc5] bg-[#faf9f6] px-3.5 text-[14px] text-[#141413]"
            />
          </div>
          <div className="flex justify-end gap-2.5">
            <button
              type="button"
              onClick={() => setCancelTarget(null)}
              className="px-5 py-2.5 rounded-full border border-[#d4cfc5] text-[13px] font-semibold text-[#141413]"
            >
              Keep Token
            </button>
            <button
              type="submit"
              disabled={actionBusy}
              className="px-5 py-2.5 rounded-full bg-[#c92a2a] hover:bg-[#a61e1e] disabled:opacity-60 text-[13px] font-semibold text-white"
            >
              {actionBusy ? 'Cancelling...' : 'Confirm Cancellation'}
            </button>
          </div>
        </form>
      </ModalDialog>

      <ToastBar toast={toast} onDismiss={() => setToast(null)} />
    </div>
  );
}
