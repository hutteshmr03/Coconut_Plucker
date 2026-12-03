import React, { useState, useEffect, useCallback } from 'react';
import {
  CalendarPlus,
  BookOpen,
  User,
  LayoutDashboard,
  ClipboardList,
  Sliders,
  FileBarChart,
  Users,
  Briefcase,
  AlertTriangle,
  ShieldAlert,
  FileCheck,
} from 'lucide-react-native';
import { useAuth } from '../context/AuthContext';
import { useLanguage } from '../context/LanguageContext';
import { adminAPI, bookingsAPI, professionalAPI } from '../services/api';
import { AppShell } from '../components/AppShell';
import { LoadingSpinner } from '../components/ui';
import { AuthScreen } from '../screens/AuthScreen';

// Customer screens
import { CustomerBookScreen } from '../screens/customer/CustomerBookScreen';
import { CustomerBookingsScreen } from '../screens/customer/CustomerBookingsScreen';
import { CustomerProfileScreen } from '../screens/customer/CustomerProfileScreen';

// Professional / Climber screens
import { ProDashboardScreen } from '../screens/pro/ProDashboardScreen';
import { ProJobsScreen } from '../screens/pro/ProJobsScreen';
import { ProProfileScreen } from '../screens/pro/ProProfileScreen';

// Admin & Super Admin screens
import { AdminDashboardScreen } from '../screens/admin/AdminDashboardScreen';
import { AdminBookingsScreen } from '../screens/admin/AdminBookingsScreen';
import { AdminWorkforceScreen } from '../screens/admin/AdminWorkforceScreen';
import {
  AdminServicesScreen,
  AdminSafetyScreen,
  AdminReportsScreen,
} from '../screens/admin/AdminServicesSafetyReports';
import {
  SuperAdminAdminsScreen,
  SuperAdminSchedulingScreen,
  SuperAdminAuditScreen,
  AccountProfileScreen,
} from '../screens/admin/SuperAdminScreens';

function getTitleForView(view, t) {
  switch (view) {
    case 'sadm-admins':
      return t('top_adm_admins_title');
    case 'sadm-scheduling':
      return t('top_adm_scheduling_title');
    case 'sadm-audit':
      return t('top_adm_audit_title');
    case 'sadm-profile':
      return t('nav_super_profile');
    case 'adm-profile':
      return t('top_adm_profile_title');
    case 'cust-book':
      return t('top_book_service_title');
    case 'cust-bookings':
      return t('top_my_bookings_title');
    case 'cust-profile':
      return t('top_cust_profile_title');
    case 'work-dash':
      return t('top_pro_dash_title');
    case 'work-jobs':
      return t('top_pro_jobs_title');
    case 'work-profile':
      return t('top_pro_profile_title');
    case 'adm-overview':
      return t('top_adm_overview_title');
    case 'adm-bookings':
      return t('nav_all_bookings');
    case 'adm-workforce':
      return t('nav_workforce');
    case 'adm-services':
      return t('nav_catalog');
    case 'adm-safety':
      return t('top_adm_safety_title');
    case 'adm-reports':
      return t('top_adm_reports_title');
    default:
      return t('brand_name');
  }
}

function getDefaultView(role, user) {
  if (role === 'customer') return 'cust-book';
  if (role === 'professional') return 'work-dash';
  if (role === 'super_admin' && user?.must_reset_password) return 'sadm-profile';
  return 'adm-overview';
}

