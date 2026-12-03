import React, { useState, useEffect, useCallback } from 'react';
import {
  View,
  Text,
  ScrollView,
  FlatList,
  StyleSheet,
  TouchableOpacity,
  TextInput,
  Modal,
  Alert,
  RefreshControl,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { COLORS } from '../../theme/colors';
import { superAdminAPI, authAPI } from '../../services/api';
import { useAuth } from '../../context/AuthContext';
import { Card, Badge, PrimaryButton, InputField, EmptyState, LoadingSpinner } from '../../components/ui';

const DAYS = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
const ADMIN_TALUKAS = ['All Talukas', 'North Goa', 'South Goa', 'Kushavati'];

// =========================================================================
// 1. SuperAdminAdminsScreen
// =========================================================================
export function SuperAdminAdminsScreen() {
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
    <View style={styles.page}>
      <View style={styles.topRowBar}>
        <Text style={styles.heading}>Admin Management</Text>
        <PrimaryButton title="+ Create Admin" variant="gold" size="sm" onPress={() => setShowCreate(true)} />
      </View>

      <View style={styles.searchWrap}>
        <Ionicons name="search" size={16} color={COLORS.inkSoft} />
        <TextInput
          style={styles.searchInput}
          placeholder="Search admins by name, phone, or Taluka..."
          placeholderTextColor={COLORS.inkMuted}
          value={searchQuery}
          onChangeText={setSearchQuery}
        />
      </View>

      <FlatList
        data={filtered}
        keyExtractor={(item) => String(item.id)}
        contentContainerStyle={styles.listPad}
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={() => { setRefreshing(true); loadAdmins(); }} />}
        ListEmptyComponent={<EmptyState icon="shield-outline" title="No admins found" subtitle="Create an admin account above." />}
        renderItem={({ item: adm }) => (
          <Card style={styles.cardGap}>
            <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 6 }}>
              <View style={{ flex: 1 }}>
                <Text style={styles.itemName}>{adm.full_name}</Text>
                <Text style={styles.itemMeta}>
                  {adm.phone} · {adm.taluka || 'All Talukas'}
                </Text>
              </View>
              <Badge status={adm.status || 'active'} />
            </View>
            <View style={{ flexDirection: 'row', gap: 8, marginTop: 6 }}>
              <PrimaryButton
                title={adm.status === 'active' ? 'Suspend' : 'Activate'}
                variant={adm.status === 'active' ? 'navy' : 'teal'}
                size="sm"
                onPress={() => handleToggle(adm)}
                style={{ flex: 1 }}
              />
              <PrimaryButton
                title="Remove"
                variant="danger"
                size="sm"
                onPress={() => handleDelete(adm)}
                style={{ flex: 1 }}
              />
            </View>
          </Card>
        )}
      />

      <Modal visible={showCreate} transparent animationType="slide" onRequestClose={() => setShowCreate(false)}>
        <View style={styles.modalBackdrop}>
          <View style={styles.modalBox}>
            <Text style={styles.modalTitle}>Provision New Admin</Text>
            <InputField label="Full Name" value={name} onChangeText={setName} placeholder="Suresh Naik" />
            <InputField
              label="10-Digit Mobile Number"
              value={phone}
              onChangeText={(t) => setPhone(t.replace(/\D/g, '').slice(0, 10))}
              keyboardType="phone-pad"
            />
            <Text style={styles.fieldLbl}>Regional Jurisdiction</Text>
            <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 6, marginBottom: 12 }}>
              {ADMIN_TALUKAS.map((tOpt) => (
                <TouchableOpacity
                  key={tOpt}
                  style={[styles.dayChip, taluka === tOpt && styles.dayChipActive]}
                  onPress={() => setTaluka(tOpt)}
                >
                  <Text style={[styles.dayChipText, taluka === tOpt && styles.dayChipTextActive]}>
                    {tOpt}
                  </Text>
                </TouchableOpacity>
              ))}
            </View>
            <InputField
              label="Initial Password (min 6 chars)"
              value={password}
              onChangeText={setPassword}
              secureTextEntry
            />
            <View style={{ flexDirection: 'row', gap: 10, marginTop: 10 }}>
              <PrimaryButton title="Cancel" variant="ghost" onPress={() => setShowCreate(false)} style={{ flex: 1 }} />
              <PrimaryButton title="Create Admin" variant="teal" loading={saving} onPress={handleCreate} style={{ flex: 1.4 }} />
            </View>
          </View>
        </View>
      </Modal>
    </View>
  );
}

