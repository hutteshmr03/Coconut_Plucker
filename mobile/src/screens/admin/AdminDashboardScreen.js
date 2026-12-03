import React, { useState, useEffect, useCallback } from 'react';
import {
  View,
  Text,
  ScrollView,
  StyleSheet,
  TouchableOpacity,
  RefreshControl,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { COLORS } from '../../theme/colors';
import { adminAPI, servicesAPI } from '../../services/api';
import { useLanguage } from '../../context/LanguageContext';
import { normalizeTaluka } from '../../utils/serviceImages';
import { Card, Badge, LoadingSpinner } from '../../components/ui';

export function AdminDashboardScreen({ onNavigate }) {
  const { t } = useLanguage();
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [bookings, setBookings] = useState([]);
  const [professionals, setProfessionals] = useState([]);
  const [services, setServices] = useState([]);
  const [incidents, setIncidents] = useState([]);

  const loadDashboard = useCallback(async () => {
    try {
      const [bk, pros, svcs, incs] = await Promise.all([
        adminAPI.getAllBookings().catch(() => []),
        adminAPI.getProfessionals().catch(() => []),
        servicesAPI.getAllServicesAdmin().catch(() => []),
        adminAPI.getIncidents().catch(() => []),
      ]);
      setBookings(Array.isArray(bk) ? bk : []);
      setProfessionals(Array.isArray(pros) ? pros : []);
      setServices(Array.isArray(svcs) ? svcs : []);
      setIncidents(Array.isArray(incs) ? incs : []);
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, []);

  useEffect(() => {
    loadDashboard();
  }, [loadDashboard]);

  if (loading) return <LoadingSpinner label="Loading operations console..." />;

  const completed = bookings.filter((b) => b.status === 'completed');
  const utilizedRevenue = completed.reduce(
    (sum, b) => sum + Number(b.actual_amount || b.quote_amount || 0),
    0
  );
  const activeCount = bookings.filter((b) =>
    ['requested', 'assigned', 'in_progress'].includes(b.status)
  ).length;
  const pendingBookings = bookings
    .filter((b) => b.status === 'requested')
    .sort((a, b) => {
      if (a.booking_type === 'urgent' && b.booking_type !== 'urgent') return -1;
      if (b.booking_type === 'urgent' && a.booking_type !== 'urgent') return 1;
      return new Date(b.created_at || 0) - new Date(a.created_at || 0);
    });
  const approvedPros = professionals.filter((p) => p.status === 'approved');
  const pendingVerify = professionals.filter((p) => p.status === 'pending_verification');
  const openIncidents = incidents.filter((i) => i.status === 'open');

  // Demand by Taluka
  const talukaCounts = { 'North Goa': 0, 'South Goa': 0, Kushavati: 0 };
  bookings.forEach((b) => {
    const key = normalizeTaluka(b.taluka);
    talukaCounts[key] = (talukaCounts[key] || 0) + 1;
  });
  const maxTaluka = Math.max(1, ...Object.values(talukaCounts));

  // Top services
  const svcMap = {};
  bookings.forEach((b) => {
    const svc = services.find((s) => s.id === b.service_id);
    const label = svc?.name || b.service_name || 'Service';
    svcMap[label] = (svcMap[label] || 0) + 1;
  });
  const topServices = Object.entries(svcMap).sort((a, b) => b[1] - a[1]).slice(0, 5);
  const maxSvc = Math.max(1, ...topServices.map((x) => x[1]));

  return (
    <ScrollView
      style={styles.page}
      contentContainerStyle={styles.content}
      refreshControl={<RefreshControl refreshing={refreshing} onRefresh={() => { setRefreshing(true); loadDashboard(); }} />}
    >
      {/* Clean White KPI Cards (matching website rule - no colored top border bars) */}
      <View style={styles.statGrid}>
        <TouchableOpacity style={styles.statCard} onPress={() => onNavigate?.('adm-reports')}>
          <Text style={styles.statLabel}>{t('Total Revenue')}</Text>
          <Text style={styles.statValue}>₹{Math.round(utilizedRevenue).toLocaleString('en-IN')}</Text>
          <Text style={styles.statFoot}>{completed.length} completed jobs</Text>
        </TouchableOpacity>

        <TouchableOpacity style={styles.statCard} onPress={() => onNavigate?.('adm-bookings')}>
          <Text style={styles.statLabel}>{t('Active Bookings')}</Text>
          <Text style={styles.statValue}>{activeCount}</Text>
          <Text style={styles.statFoot}>{pendingBookings.length} awaiting assignment</Text>
        </TouchableOpacity>

        <TouchableOpacity style={styles.statCard} onPress={() => onNavigate?.('adm-workforce')}>
          <Text style={styles.statLabel}>{t('Verified Climbers')}</Text>
          <Text style={styles.statValue}>{approvedPros.length}</Text>
          <Text style={styles.statFoot}>{pendingVerify.length} pending verification</Text>
        </TouchableOpacity>

        <TouchableOpacity style={styles.statCard} onPress={() => onNavigate?.('adm-safety')}>
          <Text style={styles.statLabel}>{t('Safety Compliance')}</Text>
          <Text style={styles.statValue}>100%</Text>
          <Text style={styles.statFoot}>{openIncidents.length} open action items</Text>
        </TouchableOpacity>
      </View>

      {/* Bookings Awaiting Assignment */}
      <Card style={styles.sectionCard}>
        <View style={styles.cardHeader}>
          <Text style={styles.cardTitle}>Bookings Awaiting Assignment</Text>
          <TouchableOpacity onPress={() => onNavigate?.('adm-bookings')}>
            <Text style={styles.linkText}>Open Queue →</Text>
          </TouchableOpacity>
        </View>

        {pendingBookings.length === 0 ? (
          <View style={styles.emptyMini}>
            <Ionicons name="checkmark-circle-outline" size={20} color={COLORS.success} />
            <Text style={styles.emptyMiniText}>All bookings are currently assigned.</Text>
          </View>
        ) : (
          pendingBookings.slice(0, 5).map((b) => {
            const svc = services.find((s) => s.id === b.service_id);
            return (
              <TouchableOpacity
                key={b.id}
                style={styles.queueRow}
                onPress={() => onNavigate?.('adm-bookings')}
              >
                <View style={{ flex: 1 }}>
                  <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
                    <Text style={styles.queueNum}>{b.booking_number}</Text>
                    {b.booking_type === 'urgent' && (
                      <View style={styles.urgentTag}>
                        <Text style={styles.urgentText}>⚡ URGENT</Text>
                      </View>
                    )}
                    {b.booking_type === 'urgent' && !b.call_confirmed && (
                      <View style={styles.callTag}>
                        <Text style={styles.callTagText}>📞 Call Needed</Text>
                      </View>
                    )}
                  </View>
                  <Text style={styles.queueSvc}>{svc?.name || b.service_name || 'Service'}</Text>
                  <Text style={styles.queueMeta}>
                    {b.customer_name || 'Customer'} · {b.taluka} · {b.scheduled_date}
                  </Text>
                </View>
                <Badge status={b.status} />
              </TouchableOpacity>
            );
          })
        )}
      </Card>

      {/* Demand Breakdown by Taluka */}
      <Card style={styles.sectionCard}>
        <Text style={[styles.cardTitle, { marginBottom: 12 }]}>Demand by Taluka</Text>
        {Object.entries(talukaCounts).map(([tal, cnt]) => {
          const pct = Math.round((cnt / maxTaluka) * 100);
          return (
            <View key={tal} style={styles.barRow}>
              <Text style={styles.barLbl}>{tal}</Text>
              <View style={styles.barTrack}>
                <View style={[styles.barFillTeal, { width: `${pct}%` }]} />
              </View>
              <Text style={styles.barVal}>{cnt}</Text>
            </View>
          );
        })}
      </Card>

      {/* Top Requested Services */}
      <Card style={styles.sectionCard}>
        <Text style={[styles.cardTitle, { marginBottom: 12 }]}>Service Demand Breakdown</Text>
        {topServices.length === 0 ? (
          <Text style={styles.emptyMiniText}>No service bookings recorded yet.</Text>
        ) : (
          topServices.map(([name, cnt]) => {
            const pct = Math.round((cnt / maxSvc) * 100);
            return (
              <View key={name} style={styles.barRow}>
                <Text style={styles.barLbl} numberOfLines={1}>{name}</Text>
                <View style={styles.barTrack}>
                  <View style={[styles.barFillGold, { width: `${pct}%` }]} />
                </View>
                <Text style={styles.barVal}>{cnt}</Text>
              </View>
            );
          })
        )}
      </Card>

      {/* Workforce Spotlight */}
      <Card>
        <View style={styles.cardHeader}>
          <Text style={styles.cardTitle}>Workforce Spotlight</Text>
          <TouchableOpacity onPress={() => onNavigate?.('adm-workforce')}>
            <Text style={styles.linkText}>Manage →</Text>
          </TouchableOpacity>
        </View>
        {professionals.slice(0, 4).map((p) => (
          <View key={p.id} style={styles.proRow}>
            <View style={styles.proAvatar}>
              <Text style={styles.proAvatarText}>{(p.full_name || 'P').charAt(0).toUpperCase()}</Text>
            </View>
            <View style={{ flex: 1 }}>
              <Text style={styles.proName}>{p.full_name}</Text>
              <Text style={styles.proMeta}>{p.taluka} · {p.experience_years || 0} yrs exp</Text>
            </View>
            <Badge status={p.status} />
          </View>
        ))}
      </Card>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  page: { flex: 1, backgroundColor: COLORS.cream },
  content: { padding: 14, paddingBottom: 32 },
  statGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: 10, marginBottom: 14 },
  statCard: {
    width: '48.2%',
    backgroundColor: COLORS.paper,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: COLORS.line,
    padding: 14,
  },
  statLabel: { fontSize: 11, fontWeight: '700', color: COLORS.inkSoft, textTransform: 'uppercase' },
  statValue: { fontSize: 21, fontWeight: '800', color: COLORS.ink, marginTop: 4 },
  statFoot: { fontSize: 11.5, color: COLORS.inkSoft, marginTop: 2 },
  sectionCard: { marginBottom: 14 },
  cardHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 10 },
  cardTitle: { fontSize: 15.5, fontWeight: '800', color: COLORS.ink },
  linkText: { fontSize: 12.5, fontWeight: '700', color: COLORS.teal },
  emptyMini: { flexDirection: 'row', alignItems: 'center', gap: 8, paddingVertical: 8 },
  emptyMiniText: { fontSize: 13, color: COLORS.inkSoft },
  queueRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingVertical: 10,
    borderTopWidth: 1,
    borderTopColor: COLORS.line,
    gap: 10,
  },
  queueNum: { fontSize: 12, fontWeight: '800', color: COLORS.teal },
  urgentTag: { backgroundColor: '#FEE2E2', paddingHorizontal: 5, paddingVertical: 2, borderRadius: 4 },
  urgentText: { fontSize: 9.5, fontWeight: '800', color: COLORS.danger },
  callTag: { backgroundColor: '#FEF3C7', paddingHorizontal: 5, paddingVertical: 2, borderRadius: 4 },
  callTagText: { fontSize: 9.5, fontWeight: '800', color: '#92400E' },
  queueSvc: { fontSize: 13.5, fontWeight: '700', color: COLORS.ink, marginTop: 2 },
  queueMeta: { fontSize: 11.5, color: COLORS.inkSoft, marginTop: 1 },
  barRow: { flexDirection: 'row', alignItems: 'center', gap: 8, marginBottom: 9 },
  barLbl: { width: 92, fontSize: 12, fontWeight: '600', color: COLORS.ink },
  barTrack: { flex: 1, height: 9, borderRadius: 99, backgroundColor: COLORS.creamDark, overflow: 'hidden' },
  barFillTeal: { height: '100%', backgroundColor: COLORS.teal, borderRadius: 99 },
  barFillGold: { height: '100%', backgroundColor: COLORS.gold, borderRadius: 99 },
  barVal: { width: 32, textAlign: 'right', fontSize: 12, fontWeight: '800', color: COLORS.ink },
  proRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    paddingVertical: 9,
    borderTopWidth: 1,
    borderTopColor: COLORS.line,
  },
  proAvatar: {
    width: 34,
    height: 34,
    borderRadius: 17,
    backgroundColor: COLORS.navy,
    alignItems: 'center',
    justifyContent: 'center',
  },
  proAvatarText: { color: COLORS.goldLight, fontWeight: '800', fontSize: 14 },
  proName: { fontSize: 13.5, fontWeight: '700', color: COLORS.ink },
  proMeta: { fontSize: 11.5, color: COLORS.inkSoft },
});
