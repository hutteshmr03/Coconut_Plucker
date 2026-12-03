import React, { useState, useRef } from 'react';
import {
  Image,
  Keyboard,
  Modal,
  Pressable,
  StyleSheet,
  Text,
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
} from 'lucide-react-native';
import { useAuth } from '../context/AuthContext';
import { LANGUAGES, useLanguage } from '../context/LanguageContext';
import { authAPI } from '../services/api';
import { COLORS, FONTS, useThemeColors } from '../theme/colors';
import {
  FormScrollView,
  InputField,
  PrimaryButton,
  TalukaChipPicker,
} from '../components/ui';

export function AuthScreen() {
  const c = useThemeColors();
  const { setSession } = useAuth();
  const { language, setLanguage, t } = useLanguage();

  const signupPhoneRef = useRef(null);
  const signupAddressRef = useRef(null);

  const [mode, setMode] = useState('login'); // 'login' | 'signup'
  const [loginStep, setLoginStep] = useState('phone'); // 'phone' | 'password'
  const [loginPhone, setLoginPhone] = useState('');
  const [adminPassword, setAdminPassword] = useState('');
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
    Keyboard.dismiss();
    setMode(nextMode);
    setLoginStep('phone');
    setError('');
    setAdminPassword('');
    setPendingUser(null);
  };

  const handleLoginPhoneSubmit = async () => {
    Keyboard.dismiss();
    const digitsOnly = loginPhone.replace(/\D/g, '');
    const pClean = digitsOnly.length >= 10 ? digitsOnly.slice(-10) : digitsOnly;

    if (pClean.length !== 10) {
      setError('Please enter a valid 10-digit mobile phone number');
      return;
    }

    setError('');
    setLoading(true);
    try {
      const res = await authAPI.login({
        identifier: pClean,
        phone: pClean,
        username: pClean,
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
          phone: pClean,
          username: pClean,
          role: pClean === '9999900000' ? 'super_admin' : 'admin',
          full_name: pClean === '9999900000' ? 'Chief Platform Admin' : 'Administrator',
        });
        setAdminPassword('');
        setLoginStep('password');
      } else {
        setError(
          err?.message ||
            `Mobile number +91 ${pClean} is not registered yet. Please tap "${t('tab_signup')}" above to create an account.`
        );
      }
    } finally {
      setLoading(false);
    }
  };

  const handleAdminPasswordSubmit = async () => {
    Keyboard.dismiss();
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
      const ident = pendingUser.phone || pendingUser.username;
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
    Keyboard.dismiss();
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
      {/* Top Right Dark Language Switcher */}
      <View style={styles.topLangBar}>
        <Pressable
          onPress={() => {
            Keyboard.dismiss();
            setLangModalOpen(true);
          }}
          style={styles.darkLangPill}
        >
          <Globe size={14} color="#F5B041" />
          <Text style={styles.darkLangText}>{activeLang.nativeName}</Text>
          <ChevronDown size={14} color="#FFFFFF" />
        </Pressable>
      </View>

      <FormScrollView
        contentContainerStyle={styles.scroll}
        bottomOffset={64}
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
                onChangeText={(txt) => setLoginPhone(txt.replace(/\D/g, '').slice(0, 10))}
                keyboardType="phone-pad"
                maxLength={10}
                autoCapitalize="none"
                autoCorrect={false}
                returnKeyType="done"
                onSubmitEditing={handleLoginPhoneSubmit}
                required
              />

              <View style={{ marginTop: 8 }}>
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
                Enter password for{' '}
                <Text style={{ fontFamily: FONTS.bodyBold, color: c.ink }}>
                  {loginPhone}
                </Text>
              </Text>

              {pendingUser && (
                <View
                  style={[
                    styles.adminIdentityBox,
                    { backgroundColor: c.cream, borderColor: c.line },
                  ]}
                >
                  <Text style={[styles.identityLine, { color: c.ink }]}>
                    Welcome,{' '}
                    <Text style={{ fontFamily: FONTS.bodyBold }}>
                      {pendingUser.full_name}
                    </Text>
                  </Text>
                  <Text style={[styles.identityRole, { color: c.inkSoft }]}>
                    Role:{' '}
                    {pendingUser.role === 'super_admin'
                      ? 'Super Administrator'
                      : 'Administrator'}
                  </Text>
                </View>
              )}

              <InputField
                label={t('auth_admin_pass_label', 'Password')}
                placeholder={t('auth_admin_pass_placeholder', 'Enter administrator password')}
                value={adminPassword}
                onChangeText={setAdminPassword}
                secureTextEntry
                autoCapitalize="none"
                autoCorrect={false}
                returnKeyType="done"
                onSubmitEditing={handleAdminPasswordSubmit}
                required
              />

              <View style={styles.authBtnRow}>
                <PrimaryButton
                  title={t('auth_btn_back')}
                  variant="ghost"
                  size="lg"
                  icon={ArrowLeft}
                  iconPosition="left"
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
                autoCapitalize="words"
                returnKeyType="next"
                blurOnSubmit={false}
                onSubmitEditing={() => signupPhoneRef.current?.focus()}
                required
              />

              <InputField
                ref={signupPhoneRef}
                label={t('signup_phone')}
                placeholder={t('signup_phone_placeholder')}
                value={signupPhone}
                onChangeText={(val) => setSignupPhone(val.replace(/\D/g, '').slice(0, 10))}
                keyboardType="phone-pad"
                maxLength={10}
                autoCapitalize="none"
                autoCorrect={false}
                returnKeyType="next"
                blurOnSubmit={false}
                onSubmitEditing={() => signupAddressRef.current?.focus()}
                required
              />

              <TalukaChipPicker
                label={`${t('signup_taluka')} *`}
                value={taluka}
                onChange={setTaluka}
              />

              <InputField
                ref={signupAddressRef}
                label={t('signup_address')}
                placeholder={t('signup_address_placeholder')}
                value={address}
                onChangeText={setAddress}
                autoCapitalize="words"
                returnKeyType="done"
                onSubmitEditing={handleSignupSubmit}
                required
              />

              <View style={{ marginTop: 8 }}>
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
      </FormScrollView>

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
    paddingTop: 8,
  },
  darkLangPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    minHeight: 40,
    backgroundColor: 'rgba(255, 255, 255, 0.12)',
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.22)',
    borderRadius: 20,
    paddingHorizontal: 14,
    paddingVertical: 6,
  },
  darkLangText: {
    color: '#FFFFFF',
    fontSize: 12.5,
    lineHeight: 17,
    fontFamily: FONTS.bodySemi,
  },
  scroll: {
    flexGrow: 1,
    justifyContent: 'center',
    paddingHorizontal: 16,
    paddingTop: 12,
    paddingBottom: 32,
  },
  brandHeader: {
    alignItems: 'center',
    marginBottom: 18,
  },
  logo: {
    width: 64,
    height: 64,
    borderRadius: 16,
    marginBottom: 12,
  },
  brandTitle: {
    color: '#FFFFFF',
    fontSize: 26,
    lineHeight: 32,
    fontFamily: FONTS.display,
    letterSpacing: -0.2,
  },
  brandTagline: {
    color: '#8FB0C0',
    fontSize: 12,
    lineHeight: 17,
    fontFamily: FONTS.bodySemi,
    letterSpacing: 0.6,
    marginTop: 4,
    textAlign: 'center',
  },
  authCard: {
    borderRadius: 16,
    paddingHorizontal: 22,
    paddingVertical: 24,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 14 },
    shadowOpacity: 0.3,
    shadowRadius: 24,
    elevation: 8,
  },
  tabsRow: {
    flexDirection: 'row',
    borderBottomWidth: 2,
    marginBottom: 20,
    gap: 6,
  },
  tabBtn: {
    flex: 1,
    minHeight: 44,
    justifyContent: 'center',
    alignItems: 'center',
    borderBottomWidth: 3,
    borderBottomColor: 'transparent',
    marginBottom: -2,
  },
  tabText: {
    fontSize: 15,
    lineHeight: 20,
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
    lineHeight: 18,
    fontFamily: FONTS.bodySemi,
  },
  subInfo: {
    fontSize: 13,
    lineHeight: 18,
    fontFamily: FONTS.body,
    marginBottom: 12,
  },
  adminIdentityBox: {
    padding: 12,
    borderRadius: 8,
    borderWidth: 1,
    marginBottom: 14,
  },
  identityLine: {
    fontSize: 13.5,
    lineHeight: 19,
    fontFamily: FONTS.body,
  },
  identityRole: {
    fontSize: 12,
    lineHeight: 17,
    fontFamily: FONTS.bodySemi,
    marginTop: 2,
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
    lineHeight: 22,
    fontFamily: FONTS.display,
    marginBottom: 12,
  },
  langOpt: {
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
  langOptTxt: {
    fontSize: 14.5,
    lineHeight: 20,
    fontFamily: FONTS.bodySemi,
  },
});
