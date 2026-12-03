import React, { useState, useCallback, useEffect, useRef } from 'react';
import {
  Alert,
  FlatList,
  Image,
  Keyboard,
  Linking,
  Modal,
  Pressable,
  RefreshControl,
  ScrollView,
  StyleSheet,
  Switch,
  Text,
  TextInput,
  View,
} from 'react-native';
import * as ImagePicker from 'expo-image-picker';
import { KeyboardProvider, KeyboardAwareScrollView } from 'react-native-keyboard-controller';
import {
  Search,
  UserPlus,
  UserCheck,
  Phone,
  Trash2,
  CheckCircle2,
  XCircle,
  Users,
  Upload,
} from 'lucide-react-native';
import { FONTS, useThemeColors } from '../../theme/colors';
import { adminAPI, servicesAPI } from '../../services/api';
import {
  Badge,
  Card,
  EmptyState,
  InputField,
  LoadingSpinner,
  PrimaryButton,
  TalukaChipPicker,
} from '../../components/ui';

export function AdminWorkforceScreen() {
  const c = useThemeColors();
  const phoneRef = useRef(null);
  const expRef = useRef(null);
  const certRef = useRef(null);

  const [professionals, setProfessionals] = useState([]);
  const [services, setServices] = useState([]);
  const [statusFilter, setStatusFilter] = useState('all');
  const [searchQuery, setSearchQuery] = useState('');
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);

  const [verifyingPro, setVerifyingPro] = useState(null);

  const [showCreate, setShowCreate] = useState(false);
  const [fullName, setFullName] = useState('');
  const [phone, setPhone] = useState('');
  const [taluka, setTaluka] = useState('North Goa');
  const [expYears, setExpYears] = useState('2');
  const [safetyCert, setSafetyCert] = useState('');
  const [insuranceCover, setInsuranceCover] = useState(false);
  const [insuranceImg, setInsuranceImg] = useState('');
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

  const handleVerifyDecision = async (pro, decision) => {
    try {
      await adminAPI.verifyProfessional(pro.id, decision);
      setVerifyingPro(null);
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

  const handlePickInsurance = async () => {
    const res = await ImagePicker.launchImageLibraryAsync({
      mediaTypes: ['images'],
      quality: 0.5,
      base64: true,
    });
    if (!res.canceled && res.assets?.[0]) {
      const a = res.assets[0];
      setInsuranceImg(a.base64 ? `data:image/jpeg;base64,${a.base64}` : a.uri);
    }
  };

  const handleCreate = async () => {
    Keyboard.dismiss();
    if (!fullName.trim()) {
      Alert.alert('Required', 'Please enter climber full name.');
      return;
    }
    const cleanDigits = phone.replace(/\D/g, '').slice(-10);
    if (cleanDigits.length !== 10) {
      Alert.alert('Invalid Phone', 'Please enter a valid 10-digit mobile number.');
      return;
    }
    if (insuranceCover && !insuranceImg) {
      Alert.alert('Required', 'Insurance Cover document image is required when Insurance Cover is Yes.');
      return;
    }
    setSubmitting(true);
    try {
      await adminAPI.createProfessional({
        full_name: fullName.trim(),
        phone: cleanDigits,
        taluka,
        experience_years: Number(expYears) || 1,
        safety_cert: safetyCert.trim(),
        insurance_cover: insuranceCover,
        insurance_cover_img: insuranceCover ? insuranceImg : null,
        skills: selectedSkills,
      });
      setShowCreate(false);
      setFullName('');
      setPhone('');
      setExpYears('2');
      setSafetyCert('');
      setInsuranceCover(false);
      setInsuranceImg('');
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
    <View style={[styles.page, { backgroundColor: c.cream }]}>
      <View style={[styles.topActions, { borderBottomColor: c.line }]}>
        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 6, paddingVertical: 4 }}>
          {[
            { key: 'all', label: `All Professionals (${professionals.length})` },
            {
              key: 'pending_verification',
              label: `Pending Verification (${professionals.filter((p) => p.status === 'pending_verification').length})`,
            },
            {
              key: 'approved',
              label: `Approved & Active (${professionals.filter((p) => p.status === 'approved').length})`,
            },
          ].map((tab) => {
            const active = statusFilter === tab.key;
            return (
              <Pressable
                key={tab.key}
                style={[
                  styles.pill,
                  { borderColor: active ? c.navy : c.line, backgroundColor: active ? c.navy : c.paper },
                ]}
                onPress={() => setStatusFilter(tab.key)}
              >
                <Text style={[styles.pillText, { color: active ? '#FFFFFF' : c.inkSoft }]}>
                  {tab.label}
                </Text>
              </Pressable>
            );
          })}
        </ScrollView>

        <PrimaryButton
          title="Onboard Professional"
          variant="gold"
          size="sm"
          icon={UserPlus}
          onPress={() => setShowCreate(true)}
        />
      </View>

      <View style={[styles.searchWrap, { backgroundColor: c.paper, borderColor: c.line }]}>
        <Search size={16} color={c.inkSoft} />
        <TextInput
          style={[styles.searchInput, { color: c.ink }]}
          placeholder="Search professionals by name, phone, or Taluka..."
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
        contentContainerStyle={styles.listContent}
        keyboardShouldPersistTaps="handled"
        keyboardDismissMode="on-drag"
        refreshControl={
          <RefreshControl
            refreshing={refreshing}
            onRefresh={() => {
              setRefreshing(true);
              loadWorkforce();
            }}
          />
        }
        ListEmptyComponent={
          <EmptyState
            icon={Users}
            title="No climbers found"
            message="Onboard a climber or adjust your filters."
          />
        }
        renderItem={({ item: p }) => (
          <Card style={styles.card}>
            <View style={styles.cardRow}>
              <View style={[styles.avatar, { backgroundColor: c.navy }]}>
                <Text style={styles.avatarText}>{(p.full_name || 'C').charAt(0).toUpperCase()}</Text>
              </View>
              <View style={{ flex: 1 }}>
                <View style={styles.nameRow}>
                  <Text style={[styles.name, { color: c.ink }]}>{p.full_name}</Text>
                  <Badge status={p.status} />
                </View>
                <Text style={[styles.meta, { color: c.inkSoft }]}>
                  {p.taluka} · {p.experience_years || 0} yrs exp · {p.phone}
                </Text>
              </View>
              <Pressable
                style={[styles.iconBtn, { backgroundColor: c.tealSoft }]}
                onPress={() => Linking.openURL(`tel:${p.phone}`)}
              >
                <Phone size={16} color={c.teal} />
              </Pressable>
            </View>

            <View style={styles.btnRow}>
              {p.status === 'pending_verification' && (
                <PrimaryButton
                  title="Review & Verify"
                  variant="primary"
                  size="sm"
                  icon={UserCheck}
                  onPress={() => setVerifyingPro(p)}
                  style={{ flex: 1 }}
                />
              )}
              <PrimaryButton
                title="Remove"
                variant="danger"
                size="sm"
                icon={Trash2}
                onPress={() => handleDelete(p)}
                style={p.status === 'pending_verification' ? {} : { flex: 1 }}
              />
            </View>
          </Card>
        )}
      />

      {/* Verification Modal */}
      <Modal
        visible={!!verifyingPro}
        transparent
        animationType="slide"
        onRequestClose={() => setVerifyingPro(null)}
      >
        <View style={styles.modalBackdrop}>
          <View style={[styles.modalBox, { backgroundColor: c.paper }]}>
            <Text style={[styles.modalTitle, { color: c.ink }]}>
              Review Professional: {verifyingPro?.full_name}
            </Text>
            <Text style={[styles.verSub, { color: c.inkSoft }]}>
              {verifyingPro?.phone} · Taluka: {verifyingPro?.taluka}
            </Text>

            <View style={[styles.kpiLine, { borderBottomColor: c.line }]}>
              <Text style={{ color: c.inkSoft }}>Climbing Experience</Text>
              <Text style={{ color: c.ink, fontFamily: FONTS.bodyBold }}>
                {verifyingPro?.experience_years || 0} years
              </Text>
            </View>
            <View style={[styles.kpiLine, { borderBottomColor: c.line }]}>
              <Text style={{ color: c.inkSoft }}>Safety Certification</Text>
              <Text style={{ color: c.ink, fontFamily: FONTS.bodyBold }}>
                {verifyingPro?.safety_cert || 'Self-Declared Experienced Climber'}
              </Text>
            </View>
            <View style={[styles.kpiLine, { borderBottomColor: c.line }]}>
              <Text style={{ color: c.inkSoft }}>Insurance Cover</Text>
              <Text style={{ color: c.ink, fontFamily: FONTS.bodyBold }}>
                {verifyingPro?.insurance_cover ? 'Yes' : 'No'}
              </Text>
            </View>

            {!!verifyingPro?.insurance_cover_img && (
              <Image
                source={{ uri: verifyingPro.insurance_cover_img }}
                style={[styles.insPreview, { borderColor: c.line }]}
                resizeMode="contain"
              />
            )}

            <View style={{ flexDirection: 'row', gap: 8, marginTop: 14 }}>
              <PrimaryButton
                title="Cancel"
                variant="ghost"
                size="sm"
                onPress={() => setVerifyingPro(null)}
              />
              <PrimaryButton
                title="Reject Profile"
                variant="danger"
                size="sm"
                icon={XCircle}
                onPress={() => handleVerifyDecision(verifyingPro, 'rejected')}
                style={{ flex: 1 }}
              />
              <PrimaryButton
                title="Approve & Verify"
                variant="primary"
                size="sm"
                icon={CheckCircle2}
                onPress={() => handleVerifyDecision(verifyingPro, 'approved')}
                style={{ flex: 1 }}
              />
            </View>
          </View>
        </View>
      </Modal>

      {/* CreateProfessionalModal with KeyboardAwareScrollView */}
      <Modal
        visible={showCreate}
        transparent
        animationType="slide"
        onRequestClose={() => setShowCreate(false)}
      >
        <KeyboardProvider>
          <View style={styles.modalBackdrop}>
            <View style={[styles.modalBox, { backgroundColor: c.paper }]}>
              <Text style={[styles.modalTitle, { color: c.ink }]}>Onboard Verified Climber</Text>
              <KeyboardAwareScrollView
                style={{ maxHeight: 480 }}
                bottomOffset={40}
                keyboardShouldPersistTaps="handled"
                keyboardDismissMode="on-drag"
              >
                <InputField
                  label="Full Name"
                  value={fullName}
                  onChangeText={setFullName}
                  placeholder="Ramesh Naik"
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
                  onSubmitEditing={() => expRef.current?.focus()}
                  placeholder="9876543210"
                  required
                />
                <InputField
                  ref={expRef}
                  label="Experience (Years)"
                  value={expYears}
                  onChangeText={(txt) => setExpYears(txt.replace(/\D/g, ''))}
                  keyboardType="number-pad"
                  maxLength={2}
                  returnKeyType="next"
                  blurOnSubmit={false}
                  onSubmitEditing={() => certRef.current?.focus()}
                />
                <InputField
                  ref={certRef}
                  label="Safety Certification"
                  value={safetyCert}
                  onChangeText={setSafetyCert}
                  placeholder="e.g. CPCRI Master Climber"
                  autoCapitalize="words"
                  returnKeyType="done"
                  onSubmitEditing={() => Keyboard.dismiss()}
                />
                <TalukaChipPicker label="Assigned Taluka *" value={taluka} onChange={setTaluka} />

                <View style={styles.switchRow}>
                  <Text style={[styles.lbl, { color: c.ink, marginBottom: 0 }]}>
                    Active Insurance Cover?
                  </Text>
                  <Switch
                    value={insuranceCover}
                    onValueChange={setInsuranceCover}
                    trackColor={{ true: c.teal, false: c.line }}
                  />
                </View>

                {insuranceCover && (
                  <View style={{ marginBottom: 12 }}>
                    <PrimaryButton
                      title={insuranceImg ? 'Insurance Image Attached ✓' : 'Upload Insurance Cover Document'}
                      variant="ghost"
                      size="sm"
                      icon={Upload}
                      onPress={handlePickInsurance}
                    />
                  </View>
                )}

                <Text style={[styles.lbl, { color: c.ink, marginTop: 6 }]}>Certified Skills</Text>
                <View style={styles.skillWrap}>
                  {services.map((s) => {
                    const active = selectedSkills.includes(s.id);
                    return (
                      <Pressable
                        key={s.id}
                        style={[
                          styles.skillChip,
                          {
                            borderColor: active ? c.teal : c.line,
                            backgroundColor: active ? c.tealSoft : c.cream,
                          },
                        ]}
                        onPress={() =>
                          setSelectedSkills((prev) =>
                            prev.includes(s.id) ? prev.filter((x) => x !== s.id) : [...prev, s.id]
                          )
                        }
                      >
                        <Text
                          style={[
                            styles.skillChipText,
                            { color: active ? c.teal : c.inkSoft },
                          ]}
                        >
                          {s.name}
                        </Text>
                      </Pressable>
                    );
                  })}
                </View>

                <View style={{ flexDirection: 'row', gap: 10, marginTop: 18, marginBottom: 6 }}>
                  <PrimaryButton title="Cancel" variant="ghost" onPress={() => setShowCreate(false)} style={{ flex: 1 }} />
                  <PrimaryButton title="Onboard Climber" variant="primary" loading={submitting} onPress={handleCreate} style={{ flex: 1.4 }} />
                </View>
              </KeyboardAwareScrollView>
            </View>
          </View>
        </KeyboardProvider>
      </Modal>
    </View>
  );
}