// =========================================================================
// 2. SuperAdminSchedulingScreen
// =========================================================================
export function SuperAdminSchedulingScreen() {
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
    setSaving(true);
    try {
      await superAdminAPI.updateSchedulingConfig({
        northDays,
        southDays,
        kushavatiDays,
        maxDailyBookings: Number(maxDaily) || 15,
      });
      Alert.alert('Saved', 'Regional scheduling rules applied to customer booking engine!');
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
    <ScrollView style={styles.page} contentContainerStyle={styles.scrollPad}>
      {regions.map((reg) => (
        <Card key={reg.label} style={styles.cardGap}>
          <Text style={styles.itemName}>{reg.label}</Text>
          <Text style={styles.itemMeta}>Select active operating days (at least 1 required).</Text>
          <View style={styles.dayWrap}>
            {DAYS.map((d) => {
              const active = reg.days.includes(d);
              return (
                <TouchableOpacity
                  key={d}
                  style={[styles.dayChip, active && styles.dayChipActive]}
                  onPress={() => toggleDay(reg.days, reg.setter, d)}
                >
                  <Text style={[styles.dayChipText, active && styles.dayChipTextActive]}>
                    {d.slice(0, 3)}
                  </Text>
                </TouchableOpacity>
              );
            })}
          </View>
        </Card>
      ))}

      <Card style={styles.cardGap}>
        <InputField
          label="Daily Crew Slot Capacity (per day)"
          value={maxDaily}
          onChangeText={(t) => setMaxDaily(t.replace(/\D/g, ''))}
          keyboardType="numeric"
        />
        <PrimaryButton title="Save Regional Schedule" variant="teal" loading={saving} onPress={handleSave} />
      </Card>
    </ScrollView>
  );
}

// =========================================================================
// 3. SuperAdminAuditScreen
// =========================================================================
export function SuperAdminAuditScreen() {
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
    <View style={styles.page}>
      <View style={styles.searchWrap}>
        <Ionicons name="search" size={16} color={COLORS.inkSoft} />
        <TextInput
          style={styles.searchInput}
          placeholder="Filter audit logs by actor, action, or target..."
          placeholderTextColor={COLORS.inkMuted}
          value={searchQuery}
          onChangeText={setSearchQuery}
        />
      </View>

      <FlatList
        data={filtered}
        keyExtractor={(item, idx) => String(item.id || idx)}
        contentContainerStyle={styles.listPad}
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={() => { setRefreshing(true); loadLogs(); }} />}
        ListEmptyComponent={<EmptyState icon="time-outline" title="No governance audit entries" subtitle="Admin actions will appear here chronologically." />}
        renderItem={({ item: log }) => (
          <Card style={styles.cardGap}>
            <Text style={styles.auditAction}>{log.action}</Text>
            <Text style={styles.auditActor}>
              By: {String(log.actor || 'System').replace(/Chief Platform Administrator/gi, 'Chief Platform Admin')}
            </Text>
            {!!log.target && <Text style={styles.auditTarget}>Target: {log.target}</Text>}
            {!!log.details && <Text style={styles.auditDetails}>{log.details}</Text>}
          </Card>
        )}
      />
    </View>
  );
}

