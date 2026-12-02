import { Outlet } from 'react-router-dom';
import { Sidebar } from '@/components/layout/Sidebar';
import { Topbar } from '@/components/layout/Topbar';
import { GlobalSearch } from '@/components/shared/GlobalSearch';
import { CreateLeadModal } from '@/components/shared/CreateLeadModal';
import { CreateMeetingModal } from '@/components/shared/CreateMeetingModal';
import { ApproachModal } from '@/components/shared/ApproachModal';
import { FollowUpReminder } from '@/components/shared/FollowUpReminder';
import { MeetingAttendancePrompt } from '@/components/shared/MeetingAttendancePrompt';
import { SetupWizard } from '@/components/shared/SetupWizard';
import { useKeyboardShortcuts } from '@/hooks/useKeyboardShortcuts';
import { useState } from 'react';

export function AppLayout() {
  useKeyboardShortcuts();
  const [setupDone, setSetupDone] = useState(() => localStorage.getItem('bss-sc-setup-v3') === 'true');

  if (!setupDone) {
    return (
      <div className="flex h-screen overflow-hidden font-sans text-sm">
        <Sidebar />
        <main className="flex-1 flex flex-col overflow-hidden">
          <Topbar />
          <div className="flex-1 overflow-auto px-4 sm:px-6 py-6 sm:py-8">
            <Outlet />
          </div>
        </main>
        <GlobalSearch />
        <CreateLeadModal />
        <CreateMeetingModal />
      <ApproachModal />
        {!window.location.pathname.includes('/admin') && !window.location.pathname.includes('/targets') && !window.location.pathname.includes('/channel-partners') && (
          <SetupWizard onComplete={() => { localStorage.setItem('bss-sc-setup-v3', 'true'); setSetupDone(true); }} />
        )}
      </div>
    );
  }

  return (
    <div className="flex h-screen overflow-hidden font-sans text-sm">
      <Sidebar />
      <main className="flex-1 flex flex-col overflow-hidden">
        <Topbar />
        <div className="flex-1 overflow-auto px-4 sm:px-6 py-6 sm:py-8">
          <Outlet />
        </div>
      </main>
      <GlobalSearch />
      <CreateLeadModal />
      <CreateMeetingModal />
      <ApproachModal />
      <FollowUpReminder />
      {/* Arrives by itself once a meeting's time has passed. */}
      <MeetingAttendancePrompt />
    </div>
  );
}
