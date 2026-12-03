import React, { useState, useCallback, useEffect } from 'react';
import {
  View,
  Text,
  FlatList,
  StyleSheet,
  TouchableOpacity,
  TextInput,
  ScrollView,
  Image,
  Modal,
  Alert,
  Linking,
  RefreshControl,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { COLORS } from '../../theme/colors';
import { adminAPI, servicesAPI } from '../../services/api';
import { getServiceImageSource } from '../../utils/serviceImages';
import { Card, Badge, PrimaryButton, EmptyState, LoadingSpinner } from '../../components/ui';

function formatBookingShortDate(rawDate) {
  if (!rawDate) return '—';
  const d = new Date(rawDate);
  if (Number.isNaN(d.getTime())) return String(rawDate);
  const weekday = d.toLocaleDateString('en-IN', { weekday: 'short' }).toUpperCase();
  const dd = String(d.getDate()).padStart(2, '0');
  const mm = String(d.getMonth() + 1).padStart(2, '0');
  const yyyy = d.getFullYear();
  return `${weekday}, ${dd}/${mm}/${yyyy}`;
}

export function AdminBookingsScreen() {
  const [bookings, setBookings] = useState([]);
  const [services, setServices] = useState([]);
  const [professionals, setProfessionals] = useState([]);
  const [statusFilter, setStatusFilter] = useState('all');
  const [searchQuery, setSearchQuery] = useState('');
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);

  const [assignModalBooking, setAssignModalBooking] = useState(null);
  const [actingId, setActingId] = useState(null);

  const loadData = useCallback(async () => {
    try {
      const [bk, pros, svcs] = await Promise.all([
        adminAPI.getAllBookings().catch(() => []),
        adminAPI.getProfessionals().catch(() => []),
        servicesAPI.getAllServicesAdmin().catch(() => []),
      ]);
      setBookings(Array.isArray(bk) ? bk : []);
      setProfessionals(Array.isArray(pros) ? pros : []);
      setServices(Array.isArray(svcs) ? svcs : []);
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, []);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const pendingCallCount = bookings.filter(
    (b) => b.booking_type === 'urgent' && !b.call_confirmed && b.status === 'requested'
  ).length;

  const tabs = [
    { key: 'all', label: `All (${bookings.length})` },
    ...(pendingCallCount > 0 ? [{ key: 'pending_call', label: `📞 Urgent Call (${pendingCallCount})` }] : []),
    { key: 'requested', label: `Pending (${bookings.filter((b) => b.status === 'requested').length})` },
    { key: 'assigned', label: `Assigned (${bookings.filter((b) => b.status === 'assigned').length})` },
    { key: 'in_progress', label: `In Progress (${bookings.filter((b) => b.status === 'in_progress').length})` },
    { key: 'completed', label: `Completed (${bookings.filter((b) => b.status === 'completed').length})` },
  ];

  const filtered = bookings
    .filter((b) => {
      if (statusFilter === 'pending_call') {
        return b.booking_type === 'urgent' && !b.call_confirmed && b.status === 'requested';
      }
      if (statusFilter !== 'all' && b.status !== statusFilter) return false;
      if (!searchQuery.trim()) return true;
      const q = searchQuery.toLowerCase();
      const svc = services.find((s) => s.id === b.service_id);
      const pro = professionals.find((p) => p.id === b.professional_id);
      return (
        (b.booking_number || '').toLowerCase().includes(q) ||
        (b.taluka || '').toLowerCase().includes(q) ||
        (b.customer_name || '').toLowerCase().includes(q) ||
        (svc?.name || b.service_name || '').toLowerCase().includes(q) ||
        (pro?.full_name || '').toLowerCase().includes(q)
      );
    })
    .sort((a, b) => new Date(b.created_at || 0) - new Date(a.created_at || 0));

  const handleConfirmCall = async (bookingId) => {
    setActingId(bookingId);
    try {
      await adminAPI.confirmBookingCall(bookingId);
      await loadData();
    } catch (err) {
      Alert.alert('Error', err.message || 'Could not confirm urgent call.');
    } finally {
      setActingId(null);
    }
  };

  const handleAssignClimber = async (proId) => {
    if (!assignModalBooking) return;
    setActingId(assignModalBooking.id);
    try {
      await adminAPI.assignBooking(assignModalBooking.id, proId);
      setAssignModalBooking(null);
      await loadData();
    } catch (err) {
      Alert.alert('Assignment Failed', err.message || 'Could not assign climber.');
    } finally {
      setActingId(null);
    }
  };

  const approvedPros = professionals.filter((p) => p.status === 'approved');
  const sortedModalPros = [...approvedPros].sort((a, b) => {
    const aMatch = a.taluka === assignModalBooking?.taluka ? 1 : 0;
    const bMatch = b.taluka === assignModalBooking?.taluka ? 1 : 0;
    return bMatch - aMatch;
  });

  if (loading) return <LoadingSpinner label="Loading booking operations..." />;

  return (
    <View style={styles.page}>
      <ScrollView
        horizontal
        showsHorizontalScrollIndicator={false}
        style={styles.tabStrip}
        contentContainerStyle={{ paddingHorizontal: 14, gap: 8, alignItems: 'center' }}
      >
        {tabs.map((tab) => {
          const active = statusFilter === tab.key;
          return (
            <TouchableOpacity
              key={tab.key}
              style={[styles.tabPill, active && styles.tabPillActive]}
              onPress={() => setStatusFilter(tab.key)}
            >
              <Text style={[styles.tabText, active && styles.tabTextActive]}>{tab.label}</Text>
            </TouchableOpacity>
          );
        })}
      </ScrollView>

      <View style={styles.searchWrap}>
        <Ionicons name="search" size={16} color={COLORS.inkSoft} />
        <TextInput
          style={styles.searchInput}
          placeholder="Search by booking #, customer, service, or Taluka..."
          placeholderTextColor={COLORS.inkMuted}
          value={searchQuery}
          onChangeText={setSearchQuery}
        />
      </View>

      <FlatList
        data={filtered}
        keyExtractor={(item) => String(item.id)}
        contentContainerStyle={styles.listContent}
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={() => { setRefreshing(true); loadData(); }} />}
        ListEmptyComponent={
          <EmptyState
            icon="clipboard-outline"
            title="No bookings match this filter"
            subtitle="Try clearing your search or switching status filters."
          />
        }
        renderItem={({ item: b }) => {
          const svc = services.find((s) => s.id === b.service_id);
          const pro = professionals.find((p) => p.id === b.professional_id);
          const needsUrgentCall = b.booking_type === 'urgent' && !b.call_confirmed && b.status === 'requested';
          const amount = Number(b.actual_amount || b.quote_amount || 0);

          return (
            <Card style={styles.card}>
              <View style={styles.cardTop}>
                <Image source={getServiceImageSource(svc || { name: b.service_name })} style={styles.thumb} />
                <View style={{ flex: 1 }}>
                  <View style={styles.badgeRow}>
                    <Text style={styles.numText}>{b.booking_number}</Text>
                    <Badge status={b.status} />
                    {b.booking_type === 'urgent' && (
                      <View style={styles.urgentTag}>
                        <Text style={styles.urgentText}>⚡ URGENT</Text>
                      </View>
                    )}
                  </View>
                  <Text style={styles.svcName}>{svc?.name || b.service_name || 'Service'}</Text>
                  <Text style={styles.dateLine}>
                    {formatBookingShortDate(b.scheduled_date)} · {b.scheduled_time_slot}
                  </Text>
                </View>
                <Text style={styles.amount}>₹{amount.toFixed(0)}</Text>
              </View>

              <View style={styles.metaBox}>
                <View style={styles.metaRow}>
                  <Ionicons name="person-outline" size={14} color={COLORS.inkSoft} />
                  <Text style={styles.metaText}>
                    {b.customer_name || 'Customer'} {b.customer_phone ? `· ${b.customer_phone}` : ''}
                  </Text>
                  {b.customer_phone && (
                    <TouchableOpacity onPress={() => Linking.openURL(`tel:${b.customer_phone}`)}>
                      <Text style={styles.callLink}>Call</Text>
                    </TouchableOpacity>
                  )}
                </View>
                <View style={styles.metaRow}>
                  <Ionicons name="location-outline" size={14} color={COLORS.inkSoft} />
                  <Text style={styles.metaText}>
                    {b.address ? `${b.address}, ` : ''}{b.taluka} · {b.quantity || 1} units
                  </Text>
                </View>
                {pro && (
                  <View style={styles.metaRow}>
                    <Ionicons name="hammer-outline" size={14} color={COLORS.teal} />
                    <Text style={[styles.metaText, { color: COLORS.teal, fontWeight: '700' }]}>
                      Climber: {pro.full_name} ({pro.phone})
                    </Text>
                  </View>
                )}
              </View>

              <View style={styles.actionsRow}>
                {needsUrgentCall && (
                  <PrimaryButton
                    title="Confirm Call"
                    variant="gold"
                    size="sm"
                    loading={actingId === b.id}
                    onPress={() => handleConfirmCall(b.id)}
                    style={{ flex: 1 }}
                  />
                )}

                {b.status === 'completed' ? (
                  <View style={styles.completedBadge}>
                    <Ionicons name="checkmark-circle" size={15} color={COLORS.success} />
                    <Text style={styles.completedText}>✓ Completed</Text>
                  </View>
                ) : (
                  <PrimaryButton
                    title={b.professional_id ? 'Reassign Climber' : 'Assign Climber'}
                    variant={b.professional_id ? 'navy' : 'teal'}
                    size="sm"
                    onPress={() => setAssignModalBooking(b)}
                    style={{ flex: 1 }}
                  />
                )}
              </View>
            </Card>
          );
        }}
      />

      {/* Assign Climber Modal */}
      <Modal
        visible={!!assignModalBooking}
        transparent
        animationType="slide"
        onRequestClose={() => setAssignModalBooking(null)}
      >
        <View style={styles.modalBackdrop}>
          <View style={styles.modalBox}>
            <Text style={styles.modalTitle}>Assign Verified Climber</Text>
            <Text style={styles.modalSub}>
              {assignModalBooking?.booking_number} · {assignModalBooking?.taluka}
            </Text>
            <ScrollView style={{ maxHeight: 340 }}>
              {sortedModalPros.length === 0 ? (
                <Text style={styles.emptyPros}>No approved climbers available yet. Approve climbers in Workforce.</Text>
              ) : (
                sortedModalPros.map((pro) => {
                  const sameZone = pro.taluka === assignModalBooking?.taluka;
                  return (
                    <TouchableOpacity
                      key={pro.id}
                      style={[styles.proPickRow, sameZone && styles.proPickHighlight]}
                      onPress={() => handleAssignClimber(pro.id)}
                      disabled={actingId === assignModalBooking?.id}
                    >
                      <View style={{ flex: 1 }}>
                        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
                          <Text style={styles.proPickName}>{pro.full_name}</Text>
                          {sameZone && (
                            <View style={styles.zoneTag}>
                              <Text style={styles.zoneTagText}>Same Taluka</Text>
                            </View>
                          )}
                        </View>
                        <Text style={styles.proPickMeta}>
                          {pro.taluka} · {pro.phone} · {pro.experience_years || 0} yrs exp
                        </Text>
                      </View>
                      <Ionicons name="chevron-forward" size={18} color={COLORS.teal} />
                    </TouchableOpacity>
                  );
                })
              )}
            </ScrollView>
            <PrimaryButton
              title="Close"
              variant="ghost"
              onPress={() => setAssignModalBooking(null)}
              style={{ marginTop: 12 }}
            />
          </View>
        </View>
      </Modal>
    </View>
  );
}

const styles = StyleSheet.create({
  page: { flex: 1, backgroundColor: COLORS.cream },
  tabStrip: { maxHeight: 52, paddingVertical: 8, borderBottomWidth: 1, borderBottomColor: COLORS.line },
  tabPill: {
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 99,
    borderWidth: 1,
    borderColor: COLORS.line,
    backgroundColor: COLORS.paper,
  },
  tabPillActive: { backgroundColor: COLORS.navy, borderColor: COLORS.navy },
  tabText: { fontSize: 12, fontWeight: '700', color: COLORS.inkSoft },
  tabTextActive: { color: '#FFFFFF' },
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
  cardTop: { flexDirection: 'row', gap: 10, alignItems: 'center', marginBottom: 10 },
  thumb: { width: 48, height: 48, borderRadius: 9, borderWidth: 1, borderColor: COLORS.line },
  badgeRow: { flexDirection: 'row', alignItems: 'center', gap: 6, flexWrap: 'wrap', marginBottom: 2 },
  numText: { fontSize: 12, fontWeight: '800', color: COLORS.teal },
  urgentTag: { backgroundColor: '#FEE2E2', paddingHorizontal: 5, paddingVertical: 1.5, borderRadius: 4 },
  urgentText: { fontSize: 9.5, fontWeight: '800', color: COLORS.danger },
  svcName: { fontSize: 14.5, fontWeight: '800', color: COLORS.ink },
  dateLine: { fontSize: 11.5, color: COLORS.inkSoft, marginTop: 1 },
  amount: { fontSize: 15, fontWeight: '800', color: COLORS.ink },
  metaBox: {
    backgroundColor: COLORS.cream,
    borderRadius: 8,
    borderWidth: 1,
    borderColor: COLORS.line,
    padding: 9,
    gap: 4,
    marginBottom: 10,
  },
  metaRow: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  metaText: { flex: 1, fontSize: 12, color: COLORS.ink },
  callLink: { fontSize: 12, fontWeight: '800', color: COLORS.teal },
  actionsRow: { flexDirection: 'row', gap: 8, alignItems: 'center' },
  completedBadge: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 5,
    backgroundColor: '#DCFCE7',
    paddingVertical: 8,
    borderRadius: 8,
  },
  completedText: { fontSize: 12.5, fontWeight: '800', color: COLORS.success },
  modalBackdrop: { flex: 1, backgroundColor: 'rgba(8,26,40,0.58)', justifyContent: 'flex-end' },
  modalBox: { backgroundColor: COLORS.paper, borderTopLeftRadius: 20, borderTopRightRadius: 20, padding: 18, paddingBottom: 28 },
  modalTitle: { fontSize: 17, fontWeight: '800', color: COLORS.ink },
  modalSub: { fontSize: 12.5, color: COLORS.inkSoft, marginBottom: 12, marginTop: 2 },
  emptyPros: { fontSize: 13, color: COLORS.inkSoft, textAlign: 'center', paddingVertical: 20 },
  proPickRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    padding: 12,
    borderRadius: 10,
    borderWidth: 1,
    borderColor: COLORS.line,
    backgroundColor: COLORS.cream,
    marginBottom: 8,
  },
  proPickHighlight: { borderColor: COLORS.teal, backgroundColor: '#EDF7F5' },
  proPickName: { fontSize: 14, fontWeight: '800', color: COLORS.ink },
  zoneTag: { backgroundColor: COLORS.tealPale, paddingHorizontal: 6, paddingVertical: 2, borderRadius: 4 },
  zoneTagText: { fontSize: 10, fontWeight: '800', color: COLORS.teal },
  proPickMeta: { fontSize: 12, color: COLORS.inkSoft, marginTop: 2 },
});