export function RootNavigator() {
  const { isHydrating, isAuthenticated, role, user } = useAuth();
  const { t } = useLanguage();
  const [currentView, setCurrentView] = useState('cust-book');
  const [safetyModalTrigger, setSafetyModalTrigger] = useState(0);
  const [counts, setCounts] = useState({
    custActive: 0,
    proActive: 0,
    admPendingBookings: 0,
    admPendingPros: 0,
    admOpenIncidents: 0,
  });

  useEffect(() => {
    if (isAuthenticated && role) {
      setCurrentView(getDefaultView(role, user));
    }
  }, [isAuthenticated, role, user?.id]);

  const refreshCounts = useCallback(async () => {
    if (!isAuthenticated || !role) return;
    try {
      if (role === 'customer') {
        const list = await bookingsAPI.getMyBookings().catch(() => []);
        const arr = Array.isArray(list) ? list : [];
        setCounts((c) => ({
          ...c,
          custActive: arr.filter(
            (b) => b.status !== 'completed' && b.status !== 'cancelled'
          ).length,
        }));
      } else if (role === 'professional') {
        const list = await professionalAPI.getMyBookings().catch(() => []);
        const arr = Array.isArray(list) ? list : [];
        setCounts((c) => ({
          ...c,
          proActive: arr.filter(
            (b) => b.status === 'assigned' || b.status === 'in_progress'
          ).length,
        }));
      } else if (role === 'admin' || role === 'super_admin') {
        const [bk, pros, incs] = await Promise.all([
          adminAPI.getAllBookings().catch(() => []),
          adminAPI.getProfessionals().catch(() => []),
          adminAPI.getIncidents().catch(() => []),
        ]);
        setCounts((c) => ({
          ...c,
          admPendingBookings: (Array.isArray(bk) ? bk : []).filter(
            (b) => b.status === 'requested'
          ).length,
          admPendingPros: (Array.isArray(pros) ? pros : []).filter(
            (p) => p.status === 'pending_verification'
          ).length,
          admOpenIncidents: (Array.isArray(incs) ? incs : []).filter(
            (i) => i.status === 'open'
          ).length,
        }));
      }
    } catch {
      // Non-blocking badge refresh
    }
  }, [isAuthenticated, role]);

  useEffect(() => {
    refreshCounts();
  }, [refreshCounts, currentView]);

  if (isHydrating) {
    return <LoadingSpinner label="Starting Paddeli..." />;
  }

  if (!isAuthenticated) {
    return <AuthScreen />;
  }

  let navSections = [];
  let bottomTabs = [];

  // Exact Sidebar.jsx + MobileNav.jsx structure & lucide icons
  if (role === 'customer') {
    navSections = [
      {
        group: 'Bookings',
        items: [
          { id: 'cust-book', label: t('nav_book_service'), icon: CalendarPlus },
          {
            id: 'cust-bookings',
            label: t('nav_my_bookings'),
            icon: BookOpen,
            count: counts.custActive || undefined,
          },
        ],
      },
      {
        group: 'My Account',
        items: [{ id: 'cust-profile', label: t('nav_profile'), icon: User }],
      },
    ];
    bottomTabs = [
      { id: 'cust-book', label: t('nav_book_service'), icon: CalendarPlus },
      { id: 'cust-bookings', label: t('nav_my_bookings'), icon: BookOpen },
      { id: 'cust-profile', label: t('nav_profile'), icon: User },
    ];
  } else if (role === 'professional') {
    navSections = [
      {
        group: 'Workforce',
        items: [
          { id: 'work-dash', label: t('nav_dashboard'), icon: LayoutDashboard },
          {
            id: 'work-jobs',
            label: t('nav_assigned_jobs'),
            icon: ClipboardList,
            count: counts.proActive || undefined,
          },
        ],
      },
      {
        group: 'My Account',
        items: [{ id: 'work-profile', label: t('nav_profile'), icon: User }],
      },
    ];
    bottomTabs = [
      { id: 'work-dash', label: t('nav_dashboard'), icon: LayoutDashboard },
      { id: 'work-jobs', label: t('nav_assigned_jobs'), icon: ClipboardList },
      { id: 'work-profile', label: t('nav_profile'), icon: User },
    ];
  } else if (role === 'admin') {
    navSections = [
      {
        group: 'Overview',
        items: [
          { id: 'adm-overview', label: t('nav_dashboard'), icon: LayoutDashboard },
          { id: 'sadm-scheduling', label: t('nav_scheduling'), icon: Sliders },
          { id: 'adm-reports', label: t('nav_analytics'), icon: FileBarChart },
        ],
      },
      {
        group: 'Operations',
        items: [
          {
            id: 'adm-bookings',
            label: t('nav_all_bookings'),
            icon: BookOpen,
            count: counts.admPendingBookings || undefined,
          },
          {
            id: 'adm-workforce',
            label: t('nav_workforce'),
            icon: Users,
            count: counts.admPendingPros || undefined,
          },
          { id: 'adm-services', label: t('nav_catalog'), icon: Briefcase },
          {
            id: 'adm-safety',
            label: t('nav_safety_incidents'),
            icon: AlertTriangle,
            count: counts.admOpenIncidents || undefined,
          },
        ],
      },
      {
        group: 'My Account',
        items: [{ id: 'adm-profile', label: t('nav_profile'), icon: User }],
      },
    ];
    bottomTabs = [
      { id: 'adm-overview', label: t('nav_dashboard'), icon: LayoutDashboard },
      { id: 'adm-bookings', label: t('nav_all_bookings'), icon: BookOpen },
      { id: 'adm-services', label: t('nav_catalog'), icon: Briefcase },
      { id: 'adm-profile', label: t('nav_profile'), icon: User },
    ];
  } else {
    navSections = [
      {
        group: 'Super Admin Governance',
        items: [
          { id: 'sadm-admins', label: t('nav_admin_management'), icon: ShieldAlert },
          { id: 'sadm-scheduling', label: t('nav_scheduling'), icon: Sliders },
          { id: 'sadm-audit', label: t('nav_audit_trail'), icon: FileCheck },
        ],
      },
      {
        group: 'Platform Operations',
        items: [
          { id: 'adm-overview', label: t('nav_dashboard'), icon: LayoutDashboard },
          {
            id: 'adm-bookings',
            label: t('nav_all_bookings'),
            icon: BookOpen,
            count: counts.admPendingBookings || undefined,
          },
          {
            id: 'adm-workforce',
            label: t('nav_workforce'),
            icon: Users,
            count: counts.admPendingPros || undefined,
          },
          { id: 'adm-services', label: t('nav_catalog'), icon: Briefcase },
          {
            id: 'adm-safety',
            label: t('nav_safety_incidents'),
            icon: AlertTriangle,
            count: counts.admOpenIncidents || undefined,
          },
          { id: 'adm-reports', label: t('nav_analytics'), icon: FileBarChart },
        ],
      },
      {
        group: 'My Account',
        items: [{ id: 'sadm-profile', label: t('nav_profile'), icon: User }],
      },
    ];
    bottomTabs = [
      { id: 'adm-overview', label: t('nav_dashboard'), icon: LayoutDashboard },
      { id: 'adm-bookings', label: t('nav_all_bookings'), icon: BookOpen },
      { id: 'adm-services', label: t('nav_catalog'), icon: Briefcase },
      { id: 'sadm-profile', label: t('nav_profile'), icon: User },
    ];
  }

  const renderContent = () => {
    switch (currentView) {
      case 'cust-book':
        return <CustomerBookScreen onComplete={() => setCurrentView('cust-bookings')} />;
      case 'cust-bookings':
        return <CustomerBookingsScreen onNewBooking={() => setCurrentView('cust-book')} />;
      case 'cust-profile':
        return <CustomerProfileScreen />;

      case 'work-dash':
        return (
          <ProDashboardScreen
            onNavigateJobs={() => setCurrentView('work-jobs')}
            onNavigateProfile={() => setCurrentView('work-profile')}
          />
        );
      case 'work-jobs':
        return <ProJobsScreen />;
      case 'work-profile':
        return <ProProfileScreen />;

      case 'adm-overview':
        return <AdminDashboardScreen onNavigate={(v) => setCurrentView(v)} />;
      case 'adm-bookings':
        return <AdminBookingsScreen />;
      case 'adm-workforce':
        return <AdminWorkforceScreen />;
      case 'adm-services':
        return <AdminServicesScreen />;
      case 'adm-safety':
        return <AdminSafetyScreen openLogTrigger={safetyModalTrigger} />;
      case 'adm-reports':
        return <AdminReportsScreen />;
      case 'adm-profile':
      case 'sadm-profile':
        return <AccountProfileScreen />;

      case 'sadm-admins':
        return <SuperAdminAdminsScreen />;
      case 'sadm-scheduling':
        return <SuperAdminSchedulingScreen />;
      case 'sadm-audit':
        return <SuperAdminAuditScreen />;

      default:
        return <CustomerBookScreen onComplete={() => setCurrentView('cust-bookings')} />;
    }
  };

  return (
    <AppShell
      title={getTitleForView(currentView, t)}
      currentView={currentView}
      onNavigate={setCurrentView}
      navSections={navSections}
      bottomTabs={bottomTabs}
      topActionLabel={
        (role === 'admin' || role === 'super_admin') && currentView === 'adm-safety'
          ? 'Log Safety Incident'
          : undefined
      }
      onTopAction={() => setSafetyModalTrigger((n) => n + 1)}
    >
      {renderContent()}
    </AppShell>
  );
}
