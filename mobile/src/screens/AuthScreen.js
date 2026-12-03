import React, { useState } from 'react';
import {
  Image,
  KeyboardAvoidingView,
  Modal,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import {
  Smartphone,
  ArrowLeft,
  ArrowRight,
  LogIn,
  Globe,
  ChevronDown,
  Check,
  Eye,
  EyeOff,
} from 'lucide-react-native';
import { useAuth } from '../context/AuthContext';
import { LANGUAGES, useLanguage } from '../context/LanguageContext';
import { authAPI } from '../services/api';
import { COLORS, FONTS, useThemeColors } from '../theme/colors';
import { InputField, PrimaryButton, TalukaChipPicker } from '../components/ui';

export function AuthScreen() {
  const c = useThemeColors();
  const { setSession } = useAuth();
  const { language, setLanguage, t } = useLanguage();

  const [mode, setMode] = useState('login'); // 'login' | 'signup'
  const [loginStep, setLoginStep] = useState('phone'); // 'phone' | 'password'
  const [loginPhone, setLoginPhone] = useState('');
  const [adminPassword, setAdminPassword] = useState('');
  const [showPass, setShowPass] = useState(false);
  const [pendingUser, setPendingUser] = useState(null);

  // Sign up fields matching AuthPage.jsx
  const [fullName, setFullName] = useState('');
  const [signupPhone, setSignupPhone] = useState('');
  const [taluka, setTaluka] = useState('North Goa');
  const [address, setAddress] = useState('');

  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [langModalOpen, setLangModalOpen] = useState(false);

  const activeLang = LANGUAGES.find((l) => l.code === language) || LANGUAGES[0];

  const switchMode = (nextMode) => {
    setMode(nextMode);
    setLoginStep('phone');
    setError('');
    setAdminPassword('');
    setPendingUser(null);
  };

  const handleLoginPhoneSubmit = async () => {
    const raw = loginPhone.trim();
    const digitsOnly = raw.replace(/\D/g, '');
    const pClean = digitsOnly.length >= 10 ? digitsOnly.slice(-10) : digitsOnly;
    const uClean = raw.toLowerCase();

    if (!pClean && !uClean) {
      setError('Please enter your 10-digit mobile phone number');
      return;
    }

    setError('');
    setLoading(true);
    try {
      const res = await authAPI.login({
        identifier: raw,
        phone: pClean,
        username: raw,
      });
      if (res?.user && res?.access_token) {
        if (res.user.role === 'admin' || res.user.role === 'super_admin') {
          setPendingUser(res.user);
          setAdminPassword('');
          setLoginStep('password');
          return;
        }
        await setSession(res.access_token, res.user);
        return;
      }
      throw new Error('Authentication failed. Please try again.');
    } catch (err) {
      const msg = (err?.message || '').toLowerCase();
      if (msg.includes('password is required')) {
        setError('');
        setPendingUser({
          phone: pClean || raw,
          username: raw,
          role:
            uClean === 'superadmin' || uClean === 'super_admin' || pClean === '9999900000'
              ? 'super_admin'
              : 'admin',
          full_name: uClean === 'superadmin' ? 'Chief Platform Admin' : 'Administrator',
        });
        setAdminPassword('');
        setLoginStep('password');
      } else {
        setError(
          err?.message ||
            `Mobile number +91 ${pClean || raw} is not registered yet. Please tap "${t('tab_signup')}" above to create an account.`
        );
      }
    } finally {
      setLoading(false);
    }
  };

  const handleAdminPasswordSubmit = async () => {
    const passClean = adminPassword.trim();
    if (!pendingUser) {
      setError('Session expired. Please enter your mobile number again.');
      setLoginStep('phone');
      return;
    }
    if (!passClean) {
      setError('Please enter your password');
      return;
    }

    setError('');
    setLoading(true);
    try {
      const ident =
        pendingUser.role === 'super_admin'
          ? pendingUser.username || pendingUser.phone
          : pendingUser.phone || pendingUser.username;
      const res = await authAPI.login({
        identifier: ident,
        username: ident,
        phone: pendingUser.phone,
        password: passClean,
      });
      if (!res?.user || !res?.access_token) {
        throw new Error('Authentication failed. Please try again.');
      }
      await setSession(res.access_token, res.user);
    } catch (err) {
      setError(err?.message || 'Incorrect administrator password. Please try again.');
    } finally {
      setLoading(false);
    }
  };

  const handleSignupSubmit = async () => {
    const digitsOnly = signupPhone.replace(/\D/g, '');
    const pClean = digitsOnly.length >= 10 ? digitsOnly.slice(-10) : digitsOnly;

    if (!fullName.trim()) {
      setError('Please enter your full name');
      return;
    }
    if (!pClean || pClean.length !== 10) {
      setError('Please enter a valid 10-digit mobile phone number');
      return;
    }
    if (!taluka) {
      setError('Please select your Taluka');
      return;
    }
    if (!address.trim()) {
      setError('Please enter your property address');
      return;
    }

    setError('');
    setLoading(true);
    try {
      const res = await authAPI.register({
        full_name: fullName.trim(),
        phone: pClean,
        username: pClean,
        role: 'customer',
        taluka,
        address: address.trim(),
      });
      if (!res?.user || !res?.access_token) {
        throw new Error('Could not complete sign up. Please try again.');
      }
      await setSession(res.access_token, res.user);
    } catch (err) {
      setError(err?.message || 'Could not create account.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <SafeAreaView style={styles.root}>
      {/* Top Right Dark Language Switcher matching AuthPage.jsx line 239 */}
      <View style={styles.topLangBar}>
        <Pressable
          onPress={() => setLangModalOpen(true)}
          style={styles.darkLangPill}
        >
          <Globe size={14} color="#F5B041" />
          <Text style={styles.darkLangText}>{activeLang.nativeName}</Text>
          <ChevronDown size={14} color="#FFFFFF" />
        </Pressable>
      </View>

      <KeyboardAvoidingView
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
        style={{ flex: 1 }}
      >
        <ScrollView
          contentContainerStyle={styles.scroll}
          keyboardShouldPersistTaps="handled"
        >
          {/* Brand Header */}
          <View style={styles.brandHeader}>
            <Image
              source={require('../../assets/icon.png')}
              style={styles.logo}
            />
            <Text style={styles.brandTitle}>{t('brand_name')}</Text>
            <Text style={styles.brandTagline}>{t('brand_tagline')}</Text>
          </View>

          {/* White Auth Card */}
          <View style={[styles.authCard, { backgroundColor: c.paper }]}>
            {/* Log In vs Sign Up underline tabs */}
            <View style={[styles.tabsRow, { borderBottomColor: c.line }]}>
              <Pressable
                onPress={() => switchMode('login')}
                style={[
                  styles.tabBtn,
                  mode === 'login' && { borderBottomColor: c.teal },
                ]}
              >
                <Text
                  style={[
                    styles.tabText,
                    { color: mode === 'login' ? c.teal : c.inkSoft },
                  ]}
                >
                  {t('tab_login')}
                </Text>
              </Pressable>

              <Pressable
                onPress={() => switchMode('signup')}
                style={[
                  styles.tabBtn,
                  mode === 'signup' && { borderBottomColor: c.teal },
                ]}
              >
                <Text
                  style={[
                    styles.tabText,
                    { color: mode === 'signup' ? c.teal : c.inkSoft },
                  ]}
                >
                  {t('tab_signup')}
                </Text>
              </Pressable>
            </View>

            {!!error && (
              <View style={styles.errorBox}>
                <Text style={[styles.errorText, { color: c.danger }]}>{error}</Text>
              </View>
            )}

            {/* SECTION 1: LOG IN */}
            {mode === 'login' && loginStep === 'phone' && (
              <View>
                <InputField
                  label={t('auth_mobile_label')}
                  placeholder={t('auth_mobile_placeholder')}
                  value={loginPhone}
                  onChangeText={setLoginPhone}
                  keyboardType="default"
                  required
                />

                <View style={{ marginTop: 10 }}>
                  <PrimaryButton
                    title={t('auth_btn_send_otp')}
                    variant="primary"
                    size="lg"
                    icon={Smartphone}
                    loading={loading}
                    onPress={handleLoginPhoneSubmit}
                  />
                </View>
              </View>
            )}

            {/* Step 2B: Automatic Admin & Super Admin Password Login */}
            {mode === 'login' && loginStep === 'password' && (
              <View>
                <Text style={[styles.subInfo, { color: c.inkSoft }]}>
                  Enter password for <Text style={{ fontFamily: FONTS.bodyBold, color: c.ink }}>{loginPhone}</Text>
                </Text>

                {pendingUser && (
                  <View
                    style={[
                      styles.adminIdentityBox,
                      { backgroundColor: c.cream, borderColor: c.line },
                    ]}
                  >
                    <Text style={[styles.identityLine, { color: c.ink }]}>
                      Welcome, <Text style={{ fontFamily: FONTS.bodyBold }}>{pendingUser.full_name}</Text>
                    </Text>
                    <Text style={[styles.identityRole, { color: c.inkSoft }]}>
                      Role:{' '}
                      {pendingUser.role === 'super_admin'
                        ? 'Super Administrator'
                        : 'Administrator'}
                    </Text>
                  </View>
                )}

                <View style={{ marginBottom: 14 }}>
                  <Text style={[styles.passLabel, { color: c.ink }]}>
                    {t('auth_admin_pass_label', 'Password')} <Text style={{ color: c.danger }}>*</Text>
                  </Text>
                  <View
                    style={[
                      styles.passWrap,
                      { backgroundColor: c.paper, borderColor: c.line },
                    ]}
                  >
                    <TextInput
                      value={adminPassword}
                      onChangeText={setAdminPassword}
                      placeholder={t('auth_admin_pass_placeholder', 'Enter administrator password')}
                      placeholderTextColor={c.inkMuted}
                      secureTextEntry={!showPass}
                      style={[styles.passInput, { color: c.ink }]}
                    />
                    <Pressable onPress={() => setShowPass((p) => !p)} style={styles.eyeBtn}>
                      {showPass ? (
                        <EyeOff size={18} color={c.inkSoft} />
                      ) : (
                        <Eye size={18} color={c.inkSoft} />
                      )}
                    </Pressable>
                  </View>
                </View>

                <View style={styles.authBtnRow}>
                  <PrimaryButton
                    title={t('auth_btn_back')}
                    variant="ghost"
                    size="lg"
                    icon={ArrowLeft}
                    onPress={() => {
                      setLoginStep('phone');
                      setError('');
                      setAdminPassword('');
                    }}
                  />
                  <PrimaryButton
                    title={t('tab_login', 'Log In')}
                    variant="primary"
                    size="lg"
                    icon={LogIn}
                    loading={loading}
                    onPress={handleAdminPasswordSubmit}
                    style={{ flex: 1 }}
                  />
                </View>
              </View>
            )}

            {/* SECTION 2: SIGN UP */}
            {mode === 'signup' && (
              <View>
                <InputField
                  label={t('signup_full_name')}
                  placeholder={t('signup_full_name_placeholder')}
                  value={fullName}
                  onChangeText={setFullName}
                  required
                />

                <InputField
                  label={t('signup_phone')}
                  placeholder={t('signup_phone_placeholder')}
                  value={signupPhone}
                  onChangeText={(val) => setSignupPhone(val.replace(/\D/g, '').slice(0, 10))}
                  keyboardType="phone-pad"
                  required
                />

                <TalukaChipPicker
                  label={`${t('signup_taluka')} *`}
                  value={taluka}
                  onChange={setTaluka}
                />

                <InputField
                  label={t('signup_address')}
                  placeholder={t('signup_address_placeholder')}
                  value={address}
                  onChangeText={setAddress}
                  required
                />

                <View style={{ marginTop: 10 }}>
                  <PrimaryButton
                    title={t('signup_btn_continue')}
                    variant="gold"
                    size="lg"
                    icon={ArrowRight}
                    iconPosition="right"
                    loading={loading}
                    onPress={handleSignupSubmit}
                  />
                </View>
              </View>
            )}
          </View>
        </ScrollView>
      </KeyboardAvoidingView>

      {/* Dark Language Modal */}
      <Modal
        visible={langModalOpen}
        transparent
        animationType="fade"
        onRequestClose={() => setLangModalOpen(false)}
      >
        <Pressable style={styles.modalBackdrop} onPress={() => setLangModalOpen(false)}>
          <View style={[styles.langBox, { backgroundColor: c.paper, borderColor: c.line }]}>
            <Text style={[styles.langTitle, { color: c.ink }]}>{t('select_language')}</Text>
            {LANGUAGES.map((l) => {
              const selected = l.code === language;
              return (
                <Pressable
                  key={l.code}
                  onPress={() => {
                    setLanguage(l.code);
                    setLangModalOpen(false);
                  }}
                  style={[
                    styles.langOpt,
                    { borderColor: c.line },
                    selected && { backgroundColor: c.tealSoft, borderColor: c.teal },
                  ]}
                >
                  <Text style={[styles.langOptTxt, { color: c.ink }]}>
                    {l.flag}  {l.nativeName}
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
  root: {
    flex: 1,
    backgroundColor: COLORS.navy,
  },
  topLangBar: {
    alignItems: 'flex-end',
    paddingHorizontal: 18,
    paddingTop: 10,
  },
  darkLangPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    backgroundColor: 'rgba(255, 255, 255, 0.12)',
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.22)',
    borderRadius: 20,
    paddingHorizontal: 12,
    paddingVertical: 5,
  },
  darkLangText: {
    color: '#FFFFFF',
    fontSize: 12.5,
    fontFamily: FONTS.bodySemi,
  },
  scroll: {
    flexGrow: 1,
    justifyContent: 'center',
    paddingHorizontal: 16,
    paddingVertical: 24,
  },
  brandHeader: {
    alignItems: 'center',
    marginBottom: 24,
  },
  logo: {
    width: 68,
    height: 68,
    borderRadius: 16,
    marginBottom: 14,
  },
  brandTitle: {
    color: '#FFFFFF',
    fontSize: 26,
    fontFamily: FONTS.display,
    letterSpacing: -0.2,
  },
  brandTagline: {
    color: '#8FB0C0',
    fontSize: 12,
    fontFamily: FONTS.bodySemi,
    letterSpacing: 0.6,
    marginTop: 4,
    textAlign: 'center',
  },
  authCard: {
    borderRadius: 16,
    paddingHorizontal: 22,
    paddingVertical: 26,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 14 },
    shadowOpacity: 0.3,
    shadowRadius: 24,
    elevation: 8,
  },
  tabsRow: {
    flexDirection: 'row',
    borderBottomWidth: 2,
    marginBottom: 22,
    gap: 6,
  },
  tabBtn: {
    flex: 1,
    paddingVertical: 11,
    alignItems: 'center',
    borderBottomWidth: 3,
    borderBottomColor: 'transparent',
    marginBottom: -2,
  },
  tabText: {
    fontSize: 15,
    fontFamily: FONTS.bodyBold,
  },
  errorBox: {
    marginBottom: 14,
    paddingHorizontal: 14,
    paddingVertical: 10,
    borderRadius: 8,
    backgroundColor: 'rgba(179, 64, 44, 0.08)',
    borderWidth: 1,
    borderColor: 'rgba(179, 64, 44, 0.2)',
  },
  errorText: {
    fontSize: 13,
    fontFamily: FONTS.bodySemi,
  },
  subInfo: {
    fontSize: 13,
    fontFamily: FONTS.body,
    marginBottom: 14,
  },
  adminIdentityBox: {
    padding: 12,
    borderRadius: 8,
    borderWidth: 1,
    marginBottom: 14,
  },
  identityLine: {
    fontSize: 13.5,
    fontFamily: FONTS.body,
  },
  identityRole: {
    fontSize: 12,
    fontFamily: FONTS.bodySemi,
    marginTop: 2,
  },
  passLabel: {
    fontSize: 13,
    fontFamily: FONTS.bodySemi,
    marginBottom: 6,
  },
  passWrap: {
    flexDirection: 'row',
    alignItems: 'center',
    borderWidth: 1,
    borderRadius: 8,
    minHeight: 44,
    paddingHorizontal: 12,
    paddingVertical: 4,
  },
  passInput: {
    flex: 1,
    fontSize: 14.5,
    lineHeight: 20,
    fontFamily: FONTS.body,
  },
  eyeBtn: {
    padding: 6,
  },
  authBtnRow: {
    flexDirection: 'row',
    gap: 10,
    marginTop: 8,
  },
  modalBackdrop: {
    flex: 1,
    backgroundColor: 'rgba(8,26,40,0.6)',
    justifyContent: 'center',
    padding: 24,
  },
  langBox: {
    borderRadius: 16,
    padding: 18,
    borderWidth: 1,
  },
  langTitle: {
    fontSize: 16,
    fontFamily: FONTS.display,
    marginBottom: 12,
  },
  langOpt: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingVertical: 11,
    paddingHorizontal: 12,
    borderRadius: 10,
    borderWidth: 1,
    marginBottom: 8,
  },
  langOptTxt: {
    fontSize: 14.5,
    fontFamily: FONTS.bodySemi,
  },
});
