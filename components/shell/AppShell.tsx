'use client'

import React, { useState } from 'react'
import Sidebar from './Sidebar'
import Header from './Header'
import UtilityPanel from './UtilityPanel'
import ActiveDetentionBanner from './ActiveDetentionBanner'
import CommandPaletteModal from '@/components/modals/CommandPaletteModal'
import AddShortcutModal from '@/components/modals/AddShortcutModal'
import DataBackupModal from '@/components/modals/DataBackupModal'
import LegislationAssistantModal from '@/components/modals/LegislationAssistantModal'
import ArrestCommandCenterModal from '@/components/modals/ArrestCommandCenterModal'
import OnboardingModal from '@/components/modals/OnboardingModal'
import ProfileEditModal from '@/components/modals/ProfileEditModal'
import { useProductivity } from '@/contexts/ProductivityContext'
import { useDuty } from '@/contexts/DutyContext'
import { useFeature } from '@/servers'
import SequenceBar from './SequenceBar'
import RunbookBar from './RunbookBar'
import NoticeBanners from './NoticeBanners'

export default function AppShell({ children }: { children: React.ReactNode }) {
  const [mobileSidebarOpen, setMobileSidebarOpen] = useState(false)
  const {
    isBackupModalOpen,
    setIsBackupModalOpen,
    isAssistantOpen,
    setIsAssistantOpen,
    assistantInitialQuery,
  } = useProductivity()

  const { isArrestCommandCenterOpen, setIsArrestCommandCenterOpen } = useDuty()
  const assistantEnabled = useFeature('legalAssistant')

  return (
    <div className="flex h-screen w-full bg-background text-on-surface overflow-hidden font-sans">
      {/* Left Navigation Sidebar */}
      <Sidebar mobileOpen={mobileSidebarOpen} setMobileOpen={setMobileSidebarOpen} />

      {/* Main Column (Header + Workspace) */}
      <div className="flex-1 flex flex-col min-w-0 h-full overflow-hidden bg-background">
        {/* Top Header */}
        <Header onToggleMobileSidebar={() => setMobileSidebarOpen((prev) => !prev)} />

        {/* Global Active Detention Banner */}
        <ActiveDetentionBanner />

        {/* Laws-updated notice and backup reminder */}
        <NoticeBanners />

        {/* Content Workspace + Right Utility Panel */}
        <div className="flex-1 flex min-h-0 overflow-hidden relative">
          {/* Main Page Workspace */}
          <main className="flex-1 overflow-y-auto p-4 md:p-6 min-w-0">
            {children}
          </main>

          {/* Collapsible Right Utility Panel */}
          <UtilityPanel />
        </div>
      </div>

      {/* Step-through command sequence */}
      <SequenceBar />
      <RunbookBar />

      {/* Global Modals */}
      <OnboardingModal />
      <ProfileEditModal />
      <CommandPaletteModal />
      <AddShortcutModal />
      <DataBackupModal
        isOpen={isBackupModalOpen}
        onClose={() => setIsBackupModalOpen(false)}
      />
      <LegislationAssistantModal
        isOpen={assistantEnabled && isAssistantOpen}
        onClose={() => setIsAssistantOpen(false)}
        initialQuery={assistantInitialQuery}
      />
      <ArrestCommandCenterModal
        isOpen={isArrestCommandCenterOpen}
        onClose={() => setIsArrestCommandCenterOpen(false)}
      />
    </div>
  )
}
