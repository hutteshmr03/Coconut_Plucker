import React, { useState } from 'react';
import {
  Image,
  Modal,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { useAuth } from '../context/AuthContext';
import { LANGUAGES, useLanguage } from '../context/LanguageContext';
import { COLORS } from '../theme/colors';

export function AppShell({
  title,
  subtitle,
  currentView,
  onNavigate,
  navSections = [],
  bottomTabs = [],
  children,
}) {
  const { user, role, logout } = useAuth();
  const { language, setLanguage, t } = useLanguage();
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [langModalOpen, setLangModalOpen] = useState(false);

  const initials = (user?.full_name || 'U')
    .split(' ')
    .filter(Boolean)
    .map((p) => p[0])
    .join('')
    .slice(0, 2)
    .toUpperCase();

  const roleBadgeLabel =
    role === 'super_admin'
      ? 'Super Admin'
      : role === 'admin'
        ? 'Admin'
        : role === 'professional'
          ? 'Climber'
          : user?.full_name || 'Customer';

  const activeLangObj = LANGUAGES.find((l) => l.code === language) || LANGUAGES[0];

  return (
    <SafeAreaView style={styles.safe}>
      {/* Website Topbar Equivalent */}
      <View style={styles.topbar}>
        <Pressable onPress={() => setDrawerOpen(true)} style={styles.menuBtn}>
          <Ionicons name="menu" size={24} color={COLORS.ink} />
        </Pressable>

        <View style={{ flex: 1, minWidth: 0 }}>
          <Text style={styles.topTitle} numberOfLines={1}>
            {title}
          </Text>
          {!!subtitle && (
            <Text style={styles.topSub} numberOfLines={1}>
              {subtitle}
            </Text>
          )}
        </View>

        <Pressable onPress={() => setLangModalOpen(true)} style={styles.langPill}>
          <Ionicons name="globe-outline" size={14} color={COLORS.inkMuted} />
          <Text style={styles.langPillText}>{activeLangObj.nativeName}</Text>
          <Ionicons name="chevron-down" size={12} color={COLORS.inkSoft} />
        </Pressable>

        <Pressable
          onPress={() =>
            onNavigate(
              role === 'super_admin'
                ? 'sadm-profile'
                : role === 'admin'
                  ? 'adm-profile'
                  : role === 'professional'
                    ? 'work-profile'
                    : 'cust-profile'
            )
          }
          style={styles.userPill}
        >
          <Text style={styles.userPillText} numberOfLines={1}>
            {roleBadgeLabel}
          </Text>
        </Pressable>
      </View>

      {/* Main Content Area (Cream Background #F7F4EC matching website) */}
      <View style={styles.body}>{children}</View>

      {/* Website Mobile Bottom Bar Equivalent */}
      {bottomTabs.length > 0 && (
        <View style={styles.bottomNav}>
          {bottomTabs.map((tab) => {
            const active = currentView === tab.id;
            return (
              <Pressable
                key={tab.id}
                onPress={() => onNavigate(tab.id)}
                style={styles.bottomNavItem}
              >
                <Ionicons
                  name={tab.icon}
                  size={20}
                  color={active ? COLORS.teal : COLORS.inkSoft}
                />
                <Text
                  style={[styles.bottomNavText, active && styles.bottomNavTextActive]}
                  numberOfLines={1}
                >
                  {tab.label}
                </Text>
              </Pressable>
            );
          })}
        </View>
      )}

      {/* Exact Website Deep Navy Sidebar Drawer (#0E2A3F) */}
      <Modal
        visible={drawerOpen}
        transparent
        animationType="fade"
        onRequestClose={() => setDrawerOpen(false)}
      >
        <View style={styles.drawerOverlay}>
          <SafeAreaView style={styles.drawer}>
            {/* Brand Header */}
            <View style={styles.drawerBrandRow}>
              <Image source={require('../../assets/icon.png')} style={styles.drawerLogo} />
              <Text style={styles.drawerBrandName}>Paddeli</Text>
              <Pressable onPress={() => setDrawerOpen(false)} style={{ marginLeft: 'auto', padding: 4 }}>
                <Ionicons name="close" size={22} color="#CBD5E1" />
              </Pressable>
            </View>

            {/* User Card */}
            <View style={styles.drawerUserCard}>
              <View style={styles.avatarCircle}>
                <Text style={styles.avatarText}>{initials}</Text>
              </View>
              <View style={{ flex: 1, minWidth: 0 }}>
                <Text style={styles.drawerUserName} numberOfLines={1}>
                  {user?.full_name || 'Paddeli User'}
                </Text>
                <Text style={styles.drawerUserRole} numberOfLines={1}>
                  {role === 'super_admin'
                    ? 'Super Admin'
                    : role === 'admin'
                      ? `Admin · ${user?.taluka || 'All Talukas'}`
                      : role === 'professional'
                        ? `Climber · ${user?.taluka || 'Goa'}`
                        : `Customer · ${user?.taluka || 'North Goa'}`}
                </Text>
              </View>
            </View>

            {/* Nav Groups */}
            <ScrollView style={{ flex: 1 }} contentContainerStyle={{ paddingBottom: 20 }}>
              {navSections.map((sec) => (
                <View key={sec.group} style={{ marginTop: 14 }}>
                  <Text style={styles.groupLabel}>{sec.group}</Text>
                  {sec.items.map((item) => {
                    const active = currentView === item.id;
                    return (
                      <Pressable
                        key={item.id}
                        onPress={() => {
                          setDrawerOpen(false);
                          onNavigate(item.id);
                        }}
                        style={[styles.navItem, active && styles.navItemActive]}
                      >
                        <Ionicons
                          name={item.icon}
                          size={18}
                          color={active ? COLORS.goldLight : '#CBD5E1'}
                        />
                        <Text style={[styles.navItemText, active && styles.navItemTextActive]}>
                          {item.label}
                        </Text>
                        {item.count > 0 && (
                          <View style={styles.navCount}>
                            <Text style={styles.navCountText}>{item.count}</Text>
                          </View>
                        )}
                      </Pressable>
                    );
                  })}
                </View>
              ))}
            </ScrollView>

            {/* Sign Out */}
            <Pressable
              onPress={() => {
                setDrawerOpen(false);
                logout();
              }}
              style={styles.signOutBtn}
            >
              <Ionicons name="log-out-outline" size={18} color={COLORS.goldLight} />
              <Text style={styles.signOutText}>{t('sign_out', 'Sign Out')}</Text>
            </Pressable>
          </SafeAreaView>

          <Pressable style={{ flex: 1 }} onPress={() => setDrawerOpen(false)} />
        </View>
      </Modal>

      {/* Language Switcher Modal */}
      <Modal
        visible={langModalOpen}
        transparent
        animationType="fade"
        onRequestClose={() => setLangModalOpen(false)}
      >
        <Pressable style={styles.langOverlay} onPress={() => setLangModalOpen(false)}>
          <View style={styles.langCard}>
            <Text style={styles.langCardTitle}>Select Language</Text>
            {LANGUAGES.map((l) => {
              const active = language === l.code;
              return (
                <Pressable
                  key={l.code}
                  onPress={() => {
                    setLanguage(l.code);
                    setLangModalOpen(false);
                  }}
                  style={[styles.langOption, active && styles.langOptionActive]}
                >
                  <Text style={styles.langOptionText}>
                    {l.flag}  {l.nativeName} ({l.name})
                  </Text>
                  {active && <Ionicons name="checkmark" size={18} color={COLORS.teal} />}
                </Pressable>
              );
            })}
          </View>
        </Pressable>
      </Modal>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: COLORS.cream },
  topbar: {
    backgroundColor: COLORS.paper,
    borderBottomWidth: 1,
    borderBottomColor: COLORS.line,
    paddingHorizontal: 12,
    paddingVertical: 10,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  menuBtn: { padding: 4 },
  topTitle: { fontSize: 17, fontWeight: '800', color: COLORS.ink },
  topSub: { fontSize: 11, color: COLORS.inkSoft, marginTop: 1 },
  langPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: 9,
    paddingVertical: 6,
    borderRadius: 999,
    borderWidth: 1,
    borderColor: COLORS.line,
    backgroundColor: COLORS.cream,
  },
  langPillText: { fontSize: 11.5, fontWeight: '600', color: COLORS.ink },
  userPill: {
    paddingHorizontal: 9,
    paddingVertical: 6,
    borderRadius: 999,
    borderWidth: 1,
    borderColor: COLORS.line,
    backgroundColor: COLORS.cream,
    maxWidth: 96,
  },
  userPillText: { fontSize: 11.5, fontWeight: '700', color: COLORS.ink },
  body: { flex: 1, backgroundColor: COLORS.cream },
  bottomNav: {
    flexDirection: 'row',
    backgroundColor: COLORS.paper,
    borderTopWidth: 1,
    borderTopColor: COLORS.line,
    paddingVertical: 7,
    paddingHorizontal: 4,
  },
  bottomNavItem: { flex: 1, alignItems: 'center', justifyContent: 'center', gap: 2 },
  bottomNavText: { fontSize: 10.5, fontWeight: '600', color: COLORS.inkSoft },
  bottomNavTextActive: { color: COLORS.teal, fontWeight: '800' },
  drawerOverlay: {
    flex: 1,
    flexDirection: 'row',
    backgroundColor: 'rgba(8, 26, 40, 0.55)',
  },
  drawer: {
    width: 272,
    backgroundColor: COLORS.navy,
    paddingHorizontal: 14,
    paddingVertical: 12,
  },
  drawerBrandRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    paddingBottom: 14,
    borderBottomWidth: 1,
    borderBottomColor: 'rgba(255,255,255,0.08)',
  },
  drawerLogo: { width: 34, height: 34, borderRadius: 8 },
  drawerBrandName: { color: COLORS.white, fontSize: 18, fontWeight: '800' },
  drawerUserCard: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    backgroundColor: 'rgba(255,255,255,0.07)',
    borderRadius: 12,
    padding: 10,
    marginTop: 12,
  },
  avatarCircle: {
    width: 36,
    height: 36,
    borderRadius: 18,
    backgroundColor: COLORS.gold,
    alignItems: 'center',
    justifyContent: 'center',
  },
  avatarText: { color: COLORS.navyDeep, fontWeight: '800', fontSize: 13.5 },
  drawerUserName: { color: COLORS.white, fontWeight: '700', fontSize: 13.5 },
  drawerUserRole: { color: '#94A3B8', fontSize: 11.5, marginTop: 1 },
  groupLabel: {
    color: '#7C93A6',
    fontSize: 10.5,
    fontWeight: '800',
    letterSpacing: 1,
    textTransform: 'uppercase',
    marginBottom: 6,
    paddingHorizontal: 8,
  },
  navItem: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    paddingHorizontal: 10,
    paddingVertical: 10,
    borderRadius: 10,
    marginBottom: 2,
  },
  navItemActive: { backgroundColor: 'rgba(255,255,255,0.12)' },
  navItemText: { color: '#E2E8F0', fontSize: 13.5, fontWeight: '600', flex: 1 },
  navItemTextActive: { color: COLORS.white, fontWeight: '700' },
  navCount: {
    backgroundColor: COLORS.teal,
    paddingHorizontal: 7,
    paddingVertical: 2,
    borderRadius: 999,
  },
  navCountText: { color: COLORS.white, fontSize: 11, fontWeight: '800' },
  signOutBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    paddingVertical: 12,
    paddingHorizontal: 10,
    borderTopWidth: 1,
    borderTopColor: 'rgba(255,255,255,0.1)',
  },
  signOutText: { color: COLORS.goldLight, fontWeight: '700', fontSize: 14 },
  langOverlay: {
    flex: 1,
    backgroundColor: 'rgba(8, 26, 40, 0.45)',
    justifyContent: 'center',
    padding: 24,
  },
  langCard: {
    backgroundColor: COLORS.paper,
    borderRadius: 14,
    padding: 16,
    borderWidth: 1,
    borderColor: COLORS.line,
  },
  langCardTitle: { fontSize: 16, fontWeight: '800', color: COLORS.ink, marginBottom: 10 },
  langOption: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingVertical: 12,
    paddingHorizontal: 10,
    borderRadius: 8,
  },
  langOptionActive: { backgroundColor: COLORS.tealSoft },
  langOptionText: { fontSize: 14.5, fontWeight: '600', color: COLORS.ink },
});
