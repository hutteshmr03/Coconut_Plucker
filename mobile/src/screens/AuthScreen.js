import React, { useState } from 'react';
import {
  Image,
  KeyboardAvoidingView,
  Platform,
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
import { authAPI } from '../services/api';
import { COLORS } from '../theme/colors';
import { Card, InputField, PrimaryButton, TalukaChipPicker } from '../components/ui';

export function AuthScreen() {
  const { setSession } = useAuth();
  const { language, setLanguage, t } = useLanguage();
  const [mode, setMode] = useState('login');
  const [identifier, setIdentifier] = useState('');
  const [password, setPassword] = useState('');
  const [showPass, setShowPass] = useState(false);
  const [adminPendingRole, setAdminPendingRole] = useState(null); // null | 'admin' | 'super_admin'

  // Sign up fields
  const [fullName, setFullName] = useState('');
  const [phone, setPhone] = useState('');
  const [signupRole, setSignupRole] = useState('customer');
  const [taluka, setTaluka] = useState('North Goa');
  const [address, setAddress] = useState('');
  const [experienceYears, setExperienceYears] = useState('3');
  const [safetyCert, setSafetyCert] = useState('');

  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  const handleLogin = async () => {
    const clean = identifier.trim();
    if (!clean) {
      setError('Please enter your 10-digit mobile phone number.');
      return;
    }
    if (adminPendingRole && !password.trim()) {
      setError('Please enter your administrator password.');
      return;
    }

    setError('');
    setLoading(true);
    try {
      const payload = adminPendingRole
        ? { identifier: clean, username: clean, password: password.trim() }
        : { identifier: clean, username: clean };
      const res = await authAPI.login(payload);
      if (!res?.access_token || !res?.user) {
        throw new Error('Invalid login response from server.');
      }
      await setSession(res.access_token, res.user);
    } catch (err) {
      const msg = err?.message || 'Unable to log in.';
      if (msg.toLowerCase().includes('password is required')) {
        const lower = clean.toLowerCase();
        setAdminPendingRole(
          lower === 'superadmin' || lower === 'super_admin' || clean.endsWith('9999900000')
            ? 'super_admin'
            : 'admin'
        );
        setError('');
      } else {
        setError(msg);
      }
    } finally {
      setLoading(false);
    }
  };

  const handleSignup = async () => {
    const digits = phone.replace(/\D/g, '');
    if (!fullName.trim()) {
      setError('Please enter your full name.');
      return;
    }
    if (digits.length !== 10) {
      setError('Mobile phone number must be strictly 10 digits.');
      return;
    }
    if (signupRole === 'customer' && !address.trim()) {
      setError('Please enter your property address.');
      return;
    }

    setError('');
    setLoading(true);
    try {
      const res = await authAPI.register({
        full_name: fullName.trim(),
        phone: digits,
        role: signupRole,
        taluka,
        address: address.trim() || `${taluka}, Goa`,
        experience_years: signupRole === 'professional' ? Number(experienceYears) || 1 : undefined,
        safety_cert: signupRole === 'professional' ? safetyCert.trim() || undefined : undefined,
      });
      if (!res?.access_token || !res?.user) {
        throw new Error('Registration did not return a valid session.');
      }
      await setSession(res.access_token, res.user);
    } catch (err) {
      setError(err?.message || 'Registration failed.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <SafeAreaView style={styles.safe}>
      <KeyboardAvoidingView
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
        style={{ flex: 1 }}
      >
        <ScrollView contentContainerStyle={styles.scroll} keyboardShouldPersistTaps="handled">
          {/* Language Bar */}
          <View style={styles.langRow}>
            {LANGUAGES.map((l) => (
              <Pressable
                key={l.code}
                onPress={() => setLanguage(l.code)}
                style={[styles.langBtn, language === l.code && styles.langBtnActive]}
              >
                <Text style={[styles.langText, language === l.code && styles.langTextActive]}>
                  {l.nativeName}
                </Text>
              </Pressable>
            ))}
          </View>

          {/* Brand Header */}
          <View style={styles.hero}>
            <Image source={require('../../assets/icon.png')} style={styles.logo} />
            <Text style={styles.brand}>Paddeli</Text>
            <Text style={styles.tagline}>{t('brand_tagline', 'SKILLED HEIGHT WORK, ON DEMAND')}</Text>
          </View>

          <Card style={styles.card}>
            <View style={styles.tabRow}>
              <Pressable
                onPress={() => {
                  setMode('login');
                  setError('');
                }}
                style={[styles.tabBtn, mode === 'login' && styles.tabBtnActive]}
              >
                <Text style={[styles.tabText, mode === 'login' && styles.tabTextActive]}>
                  {t('tab_login', 'Log In')}
                </Text>
              </Pressable>
              <Pressable
                onPress={() => {
                  setMode('signup');
                  setError('');
                  setAdminPendingRole(null);
                }}
                style={[styles.tabBtn, mode === 'signup' && styles.tabBtnActive]}
              >
                <Text style={[styles.tabText, mode === 'signup' && styles.tabTextActive]}>
                  {t('tab_signup', 'Sign Up')}
                </Text>
              </Pressable>
            </View>

            {!!error && (
              <View style={styles.errorBox}>
                <Text style={styles.errorText}>{error}</Text>
              </View>
            )}

            {mode === 'login' ? (
              <View>
                {!adminPendingRole ? (
                  <>
                    <Text style={styles.descText}>
                      {t('auth_otp_login_desc')}
                    </Text>
                    <InputField
                      label={t('auth_mobile_label', 'Phone Number')}
                      value={identifier}
                      onChangeText={setIdentifier}
                      placeholder="10-digit phone, admin, or superadmin"
                      editable={!loading}
                    />
                    <PrimaryButton
                      title={t('auth_btn_send_otp', 'Log In')}
                      onPress={handleLogin}
                      loading={loading}
                    />
                  </>
                ) : (
                  <>
                    <Text style={styles.descText}>
                      Enter password for <Text style={{ fontWeight: '800', color: COLORS.ink }}>{identifier.trim()}</Text>
                    </Text>
                    <View style={styles.adminCard}>
                      <Text style={{ fontSize: 13.5, color: COLORS.ink }}>
                        Welcome,{' '}
                        <Text style={{ fontWeight: '800' }}>
                          {adminPendingRole === 'super_admin' ? 'Chief Platform Admin' : 'Administrator'}
                        </Text>
                      </Text>
                      <Text style={{ fontSize: 12, color: COLORS.inkSoft, marginTop: 2 }}>
                        Role: {adminPendingRole === 'super_admin' ? 'Super Administrator' : 'Platform Admin'}
                      </Text>
                    </View>

                    <View style={{ position: 'relative' }}>
                      <InputField
                        label={t('auth_admin_pass_label', 'Password *')}
                        value={password}
                        onChangeText={setPassword}
                        placeholder={t('auth_admin_pass_placeholder', 'Enter administrator password')}
                        secureTextEntry={!showPass}
                        editable={!loading}
                      />
                      <Pressable
                        onPress={() => setShowPass((v) => !v)}
                        style={styles.eyeBtn}
                      >
                        <Ionicons name={showPass ? 'eye-off-outline' : 'eye-outline'} size={20} color={COLORS.inkSoft} />
                      </Pressable>
                    </View>

                    <View style={{ flexDirection: 'row', gap: 10 }}>
                      <PrimaryButton
                        title={`← ${t('auth_btn_back', 'Back')}`}
                        variant="ghost"
                        onPress={() => {
                          setAdminPendingRole(null);
                          setPassword('');
                          setError('');
                        }}
                      />
                      <PrimaryButton
                        title={t('tab_login', 'Log In')}
                        onPress={handleLogin}
                        loading={loading}
                        style={{ flex: 1 }}
                      />
                    </View>
                  </>
                )}
              </View>
            ) : (
              <View>
                <InputField
                  label="Full Name *"
                  value={fullName}
                  onChangeText={setFullName}
                  placeholder="e.g. Rohidas Naik"
                />
                <InputField
                  label="Phone Number *"
                  value={phone}
                  onChangeText={(t) => setPhone(t.replace(/\D/g, '').slice(0, 10))}
                  placeholder="e.g. 9822300001"
                  keyboardType="phone-pad"
                  maxLength={10}
                />

                <Text style={styles.roleLabel}>I am registering as:</Text>
                <View style={styles.roleRow}>
                  {[
                    { id: 'customer', label: 'Customer (Tree Owner)' },
                    { id: 'professional', label: 'Professional Plucker' },
                  ].map((r) => {
                    const active = signupRole === r.id;
                    return (
                      <Pressable
                        key={r.id}
                        onPress={() => setSignupRole(r.id)}
                        style={[styles.roleChip, active && styles.roleChipActive]}
                      >
                        <Text style={[styles.roleChipText, active && styles.roleChipTextActive]}>
                          {r.label}
                        </Text>
                      </Pressable>
                    );
                  })}
                </View>

                <TalukaChipPicker label={t('signup_taluka', 'Taluka / District')} value={taluka} onChange={setTaluka} />

                {signupRole === 'customer' ? (
                  <InputField
                    label="Address *"
                    value={address}
                    onChangeText={setAddress}
                    placeholder="House No, Village/Town, Landmark, Goa"
                    multiline
                  />
                ) : (
                  <>
                    <InputField
                      label="Experience (Years)"
                      value={experienceYears}
                      onChangeText={(t) => setExperienceYears(t.replace(/\D/g, ''))}
                      keyboardType="number-pad"
                      placeholder="e.g. 5"
                    />
                    <InputField
                      label="Safety / Certification Details"
                      value={safetyCert}
                      onChangeText={setSafetyCert}
                      placeholder="e.g. CPCRI Climber / 5+ yrs"
                    />
                  </>
                )}

                <PrimaryButton title="Create Account" onPress={handleSignup} loading={loading} />
              </View>
            )}
          </Card>
        </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: COLORS.navy },
  scroll: { padding: 18, paddingBottom: 36, flexGrow: 1, justifyContent: 'center' },
  langRow: { flexDirection: 'row', justifyContent: 'flex-end', gap: 6, marginBottom: 12 },
  langBtn: {
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 999,
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.2)',
  },
  langBtnActive: { backgroundColor: COLORS.teal, borderColor: COLORS.teal },
  langText: { color: '#CBD5E1', fontSize: 11.5, fontWeight: '700' },
  langTextActive: { color: COLORS.white },
  hero: { alignItems: 'center', marginBottom: 18 },
  logo: { width: 64, height: 64, borderRadius: 14, marginBottom: 8 },
  brand: { color: COLORS.white, fontSize: 28, fontWeight: '800', letterSpacing: -0.4 },
  tagline: { color: '#94A3B8', fontSize: 11, fontWeight: '700', letterSpacing: 1.4, marginTop: 3 },
  card: { padding: 18, borderRadius: 16 },
  tabRow: {
    flexDirection: 'row',
    borderBottomWidth: 1.5,
    borderBottomColor: COLORS.line,
    marginBottom: 16,
  },
  tabBtn: { flex: 1, paddingBottom: 10, alignItems: 'center' },
  tabBtnActive: { borderBottomWidth: 2.5, borderBottomColor: COLORS.teal },
  tabText: { fontWeight: '700', color: COLORS.inkSoft, fontSize: 15 },
  tabTextActive: { color: COLORS.ink },
  descText: { fontSize: 13, color: COLORS.inkSoft, marginBottom: 14 },
  adminCard: {
    backgroundColor: COLORS.cream,
    borderRadius: 10,
    padding: 12,
    borderWidth: 1,
    borderColor: COLORS.line,
    marginBottom: 14,
  },
  eyeBtn: { position: 'absolute', right: 12, top: 34, padding: 4 },
  errorBox: {
    backgroundColor: COLORS.dangerSoft,
    padding: 11,
    borderRadius: 9,
    marginBottom: 12,
  },
  errorText: { color: COLORS.danger, fontSize: 13, fontWeight: '600' },
  roleLabel: {
    fontSize: 11.5,
    fontWeight: '700',
    color: COLORS.inkSoft,
    textTransform: 'uppercase',
    marginBottom: 6,
  },
  roleRow: { flexDirection: 'row', gap: 8, marginBottom: 12 },
  roleChip: {
    flex: 1,
    paddingVertical: 10,
    paddingHorizontal: 8,
    borderRadius: 8,
    borderWidth: 1.5,
    borderColor: COLORS.line,
    alignItems: 'center',
    backgroundColor: COLORS.cream,
  },
  roleChipActive: { borderColor: COLORS.teal, backgroundColor: COLORS.tealSoft },
  roleChipText: { fontWeight: '600', color: COLORS.inkSoft, fontSize: 12.5, textAlign: 'center' },
  roleChipTextActive: { color: COLORS.tealDark, fontWeight: '700' },
});
