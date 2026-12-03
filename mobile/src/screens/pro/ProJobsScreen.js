import React, { useState, useCallback, useEffect } from 'react';
import {
  View,
  Text,
  FlatList,
  StyleSheet,
  TouchableOpacity,
  Image,
  Modal,
  ScrollView,
  Alert,
  Linking,
  RefreshControl,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { COLORS } from '../../theme/colors';
import { professionalAPI, servicesAPI } from '../../services/api';
import { getServiceImageSource } from '../../utils/serviceImages';
import { Card, Badge, PrimaryButton, EmptyState, LoadingSpinner } from '../../components/ui';

const SAFETY_ITEMS = [
  'Full-body climbing harness, lanyards, and carabiners inspected for wear',
  'Safety helmet, non-slip climbing boots, and grip gloves securely worn',
  'Ground perimeter clear of bystanders, vehicles, and pets',
  'Trunk condition tested for termite hollows, rot, or high-voltage lines',
  'Spotter / ground helper briefed on emergency lowering protocol',
];

const FILTERS = [
  { key: 'all', label: 'All Jobs' },
  { key: 'assigned', label: 'Assigned' },
  { key: 'in_progress', label: 'In Progress' },
  { key: 'completed', label: 'Completed' },
];

export function ProJobsScreen() {
  const [bookings, setBookings] = useState([]);
  const [services, setServices] = useState([]);
  const [filter, setFilter] = useState('all');
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);

  const [safetyModalBooking, setSafetyModalBooking] = useState(null);
  const [safetyChecks, setSafetyChecks] = useState({});
  const [actingId, setActingId] = useState(null);

  const loadJobs = useCallback(async () => {
    try {
      const [jobs, svcs] = await Promise.all([
        professionalAPI.getMyBookings().catch(() => []),
        servicesAPI.getActiveServices().catch(() => []),
      ]);
      setBookings(Array.isArray(jobs) ? jobs : []);
      setServices(Array.isArray(svcs) ? svcs : []);
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, []);

  useEffect(() => {
    loadJobs();
  }, [loadJobs]);

  const filtered = bookings.filter((b) => (filter === 'all' ? true : b.status === filter));
  const allChecked = SAFETY_ITEMS.every((_, idx) => !!safetyChecks[idx]);

  const handleConfirmStart = async () => {
    if (!safetyModalBooking || !allChecked) return;
    setActingId(safetyModalBooking.id);
    try {
      await professionalAPI.startBooking(safetyModalBooking.id);
      setSafetyModalBooking(null);
      await loadJobs();
    } catch (err) {
      Alert.alert('Start Failed', err.message || 'Could not start job.');
    } finally {
      setActingId(null);
    }
  };

  const handleComplete = (job) => {
    Alert.alert('Complete Job', `Mark ${job.booking_number} as completed?`, [
      { text: 'Cancel', style: 'cancel' },
      {
        text: 'Confirm Completed',
        onPress: async () => {
          setActingId(job.id);
          try {
            await professionalAPI.completeBooking(job.id);
            await loadJobs();
          } catch (err) {
            Alert.alert('Error', err.message || 'Could not complete job.');
          } finally {
            setActingId(null);
          }
        },
      },
    ]);
  };

  if (loading) return <LoadingSpinner label="Loading assigned jobs..." />;

  return (
    <View style={styles.page}>
      <ScrollView
        horizontal
        showsHorizontalScrollIndicator={false}
        style={styles.filterBar}
        contentContainerStyle={{ paddingHorizontal: 14, gap: 8, alignItems: 'center' }}
      >
        {FILTERS.map((f) => {
          const active = filter === f.key;
          const count = f.key === 'all' ? bookings.length : bookings.filter((b) => b.status === f.key).length;
          return (
            <TouchableOpacity
              key={f.key}
              style={[styles.pill, active && styles.pillActive]}
              onPress={() => setFilter(f.key)}
            >
              <Text style={[styles.pillText, active && styles.pillTextActive]}>
                {f.label} ({count})
              </Text>
            </TouchableOpacity>
          );
        })}
      </ScrollView>

      <FlatList
        data={filtered}
        keyExtractor={(item) => String(item.id)}
        contentContainerStyle={styles.listContent}
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={() => { setRefreshing(true); loadJobs(); }} />}
        ListEmptyComponent={
          <EmptyState
            icon="briefcase-outline"
            title="No jobs in this view"
            subtitle="Pull down to refresh your latest assignments."
          />
        }
        renderItem={({ item: job }) => {
          const svc = services.find((s) => s.id === job.service_id);
          return (
            <Card style={styles.card}>
              <View style={styles.topRow}>
                <Image source={getServiceImageSource(svc || { name: job.service_name })} style={styles.thumb} />
                <View style={{ flex: 1 }}>
                  <View style={styles.badgeRow}>
                    <Text style={styles.numText}>{job.booking_number}</Text>
                    <Badge status={job.status} />
                    {job.booking_type === 'urgent' && (
                      <View style={styles.urgentTag}>
                        <Text style={styles.urgentText}>⚡ URGENT</Text>
                      </View>
                    )}
                  </View>
                  <Text style={styles.svcTitle}>{svc?.name || job.service_name || 'Tree Service'}</Text>
                  <Text style={styles.subText}>
                    {job.scheduled_date} · {job.scheduled_time_slot}
                  </Text>
                </View>
              </View>

              <View style={styles.infoBox}>
                <View style={styles.infoRow}>
                  <Ionicons name="person-outline" size={14} color={COLORS.inkSoft} />
                  <Text style={styles.infoText}>
                    {job.customer_name || 'Customer'} ({job.customer_phone || 'N/A'})
                  </Text>
                  {job.customer_phone && (
                    <TouchableOpacity onPress={() => Linking.openURL(`tel:${job.customer_phone}`)}>
                      <Text style={styles.callLink}>Call</Text>
                    </TouchableOpacity>
                  )}
                </View>
                <View style={styles.infoRow}>
                  <Ionicons name="location-outline" size={14} color={COLORS.inkSoft} />
                  <Text style={styles.infoText}>
                    {job.address || 'Site address'}, {job.taluka} · {job.quantity || 1} units
                  </Text>
                </View>
              </View>

              {job.status === 'assigned' && (
                <PrimaryButton
                  title="Start Job (Safety Verification)"
                  variant="teal"
                  loading={actingId === job.id}
                  onPress={() => {
                    setSafetyChecks({});
                    setSafetyModalBooking(job);
                  }}
                />
              )}
              {job.status === 'in_progress' && (
                <PrimaryButton
                  title="Mark Job Completed"
                  variant="navy"
                  loading={actingId === job.id}
                  onPress={() => handleComplete(job)}
                />
              )}
              {job.status === 'completed' && (
                <View style={styles.doneBanner}>
                  <Ionicons name="checkmark-circle" size={16} color={COLORS.success} />
                  <Text style={styles.doneText}>Job completed & logged</Text>
                </View>
              )}
            </Card>
          );
        }}
      />

      <Modal
        visible={!!safetyModalBooking}
        transparent
        animationType="slide"
        onRequestClose={() => setSafetyModalBooking(null)}
      >
        <View style={styles.modalBackdrop}>
          <View style={styles.modalBox}>
            <Text style={styles.modalTitle}>Pre-Climb Safety Verification</Text>
            <Text style={styles.modalSub}>
              Verify all 5 safety checks for {safetyModalBooking?.booking_number}.
            </Text>
            <ScrollView style={{ maxHeight: 300 }}>
              {SAFETY_ITEMS.map((text, idx) => {
                const checked = !!safetyChecks[idx];
                return (
                  <TouchableOpacity
                    key={idx}
                    style={[styles.checkRow, checked && styles.checkRowActive]}
                    onPress={() => setSafetyChecks((p) => ({ ...p, [idx]: !p[idx] }))}
                  >
                    <View style={[styles.checkbox, checked && styles.checkboxChecked]}>
                      {checked && <Ionicons name="checkmark" size={13} color="#FFF" />}
                    </View>
                    <Text style={styles.checkLabel}>{text}</Text>
                  </TouchableOpacity>
                );
              })}
            </ScrollView>
            <View style={{ flexDirection: 'row', gap: 10, marginTop: 12 }}>
              <PrimaryButton
                title="Cancel"
                variant="ghost"
                onPress={() => setSafetyModalBooking(null)}
                style={{ flex: 1 }}
              />
              <PrimaryButton
                title="Confirm Safety & Start"
                variant="teal"
                disabled={!allChecked}
                loading={actingId === safetyModalBooking?.id}
                onPress={handleConfirmStart}
                style={{ flex: 1.4 }}
              />
            </View>
          </View>
        </View>
      </Modal>
    </View>
  );
}

const styles = StyleSheet.create({
  page: { flex: 1, backgroundColor: COLORS.cream },
  filterBar: { maxHeight: 54, paddingVertical: 8, borderBottomWidth: 1, borderBottomColor: COLORS.line },
  pill: {
    paddingHorizontal: 13,
    paddingVertical: 6,
    borderRadius: 99,
    borderWidth: 1,
    borderColor: COLORS.line,
    backgroundColor: COLORS.paper,
  },
  pillActive: { backgroundColor: COLORS.navy, borderColor: COLORS.navy },
  pillText: { fontSize: 12.5, fontWeight: '700', color: COLORS.inkSoft },
  pillTextActive: { color: '#FFFFFF' },
  listContent: { padding: 14, paddingBottom: 32 },
  card: { marginBottom: 12 },
  topRow: { flexDirection: 'row', gap: 12, alignItems: 'center', marginBottom: 10 },
  thumb: { width: 52, height: 52, borderRadius: 10, borderWidth: 1, borderColor: COLORS.line },
  badgeRow: { flexDirection: 'row', alignItems: 'center', gap: 6, flexWrap: 'wrap', marginBottom: 3 },
  numText: { fontSize: 12, fontWeight: '800', color: COLORS.teal },
  urgentTag: { backgroundColor: '#FEE2E2', paddingHorizontal: 6, paddingVertical: 2, borderRadius: 5 },
  urgentText: { fontSize: 10, fontWeight: '800', color: COLORS.danger },
  svcTitle: { fontSize: 15, fontWeight: '800', color: COLORS.ink },
  subText: { fontSize: 12, color: COLORS.inkSoft, marginTop: 2 },
  infoBox: {
    backgroundColor: COLORS.cream,
    borderRadius: 8,
    borderWidth: 1,
    borderColor: COLORS.line,
    padding: 10,
    gap: 5,
    marginBottom: 10,
  },
  infoRow: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  infoText: { flex: 1, fontSize: 12.5, color: COLORS.ink },
  callLink: { fontSize: 12.5, fontWeight: '800', color: COLORS.teal },
  doneBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    backgroundColor: '#DCFCE7',
    padding: 9,
    borderRadius: 8,
  },
  doneText: { fontSize: 12.5, fontWeight: '700', color: COLORS.success },
  modalBackdrop: { flex: 1, backgroundColor: 'rgba(8,26,40,0.58)', justifyContent: 'flex-end' },
  modalBox: { backgroundColor: COLORS.paper, borderTopLeftRadius: 20, borderTopRightRadius: 20, padding: 18, paddingBottom: 28 },
  modalTitle: { fontSize: 17, fontWeight: '800', color: COLORS.ink, marginBottom: 4 },
  modalSub: { fontSize: 13, color: COLORS.inkSoft, marginBottom: 12 },
  checkRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 10,
    padding: 11,
    borderRadius: 10,
    borderWidth: 1,
    borderColor: COLORS.line,
    backgroundColor: COLORS.cream,
    marginBottom: 8,
  },
  checkRowActive: { borderColor: COLORS.teal, backgroundColor: '#EDF7F5' },
  checkbox: {
    width: 20,
    height: 20,
    borderRadius: 5,
    borderWidth: 1.5,
    borderColor: COLORS.inkSoft,
    alignItems: 'center',
    justifyContent: 'center',
  },
  checkboxChecked: { backgroundColor: COLORS.teal, borderColor: COLORS.teal },
  checkLabel: { flex: 1, fontSize: 12.5, color: COLORS.ink, lineHeight: 18 },
});
