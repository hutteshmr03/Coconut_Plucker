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
import { Badge, Card, LoadingSpinner, PrimaryButton } from '../../components/ui';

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

  const pendingRequests = bookings
    .filter((b) => b.status === 'requested')
    .sort((a, b) => new Date(b.created_at || 0) - new Date(a.created_at || 0));

  const totalRevenue = bookings.reduce(
    (sum, b) => sum + Number(b.actual_amount || b.quote_amount || 0),
    0
  );

  const pendingVerifications = professionals.filter(
    (p) => p.status === 'pending_verification'
  );
  const openIncidents = incidents.filter((i) => i.status === 'open');

  // Demand breakdown by service matching AdminDashboard.jsx
  const demandByService = services.map((svc) => ({
    service: svc,
    count: bookings.filter((b) => b.service_id === svc.id).length,
  }));
  const maxDemand = Math.max(1, ...demandByService.map((d) => d.count));

  const topPros = professionals.filter((p) => p.status === 'approved').slice(0, 4);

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
      {/* 4 Clean White KPI Stat Cards matching AdminDashboard.jsx */}
      <View style={styles.statGrid}>
        <Pressable
          style={[styles.statCard, { backgroundColor: c.paper, borderColor: c.line }]}
          onPress={() => onNavigate?.('adm-bookings')}
        >
          <Text style={[styles.statLabel, { color: c.inkSoft }]}>Pending Booking Requests</Text>
          <Text style={[styles.statValue, { color: c.ink }]}>{pendingRequests.length}</Text>
          <Text style={[styles.statFoot, { color: c.inkSoft }]}>requires professional assignment</Text>
        </Pressable>

        <Pressable
          style={[styles.statCard, { backgroundColor: c.paper, borderColor: c.line }]}
          onPress={() => onNavigate?.('adm-reports')}
        >
          <Text style={[styles.statLabel, { color: c.inkSoft }]}>Total Revenue</Text>
          <Text style={[styles.statValue, { color: c.ink }]}>
            ₹{Math.round(totalRevenue).toLocaleString('en-IN')}
          </Text>
          <Text style={[styles.statFoot, { color: c.inkSoft }]}>from booked tree services</Text>
        </Pressable>

        <Pressable
          style={[styles.statCard, { backgroundColor: c.paper, borderColor: c.line }]}
          onPress={() => onNavigate?.('adm-workforce')}
        >
          <Text style={[styles.statLabel, { color: c.inkSoft }]}>Pending Verifications</Text>
          <Text style={[styles.statValue, { color: c.ink }]}>{pendingVerifications.length}</Text>
          <Text style={[styles.statFoot, { color: c.inkSoft }]}>professionals awaiting review</Text>
        </Pressable>

        <Pressable
          style={[styles.statCard, { backgroundColor: c.paper, borderColor: c.line }]}
          onPress={() => onNavigate?.('adm-safety')}
        >
          <Text style={[styles.statLabel, { color: c.inkSoft }]}>Safety & Field Reports</Text>
          <Text style={[styles.statValue, { color: c.ink }]}>{openIncidents.length}</Text>
          <Text style={[styles.statFoot, { color: c.inkSoft }]}>active near-miss / audits</Text>
        </Pressable>
      </View>

      {/* Bookings Awaiting Assignment */}
      <Card style={styles.sectionCard}>
        <View style={styles.cardHeader}>
          <Text style={[styles.cardTitle, { color: c.ink }]}>Bookings Awaiting Assignment</Text>
          <Pressable onPress={() => onNavigate?.('adm-bookings')} hitSlop={8} style={{ minHeight: 44, justifyContent: 'center' }}>
            <Text style={[styles.linkText, { color: c.teal }]}>
              View All ({bookings.length}) →
            </Text>
          </Pressable>
        </View>

        {pendingRequests.length === 0 ? (
          <View style={styles.emptyMini}>
            <CheckCircle size={18} color={c.success} />
            <Text style={[styles.emptyMiniText, { color: c.inkSoft }]}>
              No pending customer requests awaiting workforce dispatch.
            </Text>
          </View>
        ) : (
          pendingRequests.slice(0, 5).map((b) => {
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

      {/* Service Volume & Demand Distribution */}
      <Card style={styles.sectionCard}>
        <Text style={[styles.cardTitle, { color: c.ink, marginBottom: 12 }]}>
          Service Volume & Demand Distribution
        </Text>
        {demandByService.length === 0 ? (
          <Text style={[styles.emptyMiniText, { color: c.inkSoft }]}>
            No service bookings recorded yet.
          </Text>
        ) : (
          demandByService.map(({ service, count }) => {
            const pct = Math.round((count / maxDemand) * 100);
            return (
              <View key={service.id} style={styles.barRow}>
                <Text style={[styles.barLbl, { color: c.ink }]}>{service.name}</Text>
                <View style={[styles.barTrack, { backgroundColor: c.creamDark }]}>
                  <View style={[styles.barFillTeal, { backgroundColor: c.teal, width: `${pct}%` }]} />
                </View>
                <Text style={[styles.barVal, { color: c.ink }]}>{count}</Text>
              </View>
            );
          })
        )}
      </Card>

      {/* Top Verified Climbers */}
      <Card style={styles.sectionCard}>
        <View style={styles.cardHeader}>
          <Text style={[styles.cardTitle, { color: c.ink }]}>Top Verified Climbers</Text>
          <Pressable onPress={() => onNavigate?.('adm-workforce')}>
            <Text style={[styles.linkText, { color: c.teal }]}>Manage →</Text>
          </Pressable>
        </View>
        {topPros.map((p) => (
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

      {/* Quick Operations Actions matching AdminDashboard.jsx */}
      <Card>
        <Text style={[styles.cardTitle, { color: c.ink, marginBottom: 12 }]}>
          Quick Operations Actions
        </Text>
        <View style={{ gap: 10 }}>
          <PrimaryButton
            title="🛠️ Manage Service Catalog"
            variant="ghost"
            onPress={() => onNavigate?.('adm-services')}
          />
          <PrimaryButton
            title="🗓️ Taluka Days Scheduling"
            variant="ghost"
            onPress={() => onNavigate?.('sadm-scheduling')}
          />
          <PrimaryButton
            title={`👥 Verify Professional Profiles (${pendingVerifications.length})`}
            variant="ghost"
            onPress={() => onNavigate?.('adm-workforce')}
          />
          <PrimaryButton
            title={`🛡️ Safety & Incident Reports (${openIncidents.length})`}
            variant="ghost"
            onPress={() => onNavigate?.('adm-safety')}
          />
        </View>
      </Card>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  page: { flex: 1 },
  content: { padding: 18, paddingBottom: 80 },
  statGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: 10, marginBottom: 14 },
  statCard: { width: '48.2%', borderRadius: 12, borderWidth: 1, padding: 14 },
  statLabel: { fontSize: 11, lineHeight: 16, fontFamily: FONTS.bodyBold, textTransform: 'uppercase' },
  statValue: { fontSize: 21, lineHeight: 27, fontFamily: FONTS.monoBold, marginTop: 4 },
  statFoot: { fontSize: 11.5, lineHeight: 16, fontFamily: FONTS.body, marginTop: 2 },
  sectionCard: { marginBottom: 14 },
  cardHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 10 },
  cardTitle: { fontSize: 16, lineHeight: 22, fontFamily: FONTS.display, flex: 1 },
  linkText: { fontSize: 12.5, lineHeight: 18, fontFamily: FONTS.bodyBold },
  emptyMini: { flexDirection: 'row', alignItems: 'center', gap: 8, paddingVertical: 8 },
  emptyMiniText: { flex: 1, fontSize: 13, lineHeight: 18, fontFamily: FONTS.body },
  queueRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingVertical: 10, borderTopWidth: 1, gap: 10 },
  queueNum: { fontSize: 12.5, lineHeight: 18, fontFamily: FONTS.monoSemi },
  urgentTag: { backgroundColor: '#FEE2E2', paddingHorizontal: 5, paddingVertical: 2, borderRadius: 4 },
  urgentText: { fontSize: 9.5, lineHeight: 13, fontFamily: FONTS.bodyBold, color: '#B3402C' },
  callTag: { backgroundColor: '#FEF3C7', paddingHorizontal: 5, paddingVertical: 2, borderRadius: 4 },
  callTagText: { fontSize: 9.5, lineHeight: 13, fontFamily: FONTS.bodyBold, color: '#92400E' },
  queueSvc: { fontSize: 13.5, lineHeight: 19, fontFamily: FONTS.bodyBold, marginTop: 2 },
  queueMeta: { fontSize: 12, lineHeight: 17, fontFamily: FONTS.body, marginTop: 1 },
  barRow: { flexDirection: 'row', alignItems: 'center', gap: 8, marginBottom: 10 },
  barLbl: { width: 110, fontSize: 12, lineHeight: 17, fontFamily: FONTS.bodySemi },
  barTrack: { flex: 1, height: 9, borderRadius: 99, overflow: 'hidden' },
  barFillTeal: { height: '100%', borderRadius: 99 },
  barVal: { width: 32, textAlign: 'right', fontSize: 12, lineHeight: 17, fontFamily: FONTS.monoBold },
  proRow: { flexDirection: 'row', alignItems: 'center', gap: 10, paddingVertical: 9, borderTopWidth: 1 },
  proAvatar: { width: 34, height: 34, borderRadius: 17, alignItems: 'center', justifyContent: 'center' },
  proAvatarText: { color: '#EFC873', fontFamily: FONTS.display, fontSize: 14 },
  proName: { fontSize: 13.5, lineHeight: 19, fontFamily: FONTS.bodyBold },
  proMeta: { fontSize: 11.5, lineHeight: 16, fontFamily: FONTS.body },
});
