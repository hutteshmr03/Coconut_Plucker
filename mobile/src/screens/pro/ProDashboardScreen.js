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
import { Clock, ShieldCheck, Check, Briefcase } from 'lucide-react-native';
import { FONTS, useThemeColors } from '../../theme/colors';
import { professionalAPI, servicesAPI } from '../../services/api';
import { useAuth } from '../../context/AuthContext';
import { getCleanServiceIcon } from '../../utils/serviceImages';
import {
  AssignedJobCard,
  SafetyChecklistModal,
  CompleteJobModal,
} from '../../components/AssignedJobCard';
import { Card, EmptyState, LoadingSpinner, PrimaryButton } from '../../components/ui';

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
    return <LoadingSpinner label="Loading climber dashboard..." />;
  }

  const proStatus = profile?.status || user?.status || 'pending_verification';
  const activeJobs = bookings.filter(
    (b) => b.status === 'assigned' || b.status === 'in_progress'
  );
  const completedJobs = bookings.filter((b) => b.status === 'completed');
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
      {/* Verification Status Banner */}
      {proStatus !== 'approved' ? (
        <View style={styles.warnBanner}>
          <Clock size={20} color="#92400E" />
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
          <ShieldCheck size={18} color={c.success} />
          <Text style={styles.okText}>Verified Active Climber · Ready for Goa dispatch</Text>
        </View>
      )}

      {/* Clean White KPI Stat Grid (NO colored top accent bars) */}
      <View style={styles.statGrid}>
        <View style={[styles.statCard, { backgroundColor: c.paper, borderColor: c.line }]}>
          <Text style={[styles.statLabel, { color: c.inkSoft }]}>Assigned Jobs</Text>
          <Text style={[styles.statValue, { color: c.ink }]}>{activeJobs.length}</Text>
          <Text style={[styles.statFoot, { color: c.inkSoft }]}>ready / in progress</Text>
        </View>
        <View style={[styles.statCard, { backgroundColor: c.paper, borderColor: c.line }]}>
          <Text style={[styles.statLabel, { color: c.inkSoft }]}>Completed Total</Text>
          <Text style={[styles.statValue, { color: c.ink }]}>{completedJobs.length}</Text>
          <Text style={[styles.statFoot, { color: c.inkSoft }]}>verified finishes</Text>
        </View>
        <View style={[styles.statCard, { backgroundColor: c.paper, borderColor: c.line }]}>
          <Text style={[styles.statLabel, { color: c.inkSoft }]}>Experience</Text>
          <Text style={[styles.statValue, { color: c.ink }]}>
            {profile?.experience_years || 0} yrs
          </Text>
          <Text style={[styles.statFoot, { color: c.inkSoft }]}>climbing record</Text>
        </View>
        <View style={[styles.statCard, { backgroundColor: c.paper, borderColor: c.line }]}>
          <Text style={[styles.statLabel, { color: c.inkSoft }]}>Primary Taluka</Text>
          <Text style={[styles.statValue, { color: c.ink, fontSize: 16 }]} numberOfLines={1}>
            {profile?.taluka || user?.taluka || 'North Goa'}
          </Text>
          <Text style={[styles.statFoot, { color: c.inkSoft }]}>service zone</Text>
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

      {/* Safety & Capabilities Card matching ProfessionalDashboard.jsx lines 121-179 */}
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
  warnTitle: { fontSize: 13.5, fontFamily: FONTS.bodyBold, color: '#92400E' },
  warnSub: { fontSize: 12, fontFamily: FONTS.body, color: '#92400E', marginTop: 2 },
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
  okText: { fontSize: 12.5, fontFamily: FONTS.bodyBold, color: '#166534' },
  statGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: 10, marginBottom: 18 },
  statCard: {
    width: '48.2%',
    borderRadius: 12,
    borderWidth: 1,
    padding: 14,
  },
  statLabel: { fontSize: 11, fontFamily: FONTS.bodyBold, textTransform: 'uppercase' },
  statValue: { fontSize: 22, fontFamily: FONTS.monoBold, marginTop: 4 },
  statFoot: { fontSize: 11.5, fontFamily: FONTS.body, marginTop: 2 },
  sectionHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 10,
  },
  sectionTitle: { fontSize: 16, fontFamily: FONTS.display },
  linkText: { fontSize: 13, fontFamily: FONTS.bodyBold },
  kpiLine: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingVertical: 10,
    borderBottomWidth: 1,
    gap: 10,
  },
  kpiLbl: { fontSize: 13, fontFamily: FONTS.body },
  kpiVal: { fontSize: 13, fontFamily: FONTS.bodyBold, flexShrink: 1, textAlign: 'right' },
  capHeading: {
    fontSize: 11,
    fontFamily: FONTS.bodyBold,
    letterSpacing: 0.5,
    marginTop: 14,
    marginBottom: 8,
  },
  capWrap: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  capChip: { borderWidth: 1, borderRadius: 20, paddingHorizontal: 12, paddingVertical: 5 },
  capTxt: { fontSize: 12, fontFamily: FONTS.bodySemi },
});
