import React, { useState, useCallback, useEffect } from 'react';
import {
  View,
  Text,
  ScrollView,
  StyleSheet,
  TouchableOpacity,
  Image,
  Modal,
  Alert,
  Linking,
  RefreshControl,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { COLORS } from '../../theme/colors';
import { professionalAPI, servicesAPI } from '../../services/api';
import { useAuth } from '../../context/AuthContext';
import { useLanguage } from '../../context/LanguageContext';
import { getServiceImageSource } from '../../utils/serviceImages';
import { Card, Badge, PrimaryButton, EmptyState, LoadingSpinner } from '../../components/ui';

const SAFETY_ITEMS = [
  'Full-body climbing harness, lanyards, and carabiners inspected for wear',
  'Safety helmet, non-slip climbing boots, and grip gloves securely worn',
  'Ground perimeter clear of bystanders, vehicles, and pets',
  'Trunk condition tested for termite hollows, rot, or high-voltage lines',
  'Spotter / ground helper briefed on emergency lowering protocol',
];

export function ProDashboardScreen({ onNavigateJobs }) {
  const { user } = useAuth();
  const { t } = useLanguage();
  const [profile, setProfile] = useState(null);
  const [bookings, setBookings] = useState([]);
  const [services, setServices] = useState([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);

  const [safetyModalBooking, setSafetyModalBooking] = useState(null);
  const [safetyChecks, setSafetyChecks] = useState({});
  const [actingId, setActingId] = useState(null);

  const loadAll = useCallback(async () => {
    try {
      const [prof, jobs, svcs] = await Promise.all([
        professionalAPI.getProfile().catch(() => null),
        professionalAPI.getMyBookings().catch(() => []),
        servicesAPI.getActiveServices().catch(() => []),
      ]);
      setProfile(prof);
      setBookings(Array.isArray(jobs) ? jobs : []);
      setServices(Array.isArray(svcs) ? svcs : []);
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, []);

  useEffect(() => {
    loadAll();
  }, [loadAll]);

  const openSafetyModal = (booking) => {
    setSafetyChecks({});
    setSafetyModalBooking(booking);
  };

  const toggleCheck = (idx) => {
    setSafetyChecks((prev) => ({ ...prev, [idx]: !prev[idx] }));
  };

  const allChecked = SAFETY_ITEMS.every((_, idx) => !!safetyChecks[idx]);

  const handleConfirmStart = async () => {
    if (!safetyModalBooking || !allChecked) return;
    const id = safetyModalBooking.id;
    setActingId(id);
    try {
      await professionalAPI.startBooking(id);
      setSafetyModalBooking(null);
      await loadAll();
    } catch (err) {
      Alert.alert('Could Not Start Job', err.message || 'Please try again.');
    } finally {
      setActingId(null);
    }
  };

  const handleComplete = (booking) => {
    Alert.alert(
      'Mark Job Completed',
      `Confirm that booking ${booking.booking_number} is safely completed?`,
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Complete Job',
          onPress: async () => {
            setActingId(booking.id);
            try {
              await professionalAPI.completeBooking(booking.id);
              await loadAll();
            } catch (err) {
              Alert.alert('Error', err.message || 'Could not complete job.');
            } finally {
              setActingId(null);
            }
          },
        },
      ]
    );
  };

  if (loading) {
    return <LoadingSpinner label="Loading climber dashboard..." />;
  }

  const proStatus = profile?.status || user?.status || 'pending_verification';
  const activeJobs = bookings.filter((b) => b.status === 'assigned' || b.status === 'in_progress');
  const completedJobs = bookings.filter((b) => b.status === 'completed');

  return (
    <ScrollView
      style={styles.page}
      contentContainerStyle={styles.content}
      refreshControl={<RefreshControl refreshing={refreshing} onRefresh={() => { setRefreshing(true); loadAll(); }} />}
    >
      {/* Verification Status Banner */}
      {proStatus !== 'approved' ? (
        <View style={styles.warnBanner}>
          <Ionicons name="time-outline" size={20} color="#92400E" />
          <View style={{ flex: 1 }}>
            <Text style={styles.warnTitle}>
              {proStatus === 'rejected' ? 'Account Not Approved' : 'Verification Pending'}
            </Text>
            <Text style={styles.warnSub}>
              {proStatus === 'rejected'
                ? 'Please contact Paddeli Goa Operations for profile review.'
                : 'Your climber profile is under admin verification. You will receive job assignments once approved.'}
            </Text>
          </View>
        </View>
      ) : (
        <View style={styles.okBanner}>
          <Ionicons name="shield-checkmark" size={18} color={COLORS.success} />
          <Text style={styles.okText}>Verified Active Climber · Ready for Goa dispatch</Text>
        </View>
      )}

      {/* Clean White KPI Stat Grid (no top accent bars) */}
      <View style={styles.statGrid}>
        <View style={styles.statCard}>
          <Text style={styles.statLabel}>Active Assigned</Text>
          <Text style={styles.statValue}>{activeJobs.length}</Text>
          <Text style={styles.statFoot}>assigned & in progress</Text>
        </View>
        <View style={styles.statCard}>
          <Text style={styles.statLabel}>Completed Jobs</Text>
          <Text style={styles.statValue}>{completedJobs.length}</Text>
          <Text style={styles.statFoot}>verified finishes</Text>
        </View>
        <View style={styles.statCard}>
          <Text style={styles.statLabel}>Experience</Text>
          <Text style={styles.statValue}>{profile?.experience_years || 0} yrs</Text>
          <Text style={styles.statFoot}>climbing record</Text>
        </View>
        <View style={styles.statCard}>
          <Text style={styles.statLabel}>Base Taluka</Text>
          <Text style={[styles.statValue, { fontSize: 17 }]} numberOfLines={1}>
            {profile?.taluka || user?.taluka || 'North Goa'}
          </Text>
          <Text style={styles.statFoot}>service zone</Text>
        </View>
      </View>

      {/* Active Jobs Queue */}
      <View style={styles.sectionHeader}>
        <Text style={styles.sectionTitle}>{t('Today’s Assigned Jobs')}</Text>
        {onNavigateJobs && (
          <TouchableOpacity onPress={onNavigateJobs}>
            <Text style={styles.linkText}>View All ({bookings.length})</Text>
          </TouchableOpacity>
        )}
      </View>

      {activeJobs.length === 0 ? (
        <EmptyState
          icon="checkmark-circle-outline"
          title="No active jobs assigned right now"
          subtitle="When Admin dispatches a booking to you, it will appear here."
          actionLabel={onNavigateJobs ? 'View Job History' : undefined}
          onAction={onNavigateJobs}
        />
      ) : (
        activeJobs.map((job) => {
          const svc = services.find((s) => s.id === job.service_id);
          const isWorking = job.status === 'in_progress';
          const isUrgent = job.booking_type === 'urgent';
          return (
            <Card key={job.id} style={styles.jobCard}>
              <View style={styles.jobTop}>
                <Image source={getServiceImageSource(svc || { name: job.service_name })} style={styles.thumb} />
                <View style={{ flex: 1 }}>
                  <View style={styles.badgeRow}>
                    <Text style={styles.jobNum}>{job.booking_number}</Text>
                    <Badge status={job.status} />
                    {isUrgent && (
                      <View style={styles.urgentTag}>
                        <Text style={styles.urgentText}>⚡ URGENT</Text>
                      </View>
                    )}
                  </View>
                  <Text style={styles.svcName}>{svc?.name || job.service_name || 'Tree Care Service'}</Text>
                  <Text style={styles.metaLine}>
                    {job.scheduled_date} · {job.scheduled_time_slot}
                  </Text>
                </View>
              </View>

              <View style={styles.detailBox}>
                <View style={styles.detailRow}>
                  <Ionicons name="person-outline" size={14} color={COLORS.inkSoft} />
                  <Text style={styles.detailText}>
                    {job.customer_name || 'Customer'}
                    {job.customer_phone ? ` · ${job.customer_phone}` : ''}
                  </Text>
                  {job.customer_phone && (
                    <TouchableOpacity
                      style={styles.callBtn}
                      onPress={() => Linking.openURL(`tel:${job.customer_phone}`)}
                    >
                      <Ionicons name="call" size={13} color={COLORS.teal} />
                      <Text style={styles.callBtnText}>Call</Text>
                    </TouchableOpacity>
                  )}
                </View>
                <View style={styles.detailRow}>
                  <Ionicons name="location-outline" size={14} color={COLORS.inkSoft} />
                  <Text style={styles.detailText}>
                    {job.address || 'Address provided'}, {job.taluka} · {job.quantity || 1} units
                  </Text>
                </View>
              </View>

              <View style={styles.actionsRow}>
                {!isWorking ? (
                  <PrimaryButton
                    title="Start Job (Safety Check)"
                    variant="teal"
                    loading={actingId === job.id}
                    onPress={() => openSafetyModal(job)}
                    style={{ flex: 1 }}
                  />
                ) : (
                  <PrimaryButton
                    title="Mark Job Completed"
                    variant="navy"
                    loading={actingId === job.id}
                    onPress={() => handleComplete(job)}
                    style={{ flex: 1 }}
                  />
                )}
              </View>
            </Card>
          );
        })
      )}

      {/* Pre-Climb Safety Verification Checklist Modal */}
      <Modal
        visible={!!safetyModalBooking}
        transparent
        animationType="slide"
        onRequestClose={() => setSafetyModalBooking(null)}
      >
        <View style={styles.modalBackdrop}>
          <View style={styles.modalBox}>
            <View style={styles.modalHeader}>
              <Ionicons name="shield-checkmark" size={20} color={COLORS.teal} />
              <Text style={styles.modalTitle}>Pre-Climb Safety Verification</Text>
            </View>
            <Text style={styles.modalSub}>
              Complete all 5 mandatory checks before climbing for{' '}
              <Text style={{ fontWeight: '800' }}>{safetyModalBooking?.booking_number}</Text>.
            </Text>

            <ScrollView style={{ maxHeight: 320 }}>
              {SAFETY_ITEMS.map((item, idx) => {
                const checked = !!safetyChecks[idx];
                return (
                  <TouchableOpacity
                    key={idx}
                    style={[styles.checkRow, checked && styles.checkRowActive]}
                    onPress={() => toggleCheck(idx)}
                  >
                    <View style={[styles.checkbox, checked && styles.checkboxChecked]}>
                      {checked && <Ionicons name="checkmark" size={14} color="#FFF" />}
                    </View>
                    <Text style={styles.checkLabel}>{item}</Text>
                  </TouchableOpacity>
                );
              })}
            </ScrollView>

            <View style={styles.modalActions}>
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
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  page: { flex: 1, backgroundColor: COLORS.cream },
  content: { padding: 14, paddingBottom: 32 },
  warnBanner: {
    flexDirection: 'row',
    gap: 10,
    backgroundColor: '#FEF3C7',
    borderWidth: 1,
    borderColor: '#FDE68A',
    borderRadius: 10,
    padding: 12,
    marginBottom: 14,
  },
  warnTitle: { fontSize: 13.5, fontWeight: '800', color: '#92400E' },
  warnSub: { fontSize: 12, color: '#92400E', marginTop: 2, lineHeight: 17 },
  okBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    backgroundColor: '#DCFCE7',
    borderWidth: 1,
    borderColor: '#BBF7D0',
    borderRadius: 10,
    paddingVertical: 10,
    paddingHorizontal: 12,
    marginBottom: 14,
  },
  okText: { fontSize: 12.5, fontWeight: '700', color: '#166534' },
  statGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 10,
    marginBottom: 18,
  },
  statCard: {
    width: '48.2%',
    backgroundColor: COLORS.paper,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: COLORS.line,
    padding: 14,
  },
  statLabel: { fontSize: 11.5, fontWeight: '700', color: COLORS.inkSoft, textTransform: 'uppercase' },
  statValue: { fontSize: 22, fontWeight: '800', color: COLORS.ink, marginTop: 4 },
  statFoot: { fontSize: 11.5, color: COLORS.inkSoft, marginTop: 2 },
  sectionHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 10 },
  sectionTitle: { fontSize: 16, fontWeight: '800', color: COLORS.ink },
  linkText: { fontSize: 13, fontWeight: '700', color: COLORS.teal },
  jobCard: { marginBottom: 12 },
  jobTop: { flexDirection: 'row', gap: 12, alignItems: 'center', marginBottom: 10 },
  thumb: { width: 52, height: 52, borderRadius: 10, borderWidth: 1, borderColor: COLORS.line },
  badgeRow: { flexDirection: 'row', alignItems: 'center', gap: 6, flexWrap: 'wrap', marginBottom: 3 },
  jobNum: { fontSize: 12, fontWeight: '800', color: COLORS.teal },
  urgentTag: { backgroundColor: '#FEE2E2', paddingHorizontal: 6, paddingVertical: 2, borderRadius: 5 },
  urgentText: { fontSize: 10, fontWeight: '800', color: COLORS.danger },
  svcName: { fontSize: 15, fontWeight: '800', color: COLORS.ink },
  metaLine: { fontSize: 12, color: COLORS.inkSoft, marginTop: 2 },
  detailBox: {
    backgroundColor: COLORS.cream,
    borderRadius: 8,
    borderWidth: 1,
    borderColor: COLORS.line,
    padding: 10,
    gap: 6,
    marginBottom: 10,
  },
  detailRow: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  detailText: { flex: 1, fontSize: 12.5, color: COLORS.ink },
  callBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    backgroundColor: COLORS.tealPale,
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 6,
  },
  callBtnText: { fontSize: 11.5, fontWeight: '800', color: COLORS.teal },
  actionsRow: { flexDirection: 'row', gap: 8 },
  modalBackdrop: {
    flex: 1,
    backgroundColor: 'rgba(8,26,40,0.58)',
    justifyContent: 'flex-end',
  },
  modalBox: {
    backgroundColor: COLORS.paper,
    borderTopLeftRadius: 20,
    borderTopRightRadius: 20,
    padding: 18,
    paddingBottom: 28,
  },
  modalHeader: { flexDirection: 'row', alignItems: 'center', gap: 8, marginBottom: 6 },
  modalTitle: { fontSize: 17, fontWeight: '800', color: COLORS.ink },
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
  checkRowActive: {
    borderColor: COLORS.teal,
    backgroundColor: '#EDF7F5',
  },
  checkbox: {
    width: 20,
    height: 20,
    borderRadius: 5,
    borderWidth: 1.5,
    borderColor: COLORS.inkSoft,
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: 1,
  },
  checkboxChecked: {
    backgroundColor: COLORS.teal,
    borderColor: COLORS.teal,
  },
  checkLabel: { flex: 1, fontSize: 12.5, color: COLORS.ink, lineHeight: 18 },
  modalActions: { flexDirection: 'row', gap: 10, marginTop: 12 },
});
