import React, { useState, useEffect, useRef, useMemo } from 'react';
import {
  LayoutDashboard,
  FolderKanban,
  Users,
  Plus,
  Search,
  Pencil,
  Trash2,
  ChevronUp,
  ChevronDown,
  ArrowLeft,
  Check,
  X,
  Upload,
  Image as ImageIcon,
  Shield,
  Menu,
  Maximize2,
  Clock,
  FileText,
  UserPlus,
  AlertCircle,
  CheckCircle2,
  FolderPlus,
  Layers
} from 'lucide-react';

// ============================================================================
// HELPER: Generate crisp inline SVG data URIs for pre-populated mock SOP images
// ============================================================================
const createMockSvg = (title, subtitle, accent = '#6366F1') => {
  const svg = `
    <svg xmlns="http://www.w3.org/2000/svg" width="800" height="420" viewBox="0 0 800 420">
      <rect width="800" height="420" fill="#18181B" rx="16"/>
      <rect x="24" y="24" width="752" height="44" fill="#222226" rx="10"/>
      <circle cx="48" cy="46" r="6" fill="#EF4444" opacity="0.8"/>
      <circle cx="68" cy="46" r="6" fill="#F59E0B" opacity="0.8"/>
      <circle cx="88" cy="46" r="6" fill="#10B981" opacity="0.8"/>
      <rect x="120" y="38" width="220" height="16" fill="#2E2E34" rx="6"/>
      <rect x="24" y="88" width="210" height="308" fill="#1E1E22" rx="12" stroke="#2A2A2E" stroke-width="1"/>
      <rect x="44" y="112" width="120" height="14" fill="#323238" rx="4"/>
      <rect x="44" y="142" width="160" height="10" fill="#27272C" rx="4"/>
      <rect x="44" y="164" width="140" height="10" fill="#27272C" rx="4"/>
      <rect x="44" y="186" width="150" height="10" fill="#27272C" rx="4"/>
      <rect x="254" y="88" width="522" height="308" fill="#1E1E22" rx="12" stroke="#2A2A2E" stroke-width="1"/>
      <rect x="284" y="120" width="96" height="26" fill="${accent}" opacity="0.18" rx="13"/>
      <text x="332" y="137" fill="${accent}" font-family="system-ui, sans-serif" font-size="12" font-weight="600" text-anchor="middle">STEP VISUAL</text>
      <text x="284" y="188" fill="#FAFAFA" font-family="system-ui, sans-serif" font-size="24" font-weight="600">${title}</text>
      <text x="284" y="220" fill="#A1A1AA" font-family="system-ui, sans-serif" font-size="15">${subtitle}</text>
      <rect x="284" y="256" width="462" height="108" fill="#161619" rx="10" stroke="#2A2A2E" stroke-width="1"/>
      <rect x="304" y="278" width="180" height="12" fill="${accent}" opacity="0.65" rx="4"/>
      <rect x="304" y="304" width="380" height="10" fill="#2D2D33" rx="4"/>
      <rect x="304" y="324" width="310" height="10" fill="#2D2D33" rx="4"/>
    </svg>
  `;
  return `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg.trim())}`;
};

// ============================================================================
// INITIAL SEED DATA
// ============================================================================
const STORAGE_KEY = 'sop_workspace_mock_v1';

const AVATAR_COLORS = [
  '#6366F1', // Indigo
  '#3B82F6', // Blue
  '#10B981', // Emerald
  '#F59E0B', // Amber
  '#EC4899', // Pink
  '#8B5CF6', // Violet
];

const INITIAL_USERS = [
  { id: 'u-1', name: 'Alex Mercer', email: 'alex@company.io', role: 'ceo', avatarColor: '#6366F1' },
  { id: 'u-2', name: 'Maya Lin', email: 'maya@company.io', role: 'manager', avatarColor: '#10B981' },
  { id: 'u-3', name: 'Jordan Brooks', email: 'jordan@company.io', role: 'worker', avatarColor: '#3B82F6' },
];

const INITIAL_CATEGORIES = [
  { id: 'cat-1', name: 'Client Onboarding', createdAt: '2026-11-10T09:00:00Z' },
  { id: 'cat-2', name: 'Daily Operations', createdAt: '2026-11-12T10:30:00Z' },
  { id: 'cat-3', name: 'IT & Security', createdAt: '2026-11-15T14:15:00Z' },
];

const INITIAL_SOPS = [
  {
    id: 'sop-1',
    title: 'New Enterprise Client Kickoff & Workspace Setup',
    categoryId: 'cat-1',
    authorId: 'u-1',
    authorName: 'Alex Mercer',
    updatedAt: '2026-12-15T16:20:00Z',
    steps: [
      {
        id: 'st-101',
        title: 'Step 1: Verify Signed MSA & Billing Profile',
        description: 'Confirm the signed Master Services Agreement is uploaded in the CRM and verify the primary billing contact email before provisioning any seats.',
        imageUrl: createMockSvg('CRM Contract Verification', 'Check MSA status & billing contact in HubSpot', '#6366F1'),
      },
      {
        id: 'st-102',
        title: 'Step 2: Provision Dedicated Client Portal',
        description: 'Open the Admin Console, click "Create Workspace", apply the Enterprise template, and assign the Account Manager as the initial owner.',
        imageUrl: createMockSvg('Provision Workspace', 'Admin Console > Workspaces > + New Enterprise', '#3B82F6'),
      },
      {
        id: 'st-103',
        title: 'Step 3: Send Welcome Kit & Schedule Kickoff',
        description: 'Send the templated Welcome Email with login credentials and a calendar invite for the 45-minute kickoff call within 24 hours of contract signature.',
        imageUrl: '',
      },
    ],
  },
  {
    id: 'sop-2',
    title: 'Client Discovery Call Preparation Checklist',
    categoryId: 'cat-1',
    authorId: 'u-2',
    authorName: 'Maya Lin',
    updatedAt: '2026-12-14T11:05:00Z',
    steps: [
      {
        id: 'st-201',
        title: 'Step 1: Review Pre-Call Questionnaire',
        description: 'Read through the client intake form and highlight their top 3 operational bottlenecks in the shared call notes.',
        imageUrl: createMockSvg('Intake Form Review', 'Highlight goals, timeline, and key stakeholders', '#10B981'),
      },
      {
        id: 'st-202',
        title: 'Step 2: Prepare Custom Demo Environment',
        description: 'Load the relevant industry dataset into the sandbox environment and verify screen-sharing permissions 10 minutes before the call.',
        imageUrl: '',
      },
    ],
  },
  {
    id: 'sop-3',
    title: 'End-of-Day Support Queue Handover',
    categoryId: 'cat-2',
    authorId: 'u-2',
    authorName: 'Maya Lin',
    updatedAt: '2026-12-16T08:45:00Z',
    steps: [
      {
        id: 'st-301',
        title: 'Step 1: Triage All P1 & P2 Open Tickets',
        description: 'Filter the support desk by Priority High/Urgent. Ensure every open ticket has an internal note summarizing the latest reproduction steps.',
        imageUrl: createMockSvg('Support Queue Triage', 'Filter: Status = Open AND Priority >= High', '#F59E0B'),
      },
      {
        id: 'st-302',
        title: 'Step 2: Post Summary in #ops-handover',
        description: 'Use the daily handover template in Slack to list active blockers, pending deployments, and any escalated customer accounts.',
        imageUrl: '',
      },
    ],
  },
  {
    id: 'sop-4',
    title: 'Weekly Inventory & Vendor Reconciliation',
    categoryId: 'cat-2',
    authorId: 'u-1',
    authorName: 'Alex Mercer',
    updatedAt: '2026-12-11T15:00:00Z',
    steps: [
      {
        id: 'st-401',
        title: 'Step 1: Export Weekly Purchase Orders',
        description: 'Download the CSV report of all fulfilled purchase orders from the ERP dashboard every Friday at 2:00 PM.',
        imageUrl: createMockSvg('ERP Purchase Order Export', 'Reports > Fulfilled POs > Export CSV', '#8B5CF6'),
      },
      {
        id: 'st-402',
        title: 'Step 2: Cross-Check Against Warehouse Count',
        description: 'Flag any discrepancy greater than 2% in the reconciliation sheet and notify the operations lead immediately.',
        imageUrl: '',
      },
    ],
  },
  {
    id: 'sop-5',
    title: 'Employee Offboarding & Access Revocation',
    categoryId: 'cat-3',
    authorId: 'u-1',
    authorName: 'Alex Mercer',
    updatedAt: '2026-12-13T17:30:00Z',
    steps: [
      {
        id: 'st-501',
        title: 'Step 1: Suspend SSO & Google Workspace',
        description: 'At the designated offboarding time, immediately suspend the user account in the Identity Provider and revoke all active OAuth sessions.',
        imageUrl: createMockSvg('Revoke SSO & Active Sessions', 'Identity Admin > Users > Suspend & Clear Tokens', '#EF4444'),
      },
      {
        id: 'st-502',
        title: 'Step 2: Rotate Shared Credentials & API Keys',
        description: 'Audit any staging or production API keys created by the departing team member and rotate them in the secrets vault.',
        imageUrl: '',
      },
      {
        id: 'st-503',
        title: 'Step 3: Archive Devices & Confirm Return',
        description: 'Trigger the MDM lock policy if the laptop is remote and send the prepaid return shipping label.',
        imageUrl: '',
      },
    ],
  },
];