const styles = StyleSheet.create({
  page: { flex: 1 },
  topActions: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
    paddingHorizontal: 18,
    paddingVertical: 10,
    borderBottomWidth: 1,
  },
  pill: { minHeight: 36, paddingHorizontal: 14, paddingVertical: 8, borderRadius: 99, borderWidth: 1, justifyContent: 'center' },
  pillText: { fontSize: 12, lineHeight: 18, fontFamily: FONTS.bodyBold },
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
  listContent: { padding: 18, paddingBottom: 80 },
  card: { marginBottom: 12 },
  cardRow: { flexDirection: 'row', alignItems: 'center', gap: 10, marginBottom: 10 },
  avatar: { width: 40, height: 40, borderRadius: 20, alignItems: 'center', justifyContent: 'center' },
  avatarText: { color: '#EFC873', fontFamily: FONTS.display, fontSize: 16 },
  nameRow: { flexDirection: 'row', alignItems: 'center', gap: 6, flexWrap: 'wrap' },
  name: { fontSize: 14.5, lineHeight: 20, fontFamily: FONTS.display },
  meta: { fontSize: 12, lineHeight: 17, fontFamily: FONTS.body, marginTop: 2 },
  iconBtn: { minWidth: 44, minHeight: 44, alignItems: 'center', justifyContent: 'center', borderRadius: 8 },
  btnRow: { flexDirection: 'row', gap: 8 },
  modalBackdrop: { flex: 1, backgroundColor: 'rgba(8,26,40,0.6)', justifyContent: 'flex-end' },
  modalBox: { borderTopLeftRadius: 20, borderTopRightRadius: 20, padding: 20, paddingBottom: 24, maxHeight: '90%' },
  modalTitle: { fontSize: 17, lineHeight: 23, fontFamily: FONTS.display, marginBottom: 6 },
  verSub: { fontSize: 12.5, lineHeight: 18, fontFamily: FONTS.body, marginBottom: 12 },
  kpiLine: { flexDirection: 'row', justifyContent: 'space-between', paddingVertical: 9, borderBottomWidth: 1 },
  insPreview: { width: '100%', height: 140, borderRadius: 8, borderWidth: 1, marginTop: 10 },
  switchRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', minHeight: 44, paddingVertical: 8 },
  lbl: { fontSize: 13, lineHeight: 18, fontFamily: FONTS.bodyBold, marginBottom: 6 },
  skillWrap: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  skillChip: { minHeight: 38, paddingHorizontal: 12, paddingVertical: 8, borderRadius: 8, borderWidth: 1, justifyContent: 'center' },
  skillChipText: { fontSize: 12.5, lineHeight: 17, fontFamily: FONTS.bodySemi },
});
