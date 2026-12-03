import React, { useState, useEffect, useCallback, useRef } from 'react';
import {
  Alert,
  FlatList,
  Image,
  Keyboard,
  Modal,
  Pressable,
  RefreshControl,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import * as ImagePicker from 'expo-image-picker';
import { KeyboardProvider, KeyboardAwareScrollView } from 'react-native-keyboard-controller';
import {
  UserPlus,
  Search,
  Trash2,
  Power,
  Save,
  Clock,
  ShieldAlert,
  Camera,
  Upload,
} from 'lucide-react-native';
import { COLORS, FONTS, useThemeColors } from '../../theme/colors';
import { superAdminAPI, authAPI } from '../../services/api';
import { useAuth } from '../../context/AuthContext';
import {
  Badge,
  Card,
  EmptyState,
  FormScrollView,
  InputField,
  LoadingSpinner,
  PrimaryButton,
} from '../../components/ui';

const DAYS = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
const ADMIN_TALUKAS = ['All Talukas', 'North Goa', 'South Goa', 'Kushavati'];

function formatAuditIST(rawTs) {
  if (!rawTs) return '—';
  let str = String(rawTs).trim();
  if (/^\d{4}-\d{2}-\d{2}[T ]\d{2}:\d{2}/.test(str) && !/(Z|[+-]\d{2}:?\d{2})$/i.test(str)) {
    str = str.replace(' ', 'T') + 'Z';
  }
  const d = new Date(str);
  if (Number.isNaN(d.getTime())) return str;
  return d.toLocaleString('en-IN', {
    timeZone: 'Asia/Kolkata',
    day: '2-digit',
    month: 'short',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
    hour12: true,
  });
}

export function SuperAdminAdminsScreen() {
  const c = useThemeColors();
  const phoneRef = useRef(null);
  const pwRef = useRef(null);

  const [admins, setAdmins] = useState([]);
  const [searchQuery, setSearchQuery] = useState('');
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);

  const [showCreate, setShowCreate] = useState(false);
  const [name, setName] = useState('');
  const [phone, setPhone] = useState('');
  const [taluka, setTaluka] = useState('All Talukas');
  const [password, setPassword] = useState('');
  const [saving, setSaving] = useState(false);

  const loadAdmins = useCallback(async () => {
    try {
      const list = await superAdminAPI.getAdmins().catch(() => []);
      setAdmins(Array.isArray(list) ? list : []);
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, []);

  useEffect(() => {
    loadAdmins();
  }, [loadAdmins]);

  const handleCreate = async () => {
    Keyboard.dismiss();
    if (!name.trim()) {
      Alert.alert('Required', 'Please enter admin full name.');
      return;
    }
    const cleanPhone = phone.replace(/\D/g, '').slice(-10);
    if (cleanPhone.length !== 10) {
      Alert.alert('Invalid Phone', 'Please enter a valid 10-digit mobile number.');
      return;
    }
    if (!password.trim() || password.trim().length < 6) {
      Alert.alert('Weak Password', 'Initial password must be at least 6 characters.');
      return;
    }
    setSaving(true);
    try {
      await superAdminAPI.createAdmin({
        full_name: name.trim(),
        phone: cleanPhone,
        taluka,
        password: password.trim(),
      });
      setShowCreate(false);
      setName('');
      setPhone('');
      setPassword('');
      await loadAdmins();
      Alert.alert('Admin Created', `${name.trim()} provisioned successfully.`);
    } catch (err) {
      Alert.alert('Failed', err.message || 'Could not create admin account.');
    } finally {
      setSaving(false);
    }
  };

  const handleToggle = async (adm) => {
    const next = adm.status === 'active' ? 'suspended' : 'active';
    try {
      await superAdminAPI.updateAdminStatus(adm.id, next);
      await loadAdmins();
    } catch (err) {
      Alert.alert('Error', err.message || 'Could not update status.');
    }
  };

  const handleDelete = (adm) => {
    Alert.alert('Delete Admin', `Remove admin account for ${adm.full_name}?`, [
      { text: 'Cancel', style: 'cancel' },
      {
        text: 'Delete',
        style: 'destructive',
        onPress: async () => {
          try {
            await superAdminAPI.deleteAdmin(adm.id);
            await loadAdmins();
          } catch (err) {
            Alert.alert('Delete Failed', err.message || 'Could not delete admin.');
          }
        },
      },
    ]);
  };

  const filtered = admins.filter((a) => {
    if (!searchQuery.trim()) return true;
    const q = searchQuery.toLowerCase();
    return (
      (a.full_name || '').toLowerCase().includes(q) ||
      (a.phone || '').includes(q) ||
      (a.taluka || '').toLowerCase().includes(q)
    );
  });

  if (loading) return <LoadingSpinner label="Loading platform admins..." />;

  return (
    <View style={[styles.page, { backgroundColor: c.cream }]}>
      <View style={[styles.topRowBar, { borderBottomColor: c.line }]}>
        <Text style={[styles.heading, { color: c.ink }]}>Admin Management</Text>
        <PrimaryButton title="Create Admin" variant="gold" size="sm" icon={UserPlus} onPress={() => setShowCreate(true)} />
      </View>

      <View style={[styles.searchWrap, { backgroundColor: c.paper, borderColor: c.line }]}>
        <Search size={16} color={c.inkSoft} />
        <TextInput
          style={[styles.searchInput, { color: c.ink }]}
          placeholder="Search admins by name, phone, or Taluka..."
          placeholderTextColor={c.inkMuted}
          value={searchQuery}
          onChangeText={setSearchQuery}
          autoCapitalize="none"
          autoCorrect={false}
          returnKeyType="search"
          onSubmitEditing={() => Keyboard.dismiss()}
        />
      </View>

      <FlatList
        data={filtered}
        keyExtractor={(item) => String(item.id)}
        contentContainerStyle={styles.listPad}
        keyboardShouldPersistTaps="handled"
        keyboardDismissMode="on-drag"
        refreshControl={
          <RefreshControl
            refreshing={refreshing}
            onRefresh={() => {
              setRefreshing(true);
              loadAdmins();
            }}
          />
        }
        ListEmptyComponent={
          <EmptyState icon={ShieldAlert} title="No admins found" message="Create an admin account above." />
        }
        renderItem={({ item: adm }) => (
          <Card style={styles.cardGap}>
            <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 6 }}>
              <View style={{ flex: 1 }}>
                <Text style={[styles.itemName, { color: c.ink }]}>{adm.full_name}</Text>
                <Text style={[styles.itemMeta, { color: c.inkSoft }]}>
                  {adm.phone} · {adm.taluka || 'All Talukas'}
                </Text>
              </View>
              <Badge status={adm.status || 'active'} />
            </View>
            <View style={{ flexDirection: 'row', gap: 8, marginTop: 6 }}>
              <PrimaryButton
                title={adm.status === 'active' ? 'Suspend' : 'Activate'}
                variant={adm.status === 'active' ? 'navy' : 'primary'}
                size="sm"
                icon={Power}
                onPress={() => handleToggle(adm)}
                style={{ flex: 1 }}
              />
              <PrimaryButton
                title="Remove"
                variant="danger"
                size="sm"
                icon={Trash2}
                onPress={() => handleDelete(adm)}
                style={{ flex: 1 }}
              />
            </View>
          </Card>
        )}
      />

      <Modal visible={showCreate} transparent animationType="slide" onRequestClose={() => setShowCreate(false)}>
        <KeyboardProvider>
          <View style={styles.modalBackdrop}>
            <View style={[styles.modalBox, { backgroundColor: c.paper }]}>
              <Text style={[styles.modalTitle, { color: c.ink }]}>Provision New Admin</Text>
              <KeyboardAwareScrollView
                style={{ maxHeight: 460 }}
                bottomOffset={40}
                keyboardShouldPersistTaps="handled"
                keyboardDismissMode="on-drag"
              >
                <InputField
                  label="Full Name"
                  value={name}
                  onChangeText={setName}
                  placeholder="Suresh Naik"
                  autoCapitalize="words"
                  returnKeyType="next"
                  blurOnSubmit={false}
                  onSubmitEditing={() => phoneRef.current?.focus()}
                  required
                />
                <InputField
                  ref={phoneRef}
                  label="10-Digit Mobile Number"
                  value={phone}
                  onChangeText={(txt) => setPhone(txt.replace(/\D/g, '').slice(0, 10))}
                  keyboardType="phone-pad"
                  maxLength={10}
                  autoCapitalize="none"
                  autoCorrect={false}
                  returnKeyType="next"
                  blurOnSubmit={false}
                  onSubmitEditing={() => pwRef.current?.focus()}
                  required
                />
                <Text style={[styles.fieldLbl, { color: c.ink }]}>Regional Jurisdiction</Text>
                <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginBottom: 12 }}>
                  {ADMIN_TALUKAS.map((tOpt) => (
                    <Pressable
                      key={tOpt}
                      style={[
                        styles.dayChip,
                        { borderColor: taluka === tOpt ? c.teal : c.line, backgroundColor: taluka === tOpt ? c.teal : c.cream },
                      ]}
                      onPress={() => setTaluka(tOpt)}
                    >
                      <Text style={[styles.dayChipText, { color: taluka === tOpt ? '#FFF' : c.inkSoft }]}>
                        {tOpt}
                      </Text>
                    </Pressable>
                  ))}
                </View>
                <InputField
                  ref={pwRef}
                  label="Initial Password (min 6 chars)"
                  value={password}
                  onChangeText={setPassword}
                  secureTextEntry
                  autoCapitalize="none"
                  autoCorrect={false}
                  returnKeyType="done"
                  onSubmitEditing={handleCreate}
                  required
                />
                <View style={{ flexDirection: 'row', gap: 10, marginTop: 10, marginBottom: 6 }}>
                  <PrimaryButton title="Cancel" variant="ghost" onPress={() => setShowCreate(false)} style={{ flex: 1 }} />
                  <PrimaryButton title="Create Admin" variant="primary" loading={saving} onPress={handleCreate} style={{ flex: 1.4 }} />
                </View>
              </KeyboardAwareScrollView>
            </View>
          </View>
        </KeyboardProvider>
      </Modal>
    </View>
  );
}