// ============================================================================
// UTILITY FUNCTIONS
// ============================================================================
const getInitials = (name = '') => {
  return name
    .split(' ')
    .filter(Boolean)
    .map((n) => n[0])
    .join('')
    .toUpperCase()
    .slice(0, 2) || 'U';
};

const formatRelativeDate = (isoString) => {
  const date = new Date(isoString);
  const now = new Date();
  const diffMs = now - date;
  const diffMins = Math.floor(diffMs / 60000);
  if (diffMins < 1) return 'Just now';
  if (diffMins < 60) return `${diffMins}m ago`;
  const diffHours = Math.floor(diffMins / 60);
  if (diffHours < 24) return `${diffHours}h ago`;
  const diffDays = Math.floor(diffHours / 24);
  if (diffDays < 7) return `${diffDays}d ago`;
  return date.toLocaleDateString('en-US', { month: 'short', day: 'numeric' });
};

const ROLE_META = {
  ceo: { label: 'CEO', badgeClass: 'bg-indigo-500/15 text-indigo-300 border-indigo-500/30' },
  manager: { label: 'Manager', badgeClass: 'bg-emerald-500/15 text-emerald-300 border-emerald-500/30' },
  worker: { label: 'Worker', badgeClass: 'bg-zinc-500/15 text-zinc-300 border-zinc-500/30' },
};

