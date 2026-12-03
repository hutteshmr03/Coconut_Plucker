import React, { useState, useCallback, useEffect } from 'react';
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
  Text,
  TextInput,
  View,
} from 'react-native';
import {
  Search,
  UserPlus,
  PhoneCall,
  Phone,
  Check,
  MapPin,
  ChevronRight,
  Hammer,
  ClipboardList,
} from 'lucide-react-native';
import { FONTS, useThemeColors } from '../../theme/colors';
import { adminAPI, servicesAPI } from '../../services/api';
import { getServiceImageSource } from '../../utils/serviceImages';
import { Badge, Card, EmptyState, LoadingSpinner, PrimaryButton } from '../../components/ui';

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
  const c = useThemeColors();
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
    ...(pendingCallCount > 0 ? [{ key: 'pending_call', label: `📞 Urgent Call Needed (${pendingCallCount})` }] : []),
    { key: 'requested', label: `Pending Assignment (${bookings.filter((b) => b.status === 'requested').length})` },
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
    <View style={[styles.page, { backgroundColor: c.cream }]}>
      <ScrollView
        horizontal
        showsHorizontalScrollIndicator={false}
        style={[styles.tabStrip, { borderBottomColor: c.line }]}
        contentContainerStyle={{ paddingHorizontal: 18, paddingVertical: 4, gap: 8, alignItems: 'center' }}
      >
        {tabs.map((tab) => {
          const active = statusFilter === tab.key;
          return (
            <Pressable
              key={tab.key}
              style={[
                styles.tabPill,
                { borderColor: active ? c.navy : c.line, backgroundColor: active ? c.navy : c.paper },
              ]}
              onPress={() => setStatusFilter(tab.key)}
            >
              <Text style={[styles.tabText, { color: active ? '#FFFFFF' : c.inkSoft }]}>
                {tab.label}
              </Text>
            </Pressable>
          );
        })}
      </ScrollView>

      <View style={[styles.searchWrap, { backgroundColor: c.paper, borderColor: c.line }]}>
        <Search size={16} color={c.inkSoft} />
        <TextInput
          style={[styles.searchInput, { color: c.ink }]}
          placeholder="Search by booking #, customer, service, or Taluka..."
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
              loadData();
            }}
          />
        }
        ListEmptyComponent={
          <EmptyState
            icon={ClipboardList}
            title="No bookings match this filter"
            message="Try clearing your search or switching status filters."
          />
        }
        renderItem={({ item: b }) => {
          const svc = services.find((s) => s.id === b.service_id);
          const pro = professionals.find((p) => p.id === b.professional_id);
          const needsUrgentCall =
            b.booking_type === 'urgent' && !b.call_confirmed && b.status === 'requested';
          const amount = Number(b.actual_amount || b.quote_amount || 0);

          return (
            <Card style={styles.card}>
              <View style={styles.cardTop}>
                <Image
                  source={getServiceImageSource(svc || { name: b.service_name })}
                  style={[styles.thumb, { borderColor: c.line }]}
                />
                <View style={{ flex: 1 }}>
                  <View style={styles.badgeRow}>
                    <Text style={[styles.numText, { color: c.teal }]}>{b.booking_number}</Text>
                    <Badge status={b.status} />
                    {b.booking_type === 'urgent' && (
                      <View style={styles.urgentTag}>
                        <Text style={styles.urgentText}>⚡ URGENT</Text>
                      </View>
                    )}
                  </View>
                  <Text style={[styles.svcName, { color: c.ink }]}>
                    {svc?.name || b.service_name || 'Service'}
                  </Text>
                  <Text style={[styles.dateLine, { color: c.inkSoft }]}>
                    {formatBookingShortDate(b.scheduled_at || b.scheduled_date)}
                  </Text>
                </View>
                <Text style={[styles.amount, { color: c.ink }]}>₹{amount.toFixed(0)}</Text>
              </View>

              <View style={[styles.metaBox, { backgroundColor: c.cream, borderColor: c.line }]}>
                <View style={styles.metaRow}>
                  <Phone size={13} color={c.inkSoft} />
                  <Text style={[styles.metaText, { color: c.ink }]}>
                    {b.customer_name || 'Customer'} {b.customer_phone ? `· ${b.customer_phone}` : ''}
                  </Text>
                  {b.customer_phone && (
                    <Pressable onPress={() => Linking.openURL(`tel:${b.customer_phone}`)}>
                      <Text style={[styles.callLink, { color: c.teal }]}>Call</Text>
                    </Pressable>
                  )}
                </View>
                <View style={styles.metaRow}>
                  <MapPin size={13} color={c.inkSoft} />
                  <Text style={[styles.metaText, { color: c.ink }]}>
                    {b.address ? `${b.address}, ` : ''}{b.taluka} · {b.tree_count || b.quantity || 1} units
                  </Text>
                </View>
                {pro && (
                  <View style={styles.metaRow}>
                    <Hammer size={13} color={c.teal} />
                    <Text style={[styles.metaText, { color: c.teal, fontFamily: FONTS.bodyBold }]}>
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
                    icon={PhoneCall}
                    loading={actingId === b.id}
                    onPress={() => handleConfirmCall(b.id)}
                    style={{ flex: 1 }}
                  />
                )}

                {b.status === 'completed' ? (
                  <View style={styles.completedBadge}>
                    <Check size={15} color={c.success} strokeWidth={3} />
                    <Text style={[styles.completedText, { color: c.success }]}>✓ Completed</Text>
                  </View>
                ) : (
                  <PrimaryButton
                    title={b.professional_id ? 'Reassign Climber' : 'Assign Climber'}
                    variant={b.professional_id ? 'navy' : 'primary'}
                    size="sm"
                    icon={UserPlus}
                    onPress={() => setAssignModalBooking(b)}
                    style={{ flex: 1 }}
                  />
                )}
              </View>
            </Card>
          );
        }}
      />

      {/* Assign Climber Bottom Sheet Modal */}
      <Modal
        visible={!!assignModalBooking}
        transparent
        animationType="slide"
        onRequestClose={() => setAssignModalBooking(null)}
      >
        <View style={styles.modalBackdrop}>
          <View style={[styles.modalBox, { backgroundColor: c.paper }]}>
            <Text style={[styles.modalTitle, { color: c.ink }]}>Assign Verified Climber</Text>
            <Text style={[styles.modalSub, { color: c.inkSoft }]}>
              {assignModalBooking?.booking_number} · {assignModalBooking?.taluka}
            </Text>
            <ScrollView style={{ maxHeight: 340 }}>
              {sortedModalPros.length === 0 ? (
                <Text style={[styles.emptyPros, { color: c.inkSoft }]}>
                  No approved climbers available yet. Approve climbers in Workforce.
                </Text>
              ) : (
                sortedModalPros.map((pro) => {
                  const sameZone = pro.taluka === assignModalBooking?.taluka;
                  return (
                    <Pressable
                      key={pro.id}
                      style={[
                        styles.proPickRow,
                        { backgroundColor: c.cream, borderColor: c.line },
                        sameZone && { borderColor: c.teal, backgroundColor: c.tealSoft },
                      ]}
                      onPress={() => handleAssignClimber(pro.id)}
                      disabled={actingId === assignModalBooking?.id}
                    >
                      <View style={{ flex: 1 }}>
                        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
                          <Text style={[styles.proPickName, { color: c.ink }]}>{pro.full_name}</Text>
                          {sameZone && (
                            <View style={[styles.zoneTag, { backgroundColor: c.tealSoft }]}>
                              <Text style={[styles.zoneTagText, { color: c.teal }]}>Same Taluka</Text>
                            </View>
                          )}
                        </View>
                        <Text style={[styles.proPickMeta, { color: c.inkSoft }]}>
                          {pro.taluka} · {pro.phone} · {pro.experience_years || 0} yrs exp
                        </Text>
                      </View>
                      <ChevronRight size={18} color={c.teal} />
                    </Pressable>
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
  page: { flex: 1 },
  tabStrip: { flexGrow: 0, paddingVertical: 6, borderBottomWidth: 1 },
  tabPill: { minHeight: 36, paddingHorizontal: 14, paddingVertical: 8, borderRadius: 99, borderWidth: 1, justifyContent: 'center' },
  tabText: { fontSize: 12.5, lineHeight: 18, fontFamily: FONTS.bodyBold },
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
  searchInput: { flex: 1, fontSize: 13.5, fontFamily: FONTS.body },
  listContent: { padding: 18, paddingBottom: 80 },
  card: { marginBottom: 12 },
  cardTop: { flexDirection: 'row', gap: 10, alignItems: 'center', marginBottom: 10 },
  thumb: { width: 48, height: 48, borderRadius: 9, borderWidth: 1 },
  badgeRow: { flexDirection: 'row', alignItems: 'center', gap: 6, flexWrap: 'wrap', marginBottom: 2 },
  numText: { fontSize: 12, fontFamily: FONTS.monoSemi },
  urgentTag: { backgroundColor: '#FEE2E2', paddingHorizontal: 5, paddingVertical: 1.5, borderRadius: 4 },
  urgentText: { fontSize: 9.5, fontFamily: FONTS.bodyBold, color: '#B3402C' },
  svcName: { fontSize: 14.5, fontFamily: FONTS.display },
  dateLine: { fontSize: 11.5, fontFamily: FONTS.body, marginTop: 1 },
  amount: { fontSize: 15, fontFamily: FONTS.monoBold },
  metaBox: { borderRadius: 8, borderWidth: 1, padding: 9, gap: 5, marginBottom: 10 },
  metaRow: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  metaText: { flex: 1, fontSize: 12, fontFamily: FONTS.body },
  callLink: { fontSize: 12, fontFamily: FONTS.bodyBold },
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
  completedText: { fontSize: 12.5, fontFamily: FONTS.bodyBold },
  modalBackdrop: { flex: 1, backgroundColor: 'rgba(8,26,40,0.6)', justifyContent: 'flex-end' },
  modalBox: { borderTopLeftRadius: 20, borderTopRightRadius: 20, padding: 20, paddingBottom: 28 },
  modalTitle: { fontSize: 17, fontFamily: FONTS.display },
  modalSub: { fontSize: 12.5, fontFamily: FONTS.body, marginBottom: 12, marginTop: 2 },
  emptyPros: { fontSize: 13, fontFamily: FONTS.body, textAlign: 'center', paddingVertical: 20 },
  proPickRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    padding: 12,
    borderRadius: 10,
    borderWidth: 1,
    marginBottom: 8,
  },
  proPickName: { fontSize: 14, fontFamily: FONTS.bodyBold },
  zoneTag: { paddingHorizontal: 6, paddingVertical: 2, borderRadius: 4 },
  zoneTagText: { fontSize: 10, fontFamily: FONTS.bodyBold },
  proPickMeta: { fontSize: 12, fontFamily: FONTS.body, marginTop: 2 },
});
