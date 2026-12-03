import React, { useState, useCallback, useEffect } from 'react';
import {
  View,
  Text,
  FlatList,
  StyleSheet,
  TouchableOpacity,
  TextInput,
  ScrollView,
  Modal,
  Alert,
  Linking,
  RefreshControl,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { COLORS } from '../../theme/colors';
import { adminAPI, servicesAPI } from '../../services/api';
import {
  Card,
  Badge,
  PrimaryButton,
  InputField,
  TalukaChipPicker,
  EmptyState,
  LoadingSpinner,
} from '../../components/ui';

export function AdminWorkforceScreen() {
  const [professionals, setProfessionals] = useState([]);
  const [services, setServices] = useState([]);
  const [statusFilter, setStatusFilter] = useState('all');
  const [searchQuery, setSearchQuery] = useState('');
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);

  const [showCreate, setShowCreate] = useState(false);
  const [fullName, setFullName] = useState('');
  const [phone, setPhone] = useState('');
  const [taluka, setTaluka] = useState('North Goa');
  const [expYears, setExpYears] = useState('2');
  const [selectedSkills, setSelectedSkills] = useState([]);
  const [submitting, setSubmitting] = useState(false);

  const loadWorkforce = useCallback(async () => {
    try {
      const [pros, svcs] = await Promise.all([
        adminAPI.getProfessionals().catch(() => []),
        servicesAPI.getActiveServices().catch(() => []),
      ]);
      setProfessionals(Array.isArray(pros) ? pros : []);
      setServices(Array.isArray(svcs) ? svcs : []);
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, []);

  useEffect(() => {
    loadWorkforce();
  }, [loadWorkforce]);

  const handleVerify = async (pro, decision) => {
    try {
      await adminAPI.verifyProfessional(pro.id, decision);
      await loadWorkforce();
    } catch (err) {
      Alert.alert('Action Failed', err.message || 'Could not update climber status.');
    }
  };

  const handleDelete = (pro) => {
    Alert.alert('Remove Climber', `Remove ${pro.full_name} from active workforce?`, [
      { text: 'Cancel', style: 'cancel' },
      {
        text: 'Remove',
        style: 'destructive',
        onPress: async () => {
          try {
            await adminAPI.deleteProfessional(pro.id);
            await loadWorkforce();
          } catch (err) {
            Alert.alert('Error', err.message || 'Could not remove climber.');
          }
        },
      },
    ]);
  };

  const handleCreate = async () => {
    if (!fullName.trim()) {
      Alert.alert('Required', 'Please enter climber full name.');
      return;
    }
    const cleanDigits = phone.replace(/\D/g, '').slice(-10);
    if (cleanDigits.length !== 10) {
      Alert.alert('Invalid Phone', 'Please enter a valid 10-digit mobile number.');
      return;
    }
    setSubmitting(true);
    try {
      await adminAPI.createProfessional({
        full_name: fullName.trim(),
        phone: cleanDigits,
        taluka,
        experience_years: Number(expYears) || 0,
        skills: selectedSkills,
      });
      setShowCreate(false);
      setFullName('');
      setPhone('');
      setExpYears('2');
      setSelectedSkills([]);
      await loadWorkforce();
      Alert.alert('Onboarded', `${fullName.trim()} added to verified climbers.`);
    } catch (err) {
      Alert.alert('Failed', err.message || 'Could not onboard climber.');
    } finally {
      setSubmitting(false);
    }
  };

  const filtered = professionals.filter((p) => {
    if (statusFilter !== 'all' && p.status !== statusFilter) return false;
    if (!searchQuery.trim()) return true;
    const q = searchQuery.toLowerCase();
    return (
      (p.full_name || '').toLowerCase().includes(q) ||
      (p.taluka || '').toLowerCase().includes(q) ||
      (p.phone || '').includes(q)
    );
  });

  if (loading) return <LoadingSpinner label="Loading Goa climber workforce..." />;

  return (
    <View style={styles.page}>
      <View style={styles.topActions}>
        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 6 }}>
          {[
            { key: 'all', label: `All (${professionals.length})` },
            {
              key: 'pending_verification',
              label: `Pending (${professionals.filter((p) => p.status === 'pending_verification').length})`,
            },
            {
              key: 'approved',
              label: `Approved (${professionals.filter((p) => p.status === 'approved').length})`,
            },
          ].map((tab) => (
            <TouchableOpacity
              key={tab.key}
              style={[styles.pill, statusFilter === tab.key && styles.pillActive]}
              onPress={() => setStatusFilter(tab.key)}
            >
              <Text style={[styles.pillText, statusFilter === tab.key && styles.pillTextActive]}>
                {tab.label}
              </Text>
            </TouchableOpacity>
          ))}
        </ScrollView>

        <PrimaryButton
          title="+ Onboard"
          variant="gold"
          size="sm"
          onPress={() => setShowCreate(true)}
        />
      </View>

      <View style={styles.searchWrap}>
        <Ionicons name="search" size={16} color={COLORS.inkSoft} />
        <TextInput
          style={styles.searchInput}
          placeholder="Search climbers by name, phone, or Taluka..."
          placeholderTextColor={COLORS.inkMuted}
          value={searchQuery}
          onChangeText={setSearchQuery}
        />
      </View>

      <FlatList
        data={filtered}
        keyExtractor={(item) => String(item.id)}
        contentContainerStyle={styles.listContent}
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={() => { setRefreshing(true); loadWorkforce(); }} />}
        ListEmptyComponent={
          <EmptyState icon="people-outline" title="No climbers found" subtitle="Onboard a climber or adjust filters." />
        }
        renderItem={({ item: p }) => (
          <Card style={styles.card}>
            <View style={styles.cardRow}>
              <View style={styles.avatar}>
                <Text style={styles.avatarText}>{(p.full_name || 'C').charAt(0).toUpperCase()}</Text>
              </View>
              <View style={{ flex: 1 }}>
                <View style={styles.nameRow}>
                  <Text style={styles.name}>{p.full_name}</Text>
                  <Badge status={p.status} />
                </View>
                <Text style={styles.meta}>
                  {p.taluka} · {p.experience_years || 0} yrs exp · {p.phone}
                </Text>
              </View>
              <TouchableOpacity style={styles.iconBtn} onPress={() => Linking.openURL(`tel:${p.phone}`)}>
                <Ionicons name="call" size={16} color={COLORS.teal} />
              </TouchableOpacity>
            </View>

            <View style={styles.btnRow}>
              {p.status === 'pending_verification' && (
                <>
                  <PrimaryButton
                    title="Approve"
                    variant="teal"
                    size="sm"
                    onPress={() => handleVerify(p, 'approved')}
                    style={{ flex: 1 }}
                  />
                  <PrimaryButton
                    title="Reject"
                    variant="danger"
                    size="sm"
                    onPress={() => handleVerify(p, 'rejected')}
                    style={{ flex: 1 }}
                  />
                </>
              )}
              <PrimaryButton
                title="Remove"
                variant="ghost"
                size="sm"
                onPress={() => handleDelete(p)}
                style={p.status === 'pending_verification' ? {} : { flex: 1 }}
              />
            </View>
          </Card>
        )}
      />

      <Modal visible={showCreate} transparent animationType="slide" onRequestClose={() => setShowCreate(false)}>
        <View style={styles.modalBackdrop}>
          <View style={styles.modalBox}>
            <Text style={styles.modalTitle}>Onboard Verified Climber</Text>
            <ScrollView style={{ maxHeight: 420 }}>
              <InputField label="Full Name" value={fullName} onChangeText={setFullName} placeholder="Ramesh Naik" />
              <InputField
                label="10-Digit Mobile Number"
                value={phone}
                onChangeText={(t) => setPhone(t.replace(/\D/g, '').slice(0, 10))}
                keyboardType="phone-pad"
                placeholder="9876543210"
              />
              <InputField
                label="Experience (Years)"
                value={expYears}
                onChangeText={(t) => setExpYears(t.replace(/\D/g, ''))}
                keyboardType="numeric"
              />
              <Text style={styles.lbl}>Assigned Taluka</Text>
              <TalukaChipPicker value={taluka} onChange={setTaluka} />

              <Text style={[styles.lbl, { marginTop: 10 }]}>Certified Skills</Text>
              <View style={styles.skillWrap}>
                {services.map((s) => {
                  const active = selectedSkills.includes(s.id);
                  return (
                    <TouchableOpacity
                      key={s.id}
                      style={[styles.skillChip, active && styles.skillChipActive]}
                      onPress={() =>
                        setSelectedSkills((prev) =>
                          prev.includes(s.id) ? prev.filter((x) => x !== s.id) : [...prev, s.id]
                        )
                      }
                    >
                      <Text style={[styles.skillChipText, active && styles.skillChipTextActive]}>
                        {s.name}
                      </Text>
                    </TouchableOpacity>
                  );
                })}
              </View>
            </ScrollView>

            <View style={{ flexDirection: 'row', gap: 10, marginTop: 14 }}>
              <PrimaryButton title="Cancel" variant="ghost" onPress={() => setShowCreate(false)} style={{ flex: 1 }} />
              <PrimaryButton title="Onboard Climber" variant="teal" loading={submitting} onPress={handleCreate} style={{ flex: 1.4 }} />
            </View>
          </View>
        </View>
      </Modal>
    </View>
  );
}

