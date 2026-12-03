import React, { useState, useEffect, useCallback } from 'react';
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

const VIEW_META = {
  'cust-book': {
    title: 'Book Tree Care Service',
    subtitle: 'Goa certified coconut plucking, trimming & pest treatment',
  },
  'cust-bookings': {
    title: 'My Bookings',
    subtitle: 'Track live scheduling, crew dispatch & payment receipts',
  },
  'cust-profile': {
    title: 'Profile & Address',
    subtitle: 'Saved Goa property addresses by Taluka',
  },
  'work-dash': {
    title: 'Climber Dashboard',
    subtitle: 'Daily schedule, pre-climb checklists & safety compliance',
  },
  'work-jobs': {
    title: 'Assigned Jobs',
    subtitle: 'Start jobs via safety verification and mark completion',
  },
  'work-profile': {
    title: 'Profile & Skills',
    subtitle: 'Update Goa Taluka service area and certified services',
  },
  'adm-overview': {
    title: 'Operations Overview',
    subtitle: 'Live Goa bookings, revenue & workforce dispatch console',
  },
  'adm-bookings': {
    title: 'Booking Dispatch & Queue',
    subtitle: 'Confirm urgent calls and assign verified climbers',
  },
  'adm-workforce': {
    title: 'Workforce Management',
    subtitle: 'Verify climbers, manage skills & onboard new pros',
  },
  'adm-services': {
    title: 'Service Catalog',
    subtitle: 'Configure tree care services, pricing & height multipliers',
  },
  'adm-safety': {
    title: 'Safety & Compliance',
    subtitle: 'Pre-climb compliance metrics and incident audit log',
  },
  'adm-reports': {
    title: 'Analytics & Reports',
    subtitle: 'Monthly revenue growth and Taluka service demand',
  },
  'adm-profile': {
    title: 'Account & Security',
    subtitle: 'Manage Admin profile and credentials',
  },
  'sadm-admins': {
    title: 'Admin Governance',
    subtitle: 'Create, suspend, and manage regional Admin accounts',
  },
  'sadm-scheduling': {
    title: 'Regional Crew Scheduling',
    subtitle: 'Configure North Goa, South Goa & Kushavati operating days',
  },
  'sadm-audit': {
    title: 'Platform Audit Trail',
    subtitle: 'Chronological log of admin & governance operations (IST)',
  },
  'sadm-profile': {
    title: 'Super Admin Account',
    subtitle: 'Platform owner profile & password management',
  },
};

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
          custActive: arr.filter((b) => !['completed', 'cancelled', 'rejected'].includes(b.status)).length,
        }));
      } else if (role === 'professional') {
        const list = await professionalAPI.getMyBookings().catch(() => []);
        const arr = Array.isArray(list) ? list : [];
        setCounts((c) => ({
          ...c,
          proActive: arr.filter((b) => b.status === 'assigned' || b.status === 'in_progress').length,
        }));
      } else if (role === 'admin' || role === 'super_admin') {
        const [bk, pros, incs] = await Promise.all([
          adminAPI.getAllBookings().catch(() => []),
          adminAPI.getProfessionals().catch(() => []),
          adminAPI.getIncidents().catch(() => []),
        ]);
        setCounts((c) => ({
          ...c,
          admPendingBookings: (Array.isArray(bk) ? bk : []).filter((b) => b.status === 'requested').length,
          admPendingPros: (Array.isArray(pros) ? pros : []).filter((p) => p.status === 'pending_verification').length,
          admOpenIncidents: (Array.isArray(incs) ? incs : []).filter((i) => i.status === 'open').length,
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

  if (role === 'customer') {
    navSections = [
      {
        group: 'Customer',
        items: [
          { id: 'cust-book', label: t('Book a Service'), icon: 'leaf-outline' },
          {
            id: 'cust-bookings',
            label: t('My Bookings'),
            icon: 'receipt-outline',
            count: counts.custActive || undefined,
          },
          { id: 'cust-profile', label: t('Profile & Address'), icon: 'person-outline' },
        ],
      },
    ];
    bottomTabs = [
      { id: 'cust-book', label: 'Book', icon: 'leaf-outline' },
      { id: 'cust-bookings', label: 'My Bookings', icon: 'receipt-outline' },
      { id: 'cust-profile', label: 'Profile', icon: 'person-outline' },
    ];
  } else if (role === 'professional') {
    navSections = [
      {
        group: 'Climber',
        items: [
          { id: 'work-dash', label: t('Dashboard'), icon: 'grid-outline' },
          {
            id: 'work-jobs',
            label: t('Assigned Jobs'),
            icon: 'briefcase-outline',
            count: counts.proActive || undefined,
          },
          { id: 'work-profile', label: t('Profile & Skills'), icon: 'person-outline' },
        ],
      },
    ];
    bottomTabs = [
      { id: 'work-dash', label: 'Dashboard', icon: 'grid-outline' },
      { id: 'work-jobs', label: 'My Jobs', icon: 'briefcase-outline' },
      { id: 'work-profile', label: 'Profile', icon: 'person-outline' },
    ];
  } else {
    navSections = [
      {
        group: 'Operations',
        items: [
          { id: 'adm-overview', label: 'Overview', icon: 'speedometer-outline' },
          {
            id: 'adm-bookings',
            label: 'Bookings',
            icon: 'clipboard-outline',
            count: counts.admPendingBookings || undefined,
          },
          {
            id: 'adm-workforce',
            label: 'Workforce',
            icon: 'people-outline',
            count: counts.admPendingPros || undefined,
          },
          { id: 'adm-services', label: 'Services', icon: 'pricetags-outline' },
          {
            id: 'adm-safety',
            label: 'Safety & Logs',
            icon: 'shield-checkmark-outline',
            count: counts.admOpenIncidents || undefined,
          },
          { id: 'adm-reports', label: 'Analytics', icon: 'bar-chart-outline' },
        ],
      },
      {
        group: 'Regional Scheduling',
        items: [{ id: 'sadm-scheduling', label: 'Schedule Config', icon: 'calendar-outline' }],
      },
    ];

    if (role === 'super_admin') {
      navSections.push({
        group: 'Governance',
        items: [
          { id: 'sadm-admins', label: 'Admin Accounts', icon: 'person-add-outline' },
          { id: 'sadm-audit', label: 'Audit Trail', icon: 'document-text-outline' },
          { id: 'sadm-profile', label: 'My Account', icon: 'settings-outline' },
        ],
      });
    } else {
      navSections.push({
        group: 'Account',
        items: [{ id: 'adm-profile', label: 'Account & Password', icon: 'settings-outline' }],
      });
    }

    bottomTabs = [
      { id: 'adm-overview', label: 'Overview', icon: 'speedometer-outline' },
      { id: 'adm-bookings', label: 'Bookings', icon: 'clipboard-outline' },
      { id: 'adm-workforce', label: 'Workforce', icon: 'people-outline' },
      {
        id: role === 'super_admin' ? 'sadm-admins' : 'adm-services',
        label: role === 'super_admin' ? 'Governance' : 'Services',
        icon: role === 'super_admin' ? 'shield-outline' : 'pricetags-outline',
      },
    ];
  }

  const meta = VIEW_META[currentView] || {
    title: 'Paddeli Goa',
    subtitle: 'Goa Arboriculture Operations',
  };

  const renderContent = () => {
    switch (currentView) {
      case 'cust-book':
        return <CustomerBookScreen onComplete={() => setCurrentView('cust-bookings')} />;
      case 'cust-bookings':
        return <CustomerBookingsScreen onNewBooking={() => setCurrentView('cust-book')} />;
      case 'cust-profile':
        return <CustomerProfileScreen />;

      case 'work-dash':
        return <ProDashboardScreen onNavigateJobs={() => setCurrentView('work-jobs')} />;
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
        return <AdminSafetyScreen />;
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
      title={t(meta.title)}
      subtitle={meta.subtitle}
      currentView={currentView}
      onNavigate={setCurrentView}
      navSections={navSections}
      bottomTabs={bottomTabs}
    >
      {renderContent()}
    </AppShell>
  );
}
