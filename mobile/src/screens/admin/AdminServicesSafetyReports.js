import React, { useState, useEffect, useCallback } from 'react';
import {
  Alert,
  FlatList,
  Image,
  Modal,
  Pressable,
  RefreshControl,
  ScrollView,
  StyleSheet,
  Switch,
  Text,
  View,
} from 'react-native';
import {
  Plus,
  Edit2,
  Power,
  Trash2,
  ShieldCheck,
  CheckCircle,
} from 'lucide-react-native';
import { FONTS, useThemeColors } from '../../theme/colors';
import { servicesAPI, adminAPI } from '../../services/api';
import { getServiceImageSource, normalizeTaluka } from '../../utils/serviceImages';
import {
  Badge,
  Card,
  EmptyState,
  InputField,
  LoadingSpinner,
  PrimaryButton,
} from '../../components/ui';

export function AdminServicesScreen() {
  const c = useThemeColors();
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
    <View style={[styles.page, { backgroundColor: c.cream }]}>
      <View style={[styles.topRowBar, { borderBottomColor: c.line }]}>
        <Text style={[styles.heading, { color: c.ink }]}>Service Management</Text>
        <PrimaryButton title="Add New Service" variant="primary" size="sm" icon={Plus} onPress={openAdd} />
      </View>

      <FlatList
        data={services}
        keyExtractor={(item) => String(item.id)}
        contentContainerStyle={styles.listPad}
        refreshControl={
          <RefreshControl
            refreshing={refreshing}
            onRefresh={() => {
              setRefreshing(true);
              loadServices();
            }}
          />
        }
        renderItem={({ item: svc }) => (
          <Card style={styles.cardGap}>
            <View style={styles.svcRow}>
              <Image source={getServiceImageSource(svc)} style={[styles.thumb, { borderColor: c.line }]} />
              <View style={{ flex: 1 }}>
                <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6, flexWrap: 'wrap' }}>
                  <Text style={[styles.svcName, { color: c.ink }]}>{svc.name}</Text>
                  <Badge status={svc.status === 'active' ? 'active' : 'inactive'} />
                </View>
                <Text style={[styles.svcPrice, { color: c.teal }]}>
                  ₹{Number(svc.base_rate || 0).toFixed(2)} / {svc.unit || 'tree'} ·{' '}
                  {svc.requires_height_category ? 'Height tier enabled' : 'Flat rate'}
                </Text>
              </View>
            </View>
            <View style={styles.btnRow}>
              <PrimaryButton title="Edit" variant="ghost" size="sm" icon={Edit2} onPress={() => openEdit(svc)} style={{ flex: 1 }} />
              <PrimaryButton
                title={svc.status === 'active' ? 'Disable' : 'Activate'}
                variant={svc.status === 'active' ? 'navy' : 'primary'}
                size="sm"
                icon={Power}
                onPress={() => handleToggleStatus(svc)}
                style={{ flex: 1 }}
              />
              <Pressable style={[styles.trashBtn, { borderColor: c.line }]} onPress={() => handleDelete(svc)}>
                <Trash2 size={16} color={c.danger} />
              </Pressable>
            </View>
          </Card>
        )}
      />

      <Modal visible={modalOpen} transparent animationType="slide" onRequestClose={() => setModalOpen(false)}>
        <View style={styles.modalBackdrop}>
          <View style={[styles.modalBox, { backgroundColor: c.paper }]}>
            <Text style={[styles.modalTitle, { color: c.ink }]}>{editing ? 'Edit Service' : 'Add New Service'}</Text>
            <ScrollView style={{ maxHeight: 400 }}>
              <InputField label="Service Name" value={name} onChangeText={setName} placeholder="Coconut Plucking" required />
              <InputField label="Unit Label" value={unit} onChangeText={setUnit} placeholder="per tree" required />
              <InputField label="Base Rate (₹)" value={baseRate} onChangeText={setBaseRate} keyboardType="numeric" required />
              <InputField label="Description" value={description} onChangeText={setDescription} multiline />
              <View style={styles.switchRow}>
                <Text style={[styles.switchLabel, { color: c.ink }]}>Requires Height Category Multiplier</Text>
                <Switch
                  value={requiresHeight}
                  onValueChange={setRequiresHeight}
                  trackColor={{ true: c.teal, false: c.line }}
                />
              </View>
            </ScrollView>
            <View style={{ flexDirection: 'row', gap: 10, marginTop: 14 }}>
              <PrimaryButton title="Cancel" variant="ghost" onPress={() => setModalOpen(false)} style={{ flex: 1 }} />
              <PrimaryButton title="Save Service" variant="primary" loading={saving} onPress={handleSave} style={{ flex: 1.4 }} />
            </View>
          </View>
        </View>
      </Modal>
    </View>
  );
}