export function SuperAdminSchedulingScreen() {
  const c = useThemeColors();
  const [northDays, setNorthDays] = useState(['Monday', 'Tuesday', 'Wednesday']);
  const [southDays, setSouthDays] = useState(['Thursday', 'Friday']);
  const [kushavatiDays, setKushavatiDays] = useState(['Saturday']);
  const [maxDaily, setMaxDaily] = useState('15');
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);

  const loadConfig = useCallback(async () => {
    try {
      const cfg = await superAdminAPI.getSchedulingConfig().catch(() => null);
      if (cfg) {
        if (cfg.northDays) setNorthDays(cfg.northDays);
        if (cfg.southDays) setSouthDays(cfg.southDays);
        if (cfg.kushavatiDays) setKushavatiDays(cfg.kushavatiDays);
        if (cfg.maxDailyBookings) setMaxDaily(String(cfg.maxDailyBookings));
      }
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadConfig();
  }, [loadConfig]);

  const toggleDay = (arr, setter, day) => {
    if (arr.includes(day)) {
      if (arr.length === 1) return;
      setter(arr.filter((d) => d !== day));
    } else {
      setter([...arr, day].sort((a, b) => DAYS.indexOf(a) - DAYS.indexOf(b)));
    }
  };

  const handleSave = async () => {
    Keyboard.dismiss();
    setSaving(true);
    try {
      await superAdminAPI.updateSchedulingConfig({
        northDays,
        southDays,
        kushavatiDays,
        maxDailyBookings: Number(maxDaily) || 15,
      });
      Alert.alert('Saved', 'Regional schedule configuration saved and applied to customer booking engine!');
    } catch (err) {
      Alert.alert('Save Failed', err.message || 'Could not update schedule.');
    } finally {
      setSaving(false);
    }
  };

  if (loading) return <LoadingSpinner label="Loading Goa regional scheduling..." />;

  const regions = [
    { label: 'North Goa Crew Days', days: northDays, setter: setNorthDays },
    { label: 'South Goa Crew Days', days: southDays, setter: setSouthDays },
    { label: 'Kushavati Crew Days', days: kushavatiDays, setter: setKushavatiDays },
  ];

  return (
    <FormScrollView
      style={[styles.page, { backgroundColor: c.cream }]}
      contentContainerStyle={styles.scrollPad}
      bottomOffset={56}
    >
      {regions.map((reg) => (
        <Card key={reg.label} style={styles.cardGap}>
          <Text style={[styles.itemName, { color: c.ink }]}>{reg.label}</Text>
          <Text style={[styles.itemMeta, { color: c.inkSoft }]}>
            Select active operating days (at least 1 required).
          </Text>
          <View style={styles.dayWrap}>
            {DAYS.map((d) => {
              const active = reg.days.includes(d);
              return (
                <Pressable
                  key={d}
                  style={[
                    styles.dayChip,
                    { borderColor: active ? c.teal : c.line, backgroundColor: active ? c.teal : c.cream },
                  ]}
                  onPress={() => toggleDay(reg.days, reg.setter, d)}
                >
                  <Text style={[styles.dayChipText, { color: active ? '#FFF' : c.inkSoft }]}>
                    {d.slice(0, 3)}
                  </Text>
                </Pressable>
              );
            })}
          </View>
        </Card>
      ))}

      <Card style={styles.cardGap}>
        <InputField
          label="Daily Crew Slot Capacity (per day)"
          value={maxDaily}
          onChangeText={(txt) => setMaxDaily(txt.replace(/\D/g, ''))}
          keyboardType="number-pad"
          maxLength={3}
          returnKeyType="done"
          onSubmitEditing={handleSave}
        />
        <PrimaryButton title="Save Regional Schedule" variant="primary" icon={Save} loading={saving} onPress={handleSave} />
      </Card>
    </FormScrollView>
  );
}

