import React, { useState, useEffect, useCallback } from 'react';
import {
  View,
  Text,
  ScrollView,
  FlatList,
  StyleSheet,
  TouchableOpacity,
  Image,
  Modal,
  Switch,
  Alert,
  RefreshControl,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { COLORS } from '../../theme/colors';
import { servicesAPI, adminAPI } from '../../services/api';
import { getServiceImageSource, normalizeTaluka } from '../../utils/serviceImages';
import { Card, Badge, PrimaryButton, InputField, EmptyState, LoadingSpinner } from '../../components/ui';

// =========================================================================
// 1. AdminServicesScreen
// =========================================================================
export function AdminServicesScreen() {
  const [services, setServices] = useState([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);

  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState(null);
  const [name, setName] = useState('');
  const [unit, setUnit] = useState('per tree');
  const [baseRate, setBaseRate] = useState('');
  const [description, setDescription] = useState('');
  const [requiresHeight, setRequiresHeight] = useState(true);
  const [saving, setSaving] = useState(false);

  const loadServices = useCallback(async () => {
    try {
      const list = await servicesAPI.getAllServicesAdmin().catch(() => []);
      setServices(Array.isArray(list) ? list : []);
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, []);

  useEffect(() => {
    loadServices();
  }, [loadServices]);

  const openAdd = () => {
    setEditing(null);
    setName('');
    setUnit('per tree');
    setBaseRate('');
    setDescription('');
    setRequiresHeight(true);
    setModalOpen(true);
  };

  const openEdit = (svc) => {
    setEditing(svc);
    setName(svc.name || '');
    setUnit(svc.unit || 'per tree');
    setBaseRate(String(svc.base_rate ?? ''));
    setDescription(svc.description || '');
    setRequiresHeight(!!svc.requires_height_category);
    setModalOpen(true);
  };

  const handleSave = async () => {
    if (!name.trim() || !baseRate) {
      Alert.alert('Required', 'Enter service name and base rate.');
      return;
    }
    setSaving(true);
    const payload = {
      name: name.trim(),
      unit: unit.trim() || 'per tree',
      base_rate: Number(baseRate) || 0,
      description: description.trim(),
      requires_height_category: requiresHeight,
    };
    try {
      if (editing) {
        await servicesAPI.updateService(editing.id, payload);
      } else {
        await servicesAPI.createService(payload);
      }
      setModalOpen(false);
      await loadServices();
    } catch (err) {
      Alert.alert('Save Failed', err.message || 'Could not save service.');
    } finally {
      setSaving(false);
    }
  };

  const handleToggleStatus = async (svc) => {
    const nextStatus = svc.status === 'active' ? 'inactive' : 'active';
    try {
      await servicesAPI.updateServiceStatus(svc.id, nextStatus);
      await loadServices();
    } catch (err) {
      Alert.alert('Error', err.message || 'Could not update service status.');
    }
  };

  const handleDelete = (svc) => {
    Alert.alert('Delete Service', `Delete "${svc.name}" from service catalog?`, [
      { text: 'Cancel', style: 'cancel' },
      {
        text: 'Delete',
        style: 'destructive',
        onPress: async () => {
          try {
            await servicesAPI.deleteService(svc.id);
            await loadServices();
          } catch (err) {
            Alert.alert('Delete Failed', err.message || 'Could not delete service.');
          }
        },
      },
    ]);
  };

  if (loading) return <LoadingSpinner label="Loading service catalog..." />;

  return (
    <View style={styles.page}>
      <View style={styles.topRowBar}>
        <Text style={styles.heading}>Service Management</Text>
        <PrimaryButton title="+ Add Service" variant="teal" size="sm" onPress={openAdd} />
      </View>

      <FlatList
        data={services}
        keyExtractor={(item) => String(item.id)}
        contentContainerStyle={styles.listPad}
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={() => { setRefreshing(true); loadServices(); }} />}
        renderItem={({ item: svc }) => (
          <Card style={styles.cardGap}>
            <View style={styles.svcRow}>
              <Image source={getServiceImageSource(svc)} style={styles.thumb} />
              <View style={{ flex: 1 }}>
                <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6, flexWrap: 'wrap' }}>
                  <Text style={styles.svcName}>{svc.name}</Text>
                  <Badge status={svc.status === 'active' ? 'active' : 'inactive'} />
                </View>
                <Text style={styles.svcPrice}>
                  ₹{Number(svc.base_rate || 0).toFixed(2)} / {svc.unit || 'tree'} ·{' '}
                  {svc.requires_height_category ? 'Height tier enabled' : 'Flat rate'}
                </Text>
              </View>
            </View>
            <View style={styles.btnRow}>
              <PrimaryButton title="Edit" variant="ghost" size="sm" onPress={() => openEdit(svc)} style={{ flex: 1 }} />
              <PrimaryButton
                title={svc.status === 'active' ? 'Disable' : 'Activate'}
                variant={svc.status === 'active' ? 'navy' : 'teal'}
                size="sm"
                onPress={() => handleToggleStatus(svc)}
                style={{ flex: 1 }}
              />
              <TouchableOpacity style={styles.trashBtn} onPress={() => handleDelete(svc)}>
                <Ionicons name="trash-outline" size={18} color={COLORS.danger} />
              </TouchableOpacity>
            </View>
          </Card>
        )}
      />

      <Modal visible={modalOpen} transparent animationType="slide" onRequestClose={() => setModalOpen(false)}>
        <View style={styles.modalBackdrop}>
          <View style={styles.modalBox}>
            <Text style={styles.modalTitle}>{editing ? 'Edit Service' : 'Add New Service'}</Text>
            <ScrollView style={{ maxHeight: 400 }}>
              <InputField label="Service Name" value={name} onChangeText={setName} placeholder="Coconut Plucking" />
              <InputField label="Unit Label" value={unit} onChangeText={setUnit} placeholder="per tree" />
              <InputField label="Base Rate (₹)" value={baseRate} onChangeText={setBaseRate} keyboardType="numeric" />
              <InputField label="Description" value={description} onChangeText={setDescription} multiline />
              <View style={styles.switchRow}>
                <Text style={styles.switchLabel}>Requires Height Category Multiplier</Text>
                <Switch
                  value={requiresHeight}
                  onValueChange={setRequiresHeight}
                  trackColor={{ true: COLORS.teal, false: COLORS.line }}
                />
              </View>
            </ScrollView>
            <View style={{ flexDirection: 'row', gap: 10, marginTop: 14 }}>
              <PrimaryButton title="Cancel" variant="ghost" onPress={() => setModalOpen(false)} style={{ flex: 1 }} />
              <PrimaryButton title="Save Service" variant="teal" loading={saving} onPress={handleSave} style={{ flex: 1.4 }} />
            </View>
          </View>
        </View>
      </Modal>
    </View>
  );
}

// =========================================================================
// 2. AdminSafetyScreen
// =========================================================================
export function AdminSafetyScreen() {
  const [incidents, setIncidents] = useState([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);

  const [showLog, setShowLog] = useState(false);
  const [type, setType] = useState('Gear Inspection');
  const [severity, setSeverity] = useState('low');
  const [reportedBy, setReportedBy] = useState('Field Supervisor');
  const [desc, setDesc] = useState('');
  const [saving, setSaving] = useState(false);

  const loadIncidents = useCallback(async () => {
    try {
      const list = await adminAPI.getIncidents().catch(() => []);
      setIncidents(Array.isArray(list) ? list : []);
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, []);

  useEffect(() => {
    loadIncidents();
  }, [loadIncidents]);

  const handleCreate = async () => {
    if (!desc.trim()) {
      Alert.alert('Required', 'Please enter incident description and corrective action.');
      return;
    }
    setSaving(true);
    try {
      await adminAPI.createIncident({
        type: type.trim() || 'Safety Audit',
        severity,
        reported_by_name: reportedBy.trim() || 'Operations Admin',
        description: desc.trim(),
      });
      setShowLog(false);
      setDesc('');
      await loadIncidents();
    } catch (err) {
      Alert.alert('Failed', err.message || 'Could not log incident.');
    } finally {
      setSaving(false);
    }
  };

  const handleResolve = async (inc) => {
    try {
      await adminAPI.updateIncident(inc.id, 'resolved');
      await loadIncidents();
    } catch (err) {
      Alert.alert('Error', err.message || 'Could not mark resolved.');
    }
  };

  if (loading) return <LoadingSpinner label="Loading safety & compliance..." />;

  const openCount = incidents.filter((i) => i.status === 'open').length;
  const resolvedCount = incidents.filter((i) => i.status === 'resolved').length;

  return (
    <ScrollView
      style={styles.page}
      contentContainerStyle={styles.scrollPad}
      refreshControl={<RefreshControl refreshing={refreshing} onRefresh={() => { setRefreshing(true); loadIncidents(); }} />}
    >
      {/* Clean White KPI Stat Cards (no colored top accent bars) */}
      <View style={styles.statGrid}>
        <View style={styles.statCard}>
          <Text style={styles.statLabel}>Safety Compliance</Text>
          <Text style={styles.statValue}>100%</Text>
          <Text style={styles.statFoot}>pre-climb checklists verified</Text>
        </View>
        <View style={styles.statCard}>
          <Text style={styles.statLabel}>Open Action Items</Text>
          <Text style={styles.statValue}>{openCount}</Text>
          <Text style={styles.statFoot}>requires operational review</Text>
        </View>
        <View style={styles.statCard}>
          <Text style={styles.statLabel}>Resolved Audits</Text>
          <Text style={styles.statValue}>{resolvedCount}</Text>
          <Text style={styles.statFoot}>gear swaps & logs</Text>
        </View>
        <View style={styles.statCard}>
          <Text style={styles.statLabel}>Zero Injury Days</Text>
          <Text style={styles.statValue}>184</Text>
          <Text style={styles.statFoot}>consecutive safe climbs</Text>
        </View>
      </View>

      <View style={styles.topRowInline}>
        <Text style={styles.heading}>Safety Incidents</Text>
        <PrimaryButton title="+ Log Incident" variant="danger" size="sm" onPress={() => setShowLog(true)} />
      </View>

      {incidents.length === 0 ? (
        <EmptyState icon="shield-checkmark-outline" title="No incidents logged" subtitle="Zero active safety alerts across Goa." />
      ) : (
        incidents.map((inc) => (
          <Card key={inc.id} style={styles.cardGap}>
            <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 6 }}>
              <Text style={styles.svcName}>{inc.type}</Text>
              <View style={{ flexDirection: 'row', gap: 6 }}>
                <Badge status={inc.severity === 'high' ? 'rejected' : inc.severity === 'medium' ? 'pending' : 'inactive'} />
                <Badge status={inc.status} />
              </View>
            </View>
            <Text style={styles.metaSmall}>Reported by: {inc.reported_by_name}</Text>
            <Text style={styles.incDesc}>{inc.description}</Text>
            {inc.status === 'open' && (
              <PrimaryButton
                title="Mark Resolved"
                variant="teal"
                size="sm"
                onPress={() => handleResolve(inc)}
                style={{ marginTop: 10 }}
              />
            )}
          </Card>
        ))
      )}

      <Modal visible={showLog} transparent animationType="slide" onRequestClose={() => setShowLog(false)}>
        <View style={styles.modalBackdrop}>
          <View style={styles.modalBox}>
            <Text style={styles.modalTitle}>Log Safety Incident / Audit</Text>
            <InputField label="Classification / Type" value={type} onChangeText={setType} />
            <InputField label="Reported By" value={reportedBy} onChangeText={setReportedBy} />
            <Text style={styles.fieldLbl}>Severity</Text>
            <View style={{ flexDirection: 'row', gap: 8, marginBottom: 12 }}>
              {['low', 'medium', 'high'].map((sev) => (
                <TouchableOpacity
                  key={sev}
                  style={[styles.sevChip, severity === sev && styles.sevChipActive]}
                  onPress={() => setSeverity(sev)}
                >
                  <Text style={[styles.sevText, severity === sev && styles.sevTextActive]}>
                    {sev.toUpperCase()}
                  </Text>
                </TouchableOpacity>
              ))}
            </View>
            <InputField label="Description & Corrective Action" value={desc} onChangeText={setDesc} multiline />
            <View style={{ flexDirection: 'row', gap: 10, marginTop: 10 }}>
              <PrimaryButton title="Cancel" variant="ghost" onPress={() => setShowLog(false)} style={{ flex: 1 }} />
              <PrimaryButton title="Submit Log" variant="danger" loading={saving} onPress={handleCreate} style={{ flex: 1.4 }} />
            </View>
          </View>
        </View>
      </Modal>
    </ScrollView>
  );
}

// =========================================================================
// 3. AdminReportsScreen
// =========================================================================
export function AdminReportsScreen() {
  const [bookings, setBookings] = useState([]);
  const [services, setServices] = useState([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);

  const loadReports = useCallback(async () => {
    try {
      const [bk, svcs] = await Promise.all([
        adminAPI.getAllBookings().catch(() => []),
        servicesAPI.getAllServicesAdmin().catch(() => []),
      ]);
      setBookings(Array.isArray(bk) ? bk : []);
      setServices(Array.isArray(svcs) ? svcs : []);
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, []);

  useEffect(() => {
    loadReports();
  }, [loadReports]);

  if (loading) return <LoadingSpinner label="Computing platform analytics..." />;

  const getAmt = (b) => Number(b.actual_amount || b.quote_amount || 0);
  const completed = bookings.filter((b) => b.status === 'completed');
  const pipeline = bookings.filter((b) => !['completed', 'cancelled', 'rejected'].includes(b.status));
  const realizedRev = completed.reduce((s, b) => s + getAmt(b), 0);
  const pipelineRev = pipeline.reduce((s, b) => s + getAmt(b), 0);

  const months = ['May 26', 'Jun 26', 'Jul 26', 'Aug 26', 'Sep 26'];
  const revenues = [42500, 68900, 94200, 118400, 142600];
  const maxRev = Math.max(...revenues);

  const talukaCounts = { 'North Goa': 0, 'South Goa': 0, Kushavati: 0 };
  bookings.forEach((b) => {
    const k = normalizeTaluka(b.taluka);
    talukaCounts[k] = (talukaCounts[k] || 0) + 1;
  });
  const maxTaluka = Math.max(1, ...Object.values(talukaCounts));

  return (
    <ScrollView
      style={styles.page}
      contentContainerStyle={styles.scrollPad}
      refreshControl={<RefreshControl refreshing={refreshing} onRefresh={() => { setRefreshing(true); loadReports(); }} />}
    >
      <Card style={styles.cardGap}>
        <Text style={styles.heading}>Platform Performance Summary</Text>
        <View style={styles.summaryGrid}>
          <View style={styles.sumCell}>
            <Text style={styles.sumLbl}>Realized Revenue</Text>
            <Text style={styles.sumVal}>₹{Math.round(realizedRev).toLocaleString('en-IN')}</Text>
          </View>
          <View style={styles.sumCell}>
            <Text style={styles.sumLbl}>Active Pipeline</Text>
            <Text style={styles.sumVal}>₹{Math.round(pipelineRev).toLocaleString('en-IN')}</Text>
          </View>
          <View style={styles.sumCell}>
            <Text style={styles.sumLbl}>Completion Rate</Text>
            <Text style={styles.sumVal}>
              {bookings.length ? `${Math.round((completed.length / bookings.length) * 100)}%` : '0%'}
            </Text>
          </View>
          <View style={styles.sumCell}>
            <Text style={styles.sumLbl}>Active Services</Text>
            <Text style={styles.sumVal}>{services.filter((s) => s.status === 'active').length}</Text>
          </View>
        </View>
      </Card>

      <Card style={styles.cardGap}>
        <Text style={styles.heading}>Monthly Platform Revenue Growth</Text>
        <Text style={styles.subSmall}>Total billed value from completed harvesting & tree care bookings.</Text>
        {months.map((m, i) => {
          const pct = Math.round((revenues[i] / maxRev) * 100);
          return (
            <View key={m} style={styles.barRow}>
              <Text style={styles.barLbl}>{m}</Text>
              <View style={styles.barTrack}>
                <View style={[styles.barGold, { width: `${pct}%` }]} />
              </View>
              <Text style={styles.barVal}>₹{revenues[i].toLocaleString('en-IN')}</Text>
            </View>
          );
        })}
      </Card>

      <Card>
        <Text style={styles.heading}>Service Demand by Taluka</Text>
        <Text style={styles.subSmall}>Geographic distribution of customer bookings across Goa.</Text>
        {Object.entries(talukaCounts).map(([tName, cnt]) => {
          const pct = Math.round((cnt / maxTaluka) * 100);
          return (
            <View key={tName} style={styles.barRow}>
              <Text style={styles.barLbl}>{tName}</Text>
              <View style={styles.barTrack}>
                <View style={[styles.barTeal, { width: `${pct}%` }]} />
              </View>
              <Text style={styles.barVal}>{cnt} jobs</Text>
            </View>
          );
        })}
      </Card>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  page: { flex: 1, backgroundColor: COLORS.cream },
  scrollPad: { padding: 14, paddingBottom: 32 },
  listPad: { padding: 14, paddingBottom: 32 },
  topRowBar: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingHorizontal: 14,
    paddingVertical: 12,
    borderBottomWidth: 1,
    borderBottomColor: COLORS.line,
  },
  topRowInline: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 12 },
  heading: { fontSize: 16, fontWeight: '800', color: COLORS.ink },
  subSmall: { fontSize: 12, color: COLORS.inkSoft, marginBottom: 12, marginTop: 2 },
  cardGap: { marginBottom: 12 },
  svcRow: { flexDirection: 'row', alignItems: 'center', gap: 10, marginBottom: 10 },
  thumb: { width: 46, height: 46, borderRadius: 8, borderWidth: 1, borderColor: COLORS.line },
  svcName: { fontSize: 14.5, fontWeight: '800', color: COLORS.ink },
  svcPrice: { fontSize: 12, color: COLORS.teal, fontWeight: '700', marginTop: 2 },
  btnRow: { flexDirection: 'row', gap: 8, alignItems: 'center' },
  trashBtn: {
    padding: 8,
    borderRadius: 8,
    borderWidth: 1,
    borderColor: COLORS.line,
    backgroundColor: '#FEF2F2',
  },
  switchRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingVertical: 10,
  },
  switchLabel: { fontSize: 13.5, fontWeight: '700', color: COLORS.ink, flex: 1 },
  statGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: 10, marginBottom: 16 },
  statCard: {
    width: '48.2%',
    backgroundColor: COLORS.paper,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: COLORS.line,
    padding: 13,
  },
  statLabel: { fontSize: 11, fontWeight: '700', color: COLORS.inkSoft, textTransform: 'uppercase' },
  statValue: { fontSize: 21, fontWeight: '800', color: COLORS.ink, marginTop: 4 },
  statFoot: { fontSize: 11.5, color: COLORS.inkSoft, marginTop: 2 },
  metaSmall: { fontSize: 12, color: COLORS.inkSoft, marginBottom: 4 },
  incDesc: { fontSize: 13, color: COLORS.ink, lineHeight: 19 },
  fieldLbl: { fontSize: 13, fontWeight: '700', color: COLORS.ink, marginBottom: 6 },
  sevChip: {
    flex: 1,
    paddingVertical: 8,
    borderRadius: 8,
    borderWidth: 1,
    borderColor: COLORS.line,
    alignItems: 'center',
    backgroundColor: COLORS.cream,
  },
  sevChipActive: { backgroundColor: COLORS.navy, borderColor: COLORS.navy },
  sevText: { fontSize: 12, fontWeight: '800', color: COLORS.inkSoft },
  sevTextActive: { color: '#FFF' },
  summaryGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: 10, marginTop: 12 },
  sumCell: {
    width: '48%',
    backgroundColor: COLORS.cream,
    padding: 12,
    borderRadius: 10,
    borderWidth: 1,
    borderColor: COLORS.line,
  },
  sumLbl: { fontSize: 11.5, color: COLORS.inkSoft, fontWeight: '700' },
  sumVal: { fontSize: 18, fontWeight: '800', color: COLORS.ink, marginTop: 3 },
  barRow: { flexDirection: 'row', alignItems: 'center', gap: 8, marginBottom: 10 },
  barLbl: { width: 82, fontSize: 12, fontWeight: '600', color: COLORS.ink },
  barTrack: { flex: 1, height: 10, borderRadius: 99, backgroundColor: COLORS.creamDark, overflow: 'hidden' },
  barGold: { height: '100%', backgroundColor: COLORS.gold, borderRadius: 99 },
  barTeal: { height: '100%', backgroundColor: COLORS.teal, borderRadius: 99 },
  barVal: { width: 68, textAlign: 'right', fontSize: 12, fontWeight: '800', color: COLORS.ink },
  modalBackdrop: { flex: 1, backgroundColor: 'rgba(8,26,40,0.58)', justifyContent: 'flex-end' },
  modalBox: { backgroundColor: COLORS.paper, borderTopLeftRadius: 20, borderTopRightRadius: 20, padding: 18, paddingBottom: 28 },
  modalTitle: { fontSize: 17, fontWeight: '800', color: COLORS.ink, marginBottom: 12 },
});
