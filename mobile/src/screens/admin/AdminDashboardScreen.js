import React, { useState, useEffect, useCallback } from 'react';
import {
  Pressable,
  RefreshControl,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { CheckCircle } from 'lucide-react-native';
import { FONTS, useThemeColors } from '../../theme/colors';
import { adminAPI, servicesAPI } from '../../services/api';
import { normalizeTaluka } from '../../utils/serviceImages';
import { Badge, Card, LoadingSpinner } from '../../components/ui';

export function AdminDashboardScreen({ onNavigate }) {
  const c = useThemeColors();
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

  if (loading) return <LoadingSpinner label="Loading operations overview..." />;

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

  const talukaCounts = { 'North Goa': 0, 'South Goa': 0, Kushavati: 0 };
  bookings.forEach((b) => {
    const key = normalizeTaluka(b.taluka);
    talukaCounts[key] = (talukaCounts[key] || 0) + 1;
  });
  const maxTaluka = Math.max(1, ...Object.values(talukaCounts));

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
      style={[styles.page, { backgroundColor: c.cream }]}
      contentContainerStyle={styles.content}
      refreshControl={
        <RefreshControl
          refreshing={refreshing}
          onRefresh={() => {
            setRefreshing(true);
            loadDashboard();
          }}
        />
      }
    >
      {/* Clean White KPI Stat Cards matching AdminDashboard.jsx (NO colored top accent bars) */}
      <View style={styles.statGrid}>
        <Pressable
          style={[styles.statCard, { backgroundColor: c.paper, borderColor: c.line }]}
          onPress={() => onNavigate?.('adm-reports')}
        >
          <Text style={[styles.statLabel, { color: c.inkSoft }]}>Total Revenue</Text>
          <Text style={[styles.statValue, { color: c.ink }]}>
            ₹{Math.round(utilizedRevenue).toLocaleString('en-IN')}
          </Text>
          <Text style={[styles.statFoot, { color: c.inkSoft }]}>
            {completed.length} completed jobs
          </Text>
        </Pressable>

        <Pressable
          style={[styles.statCard, { backgroundColor: c.paper, borderColor: c.line }]}
          onPress={() => onNavigate?.('adm-bookings')}
        >
          <Text style={[styles.statLabel, { color: c.inkSoft }]}>Active Bookings</Text>
          <Text style={[styles.statValue, { color: c.ink }]}>{activeCount}</Text>
          <Text style={[styles.statFoot, { color: c.inkSoft }]}>
            {pendingBookings.length} awaiting assignment
          </Text>
        </Pressable>

        <Pressable
          style={[styles.statCard, { backgroundColor: c.paper, borderColor: c.line }]}
          onPress={() => onNavigate?.('adm-workforce')}
        >
          <Text style={[styles.statLabel, { color: c.inkSoft }]}>Verified Climbers</Text>
          <Text style={[styles.statValue, { color: c.ink }]}>{approvedPros.length}</Text>
          <Text style={[styles.statFoot, { color: c.inkSoft }]}>
            {pendingVerify.length} pending verification
          </Text>
        </Pressable>

        <Pressable
          style={[styles.statCard, { backgroundColor: c.paper, borderColor: c.line }]}
          onPress={() => onNavigate?.('adm-safety')}
        >
          <Text style={[styles.statLabel, { color: c.inkSoft }]}>Safety Compliance</Text>
          <Text style={[styles.statValue, { color: c.ink }]}>100%</Text>
          <Text style={[styles.statFoot, { color: c.inkSoft }]}>
            {openIncidents.length} open action items
          </Text>
        </Pressable>
      </View>

      {/* Bookings Awaiting Assignment */}
      <Card style={styles.sectionCard}>
        <View style={styles.cardHeader}>
          <Text style={[styles.cardTitle, { color: c.ink }]}>Bookings Awaiting Assignment</Text>
          <Pressable onPress={() => onNavigate?.('adm-bookings')}>
            <Text style={[styles.linkText, { color: c.teal }]}>Open Queue →</Text>
          </Pressable>
        </View>

        {pendingBookings.length === 0 ? (
          <View style={styles.emptyMini}>
            <CheckCircle size={18} color={c.success} />
            <Text style={[styles.emptyMiniText, { color: c.inkSoft }]}>
              All bookings are currently assigned.
            </Text>
          </View>
        ) : (
          pendingBookings.slice(0, 5).map((b) => {
            const svc = services.find((s) => s.id === b.service_id);
            return (
              <Pressable
                key={b.id}
                style={[styles.queueRow, { borderTopColor: c.line }]}
                onPress={() => onNavigate?.('adm-bookings')}
              >
                <View style={{ flex: 1 }}>
                  <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6, flexWrap: 'wrap' }}>
                    <Text style={[styles.queueNum, { color: c.teal }]}>{b.booking_number}</Text>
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
                  <Text style={[styles.queueSvc, { color: c.ink }]}>
                    {svc?.name || b.service_name || 'Service'}
                  </Text>
                  <Text style={[styles.queueMeta, { color: c.inkSoft }]}>
                    {b.customer_name || 'Customer'} · {b.taluka} · {b.scheduled_date}
                  </Text>
                </View>
                <Badge status={b.status} />
              </Pressable>
            );
          })
        )}
      </Card>

      {/* Demand Breakdown */}
      <Card style={styles.sectionCard}>
        <Text style={[styles.cardTitle, { color: c.ink, marginBottom: 12 }]}>
          Demand by Taluka
        </Text>
        {Object.entries(talukaCounts).map(([tal, cnt]) => {
          const pct = Math.round((cnt / maxTaluka) * 100);
          return (
            <View key={tal} style={styles.barRow}>
              <Text style={[styles.barLbl, { color: c.ink }]}>{tal}</Text>
              <View style={[styles.barTrack, { backgroundColor: c.creamDark }]}>
                <View style={[styles.barFillTeal, { backgroundColor: c.teal, width: `${pct}%` }]} />
              </View>
              <Text style={[styles.barVal, { color: c.ink }]}>{cnt}</Text>
            </View>
          );
        })}
      </Card>

      <Card style={styles.sectionCard}>
        <Text style={[styles.cardTitle, { color: c.ink, marginBottom: 12 }]}>
          Service Demand Breakdown
        </Text>
        {topServices.length === 0 ? (
          <Text style={[styles.emptyMiniText, { color: c.inkSoft }]}>
            No service bookings recorded yet.
          </Text>
        ) : (
          topServices.map(([name, cnt]) => {
            const pct = Math.round((cnt / maxSvc) * 100);
            return (
              <View key={name} style={styles.barRow}>
                <Text style={[styles.barLbl, { color: c.ink }]} numberOfLines={1}>
                  {name}
                </Text>
                <View style={[styles.barTrack, { backgroundColor: c.creamDark }]}>
                  <View style={[styles.barFillGold, { backgroundColor: c.gold, width: `${pct}%` }]} />
                </View>
                <Text style={[styles.barVal, { color: c.ink }]}>{cnt}</Text>
              </View>
            );
          })
        )}
      </Card>

      {/* Workforce Spotlight */}
      <Card>
        <View style={styles.cardHeader}>
          <Text style={[styles.cardTitle, { color: c.ink }]}>Workforce Spotlight</Text>
          <Pressable onPress={() => onNavigate?.('adm-workforce')}>
            <Text style={[styles.linkText, { color: c.teal }]}>Manage →</Text>
          </Pressable>
        </View>
        {professionals.slice(0, 4).map((p) => (
          <View key={p.id} style={[styles.proRow, { borderTopColor: c.line }]}>
            <View style={[styles.proAvatar, { backgroundColor: c.navy }]}>
              <Text style={styles.proAvatarText}>
                {(p.full_name || 'P').charAt(0).toUpperCase()}
              </Text>
            </View>
            <View style={{ flex: 1 }}>
              <Text style={[styles.proName, { color: c.ink }]}>{p.full_name}</Text>
              <Text style={[styles.proMeta, { color: c.inkSoft }]}>
                {p.taluka} · {p.experience_years || 0} yrs exp
              </Text>
            </View>
            <Badge status={p.status} />
          </View>
        ))}
      </Card>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  page: { flex: 1 },
  content: { padding: 18, paddingBottom: 80 },
  statGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: 10, marginBottom: 14 },
  statCard: { width: '48.2%', borderRadius: 12, borderWidth: 1, padding: 14 },
  statLabel: { fontSize: 11, fontFamily: FONTS.bodyBold, textTransform: 'uppercase' },
  statValue: { fontSize: 21, fontFamily: FONTS.monoBold, marginTop: 4 },
  statFoot: { fontSize: 11.5, fontFamily: FONTS.body, marginTop: 2 },
  sectionCard: { marginBottom: 14 },
  cardHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 10 },
  cardTitle: { fontSize: 16, fontFamily: FONTS.display },
  linkText: { fontSize: 12.5, fontFamily: FONTS.bodyBold },
  emptyMini: { flexDirection: 'row', alignItems: 'center', gap: 8, paddingVertical: 8 },
  emptyMiniText: { fontSize: 13, fontFamily: FONTS.body },
  queueRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingVertical: 10, borderTopWidth: 1, gap: 10 },
  queueNum: { fontSize: 12.5, fontFamily: FONTS.monoSemi },
  urgentTag: { backgroundColor: '#FEE2E2', paddingHorizontal: 5, paddingVertical: 2, borderRadius: 4 },
  urgentText: { fontSize: 9.5, fontFamily: FONTS.bodyBold, color: '#B3402C' },
  callTag: { backgroundColor: '#FEF3C7', paddingHorizontal: 5, paddingVertical: 2, borderRadius: 4 },
  callTagText: { fontSize: 9.5, fontFamily: FONTS.bodyBold, color: '#92400E' },
  queueSvc: { fontSize: 13.5, fontFamily: FONTS.bodyBold, marginTop: 2 },
  queueMeta: { fontSize: 12, fontFamily: FONTS.body, marginTop: 1 },
  barRow: { flexDirection: 'row', alignItems: 'center', gap: 8, marginBottom: 9 },
  barLbl: { width: 92, fontSize: 12, fontFamily: FONTS.bodySemi },
  barTrack: { flex: 1, height: 9, borderRadius: 99, overflow: 'hidden' },
  barFillTeal: { height: '100%', borderRadius: 99 },
  barFillGold: { height: '100%', borderRadius: 99 },
  barVal: { width: 32, textAlign: 'right', fontSize: 12, fontFamily: FONTS.monoBold },
  proRow: { flexDirection: 'row', alignItems: 'center', gap: 10, paddingVertical: 9, borderTopWidth: 1 },
  proAvatar: { width: 34, height: 34, borderRadius: 17, alignItems: 'center', justifyContent: 'center' },
  proAvatarText: { color: '#EFC873', fontFamily: FONTS.display, fontSize: 14 },
  proName: { fontSize: 13.5, fontFamily: FONTS.bodyBold },
  proMeta: { fontSize: 11.5, fontFamily: FONTS.body },
});