// =========================================================================
// 4. AccountProfileScreen (Admin & Super Admin)
// =========================================================================
export function AccountProfileScreen() {
  const { user, role, logout, refreshUser } = useAuth();
  const [fullName, setFullName] = useState(user?.full_name || '');
  const [currentPw, setCurrentPw] = useState('');
  const [newPw, setNewPw] = useState('');
  const [confirmPw, setConfirmPw] = useState('');
  const [savingProfile, setSavingProfile] = useState(false);
  const [savingPw, setSavingPw] = useState(false);

  const handleSaveName = async () => {
    if (!fullName.trim()) return;
    setSavingProfile(true);
    try {
      await authAPI.updateProfile({ full_name: fullName.trim() });
      await refreshUser();
      Alert.alert('Updated', 'Account display name updated.');
    } catch (err) {
      Alert.alert('Error', err.message || 'Could not update profile.');
    } finally {
      setSavingProfile(false);
    }
  };

  const handleChangePw = async () => {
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

  return (
    <ScrollView style={styles.page} contentContainerStyle={styles.scrollPad}>
      {user?.must_reset_password && (
        <View style={styles.warnBox}>
          <Ionicons name="warning-outline" size={18} color="#92400E" />
          <Text style={styles.warnTxt}>
            Mandatory Security Reset: Please update your default password below.
          </Text>
        </View>
      )}

      <Card style={styles.cardGap}>
        <Text style={styles.heading}>Governance Account Profile</Text>
        <Text style={styles.itemMeta}>
          Role: {role === 'super_admin' ? 'Super Administrator' : 'Operations Admin'} · Jurisdiction:{' '}
          {user?.taluka || 'All Talukas'}
        </Text>
        <View style={{ marginTop: 12 }}>
          <InputField label="Display Name" value={fullName} onChangeText={setFullName} />
          <InputField label="Mobile / Username" value={user?.phone || user?.username || ''} editable={false} />
          <PrimaryButton title="Update Account Name" variant="teal" loading={savingProfile} onPress={handleSaveName} />
        </View>
      </Card>

      <Card style={styles.cardGap}>
        <Text style={styles.heading}>Security & Password</Text>
        <View style={{ marginTop: 10 }}>
          <InputField label="Current Password" value={currentPw} onChangeText={setCurrentPw} secureTextEntry />
          <InputField label="New Password" value={newPw} onChangeText={setNewPw} secureTextEntry />
          <InputField label="Confirm New Password" value={confirmPw} onChangeText={setConfirmPw} secureTextEntry />
          <PrimaryButton title="Change Password" variant="navy" loading={savingPw} onPress={handleChangePw} />
        </View>
      </Card>

      <PrimaryButton title="Sign Out" variant="ghost" onPress={logout} />
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  page: { flex: 1, backgroundColor: COLORS.cream },
  scrollPad: { padding: 14, paddingBottom: 32 },
  listPad: { padding: 14, paddingBottom: 32 },
  topRowBar: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingHorizontal: 14,
    paddingVertical: 12,
    borderBottomWidth: 1,
    borderBottomColor: COLORS.line,
  },
  heading: { fontSize: 16, fontWeight: '800', color: COLORS.ink },
  searchWrap: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    marginHorizontal: 14,
    marginTop: 10,
    marginBottom: 4,
    paddingHorizontal: 12,
    height: 42,
    borderRadius: 10,
    borderWidth: 1,
    borderColor: COLORS.line,
    backgroundColor: COLORS.paper,
  },
  searchInput: { flex: 1, fontSize: 13.5, color: COLORS.ink },
  cardGap: { marginBottom: 12 },
  itemName: { fontSize: 15, fontWeight: '800', color: COLORS.ink },
  itemMeta: { fontSize: 12.5, color: COLORS.inkSoft, marginTop: 2 },
  fieldLbl: { fontSize: 13, fontWeight: '700', color: COLORS.ink, marginBottom: 6 },
  dayWrap: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginTop: 10 },
  dayChip: {
    paddingHorizontal: 12,
    paddingVertical: 7,
    borderRadius: 8,
    borderWidth: 1,
    borderColor: COLORS.line,
    backgroundColor: COLORS.cream,
  },
  dayChipActive: { backgroundColor: COLORS.teal, borderColor: COLORS.teal },
  dayChipText: { fontSize: 12.5, fontWeight: '700', color: COLORS.inkSoft },
  dayChipTextActive: { color: '#FFF' },
  auditAction: { fontSize: 14, fontWeight: '800', color: COLORS.ink },
  auditActor: { fontSize: 12, fontWeight: '700', color: COLORS.teal, marginTop: 2 },
  auditTarget: { fontSize: 12, color: COLORS.ink, marginTop: 2 },
  auditDetails: { fontSize: 12, color: COLORS.inkSoft, marginTop: 4, lineHeight: 17 },
  warnBox: {
    flexDirection: 'row',
    gap: 8,
    backgroundColor: '#FEF3C7',
    borderColor: '#FDE68A',
    borderWidth: 1,
    borderRadius: 10,
    padding: 12,
    marginBottom: 12,
  },
  warnTxt: { flex: 1, fontSize: 12.5, fontWeight: '700', color: '#92400E' },
  modalBackdrop: { flex: 1, backgroundColor: 'rgba(8,26,40,0.58)', justifyContent: 'flex-end' },
  modalBox: { backgroundColor: COLORS.paper, borderTopLeftRadius: 20, borderTopRightRadius: 20, padding: 18, paddingBottom: 28 },
  modalTitle: { fontSize: 17, fontWeight: '800', color: COLORS.ink, marginBottom: 12 },
});