export function SuperAdminAuditScreen() {
  const c = useThemeColors();
  const [logs, setLogs] = useState([]);
  const [searchQuery, setSearchQuery] = useState('');
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);

  const loadLogs = useCallback(async () => {
    try {
      const data = await superAdminAPI.getAuditLogs().catch(() => []);
      setLogs(Array.isArray(data) ? data : []);
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, []);

  useEffect(() => {
    loadLogs();
  }, [loadLogs]);

  const filtered = logs.filter((log) => {
    const actor = (log.actor || '').toLowerCase();
    const action = (log.action || '').toLowerCase();
    if (actor.includes('(customer)') || actor.includes('(professional)')) return false;
    if (action.includes('placed customer booking') || action.includes('registered new account')) return false;
    if (!searchQuery.trim()) return true;
    const q = searchQuery.toLowerCase();
    return (
      actor.includes(q) ||
      action.includes(q) ||
      (log.target || '').toLowerCase().includes(q) ||
      (log.details || '').toLowerCase().includes(q)
    );
  });

  if (loading) return <LoadingSpinner label="Loading platform audit trail..." />;

  return (
    <View style={[styles.page, { backgroundColor: c.cream }]}>
      <View style={[styles.searchWrap, { backgroundColor: c.paper, borderColor: c.line }]}>
        <Search size={16} color={c.inkSoft} />
        <TextInput
          style={[styles.searchInput, { color: c.ink }]}
          placeholder="Filter audit logs by actor, action, or target..."
          placeholderTextColor={c.inkMuted}
          value={searchQuery}
          onChangeText={setSearchQuery}
          autoCapitalize="none"
          autoCorrect={false}
          returnKeyType="search"
          onSubmitEditing={() => Keyboard.dismiss()}
        />
      </View>

      <FlatList
        data={filtered}
        keyExtractor={(item, idx) => String(item.id || idx)}
        contentContainerStyle={styles.listPad}
        keyboardShouldPersistTaps="handled"
        keyboardDismissMode="on-drag"
        refreshControl={
          <RefreshControl
            refreshing={refreshing}
            onRefresh={() => {
              setRefreshing(true);
              loadLogs();
            }}
          />
        }
        ListEmptyComponent={
          <EmptyState icon={Clock} title="No governance audit entries" message="Admin actions will appear here in IST." />
        }
        renderItem={({ item: log }) => (
          <Card style={styles.cardGap}>
            <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 4, gap: 8 }}>
              <Text style={[styles.auditAction, { color: c.ink, flex: 1 }]}>{log.action}</Text>
              <Text style={[styles.auditTs, { color: c.inkSoft }]}>{formatAuditIST(log.timestamp)}</Text>
            </View>
            <Text style={[styles.auditActor, { color: c.teal }]}>
              By: {String(log.actor || 'System').replace(/Chief Platform Administrator/gi, 'Chief Platform Admin')}
            </Text>
            {!!log.target && <Text style={[styles.auditTarget, { color: c.ink }]}>Target: {log.target}</Text>}
            {!!log.details && <Text style={[styles.auditDetails, { color: c.inkSoft }]}>{log.details}</Text>}
          </Card>
        )}
      />
    </View>
  );
}

