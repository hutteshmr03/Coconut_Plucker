import React, { useState, useCallback, useEffect } from 'react';
import {
  Alert,
  Pressable,
  RefreshControl,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { Check, Briefcase } from 'lucide-react-native';
import { FONTS, useThemeColors } from '../../theme/colors';
import { professionalAPI, servicesAPI } from '../../services/api';
import { useAuth } from '../../context/AuthContext';
import { getCleanServiceIcon } from '../../utils/serviceImages';
import {
  AssignedJobCard,
  SafetyChecklistModal,
  CompleteJobModal,
} from '../../components/AssignedJobCard';
import { Badge, Card, EmptyState, LoadingSpinner, PrimaryButton } from '../../components/ui';

export function ProDashboardScreen({ onNavigateJobs, onNavigateProfile }) {
  const c = useThemeColors();
  const { user } = useAuth();
  const [profile, setProfile] = useState(null);
  const [bookings, setBookings] = useState([]);
  const [services, setServices] = useState([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);

  const [safetyBooking, setSafetyBooking] = useState(null);
  const [completeBooking, setCompleteBooking] = useState(null);
  const [acting, setActing] = useState(false);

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

  const handleConfirmStart = async (bookingId) => {
    setActing(true);
    try {
      await professionalAPI.startBooking(bookingId);
      setSafetyBooking(null);
      await loadAll();
    } catch (err) {
      Alert.alert('Could Not Start Job', err.message || 'Please try again.');
    } finally {
      setActing(false);
    }
  };

  const handleConfirmComplete = async (bookingId) => {
    setActing(true);
    try {
      await professionalAPI.completeBooking(bookingId);
      setCompleteBooking(null);
      await loadAll();
    } catch (err) {
      Alert.alert('Error', err.message || 'Could not complete job.');
    } finally {
      setActing(false);
    }
  };

  if (loading) {
    return <LoadingSpinner label="Loading professional dashboard..." />;
  }

  const proStatus = profile?.status || user?.status || 'approved';
  const activeJobs = bookings.filter(
    (b) => b.status === 'assigned' || b.status === 'in_progress'
  );
  const completedJobs = bookings.filter((b) => b.status === 'completed');
  const totalTreesServiced = completedJobs.reduce(
    (sum, b) => sum + Number(b.tree_count || b.quantity || 1),
    0
  );
  const skills = Array.isArray(profile?.skills)
    ? profile.skills.map((s) => (typeof s === 'object' ? s.id : s))
    : Array.isArray(user?.skills)
      ? user.skills
      : [];

  return (
    <ScrollView
      style={[styles.page, { backgroundColor: c.cream }]}
      contentContainerStyle={styles.content}
      refreshControl={
        <RefreshControl
          refreshing={refreshing}
          onRefresh={() => {
            setRefreshing(true);
            loadAll();
          }}
        />
      }
    >
      {/* 4 Clean White KPI Stat Cards matching ProfessionalDashboard.jsx */}
      <View style={styles.statGrid}>
        <View style={[styles.statCard, { backgroundColor: c.paper, borderColor: c.line }]}>
          <Text style={[styles.statLabel, { color: c.inkSoft }]}>Active Assigned Jobs</Text>
          <Text style={[styles.statValue, { color: c.ink }]}>{activeJobs.length}</Text>
          <Text style={[styles.statFoot, { color: c.inkSoft }]}>ready or in-progress</Text>
        </View>
        <View style={[styles.statCard, { backgroundColor: c.paper, borderColor: c.line }]}>
          <Text style={[styles.statLabel, { color: c.inkSoft }]}>Jobs Completed</Text>
          <Text style={[styles.statValue, { color: c.ink }]}>{completedJobs.length}</Text>
          <Text style={[styles.statFoot, { color: c.inkSoft }]}>all-time tree jobs</Text>
        </View>
        <View style={[styles.statCard, { backgroundColor: c.paper, borderColor: c.line }]}>
          <Text style={[styles.statLabel, { color: c.inkSoft }]}>Trees Serviced</Text>
          <Text style={[styles.statValue, { color: c.ink }]}>{totalTreesServiced}</Text>
          <Text style={[styles.statFoot, { color: c.inkSoft }]}>harvested & trimmed</Text>
        </View>
        <View style={[styles.statCard, { backgroundColor: c.paper, borderColor: c.line }]}>
          <Text style={[styles.statLabel, { color: c.inkSoft }]}>Verification Status</Text>
          <View style={{ marginTop: 8 }}>
            <Badge status={proStatus} />
          </View>
        </View>
      </View>

      {/* Active Assigned Work Orders */}
      <View style={styles.sectionHeader}>
        <Text style={[styles.sectionTitle, { color: c.ink }]}>
          Active Assigned Jobs ({activeJobs.length})
        </Text>
        {onNavigateJobs && (
          <Pressable onPress={onNavigateJobs}>
            <Text style={[styles.linkText, { color: c.teal }]}>
              View All ({bookings.length})
            </Text>
          </Pressable>
        )}
      </View>

      {activeJobs.length === 0 ? (
        <EmptyState
          icon={Briefcase}
          title="No active jobs assigned right now"
          message="When Admin dispatches a booking to you, it will appear here."
          actionLabel={onNavigateJobs ? 'View Job History' : undefined}
          onAction={onNavigateJobs}
        />
      ) : (
        activeJobs.map((job) => (
          <AssignedJobCard
            key={job.id}
            booking={job}
            service={services.find((s) => s.id === job.service_id)}
            onStartJob={(bk) => setSafetyBooking(bk)}
            onCompleteJob={(bk) => setCompleteBooking(bk)}
          />
        ))
      )}

      {/* Safety & Capabilities Card matching ProfessionalDashboard.jsx */}
      <Card style={{ marginTop: 8 }}>
        <View style={[styles.kpiLine, { borderBottomColor: c.line }]}>
          <Text style={[styles.kpiLbl, { color: c.inkSoft }]}>Safety Certification</Text>
          <Text style={[styles.kpiVal, { color: c.ink }]}>
            {profile?.safety_cert || 'Certified Master Climber (Govt. CPCRI)'}
          </Text>
        </View>
        <View style={[styles.kpiLine, { borderBottomColor: c.line }]}>
          <Text style={[styles.kpiLbl, { color: c.inkSoft }]}>Climbing Experience</Text>
          <Text style={[styles.kpiVal, { color: c.ink }]}>
            {profile?.experience_years || 5} years
          </Text>
        </View>
        <View style={[styles.kpiLine, { borderBottomColor: c.line }]}>
          <Text style={[styles.kpiLbl, { color: c.inkSoft }]}>Primary Taluka</Text>
          <Text style={[styles.kpiVal, { color: c.ink }]}>
            {profile?.taluka || user?.taluka || 'North Goa'}
          </Text>
        </View>
        <View style={[styles.kpiLine, { borderBottomWidth: 0 }]}>
          <Text style={[styles.kpiLbl, { color: c.inkSoft }]}>Accident Insurance</Text>
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 5 }}>
            <Check size={14} color={c.success} strokeWidth={3} />
            <Text style={[styles.kpiVal, { color: c.success }]}>Active Platform Cover</Text>
          </View>
        </View>

        <Text style={[styles.capHeading, { color: c.inkSoft }]}>
          ACTIVE SERVICE CAPABILITIES
        </Text>
        <View style={styles.capWrap}>
          {skills.map((sid) => {
            const svc = services.find((x) => x.id === sid);
            if (!svc) return null;
            return (
              <View
                key={sid}
                style={[styles.capChip, { backgroundColor: c.cream, borderColor: c.line }]}
              >
                <Text style={[styles.capTxt, { color: c.ink }]}>
                  {getCleanServiceIcon(svc)} {svc.name}
                </Text>
              </View>
            );
          })}
        </View>

        {onNavigateProfile && (
          <PrimaryButton
            title="Manage Profile & Skills"
            variant="ghost"
            onPress={onNavigateProfile}
            style={{ marginTop: 14, width: '100%' }}
          />
        )}
      </Card>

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
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  page: { flex: 1 },
  content: { padding: 18, paddingBottom: 80 },
  statGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: 10, marginBottom: 18 },
  statCard: { width: '48.2%', borderRadius: 12, borderWidth: 1, padding: 14 },
  statLabel: { fontSize: 11, lineHeight: 16, fontFamily: FONTS.bodyBold, textTransform: 'uppercase' },
  statValue: { fontSize: 22, lineHeight: 28, fontFamily: FONTS.monoBold, marginTop: 4 },
  statFoot: { fontSize: 11.5, lineHeight: 16, fontFamily: FONTS.body, marginTop: 2 },
  sectionHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 10,
  },
  sectionTitle: { fontSize: 16, lineHeight: 22, fontFamily: FONTS.display },
  linkText: { fontSize: 13, lineHeight: 18, fontFamily: FONTS.bodyBold },
  kpiLine: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingVertical: 10,
    borderBottomWidth: 1,
    gap: 10,
  },
  kpiLbl: { fontSize: 13, lineHeight: 18, fontFamily: FONTS.body },
  kpiVal: { fontSize: 13, lineHeight: 18, fontFamily: FONTS.bodyBold, flexShrink: 1, textAlign: 'right' },
  capHeading: {
    fontSize: 11,
    lineHeight: 16,
    fontFamily: FONTS.bodyBold,
    letterSpacing: 0.5,
    marginTop: 14,
    marginBottom: 8,
  },
  capWrap: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  capChip: { borderWidth: 1, borderRadius: 20, paddingHorizontal: 12, paddingVertical: 6 },
  capTxt: { fontSize: 12, lineHeight: 17, fontFamily: FONTS.bodySemi },
});