// ============================================================================
// MAIN APPLICATION COMPONENT
// ============================================================================
export default function App() {
  // Load persisted state or fall back to seed data
  const [data, setData] = useState(() => {
    try {
      const saved = localStorage.getItem(STORAGE_KEY);
      if (saved) {
        const parsed = JSON.parse(saved);
        if (parsed.categories && parsed.sops && parsed.users) {
          return parsed;
        }
      }
    } catch (e) {
      console.error('Failed to load workspace state:', e);
    }
    return {
      categories: INITIAL_CATEGORIES,
      sops: INITIAL_SOPS,
      users: INITIAL_USERS,
      currentUserId: 'u-1',
    };
  });

  // Save to localStorage whenever state updates
  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(data));
    } catch (e) {
      console.error('Failed to persist workspace state:', e);
    }
  }, [data]);

  const { categories, sops, users, currentUserId } = data;
  const currentUser = users.find((u) => u.id === currentUserId) || users[0];

  // RBAC Permission Helpers
  const isCEO = currentUser.role === 'ceo';
  const isManager = currentUser.role === 'manager';
  const canCreateOrEdit = isCEO || isManager;
  const canDeleteSop = (sop) => isCEO || isManager;

  // Navigation & UI State
  const [activeView, setActiveView] = useState('dashboard'); // 'dashboard' | 'editor' | 'view' | 'categories' | 'account'
  const [selectedSopId, setSelectedSopId] = useState(null);
  const [editingSopId, setEditingSopId] = useState(null);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  // Dashboard filters
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedCategoryFilter, setSelectedCategoryFilter] = useState('all');

  // Modals & Toasts
  const [lightboxImage, setLightboxImage] = useState(null);
  const [confirmModal, setConfirmModal] = useState(null);
  const [toast, setToast] = useState(null);

  const showToast = (message, type = 'success') => {
    setToast({ message, type, id: Date.now() });
    setTimeout(() => {
      setToast((prev) => (prev && prev.message === message ? null : prev));
    }, 3200);
  };

  // Switch active user role (Demo Switcher)
  const handleSwitchDemoRole = (role) => {
    const targetUser = users.find((u) => u.role === role);
    if (targetUser) {
      setData((prev) => ({ ...prev, currentUserId: targetUser.id }));
      showToast(`Switched preview to ${targetUser.name} (${ROLE_META[role].label})`);
      // If leaving a restricted view as worker, redirect to dashboard
      if (role === 'worker' && activeView === 'editor') {
        setActiveView('dashboard');
      }
    } else {
      // Update current user's role directly if no user has that role
      setData((prev) => ({
        ...prev,
        users: prev.users.map((u) => (u.id === currentUser.id ? { ...u, role } : u)),
      }));
      showToast(`Updated your role to ${ROLE_META[role].label}`);
    }
  };

  // Navigation helpers
  const openNewSop = () => {
    if (!canCreateOrEdit) return;
    setEditingSopId(null);
    setActiveView('editor');
    setMobileMenuOpen(false);
  };

  const openEditSop = (sopId) => {
    if (!canCreateOrEdit) return;
    setEditingSopId(sopId);
    setActiveView('editor');
    setMobileMenuOpen(false);
  };

  const openViewSop = (sopId) => {
    setSelectedSopId(sopId);
    setActiveView('view');
    setMobileMenuOpen(false);
  };

  // CRUD: Save SOP (Create or Update)
  const handleSaveSop = (sopPayload) => {
    const now = new Date().toISOString();
    if (editingSopId) {
      setData((prev) => ({
        ...prev,
        sops: prev.sops.map((s) =>
          s.id === editingSopId
            ? { ...s, ...sopPayload, updatedAt: now }
            : s
        ),
      }));
      showToast('SOP updated successfully');
      setSelectedSopId(editingSopId);
      setActiveView('view');
    } else {
      const newId = `sop-${Date.now()}`;
      const newSop = {
        id: newId,
        ...sopPayload,
        authorId: currentUser.id,
        authorName: currentUser.name,
        updatedAt: now,
      };
      setData((prev) => ({
        ...prev,
        sops: [newSop, ...prev.sops],
      }));
      showToast('New SOP published to workspace');
      setSelectedSopId(newId);
      setActiveView('view');
    }
  };

  // CRUD: Delete SOP
  const requestDeleteSop = (sop) => {
    setConfirmModal({
      title: 'Delete SOP',
      message: `Are you sure you want to permanently delete "${sop.title}"? This action cannot be undone.`,
      confirmLabel: 'Delete SOP',
      onConfirm: () => {
        setData((prev) => ({
          ...prev,
          sops: prev.sops.filter((s) => s.id !== sop.id),
        }));
        if (activeView === 'view' && selectedSopId === sop.id) {
          setActiveView('dashboard');
          setSelectedSopId(null);
        }
        setConfirmModal(null);
        showToast('SOP deleted');
      },
    });
  };

  // CRUD: Categories
  const handleCreateCategory = (name) => {
    const trimmed = name.trim();
    if (!trimmed) return null;
    const exists = categories.some((c) => c.name.toLowerCase() === trimmed.toLowerCase());
    if (exists) {
      showToast('A category with that name already exists', 'error');
      return null;
    }
    const newCat = { id: `cat-${Date.now()}`, name: trimmed, createdAt: new Date().toISOString() };
    setData((prev) => ({ ...prev, categories: [...prev.categories, newCat] }));
    showToast(`Category "${trimmed}" created`);
    return newCat;
  };

  const handleRenameCategory = (id, newName) => {
    const trimmed = newName.trim();
    if (!trimmed) return;
    setData((prev) => ({
      ...prev,
      categories: prev.categories.map((c) => (c.id === id ? { ...c, name: trimmed } : c)),
    }));
    showToast('Category renamed');
  };

  const handleDeleteCategory = (cat) => {
    const count = sops.filter((s) => s.categoryId === cat.id).length;
    if (count > 0) {
      showToast(`Cannot delete "${cat.name}" while ${count} SOP(s) belong to it.`, 'error');
      return;
    }
    setConfirmModal({
      title: 'Delete Category',
      message: `Delete the empty category "${cat.name}"?`,
      confirmLabel: 'Delete',
      onConfirm: () => {
        setData((prev) => ({
          ...prev,
          categories: prev.categories.filter((c) => c.id !== cat.id),
        }));
        setConfirmModal(null);
        showToast('Category deleted');
      },
    });
  };

  // CRUD: Profile & Team
  const handleUpdateProfile = (updates) => {
    setData((prev) => ({
      ...prev,
      users: prev.users.map((u) => (u.id === currentUser.id ? { ...u, ...updates } : u)),
      sops: updates.name
        ? prev.sops.map((s) => (s.authorId === currentUser.id ? { ...s, authorName: updates.name } : s))
        : prev.sops,
    }));
    showToast('Profile updated');
  };

  const handleUpdateUserRole = (userId, newRole) => {
    if (!isCEO) return;
    setData((prev) => ({
      ...prev,
      users: prev.users.map((u) => (u.id === userId ? { ...u, role: newRole } : u)),
    }));
    showToast('Team member role updated');
  };

  const handleInviteMember = (name, email, role) => {
    if (!isCEO) return;
    const newUser = {
      id: `u-${Date.now()}`,
      name: name.trim(),
      email: email.trim().toLowerCase(),
      role,
      avatarColor: AVATAR_COLORS[users.length % AVATAR_COLORS.length],
    };
    setData((prev) => ({ ...prev, users: [...prev.users, newUser] }));
    showToast(`Invited ${newUser.name} as ${ROLE_META[role].label}`);
  };

  // Filtered SOPs for Dashboard
  const filteredSops = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return sops.filter((sop) => {
      if (selectedCategoryFilter !== 'all' && sop.categoryId !== selectedCategoryFilter) {
        return false;
      }
      if (!q) return true;
      const inTitle = sop.title.toLowerCase().includes(q);
      const inSteps = sop.steps.some(
        (st) =>
          st.title.toLowerCase().includes(q) ||
          (st.description && st.description.toLowerCase().includes(q))
      );
      return inTitle || inSteps;
    });
  }, [sops, searchQuery, selectedCategoryFilter]);

  const activeSop = sops.find((s) => s.id === selectedSopId);
  const editingSop = sops.find((s) => s.id === editingSopId);

  // ============================================================================
  // RENDER
  // ============================================================================
  return (
    <div className="min-h-screen bg-[#141414] text-zinc-100 flex font-sans antialiased selection:bg-indigo-500/30 selection:text-indigo-200">
      {/* Mobile Sidebar Backdrop */}
      {mobileMenuOpen && (
        <div
          className="fixed inset-0 bg-black/70 z-40 md:hidden backdrop-blur-xs"
          onClick={() => setMobileMenuOpen(false)}
        />
      )}

      {/* ====================================================================
          PERSISTENT LEFT SIDEBAR (Matches Dashboard Wireframe)
          ==================================================================== */}
      <aside
        className={`fixed md:sticky top-0 left-0 z-50 h-screen w-[240px] shrink-0 bg-[#181818] border-r border-[#2A2A2A] flex flex-col transition-transform duration-200 ease-out ${
          mobileMenuOpen ? 'translate-x-0' : '-translate-x-full md:translate-x-0'
        }`}
      >
        {/* Brand + Top CTA */}
        <div className="p-4 space-y-4">
          <div className="flex items-center justify-between px-1">
            <div className="flex items-center gap-2.5">
              <div className="w-7 h-7 rounded-lg bg-indigo-500 flex items-center justify-center shadow-sm shadow-indigo-500/20">
                <Layers className="w-4 h-4 text-white" />
              </div>
              <span className="font-semibold text-sm tracking-tight text-white">SOP Flow</span>
            </div>
            <button
              onClick={() => setMobileMenuOpen(false)}
              className="md:hidden p-1 text-zinc-400 hover:text-white rounded-md"
              aria-label="Close sidebar"
            >
              <X className="w-4 h-4" />
            </button>
          </div>

          {/* Primary "+ New SOP" Pill Button (Manager & CEO only) */}
          {canCreateOrEdit ? (
            <button
              onClick={openNewSop}
              className="w-full py-2.5 px-4 rounded-full bg-indigo-500 hover:bg-indigo-400 active:scale-[0.99] text-white text-sm font-medium flex items-center justify-center gap-2 transition shadow-sm shadow-indigo-500/20 cursor-pointer"
            >
              <Plus className="w-4 h-4 stroke-[2.5]" />
              <span>New SOP</span>
            </button>
          ) : (
            <div className="w-full py-2 px-3 rounded-xl bg-[#1E1E1E] border border-[#2A2A2A] text-xs text-zinc-400 flex items-center gap-2">
              <Shield className="w-3.5 h-3.5 text-zinc-500 shrink-0" />
              <span>Read-only Worker mode</span>
            </div>
          )}
        </div>

        {/* Middle Navigation */}
        <nav className="flex-1 px-3 py-2 space-y-1 overflow-y-auto">
          <SidebarLink
            icon={LayoutDashboard}
            label="Dashboard"
            active={activeView === 'dashboard' || activeView === 'view'}
            onClick={() => {
              setActiveView('dashboard');
              setMobileMenuOpen(false);
            }}
          />
          <SidebarLink
            icon={FolderKanban}
            label="Categories"
            badge={categories.length}
            active={activeView === 'categories'}
            onClick={() => {
              setActiveView('categories');
              setMobileMenuOpen(false);
            }}
          />
          {isCEO && (
            <SidebarLink
              icon={Users}
              label="Team"
              badge={users.length}
              active={activeView === 'account'}
              onClick={() => {
                setActiveView('account');
                setMobileMenuOpen(false);
              }}
            />
          )}
        </nav>

        {/* Bottom Pinned Account Footer (1px divider + Circular Avatar) */}
        <div className="border-t border-[#2A2A2A] p-3">
          <button
            onClick={() => {
              setActiveView('account');
              setMobileMenuOpen(false);
            }}
            className={`w-full flex items-center gap-3 p-2 rounded-xl transition text-left cursor-pointer ${
              activeView === 'account'
                ? 'bg-[#252528]'
                : 'hover:bg-[#222225]'
            }`}
          >
            <div
              className="w-9 h-9 rounded-full flex items-center justify-center text-xs font-semibold text-white shrink-0 shadow-inner"
              style={{ backgroundColor: currentUser.avatarColor }}
            >
              {getInitials(currentUser.name)}
            </div>
            <div className="min-w-0 flex-1">
              <p className="text-sm font-medium text-zinc-100 truncate">{currentUser.name}</p>
              <span
                className={`inline-block mt-0.5 text-[10px] font-medium px-1.5 py-0.5 rounded border ${
                  ROLE_META[currentUser.role].badgeClass
                }`}
              >
                {ROLE_META[currentUser.role].label}
              </span>
            </div>
          </button>
        </div>
      </aside>

      {/* ====================================================================
          MAIN CONTENT AREA
          ==================================================================== */}
      <main className="flex-1 min-w-0 flex flex-col min-h-screen">
        {/* Mobile Top Bar */}
        <div className="md:hidden sticky top-0 z-30 bg-[#141414]/90 backdrop-blur-md border-b border-[#2A2A2A] px-4 py-3 flex items-center justify-between">
          <button
            onClick={() => setMobileMenuOpen(true)}
            className="p-2 -ml-2 text-zinc-300 hover:text-white rounded-lg hover:bg-[#1E1E1E]"
            aria-label="Open navigation"
          >
            <Menu className="w-5 h-5" />
          </button>
          <span className="text-sm font-semibold text-white">SOP Flow</span>
          <div className="w-8" />
        </div>

        {/* VIEW ROUTER */}
        {activeView === 'dashboard' && (
          <DashboardView
            categories={categories}
            sops={filteredSops}
            totalSopCount={sops.length}
            searchQuery={searchQuery}
            setSearchQuery={setSearchQuery}
            selectedCategoryFilter={selectedCategoryFilter}
            setSelectedCategoryFilter={setSelectedCategoryFilter}
            canCreateOrEdit={canCreateOrEdit}
            canDeleteSop={canDeleteSop}
            onOpenNewSop={openNewSop}
            onViewSop={openViewSop}
            onEditSop={openEditSop}
            onDeleteSop={requestDeleteSop}
          />
        )}

        {activeView === 'view' && activeSop && (
          <SopWalkthroughView
            sop={activeSop}
            category={categories.find((c) => c.id === activeSop.categoryId)}
            canCreateOrEdit={canCreateOrEdit}
            canDelete={canDeleteSop(activeSop)}
            onBack={() => setActiveView('dashboard')}
            onEdit={() => openEditSop(activeSop.id)}
            onDelete={() => requestDeleteSop(activeSop)}
            onOpenLightbox={setLightboxImage}
          />
        )}

        {activeView === 'editor' && canCreateOrEdit && (
          <SopEditorView
            initialSop={editingSop}
            categories={categories}
            onSave={handleSaveSop}
            onCancel={() => {
              if (editingSopId) {
                setSelectedSopId(editingSopId);
                setActiveView('view');
              } else {
                setActiveView('dashboard');
              }
            }}
            onCreateCategory={handleCreateCategory}
            showToast={showToast}
          />
        )}

        {activeView === 'categories' && (
          <CategoriesView
            categories={categories}
            sops={sops}
            canManage={canCreateOrEdit}
            onCreate={handleCreateCategory}
            onRename={handleRenameCategory}
            onDelete={handleDeleteCategory}
          />
        )}

        {activeView === 'account' && (
          <AccountView
            currentUser={currentUser}
            users={users}
            isCEO={isCEO}
            onUpdateProfile={handleUpdateProfile}
            onSwitchDemoRole={handleSwitchDemoRole}
            onUpdateUserRole={handleUpdateUserRole}
            onInviteMember={handleInviteMember}
          />
        )}
      </main>

      {/* ====================================================================
          LIGHTBOX MODAL (For Step Images)
          ==================================================================== */}
      {lightboxImage && (
        <div
          className="fixed inset-0 z-50 bg-black/90 backdrop-blur-sm flex items-center justify-center p-4 sm:p-8"
          onClick={() => setLightboxImage(null)}
        >
          <button
            onClick={() => setLightboxImage(null)}
            className="absolute top-5 right-5 p-2.5 rounded-full bg-[#1E1E1E] border border-[#2A2A2A] text-zinc-300 hover:text-white transition cursor-pointer"
            aria-label="Close lightbox"
          >
            <X className="w-5 h-5" />
          </button>
          <img
            src={lightboxImage}
            alt="Step full preview"
            className="max-w-full max-h-[88vh] rounded-2xl border border-[#2A2A2A] shadow-2xl object-contain"
            onClick={(e) => e.stopPropagation()}
          />
        </div>
      )}

      {/* ====================================================================
          CUSTOM CONFIRMATION MODAL (No window.confirm)
          ==================================================================== */}
      {confirmModal && (
        <div className="fixed inset-0 z-50 bg-black/75 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="w-full max-w-md bg-[#181818] border border-[#2A2A2A] rounded-2xl p-6 shadow-2xl space-y-5">
            <div className="space-y-2">
              <h3 className="text-lg font-semibold text-white">{confirmModal.title}</h3>
              <p className="text-sm text-zinc-400 leading-relaxed">{confirmModal.message}</p>
            </div>
            <div className="flex items-center justify-end gap-2.5">
              <button
                onClick={() => setConfirmModal(null)}
                className="px-4 py-2 rounded-xl bg-[#1E1E1E] hover:bg-[#262629] border border-[#2A2A2A] text-sm font-medium text-zinc-300 transition cursor-pointer"
              >
                Cancel
              </button>
              <button
                onClick={confirmModal.onConfirm}
                className="px-4 py-2 rounded-xl bg-red-500/90 hover:bg-red-500 text-sm font-medium text-white transition cursor-pointer"
              >
                {confirmModal.confirmLabel || 'Confirm'}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* ====================================================================
          TOAST NOTIFICATION
          ==================================================================== */}
      {toast && (
        <div className="fixed bottom-5 right-5 z-50 animate-in fade-in slide-in-from-bottom-3 duration-200">
          <div
            className={`flex items-center gap-2.5 px-4 py-3 rounded-xl border shadow-xl text-sm font-medium ${
              toast.type === 'error'
                ? 'bg-[#221617] border-red-500/30 text-red-200'
                : 'bg-[#181818] border-[#2A2A2A] text-zinc-100'
            }`}
          >
            {toast.type === 'error' ? (
              <AlertCircle className="w-4 h-4 text-red-400 shrink-0" />
            ) : (
              <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0" />
            )}
            <span>{toast.message}</span>
          </div>
        </div>
      )}
    </div>
  );
}

// ============================================================================
// SIDEBAR LINK COMPONENT
// ============================================================================
function SidebarLink({ icon: Icon, label, badge, active, onClick }) {
  return (
    <button
      onClick={onClick}
      className={`w-full flex items-center justify-between px-3 py-2 rounded-xl text-sm font-medium transition cursor-pointer ${
        active
          ? 'bg-[#242428] text-white'
          : 'text-zinc-400 hover:text-zinc-100 hover:bg-[#1E1E1E]'
      }`}
    >
      <div className="flex items-center gap-2.5">
        <Icon className={`w-4 h-4 ${active ? 'text-indigo-400' : 'text-zinc-500'}`} />
        <span>{label}</span>
      </div>
      {badge !== undefined && (
        <span className="text-[11px] px-1.5 py-0.5 rounded-md bg-[#141414] text-zinc-400 border border-[#2A2A2A]">
          {badge}
        </span>
      )}
    </button>
  );
}

// ============================================================================
// 1. DASHBOARD VIEW (Matches Dashboard Wireframe)
// ============================================================================
function DashboardView({
  categories,
  sops,
  totalSopCount,
  searchQuery,
  setSearchQuery,
  selectedCategoryFilter,
  setSelectedCategoryFilter,
  canCreateOrEdit,
  canDeleteSop,
  onOpenNewSop,
  onViewSop,
  onEditSop,
  onDeleteSop,
}) {
  // Group filtered SOPs by category
  const groupedSections = categories
    .map((cat) => ({
      category: cat,
      items: sops.filter((s) => s.categoryId === cat.id),
    }))
    .filter((section) => {
      if (selectedCategoryFilter !== 'all') {
        return section.category.id === selectedCategoryFilter;
      }
      if (searchQuery.trim()) {
        return section.items.length > 0;
      }
      return true;
    });

  return (
    <div className="max-w-5xl w-full mx-auto px-5 sm:px-8 py-8 space-y-8">
      {/* Header & Search Bar */}
      <div className="space-y-5">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div>
            <h1 className="text-2xl font-semibold tracking-tight text-white">Workspace SOPs</h1>
            <p className="text-sm text-zinc-400 mt-1">
              Standard operating procedures organized by department & workflow.
            </p>
          </div>
          <div className="relative w-full sm:w-80">
            <Search className="w-4 h-4 text-zinc-500 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search SOPs or step content..."
              className="w-full pl-10 pr-9 py-2.5 rounded-xl bg-[#1E1E1E] border border-[#2A2A2A] focus:border-indigo-500/60 focus:outline-none text-sm text-zinc-100 placeholder:text-zinc-500 transition"
            />
            {searchQuery && (
              <button
                onClick={() => setSearchQuery('')}
                className="absolute right-3 top-1/2 -translate-y-1/2 text-zinc-500 hover:text-zinc-300 cursor-pointer"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            )}
          </div>
        </div>

        {/* Category Filter Pills */}
        <div className="flex items-center gap-2 overflow-x-auto pb-1">
          <button
            onClick={() => setSelectedCategoryFilter('all')}
            className={`px-3.5 py-1.5 rounded-full text-xs font-medium border transition shrink-0 cursor-pointer ${
              selectedCategoryFilter === 'all'
                ? 'bg-zinc-100 text-zinc-950 border-zinc-100'
                : 'bg-[#1E1E1E] text-zinc-400 border-[#2A2A2A] hover:text-zinc-200 hover:border-[#3A3A3A]'
            }`}
          >
            All ({totalSopCount})
          </button>
          {categories.map((cat) => (
            <button
              key={cat.id}
              onClick={() => setSelectedCategoryFilter(cat.id)}
              className={`px-3.5 py-1.5 rounded-full text-xs font-medium border transition shrink-0 cursor-pointer ${
                selectedCategoryFilter === cat.id
                  ? 'bg-zinc-100 text-zinc-950 border-zinc-100'
                  : 'bg-[#1E1E1E] text-zinc-400 border-[#2A2A2A] hover:text-zinc-200 hover:border-[#3A3A3A]'
              }`}
            >
              {cat.name}
            </button>
          ))}
        </div>
      </div>

      {/* Grouped Category Sections (Wireframe: Category Title ─────────────── + Stacked SOP Cards) */}
      {groupedSections.length === 0 || (searchQuery.trim() && sops.length === 0) ? (
        <div className="rounded-2xl border border-[#2A2A2A] bg-[#181818] py-16 px-6 text-center space-y-3">
          <div className="w-12 h-12 rounded-2xl bg-[#1E1E1E] border border-[#2A2A2A] flex items-center justify-center mx-auto">
            <FileText className="w-5 h-5 text-zinc-500" />
          </div>
          <h3 className="text-base font-medium text-zinc-200">No matching SOPs found</h3>
          <p className="text-sm text-zinc-500 max-w-sm mx-auto">
            {searchQuery
              ? `No procedures matched "${searchQuery}". Try another keyword.`
              : 'Create your first Standard Operating Procedure to get started.'}
          </p>
          {canCreateOrEdit && !searchQuery && (
            <button
              onClick={onOpenNewSop}
              className="mt-2 inline-flex items-center gap-2 px-4 py-2 rounded-full bg-indigo-500 hover:bg-indigo-400 text-white text-sm font-medium transition cursor-pointer"
            >
              <Plus className="w-4 h-4" />
              Create SOP
            </button>
          )}
        </div>
      ) : (
        <div className="space-y-9">
          {groupedSections.map(({ category, items }) => (
            <section key={category.id} className="space-y-3.5">
              {/* Category Header with Horizontal Divider Line */}
              <div className="flex items-center gap-4">
                <h2 className="text-xs font-semibold uppercase tracking-wider text-zinc-400 shrink-0">
                  {category.name}
                </h2>
                <div className="flex-1 h-px bg-[#2A2A2A]" />
                <span className="text-[11px] text-zinc-500 shrink-0">
                  {items.length} {items.length === 1 ? 'SOP' : 'SOPs'}
                </span>
              </div>

              {/* Full-width Stacked Rounded SOP Cards */}
              {items.length === 0 ? (
                <div className="rounded-xl border border-dashed border-[#2A2A2A] px-5 py-4 text-xs text-zinc-500">
                  No SOPs in this category yet.
                </div>
              ) : (
                <div className="space-y-2.5">
                  {items.map((sop) => (
                    <div
                      key={sop.id}
                      onClick={() => onViewSop(sop.id)}
                      className="group w-full rounded-xl bg-[#1E1E1E] hover:bg-[#242428] border border-[#2A2A2A] hover:border-[#3A3A40] px-5 py-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3 transition cursor-pointer"
                    >
                      <div className="min-w-0 space-y-1">
                        <h3 className="text-[15px] font-medium text-zinc-100 group-hover:text-white truncate">
                          {sop.title}
                        </h3>
                        <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-zinc-500">
                          <span>By {sop.authorName}</span>
                          <span>•</span>
                          <span className="inline-flex items-center gap-1">
                            <Clock className="w-3 h-3" />
                            Updated {formatRelativeDate(sop.updatedAt)}
                          </span>
                        </div>
                      </div>

                      <div className="flex items-center justify-between sm:justify-end gap-3 shrink-0">
                        <span className="text-xs font-medium px-2.5 py-1 rounded-full bg-[#141414] border border-[#2A2A2A] text-zinc-300">
                          {sop.steps.length} {sop.steps.length === 1 ? 'step' : 'steps'}
                        </span>

                        {/* Role-Gated Hover Actions */}
                        {canCreateOrEdit && (
                          <div
                            className="flex items-center gap-1 sm:opacity-0 sm:group-hover:opacity-100 transition"
                            onClick={(e) => e.stopPropagation()}
                          >
                            <button
                              onClick={() => onEditSop(sop.id)}
                              className="p-2 rounded-lg text-zinc-400 hover:text-white hover:bg-[#2E2E34] transition cursor-pointer"
                              title="Edit SOP"
                            >
                              <Pencil className="w-4 h-4" />
                            </button>
                            {canDeleteSop(sop) && (
                              <button
                                onClick={() => onDeleteSop(sop)}
                                className="p-2 rounded-lg text-zinc-400 hover:text-red-400 hover:bg-red-500/10 transition cursor-pointer"
                                title="Delete SOP"
                              >
                                <Trash2 className="w-4 h-4" />
                              </button>
                            )}
                          </div>
                        )}
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </section>
          ))}
        </div>
      )}
    </div>
  );
}

// ============================================================================
// 2. READ-ONLY SOP WALKTHROUGH VIEW
// ============================================================================
function SopWalkthroughView({
  sop,
  category,
  canCreateOrEdit,
  canDelete,
  onBack,
  onEdit,
  onDelete,
  onOpenLightbox,
}) {
  return (
    <div className="flex-1 flex flex-col">
      {/* Sticky Header */}
      <div className="sticky top-0 z-20 bg-[#141414]/90 backdrop-blur-md border-b border-[#2A2A2A] px-5 sm:px-8 py-4">
        <div className="max-w-3xl mx-auto flex flex-wrap items-center justify-between gap-3">
          <button
            onClick={onBack}
            className="inline-flex items-center gap-2 text-sm text-zinc-400 hover:text-white transition cursor-pointer"
          >
            <ArrowLeft className="w-4 h-4" />
            <span>Back to Dashboard</span>
          </button>

          {canCreateOrEdit && (
            <div className="flex items-center gap-2">
              <button
                onClick={onEdit}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-[#1E1E1E] hover:bg-[#26262A] border border-[#2A2A2A] text-sm font-medium text-zinc-200 transition cursor-pointer"
              >
                <Pencil className="w-3.5 h-3.5" />
                Edit SOP
              </button>
              {canDelete && (
                <button
                  onClick={onDelete}
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-[#1E1E1E] hover:bg-red-500/15 border border-[#2A2A2A] hover:border-red-500/30 text-sm font-medium text-zinc-400 hover:text-red-400 transition cursor-pointer"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                  Delete
                </button>
              )}
            </div>
          )}
        </div>
      </div>

      {/* Walkthrough Content */}
      <div className="max-w-3xl w-full mx-auto px-5 sm:px-8 py-10 space-y-8">
        <div className="space-y-3 border-b border-[#2A2A2A] pb-6">
          <span className="inline-block text-xs font-medium px-2.5 py-1 rounded-full bg-indigo-500/15 text-indigo-300 border border-indigo-500/25">
            {category?.name || 'Uncategorized'}
          </span>
          <h1 className="text-2xl sm:text-3xl font-semibold tracking-tight text-white">
            {sop.title}
          </h1>
          <div className="flex flex-wrap items-center gap-3 text-xs text-zinc-400">
            <span>Author: {sop.authorName}</span>
            <span>•</span>
            <span>{sop.steps.length} Steps</span>
            <span>•</span>
            <span>Updated {formatRelativeDate(sop.updatedAt)}</span>
          </div>
        </div>

        {/* Sequential Step Cards */}
        <div className="space-y-6">
          {sop.steps.map((step, index) => (
            <div
              key={step.id}
              className="rounded-2xl bg-[#181818] border border-[#2A2A2A] p-5 sm:p-6 space-y-4"
            >
              <div className="flex items-center gap-3">
                <span className="w-7 h-7 rounded-full bg-[#1E1E1E] border border-[#2A2A2A] text-xs font-semibold text-indigo-400 flex items-center justify-center shrink-0">
                  {index + 1}
                </span>
                <h2 className="text-base sm:text-lg font-medium text-white">{step.title}</h2>
              </div>

              {step.imageUrl && (
                <div
                  onClick={() => onOpenLightbox(step.imageUrl)}
                  className="group relative rounded-xl overflow-hidden border border-[#2A2A2A] bg-[#141414] cursor-zoom-in"
                >
                  <img
                    src={step.imageUrl}
                    alt={step.title}
                    className="w-full max-h-[420px] object-contain mx-auto"
                  />
                  <div className="absolute inset-0 bg-black/0 group-hover:bg-black/30 transition flex items-center justify-center">
                    <span className="opacity-0 group-hover:opacity-100 transition inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-[#181818]/90 border border-[#2A2A2A] text-xs font-medium text-white">
                      <Maximize2 className="w-3.5 h-3.5" />
                      Click to zoom
                    </span>
                  </div>
                </div>
              )}

              {step.description && (
                <p className="text-sm text-zinc-300 leading-relaxed whitespace-pre-wrap">
                  {step.description}
                </p>
              )}
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}

// ============================================================================
// 3. CREATE / EDIT SOP BUILDER (Matches Create SOP Wireframe)
// ============================================================================
function SopEditorView({
  initialSop,
  categories,
  onSave,
  onCancel,
  onCreateCategory,
  showToast,
}) {
  const [title, setTitle] = useState(initialSop?.title || '');
  const [categoryId, setCategoryId] = useState(initialSop?.categoryId || '');
  const [steps, setSteps] = useState(
    initialSop?.steps?.length
      ? initialSop.steps.map((s) => ({ ...s }))
      : [{ id: `st-${Date.now()}`, title: '', description: '', imageUrl: '' }]
  );
  const [errors, setErrors] = useState({});

  // Inline "+ Create Category" modal state
  const [showNewCatModal, setShowNewCatModal] = useState(false);
  const [newCatName, setNewCatName] = useState('');

  // Track refs for auto-focusing newly added step title input
  const stepTitleRefs = useRef({});
  const lastAddedStepIdRef = useRef(null);

  useEffect(() => {
    if (lastAddedStepIdRef.current) {
      const inputEl = stepTitleRefs.current[lastAddedStepIdRef.current];
      if (inputEl) {
        inputEl.focus();
      }
      lastAddedStepIdRef.current = null;
    }
  }, [steps.length]);

  const handleAddStep = () => {
    const newId = `st-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
    lastAddedStepIdRef.current = newId;
    setSteps((prev) => [...prev, { id: newId, title: '', description: '', imageUrl: '' }]);
  };

  const handleUpdateStep = (id, field, value) => {
    setSteps((prev) => prev.map((s) => (s.id === id ? { ...s, [field]: value } : s)));
  };

  const handleRemoveStep = (id) => {
    if (steps.length <= 1) {
      showToast('An SOP must have at least one step', 'error');
      return;
    }
    setSteps((prev) => prev.filter((s) => s.id !== id));
  };

  const handleMoveStep = (index, direction) => {
    const targetIndex = index + direction;
    if (targetIndex < 0 || targetIndex >= steps.length) return;
    setSteps((prev) => {
      const next = [...prev];
      const [moved] = next.splice(index, 1);
      next.splice(targetIndex, 0, moved);
      return next;
    });
  };

  const handleInlineCreateCategory = (e) => {
    e.preventDefault();
    const created = onCreateCategory(newCatName);
    if (created) {
      setCategoryId(created.id);
      setNewCatName('');
      setShowNewCatModal(false);
      setErrors((prev) => ({ ...prev, categoryId: false }));
    }
  };

  const handleSubmit = () => {
    const nextErrors = {};
    if (!title.trim()) nextErrors.title = true;
    if (!categoryId) nextErrors.categoryId = true;

    const validSteps = steps.filter((s) => s.title.trim() || s.description.trim() || s.imageUrl);
    if (validSteps.length === 0 || steps.some((s) => !s.title.trim())) {
      nextErrors.steps = true;
    }

    if (Object.keys(nextErrors).length > 0) {
      setErrors(nextErrors);
      if (nextErrors.title) showToast('Please enter an SOP title', 'error');
      else if (nextErrors.categoryId) showToast('Please select a required category', 'error');
      else showToast('Every step must have a title', 'error');
      return;
    }

    onSave({
      title: title.trim(),
      categoryId,
      steps: steps.map((s) => ({
        ...s,
        title: s.title.trim(),
        description: s.description.trim(),
      })),
    });
  };

  return (
    <div className="flex-1 flex flex-col">
      {/* Sticky Top Bar */}
      <div className="sticky top-0 z-20 bg-[#141414]/95 backdrop-blur-md border-b border-[#2A2A2A] px-4 sm:px-8 py-3.5">
        <div className="max-w-4xl mx-auto flex flex-col lg:flex-row lg:items-center justify-between gap-3">
          <div className="flex flex-col sm:flex-row sm:items-center gap-3 flex-1 min-w-0">
            <input
              type="text"
              value={title}
              onChange={(e) => {
                setTitle(e.target.value);
                setErrors((prev) => ({ ...prev, title: false }));
              }}
              placeholder="Untitled SOP..."
              className={`flex-1 min-w-0 px-3.5 py-2 rounded-xl bg-[#1E1E1E] border text-sm font-medium text-white placeholder:text-zinc-500 focus:outline-none transition ${
                errors.title
                  ? 'border-red-500/70'
                  : 'border-[#2A2A2A] focus:border-indigo-500/60'
              }`}
            />

            {/* Required Category Selector + Inline New Category */}
            <div className="flex items-center gap-2 shrink-0">
              <select
                value={categoryId}
                onChange={(e) => {
                  setCategoryId(e.target.value);
                  setErrors((prev) => ({ ...prev, categoryId: false }));
                }}
                className={`px-3.5 py-2 rounded-xl bg-[#1E1E1E] border text-sm text-zinc-200 focus:outline-none transition cursor-pointer ${
                  errors.categoryId
                    ? 'border-red-500/70 text-red-300'
                    : 'border-[#2A2A2A] focus:border-indigo-500/60'
                }`}
              >
                <option value="">Select Category *</option>
                {categories.map((cat) => (
                  <option key={cat.id} value={cat.id}>
                    {cat.name}
                  </option>
                ))}
              </select>

              <button
                type="button"
                onClick={() => setShowNewCatModal(true)}
                className="p-2 rounded-xl bg-[#1E1E1E] hover:bg-[#26262A] border border-[#2A2A2A] text-zinc-300 hover:text-white transition cursor-pointer"
                title="Create new category"
              >
                <FolderPlus className="w-4 h-4" />
              </button>
            </div>
          </div>

          <div className="flex items-center justify-end gap-2 shrink-0">
            <button
              type="button"
              onClick={onCancel}
              className="px-4 py-2 rounded-xl bg-[#1E1E1E] hover:bg-[#26262A] border border-[#2A2A2A] text-sm font-medium text-zinc-300 transition cursor-pointer"
            >
              Cancel
            </button>
            <button
              type="button"
              onClick={handleSubmit}
              className="px-5 py-2 rounded-xl bg-indigo-500 hover:bg-indigo-400 text-sm font-medium text-white transition shadow-sm shadow-indigo-500/20 cursor-pointer"
            >
              {initialSop ? 'Save Changes' : 'Save SOP'}
            </button>
          </div>
        </div>
      </div>

      {/* Centered Step Builder Column (max-w-3xl mx-auto) */}
      <div className="max-w-3xl w-full mx-auto px-4 sm:px-6 py-8 space-y-6 pb-20">
        {steps.map((step, index) => (
          <StepBuilderCard
            key={step.id}
            step={step}
            index={index}
            total={steps.length}
            hasError={errors.steps && !step.title.trim()}
            inputRef={(el) => {
              stepTitleRefs.current[step.id] = el;
            }}
            onChange={(field, val) => handleUpdateStep(step.id, field, val)}
            onMoveUp={() => handleMoveStep(index, -1)}
            onMoveDown={() => handleMoveStep(index, 1)}
            onRemove={() => handleRemoveStep(step.id)}
            showToast={showToast}
          />
        ))}

        {/* Horizontal Divider "+ Add Step" Button (Matches Paint Wireframe) */}
        <div className="pt-2">
          <button
            type="button"
            onClick={handleAddStep}
            className="group w-full flex items-center gap-4 py-2 cursor-pointer"
          >
            <div className="flex-1 h-px bg-[#2A2A2A] group-hover:bg-indigo-500/40 transition" />
            <span className="inline-flex items-center gap-2 px-4 py-2 rounded-full bg-[#1E1E1E] group-hover:bg-[#25252A] border border-[#2A2A2A] group-hover:border-indigo-500/50 text-sm font-medium text-zinc-300 group-hover:text-white transition">
              <Plus className="w-4 h-4 text-indigo-400" />
              Add Step
            </span>
            <div className="flex-1 h-px bg-[#2A2A2A] group-hover:bg-indigo-500/40 transition" />
          </button>
        </div>
      </div>

      {/* Inline Create Category Modal */}
      {showNewCatModal && (
        <div className="fixed inset-0 z-50 bg-black/75 backdrop-blur-xs flex items-center justify-center p-4">
          <form
            onSubmit={handleInlineCreateCategory}
            className="w-full max-w-sm bg-[#181818] border border-[#2A2A2A] rounded-2xl p-5 shadow-2xl space-y-4"
          >
            <h3 className="text-base font-semibold text-white">Create New Category</h3>
            <input
              type="text"
              autoFocus
              value={newCatName}
              onChange={(e) => setNewCatName(e.target.value)}
              placeholder="e.g., Sales Playbooks"
              className="w-full px-3.5 py-2.5 rounded-xl bg-[#1E1E1E] border border-[#2A2A2A] focus:border-indigo-500/60 focus:outline-none text-sm text-white placeholder:text-zinc-500"
            />
            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setShowNewCatModal(false)}
                className="px-3.5 py-2 rounded-xl bg-[#1E1E1E] border border-[#2A2A2A] text-sm text-zinc-300 hover:text-white cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="submit"
                className="px-4 py-2 rounded-xl bg-indigo-500 hover:bg-indigo-400 text-sm font-medium text-white cursor-pointer"
              >
                Create
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}

// ============================================================================
// STEP BUILDER CARD (Title -> Image Dropzone with Circular "+" -> Description)
// ============================================================================
function StepBuilderCard({
  step,
  index,
  total,
  hasError,
  inputRef,
  onChange,
  onMoveUp,
  onMoveDown,
  onRemove,
  showToast,
}) {
  const fileInputRef = useRef(null);
  const [isDragging, setIsDragging] = useState(false);

  const processFile = (file) => {
    if (!file || !file.type.startsWith('image/')) {
      showToast('Please select a valid image file', 'error');
      return;
    }
    const reader = new FileReader();
    reader.onload = (e) => {
      onChange('imageUrl', e.target.result);
    };
    reader.readAsDataURL(file);
  };

  const handleDrop = (e) => {
    e.preventDefault();
    setIsDragging(false);
    const file = e.dataTransfer.files?.[0];
    if (file) processFile(file);
  };

  const handlePaste = (e) => {
    const items = e.clipboardData?.items;
    if (!items) return;
    for (let i = 0; i < items.length; i++) {
      if (items[i].type.startsWith('image/')) {
        const file = items[i].getAsFile();
        if (file) {
          e.preventDefault();
          processFile(file);
          showToast('Screenshot pasted into step');
        }
        break;
      }
    }
  };

  return (
    <div
      onPaste={handlePaste}
      className="rounded-2xl bg-[#181818] border border-[#2A2A2A] p-4 sm:p-5 space-y-4"
    >
      {/* 1. Title Field + Subtle Top-Right Controls */}
      <div className="flex items-center gap-2.5">
        <input
          ref={inputRef}
          type="text"
          value={step.title}
          onChange={(e) => onChange('title', e.target.value)}
          placeholder={`Step ${index + 1}: Enter step title...`}
          className={`flex-1 px-4 py-2.5 rounded-xl bg-[#1E1E1E] border text-sm sm:text-base font-medium text-white placeholder:text-zinc-500 focus:outline-none transition ${
            hasError ? 'border-red-500/70' : 'border-[#2A2A2A] focus:border-indigo-500/60'
          }`}
        />

        <div className="flex items-center gap-1 shrink-0">
          <button
            type="button"
            onClick={onMoveUp}
            disabled={index === 0}
            className="p-2 rounded-lg text-zinc-400 hover:text-white hover:bg-[#242428] disabled:opacity-30 disabled:pointer-events-none transition cursor-pointer"
            title="Move step up"
          >
            <ChevronUp className="w-4 h-4" />
          </button>
          <button
            type="button"
            onClick={onMoveDown}
            disabled={index === total - 1}
            className="p-2 rounded-lg text-zinc-400 hover:text-white hover:bg-[#242428] disabled:opacity-30 disabled:pointer-events-none transition cursor-pointer"
            title="Move step down"
          >
            <ChevronDown className="w-4 h-4" />
          </button>
          <button
            type="button"
            onClick={onRemove}
            className="p-2 rounded-lg text-zinc-400 hover:text-red-400 hover:bg-red-500/10 transition cursor-pointer"
            title="Delete step"
          >
            <Trash2 className="w-4 h-4" />
          </button>
        </div>
      </div>

      {/* 2. Large Rounded Image Dropzone with Centered Circular "+" */}
      <input
        ref={fileInputRef}
        type="file"
        accept="image/*"
        className="hidden"
        onChange={(e) => {
          const file = e.target.files?.[0];
          if (file) processFile(file);
          e.target.value = '';
        }}
      />

      {step.imageUrl ? (
        <div className="group relative rounded-2xl overflow-hidden border border-[#2A2A2A] bg-[#141414]">
          <img
            src={step.imageUrl}
            alt={step.title || `Step ${index + 1}`}
            className="w-full max-h-[360px] object-contain mx-auto"
          />
          <div className="absolute inset-0 bg-black/55 opacity-0 group-hover:opacity-100 transition flex items-center justify-center gap-2.5">
            <button
              type="button"
              onClick={() => fileInputRef.current?.click()}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-[#1E1E1E] hover:bg-[#2A2A2E] border border-[#3A3A40] text-xs font-medium text-white transition cursor-pointer"
            >
              <Upload className="w-3.5 h-3.5" />
              Replace Image
            </button>
            <button
              type="button"
              onClick={() => onChange('imageUrl', '')}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-red-500/20 hover:bg-red-500/30 border border-red-500/40 text-xs font-medium text-red-200 transition cursor-pointer"
            >
              <Trash2 className="w-3.5 h-3.5" />
              Remove
            </button>
          </div>
        </div>
      ) : (
        <div
          onClick={() => fileInputRef.current?.click()}
          onDragOver={(e) => {
            e.preventDefault();
            setIsDragging(true);
          }}
          onDragLeave={() => setIsDragging(false)}
          onDrop={handleDrop}
          className={`min-h-[200px] rounded-2xl border-2 border-dashed flex flex-col items-center justify-center gap-3 p-6 text-center transition cursor-pointer ${
            isDragging
              ? 'border-indigo-500 bg-indigo-500/10'
              : 'border-[#2A2A2A] bg-[#1E1E1E]/60 hover:bg-[#1E1E1E] hover:border-[#3F3F46]'
          }`}
        >
          <div className="w-12 h-12 rounded-full border border-[#3A3A40] bg-[#181818] flex items-center justify-center text-zinc-300 shadow-sm">
            <Plus className="w-6 h-6 stroke-[1.75]" />
          </div>
          <div className="space-y-1">
            <p className="text-sm font-medium text-zinc-300">Upload step visual</p>
            <p className="text-xs text-zinc-500">
              Click to browse, drag & drop, or press <span className="text-zinc-400 font-mono">Ctrl+V</span> to paste screenshot
            </p>
          </div>
        </div>
      )}

      {/* 3. Description Textarea */}
      <textarea
        value={step.description}
        onChange={(e) => onChange('description', e.target.value)}
        rows={3}
        placeholder="Describe how to complete this step in detail..."
        className="w-full px-4 py-3 rounded-xl bg-[#1E1E1E] border border-[#2A2A2A] focus:border-indigo-500/60 focus:outline-none text-sm text-zinc-200 placeholder:text-zinc-500 leading-relaxed resize-y transition"
      />
    </div>
  );
}

// ============================================================================
// 4. CATEGORIES MANAGEMENT VIEW
// ============================================================================
function CategoriesView({ categories, sops, canManage, onCreate, onRename, onDelete }) {
  const [newName, setNewName] = useState('');
  const [editingId, setEditingId] = useState(null);
  const [editValue, setEditValue] = useState('');

  const handleAdd = (e) => {
    e.preventDefault();
    if (!newName.trim()) return;
    const created = onCreate(newName);
    if (created) setNewName('');
  };

  const startEdit = (cat) => {
    setEditingId(cat.id);
    setEditValue(cat.name);
  };

  const saveEdit = (id) => {
    if (editValue.trim()) {
      onRename(id, editValue);
    }
    setEditingId(null);
  };

  return (
    <div className="max-w-3xl w-full mx-auto px-5 sm:px-8 py-8 space-y-8">
      <div>
        <h1 className="text-2xl font-semibold tracking-tight text-white">Categories</h1>
        <p className="text-sm text-zinc-400 mt-1">
          Organize SOPs into clear departments. Every SOP requires a category.
        </p>
      </div>

      {/* Create Category Form (Manager & CEO only) */}
      {canManage && (
        <form onSubmit={handleAdd} className="flex flex-col sm:flex-row gap-2.5">
          <input
            type="text"
            value={newName}
            onChange={(e) => setNewName(e.target.value)}
            placeholder="New category name (e.g., Customer Support)..."
            className="flex-1 px-4 py-2.5 rounded-xl bg-[#1E1E1E] border border-[#2A2A2A] focus:border-indigo-500/60 focus:outline-none text-sm text-white placeholder:text-zinc-500"
          />
          <button
            type="submit"
            className="px-5 py-2.5 rounded-xl bg-indigo-500 hover:bg-indigo-400 text-sm font-medium text-white inline-flex items-center justify-center gap-2 transition cursor-pointer"
          >
            <Plus className="w-4 h-4" />
            Add Category
          </button>
        </form>
      )}

      {/* Categories List */}
      <div className="space-y-2.5">
        {categories.map((cat) => {
          const count = sops.filter((s) => s.categoryId === cat.id).length;
          const isEditing = editingId === cat.id;

          return (
            <div
              key={cat.id}
              className="rounded-xl bg-[#1E1E1E] border border-[#2A2A2A] px-5 py-4 flex items-center justify-between gap-4"
            >
              {isEditing ? (
                <div className="flex items-center gap-2 flex-1">
                  <input
                    type="text"
                    autoFocus
                    value={editValue}
                    onChange={(e) => setEditValue(e.target.value)}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter') saveEdit(cat.id);
                      if (e.key === 'Escape') setEditingId(null);
                    }}
                    className="flex-1 px-3 py-1.5 rounded-lg bg-[#141414] border border-indigo-500/60 text-sm text-white focus:outline-none"
                  />
                  <button
                    onClick={() => saveEdit(cat.id)}
                    className="p-1.5 rounded-lg bg-indigo-500 text-white hover:bg-indigo-400 cursor-pointer"
                  >
                    <Check className="w-4 h-4" />
                  </button>
                  <button
                    onClick={() => setEditingId(null)}
                    className="p-1.5 rounded-lg bg-[#2A2A2E] text-zinc-300 hover:text-white cursor-pointer"
                  >
                    <X className="w-4 h-4" />
                  </button>
                </div>
              ) : (
                <>
                  <div className="flex items-center gap-3 min-w-0">
                    <FolderKanban className="w-4 h-4 text-indigo-400 shrink-0" />
                    <span className="text-sm font-medium text-zinc-100 truncate">{cat.name}</span>
                    <span className="text-xs px-2 py-0.5 rounded-full bg-[#141414] border border-[#2A2A2A] text-zinc-400">
                      {count} {count === 1 ? 'SOP' : 'SOPs'}
                    </span>
                  </div>

                  {canManage && (
                    <div className="flex items-center gap-1 shrink-0">
                      <button
                        onClick={() => startEdit(cat)}
                        className="p-2 rounded-lg text-zinc-400 hover:text-white hover:bg-[#2A2A2E] transition cursor-pointer"
                        title="Rename category"
                      >
                        <Pencil className="w-4 h-4" />
                      </button>
                      <button
                        onClick={() => onDelete(cat)}
                        className="p-2 rounded-lg text-zinc-400 hover:text-red-400 hover:bg-red-500/10 transition cursor-pointer"
                        title="Delete category"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>
                  )}
                </>
              )}
            </div>
          );
        })}
      </div>
    </div>
  );
}

// ============================================================================
// 5. ACCOUNT & TEAM MANAGEMENT VIEW (With Live Demo Role Switcher)
// ============================================================================
function AccountView({
  currentUser,
  users,
  isCEO,
  onUpdateProfile,
  onSwitchDemoRole,
  onUpdateUserRole,
  onInviteMember,
}) {
  const [displayName, setDisplayName] = useState(currentUser.name);
  const [selectedColor, setSelectedColor] = useState(currentUser.avatarColor);

  // Invite form state (CEO only)
  const [inviteName, setInviteName] = useState('');
  const [inviteEmail, setInviteEmail] = useState('');
  const [inviteRole, setInviteRole] = useState('worker');

  useEffect(() => {
    setDisplayName(currentUser.name);
    setSelectedColor(currentUser.avatarColor);
  }, [currentUser]);

  const handleSaveProfile = (e) => {
    e.preventDefault();
    if (!displayName.trim()) return;
    onUpdateProfile({ name: displayName.trim(), avatarColor: selectedColor });
  };

  const handleInviteSubmit = (e) => {
    e.preventDefault();
    if (!inviteName.trim() || !inviteEmail.trim()) return;
    onInviteMember(inviteName, inviteEmail, inviteRole);
    setInviteName('');
    setInviteEmail('');
    setInviteRole('worker');
  };

  return (
    <div className="max-w-4xl w-full mx-auto px-5 sm:px-8 py-8 space-y-8 pb-20">
      <div>
        <h1 className="text-2xl font-semibold tracking-tight text-white">Account & Workspace</h1>
        <p className="text-sm text-zinc-400 mt-1">
          Manage your profile, preview role permissions, and control team access.
        </p>
      </div>

      {/* Interactive Demo Role Switcher */}
      <div className="rounded-2xl bg-[#181818] border border-indigo-500/30 p-5 sm:p-6 space-y-4">
        <div className="flex items-start justify-between gap-4">
          <div className="space-y-1">
            <div className="flex items-center gap-2">
              <Shield className="w-4 h-4 text-indigo-400" />
              <h2 className="text-sm font-semibold text-white">Interactive Demo Role Switcher</h2>
            </div>
            <p className="text-xs text-zinc-400">
              Instantly switch roles to test how the sidebar, dashboard actions, and team controls adapt.
            </p>
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
          {[
            { role: 'ceo', desc: 'Full CRUD + Team & Role Management' },
            { role: 'manager', desc: 'Create, Edit & Delete SOPs + Categories' },
            { role: 'worker', desc: 'Read-only access to all SOPs' },
          ].map((item) => {
            const active = currentUser.role === item.role;
            return (
              <button
                key={item.role}
                onClick={() => onSwitchDemoRole(item.role)}
                className={`p-3.5 rounded-xl border text-left transition cursor-pointer ${
                  active
                    ? 'bg-indigo-500/15 border-indigo-500/60'
                    : 'bg-[#1E1E1E] border-[#2A2A2A] hover:border-[#3F3F46]'
                }`}
              >
                <div className="flex items-center justify-between">
                  <span className="text-sm font-semibold text-white">
                    {ROLE_META[item.role].label}
                  </span>
                  {active && <Check className="w-4 h-4 text-indigo-400" />}
                </div>
                <p className="text-xs text-zinc-400 mt-1">{item.desc}</p>
              </button>
            );
          })}
        </div>
      </div>

      {/* Profile Settings */}
      <form
        onSubmit={handleSaveProfile}
        className="rounded-2xl bg-[#181818] border border-[#2A2A2A] p-5 sm:p-6 space-y-5"
      >
        <h2 className="text-base font-semibold text-white">Your Profile</h2>

        <div className="flex flex-col sm:flex-row sm:items-center gap-5">
          <div
            className="w-16 h-16 rounded-full flex items-center justify-center text-lg font-semibold text-white shrink-0"
            style={{ backgroundColor: selectedColor }}
          >
            {getInitials(displayName)}
          </div>
          <div className="space-y-2">
            <p className="text-xs font-medium text-zinc-400">Avatar Accent</p>
            <div className="flex items-center gap-2">
              {AVATAR_COLORS.map((color) => (
                <button
                  key={color}
                  type="button"
                  onClick={() => setSelectedColor(color)}
                  className={`w-7 h-7 rounded-full transition cursor-pointer ${
                    selectedColor === color ? 'ring-2 ring-white ring-offset-2 ring-offset-[#181818]' : ''
                  }`}
                  style={{ backgroundColor: color }}
                  aria-label={`Select color ${color}`}
                />
              ))}
            </div>
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div className="space-y-1.5">
            <label className="text-xs font-medium text-zinc-400">Display Name</label>
            <input
              type="text"
              value={displayName}
              onChange={(e) => setDisplayName(e.target.value)}
              className="w-full px-3.5 py-2.5 rounded-xl bg-[#1E1E1E] border border-[#2A2A2A] focus:border-indigo-500/60 focus:outline-none text-sm text-white"
            />
          </div>
          <div className="space-y-1.5">
            <label className="text-xs font-medium text-zinc-400">Email Address</label>
            <input
              type="email"
              value={currentUser.email}
              disabled
              className="w-full px-3.5 py-2.5 rounded-xl bg-[#141414] border border-[#2A2A2A] text-sm text-zinc-500 cursor-not-allowed"
            />
          </div>
        </div>

        <div className="flex justify-end">
          <button
            type="submit"
            className="px-5 py-2 rounded-xl bg-indigo-500 hover:bg-indigo-400 text-sm font-medium text-white transition cursor-pointer"
          >
            Save Profile
          </button>
        </div>
      </form>

      {/* Team Management Section (CEO Only) */}
      {isCEO && (
        <div className="rounded-2xl bg-[#181818] border border-[#2A2A2A] p-5 sm:p-6 space-y-6">
          <div>
            <h2 className="text-base font-semibold text-white">Team Management</h2>
            <p className="text-xs text-zinc-400 mt-1">
              Visible only to CEOs. Invite team members and assign workspace roles.
            </p>
          </div>

          {/* Invite Form */}
          <form
            onSubmit={handleInviteSubmit}
            className="grid grid-cols-1 sm:grid-cols-12 gap-2.5 p-4 rounded-xl bg-[#141414] border border-[#2A2A2A]"
          >
            <input
              type="text"
              value={inviteName}
              onChange={(e) => setInviteName(e.target.value)}
              placeholder="Full name"
              className="sm:col-span-4 px-3 py-2 rounded-lg bg-[#1E1E1E] border border-[#2A2A2A] text-sm text-white placeholder:text-zinc-500 focus:outline-none focus:border-indigo-500/60"
            />
            <input
              type="email"
              value={inviteEmail}
              onChange={(e) => setInviteEmail(e.target.value)}
              placeholder="email@company.io"
              className="sm:col-span-4 px-3 py-2 rounded-lg bg-[#1E1E1E] border border-[#2A2A2A] text-sm text-white placeholder:text-zinc-500 focus:outline-none focus:border-indigo-500/60"
            />
            <select
              value={inviteRole}
              onChange={(e) => setInviteRole(e.target.value)}
              className="sm:col-span-2 px-3 py-2 rounded-lg bg-[#1E1E1E] border border-[#2A2A2A] text-sm text-zinc-200 focus:outline-none cursor-pointer"
            >
              <option value="worker">Worker</option>
              <option value="manager">Manager</option>
              <option value="ceo">CEO</option>
            </select>
            <button
              type="submit"
              className="sm:col-span-2 px-3 py-2 rounded-lg bg-indigo-500 hover:bg-indigo-400 text-sm font-medium text-white inline-flex items-center justify-center gap-1.5 transition cursor-pointer"
            >
              <UserPlus className="w-4 h-4" />
              Invite
            </button>
          </form>

          {/* Members Table */}
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-[#2A2A2A] text-xs font-medium text-zinc-500 uppercase tracking-wider">
                  <th className="py-3 pr-4">Member</th>
                  <th className="py-3 px-4">Email</th>
                  <th className="py-3 pl-4 text-right">Role</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#2A2A2A]">
                {users.map((member) => (
                  <tr key={member.id} className="text-sm">
                    <td className="py-3.5 pr-4">
                      <div className="flex items-center gap-3">
                        <div
                          className="w-8 h-8 rounded-full flex items-center justify-center text-xs font-semibold text-white shrink-0"
                          style={{ backgroundColor: member.avatarColor }}
                        >
                          {getInitials(member.name)}
                        </div>
                        <span className="font-medium text-zinc-100">
                          {member.name}
                          {member.id === currentUser.id && (
                            <span className="ml-2 text-[11px] text-zinc-500">(You)</span>
                          )}
                        </span>
                      </div>
                    </td>
                    <td className="py-3.5 px-4 text-zinc-400">{member.email}</td>
                    <td className="py-3.5 pl-4 text-right">
                      <select
                        value={member.role}
                        onChange={(e) => onUpdateUserRole(member.id, e.target.value)}
                        className="px-3 py-1.5 rounded-lg bg-[#1E1E1E] border border-[#2A2A2A] text-xs font-medium text-zinc-200 focus:outline-none focus:border-indigo-500/60 cursor-pointer"
                      >
                        <option value="worker">Worker</option>
                        <option value="manager">Manager</option>
                        <option value="ceo">CEO</option>
                      </select>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </div>
  );
}