export function AccountProfileScreen() {
  const c = useThemeColors();
  const { user, role, refreshUser } = useAuth();

  const newPwRef = useRef(null);
  const confirmPwRef = useRef(null);

  const [fullName, setFullName] = useState(
    user?.full_name === 'Chief Platform Administrator' ? 'Chief Platform Admin' : user?.full_name || ''
  );
  const [avatarUrl, setAvatarUrl] = useState(user?.avatar_url || '');
  const [currentPw, setCurrentPw] = useState('');
  const [newPw, setNewPw] = useState('');
  const [confirmPw, setConfirmPw] = useState('');
  const [savingProfile, setSavingProfile] = useState(false);
  const [savingPw, setSavingPw] = useState(false);

  const handlePickPhoto = async () => {
    const res = await ImagePicker.launchImageLibraryAsync({
      mediaTypes: ['images'],
      allowsEditing: true,
      aspect: [1, 1],
      quality: 0.5,
      base64: true,
    });
    if (!res.canceled && res.assets?.[0]) {
      const a = res.assets[0];
      setAvatarUrl(a.base64 ? `data:image/jpeg;base64,${a.base64}` : a.uri);
    }
  };

  const handleSaveName = async () => {
    Keyboard.dismiss();
    if (!fullName.trim()) return;
    setSavingProfile(true);
    try {
      await authAPI.updateProfile({
        full_name: fullName.trim(),
        avatar_url: avatarUrl || null,
      });
      await refreshUser();
      Alert.alert('Updated', 'Account details updated successfully.');
    } catch (err) {
      Alert.alert('Error', err.message || 'Could not update profile.');
    } finally {
      setSavingProfile(false);
    }
  };

  const handleChangePw = async () => {
    Keyboard.dismiss();
    if (!currentPw || newPw.length < 6 || newPw !== confirmPw) {
      Alert.alert('Invalid Password', 'Enter your current password and matching new passwords (6+ chars).');
      return;
    }
    setSavingPw(true);
    try {
      await authAPI.changePassword(currentPw, newPw);
      setCurrentPw('');
      setNewPw('');
      setConfirmPw('');
      await refreshUser();
      Alert.alert('Password Changed', 'Your governance password has been updated.');
    } catch (err) {
      Alert.alert('Error', err.message || 'Could not change password.');
    } finally {
      setSavingPw(false);
    }
  };

  const initials = (fullName || 'A')
    .split(' ')
    .filter(Boolean)
    .map((n) => n[0])
    .join('')
    .slice(0, 2)
    .toUpperCase();

  return (
    <FormScrollView
      style={[styles.page, { backgroundColor: c.cream }]}
      contentContainerStyle={styles.scrollPad}
      bottomOffset={56}
    >
      {user?.must_reset_password && (
        <View style={styles.warnBox}>
          <Text style={styles.warnTxt}>
            Mandatory Security Reset: Please update your default password below.
          </Text>
        </View>
      )}

      <Card style={styles.cardGap}>
        <Text style={[styles.heading, { color: c.ink, marginBottom: 12 }]}>
          {role === 'super_admin' ? 'Super Administrator Profile' : 'Administrator Profile'}
        </Text>

        <View style={[styles.avatarBanner, { backgroundColor: c.cream, borderColor: c.line }]}>
          <View style={{ position: 'relative' }}>
            {avatarUrl ? (
              <Image source={{ uri: avatarUrl }} style={[styles.avatarImg, { borderColor: c.teal }]} />
            ) : (
              <View style={styles.avatarFallback}>
                <Text style={styles.avatarInitials}>{initials}</Text>
              </View>
            )}
            <Pressable hitSlop={10} onPress={handlePickPhoto} style={[styles.cameraBadge, { backgroundColor: c.teal }]}>
              <Camera size={13} color="#FFFFFF" />
            </Pressable>
          </View>
          <View style={{ flex: 1 }}>
            <Text style={[styles.itemName, { color: c.ink }]}>Profile Photo</Text>
            <View style={{ flexDirection: 'row', gap: 8, marginTop: 6, flexWrap: 'wrap' }}>
              <PrimaryButton title={avatarUrl ? 'Change' : 'Upload'} variant="primary" size="sm" icon={Upload} onPress={handlePickPhoto} />
              {!!avatarUrl && <PrimaryButton title="Remove" variant="danger" size="sm" icon={Trash2} onPress={() => setAvatarUrl('')} />}
            </View>
          </View>
        </View>

        <InputField
          label="Display Name"
          value={fullName}
          onChangeText={setFullName}
          autoCapitalize="words"
          returnKeyType="done"
          onSubmitEditing={handleSaveName}
          required
        />
        <InputField label="Mobile / Username" value={user?.phone || user?.username || ''} editable={false} />
        <PrimaryButton title="Update Account Profile" variant="primary" icon={Save} loading={savingProfile} onPress={handleSaveName} />
      </Card>

      <Card style={styles.cardGap}>
        <Text style={[styles.heading, { color: c.ink, marginBottom: 12 }]}>Security & Password</Text>
        <InputField
          label="Current Password"
          value={currentPw}
          onChangeText={setCurrentPw}
          secureTextEntry
          autoCapitalize="none"
          autoCorrect={false}
          returnKeyType="next"
          blurOnSubmit={false}
          onSubmitEditing={() => newPwRef.current?.focus()}
          required
        />
        <InputField
          ref={newPwRef}
          label="New Password"
          value={newPw}
          onChangeText={setNewPw}
          secureTextEntry
          autoCapitalize="none"
          autoCorrect={false}
          returnKeyType="next"
          blurOnSubmit={false}
          onSubmitEditing={() => confirmPwRef.current?.focus()}
          required
        />
        <InputField
          ref={confirmPwRef}
          label="Confirm New Password"
          value={confirmPw}
          onChangeText={setConfirmPw}
          secureTextEntry
          autoCapitalize="none"
          autoCorrect={false}
          returnKeyType="done"
          onSubmitEditing={handleChangePw}
          required
        />
        <PrimaryButton title="Change Password" variant="navy" loading={savingPw} onPress={handleChangePw} />
      </Card>
    </FormScrollView>
  );
}

