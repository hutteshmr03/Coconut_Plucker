import React, { createContext, useContext } from 'react';
import { useColorScheme } from 'react-native';

export const LIGHT_COLORS = {
  navy: '#0E2A3F',
  navyDeep: '#081A28',
  navyMid: '#163C56',
  gold: '#D8A33D',
  goldLight: '#EFC873',
  teal: '#1F8A82',
  tealDark: '#176B64',
  tealLight: '#49B0A6',
  tealSoft: 'rgba(31, 138, 130, 0.12)',
  amber: '#C7702A',
  amberLight: '#E4A15E',
  leaf: '#3F7A4E',
  cream: '#F7F4EC',
  creamDark: '#ECE7D7',
  paper: '#FFFFFF',
  ink: '#16232E',
  inkSoft: '#5B6B78',
  inkMuted: '#8B98A4',
  line: '#E4E0D1',
  danger: '#B3402C',
  dangerSoft: 'rgba(179, 64, 44, 0.12)',
  success: '#2F7A4D',
  successSoft: 'rgba(47, 122, 77, 0.12)',
  disabledBg: '#E2E8F0',
  disabledText: '#94A3B8',
  amazonGold: '#FFD814',
  amazonGoldBorder: '#FCD200',
  amazonPrice: '#B12704',
  white: '#FFFFFF',
  isDark: false,
};

export const DARK_COLORS = {
  ...LIGHT_COLORS,
  cream: '#0C1826',
  creamDark: '#152736',
  paper: '#12222F',
  ink: '#EAF1F5',
  inkSoft: '#9AB0BE',
  inkMuted: '#6C8496',
  line: '#22384A',
  disabledBg: '#1E3142',
  disabledText: '#64748B',
  isDark: true,
};

// Default export alias matching CSS :root tokens
export const COLORS = LIGHT_COLORS;

export const FONTS = {
  display: 'SpaceGrotesk_700Bold',
  displaySemi: 'SpaceGrotesk_600SemiBold',
  body: 'Inter_400Regular',
  bodyMedium: 'Inter_500Medium',
  bodySemi: 'Inter_600SemiBold',
  bodyBold: 'Inter_700Bold',
  mono: 'JetBrainsMono_400Regular',
  monoSemi: 'JetBrainsMono_600SemiBold',
  monoBold: 'JetBrainsMono_700Bold',
};

const ThemeContext = createContext(LIGHT_COLORS);

export function ThemeProvider({ children }) {
  const scheme = useColorScheme();
  const palette = scheme === 'dark' ? DARK_COLORS : LIGHT_COLORS;
  return <ThemeContext.Provider value={palette}>{children}</ThemeContext.Provider>;
}

export function useThemeColors() {
  return useContext(ThemeContext) || LIGHT_COLORS;
}

export const TALUKAS = ['North Goa', 'South Goa', 'Kushavati'];

export const STATUS_COLORS = {
  requested: { bg: 'rgba(91, 107, 120, 0.12)', text: '#5B6B78', label: 'Requested' },
  assigned: { bg: 'rgba(216, 163, 61, 0.16)', text: '#8a6a1f', label: 'Assigned' },
  in_progress: { bg: 'rgba(199, 112, 42, 0.14)', text: '#C7702A', label: 'In Progress' },
  completed: { bg: 'rgba(47, 122, 77, 0.12)', text: '#2F7A4D', label: 'Completed' },
  cancelled: { bg: 'rgba(179, 64, 44, 0.12)', text: '#B3402C', label: 'Cancelled' },
  paid: { bg: 'rgba(47, 122, 77, 0.12)', text: '#2F7A4D', label: 'Paid' },
  pending: { bg: 'rgba(216, 163, 61, 0.16)', text: '#8a6a1f', label: 'Pending' },
  approved: { bg: 'rgba(47, 122, 77, 0.12)', text: '#2F7A4D', label: 'Approved' },
  pending_verification: { bg: 'rgba(199, 112, 42, 0.14)', text: '#C7702A', label: 'Verification Pending' },
  rejected: { bg: 'rgba(179, 64, 44, 0.12)', text: '#B3402C', label: 'Rejected' },
  active: { bg: 'rgba(47, 122, 77, 0.12)', text: '#2F7A4D', label: 'Active' },
  deactivated: { bg: 'rgba(179, 64, 44, 0.12)', text: '#B3402C', label: 'Deactivated' },
  inactive: { bg: 'rgba(91, 107, 120, 0.12)', text: '#5B6B78', label: 'Inactive' },
  open: { bg: 'rgba(199, 112, 42, 0.14)', text: '#C7702A', label: 'Open' },
  resolved: { bg: 'rgba(47, 122, 77, 0.12)', text: '#2F7A4D', label: 'Resolved' },
};