const styles = StyleSheet.create({
  page: { flex: 1, backgroundColor: COLORS.cream },
  topActions: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
    paddingHorizontal: 14,
    paddingVertical: 10,
    borderBottomWidth: 1,
    borderBottomColor: COLORS.line,
  },
  pill: {
    paddingHorizontal: 11,
    paddingVertical: 6,
    borderRadius: 99,
    borderWidth: 1,
    borderColor: COLORS.line,
    backgroundColor: COLORS.paper,
  },
  pillActive: { backgroundColor: COLORS.navy, borderColor: COLORS.navy },
  pillText: { fontSize: 12, fontWeight: '700', color: COLORS.inkSoft },
  pillTextActive: { color: '#FFF' },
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
  listContent: { padding: 14, paddingBottom: 32 },
  card: { marginBottom: 12 },
  cardRow: { flexDirection: 'row', alignItems: 'center', gap: 10, marginBottom: 10 },
  avatar: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: COLORS.navy,
    alignItems: 'center',
    justifyContent: 'center',
  },
  avatarText: { color: COLORS.goldLight, fontWeight: '800', fontSize: 16 },
  nameRow: { flexDirection: 'row', alignItems: 'center', gap: 6, flexWrap: 'wrap' },
  name: { fontSize: 14.5, fontWeight: '800', color: COLORS.ink },
  meta: { fontSize: 12, color: COLORS.inkSoft, marginTop: 2 },
  iconBtn: { padding: 8, borderRadius: 8, backgroundColor: COLORS.tealPale },
  btnRow: { flexDirection: 'row', gap: 8 },
  modalBackdrop: { flex: 1, backgroundColor: 'rgba(8,26,40,0.58)', justifyContent: 'flex-end' },
  modalBox: { backgroundColor: COLORS.paper, borderTopLeftRadius: 20, borderTopRightRadius: 20, padding: 18, paddingBottom: 28 },
  modalTitle: { fontSize: 17, fontWeight: '800', color: COLORS.ink, marginBottom: 12 },
  lbl: { fontSize: 13, fontWeight: '700', color: COLORS.ink, marginBottom: 6 },
  skillWrap: { flexDirection: 'row', flexWrap: 'wrap', gap: 6 },
  skillChip: {
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 8,
    borderWidth: 1,
    borderColor: COLORS.line,
    backgroundColor: COLORS.cream,
  },
  skillChipActive: { borderColor: COLORS.teal, backgroundColor: '#EDF7F5' },
  skillChipText: { fontSize: 12, fontWeight: '600', color: COLORS.inkSoft },
  skillChipTextActive: { color: COLORS.teal, fontWeight: '700' },
});