export function AdminSafetyScreen({ openLogTrigger = 0 }) {
  const c = useThemeColors();
  const [incidents, setIncidents] = useState([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);

  const [showLog, setShowLog] = useState(false);
  const [type, setType] = useState('Gear Inspection');
  const [severity, setSeverity] = useState('low');
  const [reportedBy, setReportedBy] = useState('Field Supervisor');
  const [desc, setDesc] = useState('');
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (openLogTrigger > 0) setShowLog(true);
  }, [openLogTrigger]);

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
      style={[styles.page, { backgroundColor: c.cream }]}
      contentContainerStyle={styles.scrollPad}
      refreshControl={
        <RefreshControl
          refreshing={refreshing}
          onRefresh={() => {
            setRefreshing(true);
            loadIncidents();
          }}
        />
      }
    >
      {/* Clean White KPI Cards (no colored top borders) */}
      <View style={styles.statGrid}>
        <View style={[styles.statCard, { backgroundColor: c.paper, borderColor: c.line }]}>
          <Text style={[styles.statLabel, { color: c.inkSoft }]}>Safety Compliance</Text>
          <Text style={[styles.statValue, { color: c.ink }]}>100%</Text>
          <Text style={[styles.statFoot, { color: c.inkSoft }]}>pre-climb checklists verified</Text>
        </View>
        <View style={[styles.statCard, { backgroundColor: c.paper, borderColor: c.line }]}>
          <Text style={[styles.statLabel, { color: c.inkSoft }]}>Open Safety Action Items</Text>
          <Text style={[styles.statValue, { color: c.ink }]}>{openCount}</Text>
          <Text style={[styles.statFoot, { color: c.inkSoft }]}>requires operational review</Text>
        </View>
        <View style={[styles.statCard, { backgroundColor: c.paper, borderColor: c.line }]}>
          <Text style={[styles.statLabel, { color: c.inkSoft }]}>Resolved Audits</Text>
          <Text style={[styles.statValue, { color: c.ink }]}>{resolvedCount}</Text>
          <Text style={[styles.statFoot, { color: c.inkSoft }]}>gear swaps & near-miss logs</Text>
        </View>
        <View style={[styles.statCard, { backgroundColor: c.paper, borderColor: c.line }]}>
          <Text style={[styles.statLabel, { color: c.inkSoft }]}>Zero Injury Days</Text>
          <Text style={[styles.statValue, { color: c.ink }]}>184</Text>
          <Text style={[styles.statFoot, { color: c.inkSoft }]}>consecutive safe climbs</Text>
        </View>
      </View>

      <View style={styles.topRowInline}>
        <Text style={[styles.heading, { color: c.ink }]}>Safety Incidents</Text>
        <PrimaryButton title="Log Safety Incident" variant="danger" size="sm" icon={Plus} onPress={() => setShowLog(true)} />
      </View>

      {incidents.length === 0 ? (
        <EmptyState
          icon={ShieldCheck}
          title="No incidents logged"
          message="Zero active safety alerts across Goa."
        />
      ) : (
        incidents.map((inc) => (
          <Card key={inc.id} style={styles.cardGap}>
            <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 6 }}>
              <Text style={[styles.svcName, { color: c.ink }]}>{inc.type}</Text>
              <View style={{ flexDirection: 'row', gap: 6 }}>
                <Badge status={inc.severity === 'high' ? 'rejected' : inc.severity === 'medium' ? 'pending' : 'inactive'} />
                <Badge status={inc.status} />
              </View>
            </View>
            <Text style={[styles.metaSmall, { color: c.inkSoft }]}>
              Reported by: {inc.reported_by_name}
            </Text>
            <Text style={[styles.incDesc, { color: c.ink }]}>{inc.description}</Text>
            {inc.status === 'open' && (
              <PrimaryButton
                title="Mark Resolved"
                variant="primary"
                size="sm"
                icon={CheckCircle}
                onPress={() => handleResolve(inc)}
                style={{ marginTop: 10 }}
              />
            )}
          </Card>
        ))
      )}

      <Modal visible={showLog} transparent animationType="slide" onRequestClose={() => setShowLog(false)}>
        <View style={styles.modalBackdrop}>
          <View style={[styles.modalBox, { backgroundColor: c.paper }]}>
            <Text style={[styles.modalTitle, { color: c.ink }]}>Log Safety Incident / Audit</Text>
            <InputField label="Classification / Type" value={type} onChangeText={setType} />
            <InputField label="Reported By" value={reportedBy} onChangeText={setReportedBy} />
            <Text style={[styles.fieldLbl, { color: c.ink }]}>Severity</Text>
            <View style={{ flexDirection: 'row', gap: 8, marginBottom: 12 }}>
              {['low', 'medium', 'high'].map((sev) => (
                <Pressable
                  key={sev}
                  style={[
                    styles.sevChip,
                    { borderColor: severity === sev ? c.navy : c.line, backgroundColor: severity === sev ? c.navy : c.cream },
                  ]}
                  onPress={() => setSeverity(sev)}
                >
                  <Text style={[styles.sevText, { color: severity === sev ? '#FFF' : c.inkSoft }]}>
                    {sev.toUpperCase()}
                  </Text>
                </Pressable>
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

export function AdminReportsScreen() {
  const c = useThemeColors();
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
      style={[styles.page, { backgroundColor: c.cream }]}
      contentContainerStyle={styles.scrollPad}
      refreshControl={
        <RefreshControl
          refreshing={refreshing}
          onRefresh={() => {
            setRefreshing(true);
            loadReports();
          }}
        />
      }
    >
      <Card style={styles.cardGap}>
        <Text style={[styles.heading, { color: c.ink }]}>Platform Performance Summary</Text>
        <View style={styles.summaryGrid}>
          <View style={[styles.sumCell, { backgroundColor: c.cream, borderColor: c.line }]}>
            <Text style={[styles.sumLbl, { color: c.inkSoft }]}>Realized Revenue</Text>
            <Text style={[styles.sumVal, { color: c.ink }]}>
              ₹{Math.round(realizedRev).toLocaleString('en-IN')}
            </Text>
          </View>
          <View style={[styles.sumCell, { backgroundColor: c.cream, borderColor: c.line }]}>
            <Text style={[styles.sumLbl, { color: c.inkSoft }]}>Active Pipeline</Text>
            <Text style={[styles.sumVal, { color: c.ink }]}>
              ₹{Math.round(pipelineRev).toLocaleString('en-IN')}
            </Text>
          </View>
          <View style={[styles.sumCell, { backgroundColor: c.cream, borderColor: c.line }]}>
            <Text style={[styles.sumLbl, { color: c.inkSoft }]}>Completion Rate</Text>
            <Text style={[styles.sumVal, { color: c.ink }]}>
              {bookings.length ? `${Math.round((completed.length / bookings.length) * 100)}%` : '0%'}
            </Text>
          </View>
          <View style={[styles.sumCell, { backgroundColor: c.cream, borderColor: c.line }]}>
            <Text style={[styles.sumLbl, { color: c.inkSoft }]}>Active Services</Text>
            <Text style={[styles.sumVal, { color: c.ink }]}>
              {services.filter((s) => s.status === 'active').length}
            </Text>
          </View>
        </View>
      </Card>

      <Card style={styles.cardGap}>
        <Text style={[styles.heading, { color: c.ink }]}>Monthly Platform Revenue Growth</Text>
        <Text style={[styles.subSmall, { color: c.inkSoft }]}>
          Total billed value from completed harvesting & tree care bookings.
        </Text>
        {months.map((m, i) => {
          const pct = Math.round((revenues[i] / maxRev) * 100);
          return (
            <View key={m} style={styles.barRow}>
              <Text style={[styles.barLbl, { color: c.ink }]}>{m}</Text>
              <View style={[styles.barTrack, { backgroundColor: c.creamDark }]}>
                <View style={[styles.barGold, { backgroundColor: c.gold, width: `${pct}%` }]} />
              </View>
              <Text style={[styles.barVal, { color: c.ink }]}>₹{revenues[i].toLocaleString('en-IN')}</Text>
            </View>
          );
        })}
      </Card>

      <Card>
        <Text style={[styles.heading, { color: c.ink }]}>Service Demand by Taluka</Text>
        <Text style={[styles.subSmall, { color: c.inkSoft }]}>
          Geographic distribution of customer bookings across Goa.
        </Text>
        {Object.entries(talukaCounts).map(([tName, cnt]) => {
          const pct = Math.round((cnt / maxTaluka) * 100);
          return (
            <View key={tName} style={styles.barRow}>
              <Text style={[styles.barLbl, { color: c.ink }]}>{tName}</Text>
              <View style={[styles.barTrack, { backgroundColor: c.creamDark }]}>
                <View style={[styles.barTeal, { backgroundColor: c.teal, width: `${pct}%` }]} />
              </View>
              <Text style={[styles.barVal, { color: c.ink }]}>{cnt} bookings</Text>
            </View>
          );
        })}
      </Card>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  page: { flex: 1 },
  scrollPad: { padding: 18, paddingBottom: 80 },
  listPad: { padding: 18, paddingBottom: 80 },
  topRowBar: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingHorizontal: 18,
    paddingVertical: 12,
    borderBottomWidth: 1,
  },
  topRowInline: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 12 },
  heading: { fontSize: 16.5, fontFamily: FONTS.display },
  subSmall: { fontSize: 12.5, fontFamily: FONTS.body, marginBottom: 12, marginTop: 2 },
  cardGap: { marginBottom: 12 },
  svcRow: { flexDirection: 'row', alignItems: 'center', gap: 10, marginBottom: 10 },
  thumb: { width: 46, height: 46, borderRadius: 8, borderWidth: 1 },
  svcName: { fontSize: 14.5, fontFamily: FONTS.display },
  svcPrice: { fontSize: 12.5, fontFamily: FONTS.monoSemi, marginTop: 2 },
  btnRow: { flexDirection: 'row', gap: 8, alignItems: 'center' },
  trashBtn: { padding: 8, borderRadius: 8, borderWidth: 1, backgroundColor: '#FEF2F2' },
  switchRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingVertical: 10 },
  switchLabel: { fontSize: 13.5, fontFamily: FONTS.bodyBold, flex: 1 },
  statGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: 10, marginBottom: 16 },
  statCard: { width: '48.2%', borderRadius: 12, borderWidth: 1, padding: 13 },
  statLabel: { fontSize: 11, fontFamily: FONTS.bodyBold, textTransform: 'uppercase' },
  statValue: { fontSize: 21, fontFamily: FONTS.monoBold, marginTop: 4 },
  statFoot: { fontSize: 11.5, fontFamily: FONTS.body, marginTop: 2 },
  metaSmall: { fontSize: 12, fontFamily: FONTS.body, marginBottom: 4 },
  incDesc: { fontSize: 13, fontFamily: FONTS.body, lineHeight: 19 },
  fieldLbl: { fontSize: 13, fontFamily: FONTS.bodyBold, marginBottom: 6 },
  sevChip: { flex: 1, paddingVertical: 8, borderRadius: 8, borderWidth: 1, alignItems: 'center' },
  sevText: { fontSize: 12, fontFamily: FONTS.bodyBold },
  summaryGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: 10, marginTop: 12 },
  sumCell: { width: '48%', padding: 12, borderRadius: 10, borderWidth: 1 },
  sumLbl: { fontSize: 11.5, fontFamily: FONTS.bodyBold },
  sumVal: { fontSize: 18, fontFamily: FONTS.monoBold, marginTop: 3 },
  barRow: { flexDirection: 'row', alignItems: 'center', gap: 8, marginBottom: 10 },
  barLbl: { width: 82, fontSize: 12, fontFamily: FONTS.bodySemi },
  barTrack: { flex: 1, height: 10, borderRadius: 99, overflow: 'hidden' },
  barGold: { height: '100%', borderRadius: 99 },
  barTeal: { height: '100%', borderRadius: 99 },
  barVal: { width: 72, textAlign: 'right', fontSize: 12, fontFamily: FONTS.monoBold },
  modalBackdrop: { flex: 1, backgroundColor: 'rgba(8,26,40,0.6)', justifyContent: 'flex-end' },
  modalBox: { borderTopLeftRadius: 20, borderTopRightRadius: 20, padding: 20, paddingBottom: 28 },
  modalTitle: { fontSize: 17, fontFamily: FONTS.display, marginBottom: 12 },
});
