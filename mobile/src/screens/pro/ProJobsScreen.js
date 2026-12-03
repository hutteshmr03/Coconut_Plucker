import React, { useState, useCallback, useEffect } from 'react';
import {
  Alert,
  FlatList,
  Pressable,
  RefreshControl,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { Briefcase } from 'lucide-react-native';
import { FONTS, useThemeColors } from '../../theme/colors';
import { professionalAPI, servicesAPI } from '../../services/api';
import {
  AssignedJobCard,
  SafetyChecklistModal,
  CompleteJobModal,
} from '../../components/AssignedJobCard';
import { EmptyState, LoadingSpinner } from '../../components/ui';

export function ProJobsScreen() {
  const c = useThemeColors();
  const [bookings, setBookings] = useState([]);
  const [services, setServices] = useState([]);
  const [filter, setFilter] = useState('all');
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);

  const [safetyBooking, setSafetyBooking] = useState(null);
  const [completeBooking, setCompleteBooking] = useState(null);
  const [acting, setActing] = useState(false);

  const loadJobs = useCallback(async () => {
    try {
      const [jobs, svcs] = await Promise.all([
        professionalAPI.getMyBookings().catch(() => []),
        servicesAPI.getActiveServices().catch(() => []),
      ]);
      const sorted = (Array.isArray(jobs) ? jobs : []).sort(
        (a, b) => new Date(b.scheduled_at || 0) - new Date(a.scheduled_at || 0)
      );
      setBookings(sorted);
      setServices(Array.isArray(svcs) ? svcs : []);
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, []);

  useEffect(() => {
    loadJobs();
  }, [loadJobs]);

  const handleConfirmStart = async (bookingId) => {
    setActing(true);
    try {
      await professionalAPI.startBooking(bookingId);
      setSafetyBooking(null);
      await loadJobs();
    } catch (err) {
      Alert.alert('Start Failed', err.message || 'Could not start job.');
    } finally {
      setActing(false);
    }
  };

  const handleConfirmComplete = async (bookingId) => {
    setActing(true);
    try {
      await professionalAPI.completeBooking(bookingId);
      setCompleteBooking(null);
      await loadJobs();
    } catch (err) {
      Alert.alert('Error', err.message || 'Could not complete job.');
    } finally {
      setActing(false);
    }
  };

  if (loading) {
    return <LoadingSpinner label="Loading assigned bookings..." />;
  }

  const filters = [
    { key: 'all', label: `All Assigned (${bookings.length})` },
    { key: 'assigned', label: `Assigned / Ready (${bookings.filter((b) => b.status === 'assigned').length})` },
    { key: 'in_progress', label: `In Progress (${bookings.filter((b) => b.status === 'in_progress').length})` },
    { key: 'completed', label: `Completed (${bookings.filter((b) => b.status === 'completed').length})` },
  ];

  const filtered = bookings.filter((b) => (filter === 'all' ? true : b.status === filter));

  return (
    <View style={[styles.page, { backgroundColor: c.cream }]}>
      <ScrollView
        horizontal
        showsHorizontalScrollIndicator={false}
        style={[styles.filterBar, { borderBottomColor: c.line }]}
        contentContainerStyle={{ paddingHorizontal: 18, paddingVertical: 4, gap: 8, alignItems: 'center' }}
      >
        {filters.map((f) => {
          const active = filter === f.key;
          return (
            <Pressable
              key={f.key}
              onPress={() => setFilter(f.key)}
              style={[
                styles.pill,
                {
                  borderColor: active ? c.navy : c.line,
                  backgroundColor: active ? c.navy : c.paper,
                },
              ]}
            >
              <Text
                style={[
                  styles.pillText,
                  { color: active ? '#FFFFFF' : c.inkSoft },
                ]}
              >
                {f.label}
              </Text>
            </Pressable>
          );
        })}
      </ScrollView>

      <FlatList
        data={filtered}
        keyExtractor={(item) => String(item.id)}
        contentContainerStyle={styles.listContent}
        keyboardShouldPersistTaps="handled"
        keyboardDismissMode="on-drag"
        ListHeaderComponent={
          <Text style={[styles.heading, { color: c.ink }]}>
            Assigned Work Orders ({bookings.length})
          </Text>
        }
        refreshControl={
          <RefreshControl
            refreshing={refreshing}
            onRefresh={() => {
              setRefreshing(true);
              loadJobs();
            }}
          />
        }
        ListEmptyComponent={
          <EmptyState
            icon={Briefcase}
            title="No Bookings in this Category"
            message="There are currently no assigned bookings matching the selected filter."
          />
        }
        renderItem={({ item: job }) => (
          <AssignedJobCard
            booking={job}
            service={services.find((s) => s.id === job.service_id)}
            onStartJob={(bk) => setSafetyBooking(bk)}
            onCompleteJob={(bk) => setCompleteBooking(bk)}
          />
        )}
      />

      <SafetyChecklistModal
        booking={safetyBooking}
        onClose={() => setSafetyBooking(null)}
        onConfirm={handleConfirmStart}
        loading={acting}
      />

      <CompleteJobModal
        booking={completeBooking}
        onClose={() => setCompleteBooking(null)}
        onConfirm={handleConfirmComplete}
        loading={acting}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  page: { flex: 1 },
  filterBar: { flexGrow: 0, paddingVertical: 6, borderBottomWidth: 1 },
  pill: { minHeight: 36, paddingHorizontal: 14, paddingVertical: 8, borderRadius: 99, borderWidth: 1, justifyContent: 'center' },
  pillText: { fontSize: 12.5, lineHeight: 18, fontFamily: FONTS.bodyBold },
  listContent: { padding: 18, paddingBottom: 80 },
  heading: { fontSize: 17, lineHeight: 23, fontFamily: FONTS.display, marginBottom: 14 },
});
