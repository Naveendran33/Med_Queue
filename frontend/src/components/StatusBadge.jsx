const VARIANTS = {
  available: {
    bg: 'bg-[#e8f0ec]',
    text: 'text-[#1b4332]',
    dot: 'bg-[#1b4332]',
  },
  emergency: {
    bg: 'bg-[#fdecec]',
    text: 'text-[#c92a2a]',
    dot: 'bg-[#c92a2a]',
  },
  warning: {
    bg: 'bg-[#fef3e6]',
    text: 'text-[#b45309]',
    dot: 'bg-[#b45309]',
  },
  muted: {
    bg: 'bg-[#f3f1ec]',
    text: 'text-[#5c5a55]',
    dot: 'bg-[#8c8982]',
  },
  dark: {
    bg: 'bg-[#141413]',
    text: 'text-[#f8f7f4]',
    dot: 'bg-[#e8f0ec]',
  },
};

export function StatusBadge({ variant = 'muted', label, className = '' }) {
  const style = VARIANTS[variant] || VARIANTS.muted;
  return (
    <span
      className={`inline-flex items-center justify-center gap-1.5 px-2.5 py-[5px] rounded-full text-[12px] font-semibold leading-none whitespace-nowrap ${style.bg} ${style.text} ${className}`}
    >
      <span className={`inline-block w-[7px] h-[7px] rounded-full shrink-0 ${style.dot}`} aria-hidden="true" />
      <span>{label}</span>
    </span>
  );
}

export function DoctorStatusBadge({ status, className = '' }) {
  switch (status) {
    case 'AVAILABLE':
      return <StatusBadge variant="available" label="Available" className={className} />;
    case 'IN_EMERGENCY':
      return <StatusBadge variant="emergency" label="In Emergency" className={className} />;
    case 'ON_BREAK':
      return <StatusBadge variant="warning" label="On Break" className={className} />;
    case 'OFF_DUTY':
    default:
      return <StatusBadge variant="muted" label="Off Duty" className={className} />;
  }
}

export function AppointmentStatusBadge({ status }) {
  switch (status) {
    case 'IN_CONSULTATION':
      return <StatusBadge variant="available" label="In Consultation" />;
    case 'BOOKED':
      return <StatusBadge variant="muted" label="Booked" />;
    case 'UN_ATTENDED':
      return <StatusBadge variant="warning" label="Missed Call" />;
    case 'COMPLETED':
      return <StatusBadge variant="muted" label="Completed" />;
    case 'CANCELLED':
      return <StatusBadge variant="emergency" label="Cancelled" />;
    default:
      return <StatusBadge variant="muted" label={status || 'Pending'} />;
  }
}
