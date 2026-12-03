import React, { useCallback, useEffect, useState } from 'react';
import { Image, RefreshControl, ScrollView, StyleSheet, Text, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { bookingsAPI } from '../../services/api';
import { COLORS } from '../../theme/colors';
import { getServiceImageSource } from '../../utils/serviceImages';
import { Badge, Card, EmptyState, LoadingSpinner, PrimaryButton } from '../../components/ui';

export function CustomerBookingsScreen({ onNewBooking }) {
  const [bookings, setBookings] = useState([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);

  const loadBookings = useCallback(async () => {
    try {
      const list = await bookingsAPI.getMyBookings();
      setBookings(Array.isArray(list) ? list : []);
    } catch {
      // Keep existing state
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, []);

  useEffect(() => {
    loadBookings();
  }, [loadBookings]);

  if (loading) return <LoadingSpinner label="Loading bookings..." />;

  if (bookings.length === 0) {
    return (
      <EmptyState
        title="No Bookings Yet"
        message="You have not requested any tree harvest or trimming services. Book your first service today!"
        actionLabel="Book a Service"
        onAction={onNewBooking}
      />
    );
  }

  return (
    <ScrollView
      contentContainerStyle={{ padding: 14, paddingBottom: 32 }}
      refreshControl={
        <RefreshControl
          refreshing={refreshing}
          onRefresh={() => {
            setRefreshing(true);
            loadBookings();
          }}
        />
      }
    >
      <View style={styles.topRow}>
        <Text style={styles.sectionTitle}>My Bookings & Status History</Text>
        <PrimaryButton title="+ New Booking" variant="gold" style={{ paddingVertical: 8, paddingHorizontal: 12 }} onPress={onNewBooking} />
      </View>

      {bookings.map((b) => {
        const totalAmt = Number(b.quote_amount || 0);
        const schedLabel = b.scheduled_at ? b.scheduled_at.slice(0, 10) : 'Scheduled';
        return (
          <Card key={b.id}>
            <View style={styles.bkHead}>
              <Image source={getServiceImageSource(b)} style={styles.bkThumb} />
              <View style={{ flex: 1, minWidth: 0 }}>
                <Text style={styles.bkTitle}>
                  {b.service_name}{' '}
                  <Text style={{ color: COLORS.teal }}>· {b.booking_number}</Text>
                </Text>
                {b.booking_type === 'urgent' && (
                  <View style={styles.urgentBadge}>
                    <Text style={styles.urgentBadgeText}>⚡ URGENT</Text>
                  </View>
                )}
                <Text style={styles.bkMeta}>
                  {b.tree_count} units · {schedLabel}
                </Text>
              </View>
              <View style={{ alignItems: 'flex-end' }}>
                <Badge status={b.status} />
                <Text style={styles.bkPrice}>₹{totalAmt.toFixed(2)}</Text>
                <Text style={styles.bkPaid}>
                  ✓ {b.payment_status || 'Paid'} · {(b.payment_method || 'UPI').split(' ')[0]}
                </Text>
              </View>
            </View>

            <View style={styles.addrRow}>
              <Ionicons name="location-outline" size={15} color={COLORS.inkSoft} />
              <Text style={styles.addrText}>
                {b.address}, {b.taluka}
              </Text>
            </View>
          </Card>
        );
      })}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  topRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 14, gap: 8 },
  sectionTitle: { fontSize: 16, fontWeight: '800', color: COLORS.ink, flex: 1 },
  bkHead: { flexDirection: 'row', gap: 11, alignItems: 'flex-start' },
  bkThumb: { width: 54, height: 54, borderRadius: 10 },
  bkTitle: { fontSize: 14.5, fontWeight: '800', color: COLORS.ink },
  urgentBadge: {
    alignSelf: 'flex-start',
    marginTop: 4,
    paddingHorizontal: 7,
    paddingVertical: 2,
    borderRadius: 10,
    backgroundColor: '#FEF3C7',
    borderWidth: 1,
    borderColor: '#FDE68A',
  },
  urgentBadgeText: { fontSize: 10, fontWeight: '800', color: '#D97706' },
  bkMeta: { fontSize: 12.5, color: COLORS.inkSoft, marginTop: 4 },
  bkPrice: { fontSize: 14.5, fontWeight: '800', color: COLORS.ink, marginTop: 6 },
  bkPaid: { fontSize: 11, fontWeight: '700', color: COLORS.teal, marginTop: 2 },
  addrRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    marginTop: 10,
    paddingTop: 10,
    borderTopWidth: 1,
    borderTopColor: COLORS.line,
  },
  addrText: { fontSize: 12.5, color: COLORS.inkSoft, flex: 1 },
});