const styles = StyleSheet.create({
  page: { flex: 1 },
  scrollPad: { padding: 18, paddingBottom: 80 },
  listPad: { padding: 18, paddingBottom: 80 },
  topRowBar: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingHorizontal: 18,
    paddingVertical: 12,
    borderBottomWidth: 1,
  },
  heading: { fontSize: 16.5, lineHeight: 22, fontFamily: FONTS.display },
  searchWrap: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    marginHorizontal: 18,
    marginTop: 12,
    marginBottom: 4,
    paddingHorizontal: 12,
    paddingVertical: 4,
    minHeight: 44,
    borderRadius: 10,
    borderWidth: 1,
  },
  searchInput: { flex: 1, fontSize: 13.5, lineHeight: 19, fontFamily: FONTS.body },
  cardGap: { marginBottom: 12 },
  itemName: { fontSize: 15, lineHeight: 21, fontFamily: FONTS.display },
  itemMeta: { fontSize: 12.5, lineHeight: 18, fontFamily: FONTS.body, marginTop: 2 },
  fieldLbl: { fontSize: 13, lineHeight: 18, fontFamily: FONTS.bodyBold, marginBottom: 6 },
  dayWrap: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginTop: 10 },
  dayChip: { minHeight: 40, paddingHorizontal: 12, paddingVertical: 8, borderRadius: 8, borderWidth: 1, justifyContent: 'center' },
  dayChipText: { fontSize: 12.5, lineHeight: 17, fontFamily: FONTS.bodyBold },
  auditAction: { fontSize: 14, lineHeight: 19, fontFamily: FONTS.display },
  auditTs: { fontSize: 11, lineHeight: 15, fontFamily: FONTS.mono },
  auditActor: { fontSize: 12, lineHeight: 17, fontFamily: FONTS.bodyBold, marginTop: 2 },
  auditTarget: { fontSize: 12, lineHeight: 17, fontFamily: FONTS.body, marginTop: 2 },
  auditDetails: { fontSize: 12, lineHeight: 17, fontFamily: FONTS.body, marginTop: 4 },
  warnBox: {
    backgroundColor: '#FEF3C7',
    borderColor: '#FDE68A',
    borderWidth: 1,
    borderRadius: 10,
    padding: 12,
    marginBottom: 12,
  },
  warnTxt: { fontSize: 12.5, lineHeight: 18, fontFamily: FONTS.bodyBold, color: '#92400E' },
  avatarBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 14,
    padding: 14,
    borderRadius: 12,
    borderWidth: 1,
    marginBottom: 16,
  },
  avatarImg: { width: 64, height: 64, borderRadius: 32, borderWidth: 2 },
  avatarFallback: { width: 64, height: 64, borderRadius: 32, backgroundColor: COLORS.gold, alignItems: 'center', justifyContent: 'center' },
  avatarInitials: { fontSize: 20, fontFamily: FONTS.display, color: COLORS.navyDeep },
  cameraBadge: { position: 'absolute', bottom: 0, right: 0, width: 26, height: 26, borderRadius: 13, borderWidth: 2, borderColor: '#FFF', alignItems: 'center', justifyContent: 'center' },
  modalBackdrop: { flex: 1, backgroundColor: 'rgba(8,26,40,0.6)', justifyContent: 'flex-end' },
  modalBox: { borderTopLeftRadius: 20, borderTopRightRadius: 20, padding: 20, paddingBottom: 24, maxHeight: '90%' },
  modalTitle: { fontSize: 17, lineHeight: 23, fontFamily: FONTS.display, marginBottom: 12 },
});
