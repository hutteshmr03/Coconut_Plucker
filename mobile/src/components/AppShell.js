import React, { useState, useEffect } from 'react';
import {
  Image,
  Keyboard,
  Modal,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import {
  Menu,
  X,
  Globe,
  ChevronDown,
  Check,
  ShieldCheck,
  ShieldAlert,
  LogOut,
  Plus,
} from 'lucide-react-native';
import { useAuth } from '../context/AuthContext';
import { LANGUAGES, useLanguage } from '../context/LanguageContext';
import { COLORS, FONTS, useThemeColors } from '../theme/colors';

export function AppShell({
  title,
  currentView,
  onNavigate,
  navSections = [],
  bottomTabs = [],
  topActionLabel,
  onTopAction,
  children,
}) {
  const c = useThemeColors();
  const { user, role, logout } = useAuth();
  const { language, setLanguage, t } = useLanguage();
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [langModalOpen, setLangModalOpen] = useState(false);
  const [keyboardVisible, setKeyboardVisible] = useState(false);

  // Hide bottom tab bar while keyboard is open
  useEffect(() => {
    const showEv = Platform.OS === 'ios' ? 'keyboardWillShow' : 'keyboardDidShow';
    const hideEv = Platform.OS === 'ios' ? 'keyboardWillHide' : 'keyboardDidHide';
    const subShow = Keyboard.addListener(showEv, () => setKeyboardVisible(true));
    const subHide = Keyboard.addListener(hideEv, () => setKeyboardVisible(false));
    return () => {
      subShow.remove();
      subHide.remove();
    };
  }, []);

  const initials = (user?.full_name || user?.name || user?.username || 'SF')
    .split(' ')
    .filter(Boolean)
    .map((p) => p[0])
    .join('')
    .slice(0, 2)
    .toUpperCase();

  const displayName =
    role === 'super_admin'
      ? 'Super Admin'
      : user?.full_name || user?.name || user?.username || 'User';

  const activeLangObj = LANGUAGES.find((l) => l.code === language) || LANGUAGES[0];

  const translateTaluka = (raw) => {
    if (!raw) return '';
    const norm = raw.toLowerCase().replace(/\s+/g, '_');
    return t(`taluka_${norm}`, raw);
  };

  return (
    <SafeAreaView style={[styles.safe, { backgroundColor: c.paper }]}>
      {/* Website Topbar (.topbar) */}
      <View
        style={[
          styles.topbar,
          { backgroundColor: c.paper, borderBottomColor: c.line },
        ]}
      >
        <View style={styles.topbarLeft}>
          <Pressable
            onPress={() => {
              Keyboard.dismiss();
              setDrawerOpen(true);
            }}
            style={[styles.menuBtn, { borderColor: c.line }]}
            accessibilityLabel="Open Navigation Menu"
          >
            <Menu size={22} color={c.ink} />
          </Pressable>
          <Text style={[styles.topTitle, { color: c.ink }]}>{title}</Text>
        </View>

        <View style={styles.topActions}>
          {!!topActionLabel && onTopAction && (
            <Pressable
              onPress={onTopAction}
              style={[styles.topActionBtn, { borderColor: 'rgba(179, 64, 44, 0.35)' }]}
            >
              <Plus size={14} color={c.danger} />
              <Text style={[styles.topActionText, { color: c.danger }]}>{topActionLabel}</Text>
            </Pressable>
          )}

          <Pressable
            onPress={() => {
              Keyboard.dismiss();
              setLangModalOpen(true);
            }}
            style={[
              styles.langPill,
              { backgroundColor: c.cream, borderColor: c.line },
            ]}
          >
            <Globe size={14} color={c.teal} />
            <Text style={[styles.langPillText, { color: c.ink }]}>
              {activeLangObj.nativeName}
            </Text>
            <ChevronDown size={13} color={c.inkSoft} />
          </Pressable>

          <View
            style={[
              styles.userPill,
              { backgroundColor: c.cream, borderColor: c.line },
            ]}
          >
            <Text style={[styles.userPillName, { color: c.ink }]}>{displayName}</Text>

            {role === 'professional' && (
              <View style={styles.verifiedTag}>
                <ShieldCheck size={12} color="#8a6a1f" strokeWidth={2.5} />
                <Text style={styles.verifiedTagText}>{t('verified')}</Text>
              </View>
            )}

            {role === 'admin' && (
              <View style={styles.adminTag}>
                <ShieldAlert size={12} color={COLORS.navyMid} strokeWidth={2.5} />
                <Text style={styles.adminTagText}>{t('admin_badge')}</Text>
              </View>
            )}

            {role === 'super_admin' && (
              <View style={styles.superAdminTag}>
                <ShieldAlert size={12} color="#FFFFFF" strokeWidth={2.5} />
                <Text style={styles.superAdminTagText}>{t('super_admin_badge')}</Text>
              </View>
            )}
          </View>
        </View>
      </View>

      {/* Main Content Area (.cream backdrop) */}
      <View style={[styles.body, { backgroundColor: c.cream }]}>{children}</View>

      {/* Website Bottom Mobile Navigation (hidden automatically when keyboard is open) */}
      {bottomTabs.length > 0 && !keyboardVisible && (
        <View
          style={[
            styles.bottomNav,
            { backgroundColor: c.paper, borderTopColor: c.line },
          ]}
        >
          {bottomTabs.map((tab) => {
            const active = currentView === tab.id;
            const Icon = tab.icon;
            return (
              <Pressable
                key={tab.id}
                onPress={() => {
                  Keyboard.dismiss();
                  onNavigate(tab.id);
                }}
                style={styles.bottomItem}
              >
                {Icon ? (
                  <Icon size={18} color={active ? c.teal : c.inkSoft} />
                ) : null}
                <Text
                  style={[
                    styles.bottomLabel,
                    { color: active ? c.teal : c.inkSoft },
                  ]}
                >
                  {tab.label}
                </Text>
              </Pressable>
            );
          })}
        </View>
      )}

      {/* Deep Navy Slide-Out Sidebar Drawer (Sidebar.jsx) */}
      <Modal
        visible={drawerOpen}
        transparent
        animationType="fade"
        onRequestClose={() => setDrawerOpen(false)}
      >
        <View style={styles.drawerOverlay}>
          <View style={styles.drawerPanel}>
            <View style={styles.drawerBrand}>
              <Image
                source={require('../../assets/icon.png')}
                style={styles.brandLogo}
              />
              <Text style={styles.brandTitle}>{t('brand_name')}</Text>
              <Pressable
                onPress={() => setDrawerOpen(false)}
                style={styles.closeBtn}
              >
                <X size={18} color="#D9E6EC" />
              </Pressable>
            </View>

            {role !== 'professional' && (
              <View style={styles.drawerUserCard}>
                <View style={styles.avatar}>
                  <Text style={styles.avatarText}>{initials}</Text>
                </View>
                <View style={{ flex: 1, minWidth: 0 }}>
                  <Text style={styles.drawerUserName}>
                    {user?.full_name || user?.name || user?.username || 'User'}
                  </Text>
                  <Text style={styles.drawerUserRole}>
                    {t(`role_${role}`, role || '')}
                    {user?.taluka ? ` · ${translateTaluka(user.taluka)}` : ''}
                  </Text>
                </View>
              </View>
            )}

            <ScrollView style={{ flex: 1 }} showsVerticalScrollIndicator={false}>
              {navSections.map((sec) => (
                <View key={sec.group} style={styles.navGroup}>
                  <Text style={styles.navGroupTitle}>{sec.group}</Text>
                  {sec.items.map((item) => {
                    const active = currentView === item.id;
                    const Icon = item.icon;
                    return (
                      <Pressable
                        key={item.id}
                        onPress={() => {
                          setDrawerOpen(false);
                          onNavigate(item.id);
                        }}
                        style={[styles.navItem, active && styles.navItemActive]}
                      >
                        {Icon ? (
                          <Icon
                            size={16}
                            color={active ? COLORS.goldLight : '#D9E6EC'}
                          />
                        ) : null}
                        <Text
                          style={[
                            styles.navItemText,
                            active && styles.navItemTextActive,
                          ]}
                        >
                          {item.label}
                        </Text>
                        {typeof item.count === 'number' && item.count > 0 && (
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

            <Pressable
              onPress={() => {
                setDrawerOpen(false);
                logout();
              }}
              style={styles.logoutBtn}
            >
              <LogOut size={16} color="#FCA5A5" />
              <Text style={styles.logoutText}>{t('sign_out')}</Text>
            </Pressable>
          </View>
          <Pressable
            style={{ flex: 1 }}
            onPress={() => setDrawerOpen(false)}
          />
        </View>
      </Modal>

      {/* Language Switcher Modal */}
      <Modal
        visible={langModalOpen}
        transparent
        animationType="fade"
        onRequestClose={() => setLangModalOpen(false)}
      >
        <Pressable
          style={styles.modalBackdrop}
          onPress={() => setLangModalOpen(false)}
        >
          <View
            style={[
              styles.langModalBox,
              { backgroundColor: c.paper, borderColor: c.line },
            ]}
          >
            <Text style={[styles.langModalTitle, { color: c.ink }]}>
              {t('select_language')}
            </Text>
            {LANGUAGES.map((lang) => {
              const selected = lang.code === language;
              return (
                <Pressable
                  key={lang.code}
                  onPress={() => {
                    setLanguage(lang.code);
                    setLangModalOpen(false);
                  }}
                  style={[
                    styles.langOption,
                    { borderColor: c.line },
                    selected && { backgroundColor: c.tealSoft, borderColor: c.teal },
                  ]}
                >
                  <Text style={[styles.langOptTitle, { color: c.ink }]}>
                    {lang.flag}  {lang.nativeName}
                  </Text>
                  {selected && <Check size={16} color={c.teal} />}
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
  safe: { flex: 1 },
  topbar: {
    flexDirection: 'column',
    alignItems: 'flex-start',
    paddingHorizontal: 18,
    paddingVertical: 14,
    borderBottomWidth: 1,
    gap: 10,
  },
  topbarLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    width: '100%',
  },
  menuBtn: {
    minWidth: 44,
    minHeight: 44,
    padding: 8,
    borderRadius: 8,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  topTitle: {
    flex: 1,
    fontSize: 19,
    fontFamily: FONTS.display,
    lineHeight: 24,
  },
  topActions: {
    flexDirection: 'row',
    alignItems: 'center',
    flexWrap: 'wrap',
    gap: 8,
    width: '100%',
  },
  topActionBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    borderWidth: 1,
    borderRadius: 6,
    paddingHorizontal: 10,
    paddingVertical: 8,
    minHeight: 38,
  },
  topActionText: {
    fontSize: 12,
    lineHeight: 16,
    fontFamily: FONTS.bodySemi,
  },
  langPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    borderWidth: 1,
    borderRadius: 20,
    paddingHorizontal: 12,
    paddingVertical: 8,
    minHeight: 38,
  },
  langPillText: {
    fontSize: 12.5,
    lineHeight: 17,
    fontFamily: FONTS.bodySemi,
  },
  userPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    borderWidth: 1,
    borderRadius: 20,
    paddingHorizontal: 12,
    paddingVertical: 8,
    minHeight: 38,
  },
  userPillName: {
    fontSize: 12.5,
    lineHeight: 17,
    fontFamily: FONTS.bodySemi,
  },
  verifiedTag: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    backgroundColor: 'rgba(216, 163, 61, 0.18)',
    borderRadius: 12,
    paddingHorizontal: 8,
    paddingVertical: 2,
  },
  verifiedTagText: {
    fontSize: 11,
    lineHeight: 15,
    fontFamily: FONTS.bodyBold,
    color: '#8a6a1f',
  },
  adminTag: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    backgroundColor: 'rgba(22, 60, 86, 0.12)',
    borderRadius: 12,
    paddingHorizontal: 8,
    paddingVertical: 2,
  },
  adminTagText: {
    fontSize: 11,
    lineHeight: 15,
    fontFamily: FONTS.bodyBold,
    color: COLORS.navyMid,
  },
  superAdminTag: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    backgroundColor: COLORS.navyDeep,
    borderRadius: 12,
    paddingHorizontal: 8,
    paddingVertical: 2,
  },
  superAdminTagText: {
    fontSize: 11,
    lineHeight: 15,
    fontFamily: FONTS.bodyBold,
    color: '#FFFFFF',
  },
  body: { flex: 1 },
  bottomNav: {
    flexDirection: 'row',
    borderTopWidth: 1,
    paddingVertical: 6,
    paddingHorizontal: 8,
    justifyContent: 'space-around',
  },
  bottomItem: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 4,
    minHeight: 44,
    paddingVertical: 4,
  },
  bottomLabel: {
    fontSize: 11,
    lineHeight: 15,
    textAlign: 'center',
    fontFamily: FONTS.bodySemi,
  },
  drawerOverlay: {
    flex: 1,
    flexDirection: 'row',
    backgroundColor: 'rgba(8,26,40,0.65)',
  },
  drawerPanel: {
    width: 286,
    maxWidth: '84%',
    backgroundColor: COLORS.navy,
    paddingHorizontal: 14,
    paddingTop: 18,
    paddingBottom: 20,
    borderRightWidth: 1,
    borderRightColor: 'rgba(255,255,255,0.14)',
  },
  drawerBrand: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    paddingBottom: 14,
    borderBottomWidth: 1,
    borderBottomColor: 'rgba(255,255,255,0.1)',
  },
  brandLogo: { width: 36, height: 36, borderRadius: 9 },
  brandTitle: { flex: 1, color: '#FFFFFF', fontSize: 18, lineHeight: 23, fontFamily: FONTS.display },
  closeBtn: { minWidth: 44, minHeight: 44, alignItems: 'center', justifyContent: 'center' },
  drawerUserCard: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    backgroundColor: 'rgba(255,255,255,0.08)',
    borderRadius: 12,
    padding: 12,
    marginTop: 14,
    marginBottom: 12,
  },
  avatar: {
    width: 36,
    height: 36,
    borderRadius: 18,
    backgroundColor: COLORS.teal,
    alignItems: 'center',
    justifyContent: 'center',
  },
  avatarText: { color: '#FFFFFF', fontFamily: FONTS.bodyBold, fontSize: 13 },
  drawerUserName: { color: '#FFFFFF', fontSize: 14, lineHeight: 19, fontFamily: FONTS.bodyBold },
  drawerUserRole: { color: COLORS.goldLight, fontSize: 11.5, lineHeight: 16, fontFamily: FONTS.bodySemi, marginTop: 1 },
  navGroup: { marginTop: 12 },
  navGroupTitle: {
    color: '#8FB0C0',
    fontSize: 11,
    lineHeight: 15,
    fontFamily: FONTS.bodyBold,
    textTransform: 'uppercase',
    letterSpacing: 0.7,
    marginBottom: 6,
    paddingHorizontal: 6,
  },
  navItem: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    minHeight: 44,
    paddingVertical: 10,
    paddingHorizontal: 10,
    borderRadius: 8,
    marginBottom: 2,
  },
  navItemActive: { backgroundColor: 'rgba(255,255,255,0.14)' },
  navItemText: { flex: 1, color: '#D9E6EC', fontSize: 13.5, lineHeight: 19, fontFamily: FONTS.bodySemi },
  navItemTextActive: { color: COLORS.goldLight, fontFamily: FONTS.bodyBold },
  navCount: {
    backgroundColor: COLORS.gold,
    borderRadius: 99,
    minWidth: 20,
    minHeight: 20,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 6,
    paddingVertical: 2,
  },
  navCountText: { color: COLORS.navyDeep, fontSize: 11, lineHeight: 14, fontFamily: FONTS.monoBold },
  logoutBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    minHeight: 44,
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.2)',
    borderRadius: 10,
    paddingVertical: 11,
    marginTop: 12,
  },
  logoutText: { color: '#FCA5A5', fontSize: 13.5, lineHeight: 19, fontFamily: FONTS.bodyBold },
  modalBackdrop: {
    flex: 1,
    backgroundColor: 'rgba(8,26,40,0.58)',
    justifyContent: 'center',
    padding: 24,
  },
  langModalBox: { borderRadius: 16, padding: 18, borderWidth: 1 },
  langModalTitle: { fontSize: 16, lineHeight: 22, fontFamily: FONTS.display, marginBottom: 12 },
  langOption: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    minHeight: 44,
    paddingVertical: 11,
    paddingHorizontal: 12,
    borderRadius: 10,
    borderWidth: 1,
    marginBottom: 8,
  },
  langOptTitle: { fontSize: 14.5, lineHeight: 20, fontFamily: FONTS.bodySemi },
});
