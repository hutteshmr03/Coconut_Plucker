import React, { useState, useEffect } from 'react';
import {
  Image,
  Linking,
  Modal,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import {
  Play,
  CheckCircle,
  CheckCircle2,
  MapPin,
  Phone,
  Camera,
  Eye,
  Check,
  ShieldCheck,
} from 'lucide-react-native';
import { COLORS, FONTS, useThemeColors } from '../theme/colors';
import { getServiceImageSource } from '../utils/serviceImages';
import { Badge, Card, PrimaryButton } from './ui';

const TWENTY_FOUR_HOURS_MS = 24 * 60 * 60 * 1000;

export const SAFETY_ITEMS = [
  'Full-body climbing harness, lanyards, and carabiners inspected for wear',
  'Safety helmet, non-slip climbing boots, and grip gloves securely worn',
  'Ground perimeter clear of bystanders, vehicles, and pets',
  'Trunk condition tested for termite hollows, rot, or high-voltage lines',
  'Spotter / ground helper briefed on emergency lowering protocol',
];

function parseUtcMs(raw) {
  if (!raw) return NaN;
  let str = String(raw).trim();
  if (/^\d{4}-\d{2}-\d{2}[T ]\d{2}:\d{2}/.test(str) && !/(Z|[+-]\d{2}:?\d{2})$/i.test(str)) {
    str = str.replace(' ', 'T') + 'Z';
  }
  return new Date(str).getTime();
}

export function AssignedJobCard({ booking, service, onStartJob, onCompleteJob }) {
  const c = useThemeColors();
  const [photoModalOpen, setPhotoModalOpen] = useState(false);
  const [nowMs, setNowMs] = useState(() => Date.now());

  const isAssigned = booking.status === 'assigned';
  const isInProgress = booking.status === 'in_progress';
  const isCompleted = booking.status === 'completed';

  const completedMs = parseUtcMs(booking.completed_at);
  const isCustomerDataExpired =
    isCompleted &&
    (Boolean(booking.customer_data_expired) ||
      (!Number.isNaN(completedMs) && nowMs - completedMs >= TWENTY_FOUR_HOURS_MS));

  useEffect(() => {
    if (!isCompleted || Number.isNaN(completedMs) || isCustomerDataExpired) return;
    const rem = completedMs + TWENTY_FOUR_HOURS_MS - Date.now();
    if (rem <= 0) {
      setNowMs(Date.now());
      return;
    }
    const timer = setTimeout(() => setNowMs(Date.now()), Math.min(rem + 50, 2147483647));
    return () => clearTimeout(timer);
  }, [isCompleted, completedMs, isCustomerDataExpired]);

  const totalAmt = Number(booking.actual_amount || booking.quote_amount || 0);
  const rawDate = booking.scheduled_at || booking.scheduled_date;
  const dt = rawDate ? new Date(rawDate) : null;
  const scheduledDate =
    dt && !Number.isNaN(dt.getTime())
      ? dt.toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: 'numeric' })
      : booking.scheduled_date || '—';

  const isPaid = booking.payment_status === 'paid';
  const rawMethod = booking.payment_method || 'UPI';
  const methodLabel = rawMethod.includes('(') ? rawMethod.split('(')[0].trim() : rawMethod;
  const count = booking.tree_count || booking.quantity || 1;
  const unitName = service?.unit?.replace('per ', '') || 'tree';

  return (
    <Card style={styles.card}>
      {/* Header matching AssignedJobCard.jsx */}
      <View style={styles.bkHead}>
        <Image
          source={getServiceImageSource(service || { name: booking.service_name })}
          style={[styles.bkThumb, { borderColor: c.line }]}
        />
        <View style={{ flex: 1, minWidth: 0 }}>
          <View style={styles.titleRow}>
            <Text style={[styles.bkTitle, { color: c.ink }]}>
              {service?.name || booking.service_name || 'Tree Care'}
            </Text>
            {booking.booking_type === 'urgent' && (
              <View style={styles.urgentTag}>
                <Text style={styles.urgentText}>⚡ URGENT</Text>
              </View>
            )}
          </View>
          <Text style={[styles.bkId, { color: c.teal }]}>{booking.booking_number}</Text>
          <Text style={[styles.bkMeta, { color: c.inkSoft }]}>
            {count} {unitName}s · {scheduledDate}
          </Text>
        </View>

        <View style={{ alignItems: 'flex-end', gap: 4 }}>
          <Badge status={booking.status} />
          <Text style={[styles.bkPrice, { color: c.ink }]}>₹{totalAmt.toFixed(2)}</Text>
          <View style={styles.paidRow}>
            {isPaid && <Check size={12} color={c.teal} strokeWidth={3} />}
            <Text style={[styles.paidLbl, { color: isPaid ? c.teal : c.inkSoft }]}>
              {isPaid ? `Paid · ${methodLabel}` : booking.payment_status || 'Pending'}
            </Text>
          </View>
        </View>
      </View>

      {/* Address Row */}
      <View style={[styles.addrRow, { borderTopColor: c.line }]}>
        <MapPin size={15} color={c.inkSoft} />
        <Text style={[styles.addrTxt, { color: c.inkSoft }]}>
          {booking.address}, {booking.taluka}
        </Text>
      </View>

      {/* Job Details Grid (hidden 24 hours after Job Completed) */}
      {!isCustomerDataExpired && (
        <View style={[styles.jobGrid, { backgroundColor: c.cream, borderColor: c.line }]}>
          <View style={styles.gridRow}>
            <Text style={[styles.gridLbl, { color: c.inkSoft }]}>Customer</Text>
            <Text style={[styles.gridVal, { color: c.ink }]}>
              {booking.customer_name || 'Customer'}
            </Text>
          </View>
          <View style={styles.gridRow}>
            <Text style={[styles.gridLbl, { color: c.inkSoft }]}>Contact</Text>
            {booking.customer_phone ? (
              <Pressable
                onPress={() => Linking.openURL(`tel:${booking.customer_phone}`)}
                hitSlop={10}
                style={styles.phonePill}
              >
                <Phone size={11} color={c.teal} />
                <Text style={[styles.phonePillTxt, { color: c.teal }]}>
                  {booking.customer_phone}
                </Text>
              </Pressable>
            ) : (
              <Text style={[styles.gridVal, { color: c.ink }]}>—</Text>
            )}
          </View>
          <View style={styles.gridRow}>
            <Text style={[styles.gridLbl, { color: c.inkSoft }]}>Quantity</Text>
            <Text style={[styles.gridVal, { color: c.ink }]}>
              {count} {unitName}s
            </Text>
          </View>
          <View style={styles.gridRow}>
            <Text style={[styles.gridLbl, { color: c.inkSoft }]}>
              {booking.height_category ? 'Height' : 'Taluka'}
            </Text>
            <Text style={[styles.gridVal, { color: c.ink }]}>
              {booking.height_category ? `${booking.height_category} Alt` : booking.taluka}
            </Text>
          </View>
        </View>
      )}

      {/* Attached Customer Tree Photo */}
      {!!booking.tree_photo && (
        <View style={styles.photoBox}>
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10, flex: 1 }}>
            <Image
              source={{ uri: booking.tree_photo }}
              style={[styles.photoThumb, { borderColor: c.line }]}
            />
            <View style={{ flex: 1 }}>
              <View style={{ flexDirection: 'row', alignItems: 'center', gap: 5 }}>
                <Camera size={14} color={c.tealDark} />
                <Text style={[styles.photoTitle, { color: c.tealDark }]}>
                  1-Snap Tree Photo Attached
                </Text>
              </View>
              <Text style={[styles.photoSub, { color: c.inkSoft }]}>
                Uploaded for height & safety rope inspection
              </Text>
            </View>
          </View>
          <Pressable
            onPress={() => setPhotoModalOpen(true)}
            hitSlop={8}
            style={[styles.viewSnapBtn, { borderColor: c.teal, backgroundColor: c.paper, minHeight: 44 }]}
          >
            <Eye size={13} color={c.tealDark} />
            <Text style={[styles.viewSnapTxt, { color: c.tealDark }]}>View Snap</Text>
          </Pressable>
        </View>
      )}

      {!!booking.job_notes && (
        <View style={[styles.noteBox, { backgroundColor: c.cream, borderColor: c.line }]}>
          <Text style={[styles.noteTxt, { color: c.inkSoft }]}>
            <Text style={{ fontFamily: FONTS.bodyBold }}>Customer Note: </Text>
            "{booking.job_notes}"
          </Text>
        </View>
      )}

      {/* Action Buttons matching AssignedJobCard.jsx */}
      <View style={styles.bottomActions}>
        {isAssigned && (
          <PrimaryButton
            title="Start Job (Safety Check)"
            variant="primary"
            icon={Play}
            onPress={() => onStartJob(booking)}
            style={{ width: '100%' }}
          />
        )}

        {isInProgress && (
          <PrimaryButton
            title="Mark Job Completed"
            variant="gold"
            icon={CheckCircle}
            onPress={() => onCompleteJob(booking)}
            style={{ width: '100%' }}
          />
        )}

        {isCompleted && (
          <View style={styles.completedBar}>
            <Check size={16} color={c.success} strokeWidth={3} />
            <Text style={[styles.completedTxt, { color: c.success }]}>Job Completed</Text>
          </View>
        )}
      </View>

      {/* Lightbox Modal */}
      <Modal
        visible={photoModalOpen}
        transparent
        animationType="fade"
        onRequestClose={() => setPhotoModalOpen(false)}
      >
        <View style={styles.modalBackdrop}>
          <View style={[styles.lightboxBox, { backgroundColor: c.paper }]}>
            <Text style={[styles.modalTitle, { color: c.ink }]}>
              Customer Tree Snapshot · {booking.booking_number}
            </Text>
            <Image
              source={{ uri: booking.tree_photo }}
              style={styles.fullPhoto}
              resizeMode="contain"
            />
            <Text style={[styles.lightboxMeta, { color: c.inkSoft }]}>
              Location: {booking.address}, {booking.taluka}
            </Text>
            <PrimaryButton
              title="Close"
              variant="ghost"
              onPress={() => setPhotoModalOpen(false)}
              style={{ marginTop: 12 }}
            />
          </View>
        </View>
      </Modal>
    </Card>
  );
}

export function SafetyChecklistModal({ booking, onClose, onConfirm, loading }) {
  const c = useThemeColors();
  const [checks, setChecks] = useState({});

  useEffect(() => {
    if (booking) setChecks({});
  }, [booking]);

  if (!booking) return null;
  const allChecked = SAFETY_ITEMS.every((_, i) => !!checks[i]);

  return (
    <Modal visible={!!booking} transparent animationType="slide" onRequestClose={onClose}>
      <View style={styles.sheetBackdrop}>
        <View style={[styles.sheetBox, { backgroundColor: c.paper }]}>
          <Text style={[styles.sheetTitle, { color: c.ink }]}>
            Pre-Climb Safety Verification
          </Text>
          <Text style={[styles.sheetSub, { color: c.inkSoft }]}>
            Confirm all 5 mandatory checks before climbing for {booking.booking_number}.
          </Text>

          <ScrollView style={{ maxHeight: 320 }}>
            {SAFETY_ITEMS.map((item, idx) => {
              const checked = !!checks[idx];
              return (
                <Pressable
                  key={idx}
                  onPress={() => setChecks((p) => ({ ...p, [idx]: !p[idx] }))}
                  style={[
                    styles.checkRow,
                    {
                      backgroundColor: checked ? c.tealSoft : c.cream,
                      borderColor: checked ? c.teal : c.line,
                    },
                  ]}
                >
                  <View
                    style={[
                      styles.checkbox,
                      {
                        borderColor: checked ? c.teal : c.inkSoft,
                        backgroundColor: checked ? c.teal : 'transparent',
                      },
                    ]}
                  >
                    {checked && <Check size={13} color="#FFFFFF" strokeWidth={3} />}
                  </View>
                  <Text style={[styles.checkLabel, { color: c.ink }]}>{item}</Text>
                </Pressable>
              );
            })}
          </ScrollView>

          <View style={styles.sheetActions}>
            <PrimaryButton
              title="Cancel"
              variant="ghost"
              onPress={onClose}
              style={{ flex: 1 }}
            />
            <PrimaryButton
              title="Confirm Safety & Start Job"
              variant={allChecked ? 'primary' : 'secondary'}
              icon={ShieldCheck}
              disabled={!allChecked}
              loading={loading}
              onPress={() => onConfirm(booking.id)}
              style={{ flex: 1.5 }}
            />
          </View>
        </View>
      </View>
    </Modal>
  );
}

export function CompleteJobModal({ booking, onClose, onConfirm, loading }) {
  const c = useThemeColors();
  if (!booking) return null;
  const numericQuote = Number(booking.actual_amount || booking.quote_amount || 0);

  return (
    <Modal visible={!!booking} transparent animationType="slide" onRequestClose={onClose}>
      <View style={styles.sheetBackdrop}>
        <View style={[styles.sheetBox, { backgroundColor: c.paper }]}>
          <Text style={[styles.sheetTitle, { color: c.ink }]}>
            Complete Booking {booking.booking_number}
          </Text>

          <View style={[styles.kpiLine, { borderBottomColor: c.line }]}>
            <Text style={[styles.kpiLbl, { color: c.inkSoft }]}>Initial Quoted Amount</Text>
            <Text style={[styles.kpiVal, { color: c.ink }]}>₹{numericQuote.toFixed(2)}</Text>
          </View>
          <View style={[styles.kpiLine, { borderBottomColor: c.line }]}>
            <Text style={[styles.kpiLbl, { color: c.inkSoft }]}>Tree Count Serviced</Text>
            <Text style={[styles.kpiVal, { color: c.ink }]}>
              {booking.tree_count || booking.quantity || 1} trees
            </Text>
          </View>
          {!!booking.height_category && (
            <View style={[styles.kpiLine, { borderBottomColor: c.line }]}>
              <Text style={[styles.kpiLbl, { color: c.inkSoft }]}>Height Category</Text>
              <Text style={[styles.kpiVal, { color: c.ink, textTransform: 'capitalize' }]}>
                {booking.height_category}
              </Text>
            </View>
          )}

          <View style={styles.upfrontBanner}>
            <Text style={[styles.upfrontTxt, { color: c.teal }]}>
              ✓ Full payment of ₹{numericQuote.toFixed(2)} was received upfront.
            </Text>
          </View>

          <View style={styles.sheetActions}>
            <PrimaryButton
              title="Cancel"
              variant="ghost"
              onPress={onClose}
              style={{ flex: 1 }}
            />
            <PrimaryButton
              title="Mark Job Completed"
              variant="gold"
              icon={CheckCircle2}
              loading={loading}
              onPress={() => onConfirm(booking.id)}
              style={{ flex: 1.5 }}
            />
          </View>
        </View>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  card: { padding: 15, marginBottom: 12 },
  bkHead: { flexDirection: 'row', alignItems: 'flex-start', gap: 12 },
  bkThumb: { width: 58, height: 58, borderRadius: 10, borderWidth: 1 },
  titleRow: { flexDirection: 'row', alignItems: 'center', gap: 6, flexWrap: 'wrap' },
  bkTitle: { fontSize: 15, fontFamily: FONTS.display },
  urgentTag: {
    backgroundColor: '#FEF3C7',
    borderColor: '#FDE68A',
    borderWidth: 1,
    paddingHorizontal: 6,
    paddingVertical: 2,
    borderRadius: 10,
  },
  urgentText: { fontSize: 10, fontFamily: FONTS.bodyBold, color: '#D97706' },
  bkId: { fontSize: 12.5, fontFamily: FONTS.monoSemi, marginTop: 2 },
  bkMeta: { fontSize: 12.5, fontFamily: FONTS.body, marginTop: 2 },
  bkPrice: { fontSize: 15, fontFamily: FONTS.monoBold, marginTop: 3 },
  paidRow: { flexDirection: 'row', alignItems: 'center', gap: 3 },
  paidLbl: { fontSize: 11, fontFamily: FONTS.bodyBold },
  addrRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    paddingTop: 10,
    marginTop: 10,
    borderTopWidth: 1,
  },
  addrTxt: { flex: 1, fontSize: 12.5, fontFamily: FONTS.body },
  jobGrid: {
    marginTop: 10,
    borderWidth: 1,
    borderRadius: 8,
    padding: 10,
    gap: 6,
  },
  gridRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  gridLbl: { fontSize: 12, fontFamily: FONTS.body },
  gridVal: { fontSize: 12.5, fontFamily: FONTS.bodySemi },
  phonePill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    backgroundColor: 'rgba(31, 138, 130, 0.09)',
    borderColor: 'rgba(31, 138, 130, 0.25)',
    borderWidth: 1,
    paddingHorizontal: 8,
    paddingVertical: 2,
    borderRadius: 6,
  },
  phonePillTxt: { fontSize: 11.5, fontFamily: FONTS.monoSemi },
  photoBox: {
    marginTop: 10,
    backgroundColor: 'rgba(31, 138, 130, 0.06)',
    borderColor: 'rgba(31, 138, 130, 0.2)',
    borderWidth: 1,
    borderRadius: 8,
    padding: 10,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  photoThumb: { width: 42, height: 42, borderRadius: 6, borderWidth: 1 },
  photoTitle: { fontSize: 12.5, fontFamily: FONTS.bodyBold },
  photoSub: { fontSize: 11, fontFamily: FONTS.body },
  viewSnapBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    borderWidth: 1,
    borderRadius: 6,
    paddingHorizontal: 9,
    paddingVertical: 5,
  },
  viewSnapTxt: { fontSize: 11.5, fontFamily: FONTS.bodyBold },
  noteBox: { marginTop: 10, padding: 10, borderRadius: 8, borderWidth: 1 },
  noteTxt: { fontSize: 12, fontFamily: FONTS.body },
  bottomActions: { marginTop: 12 },
  completedBar: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    backgroundColor: 'rgba(47, 122, 77, 0.1)',
    borderRadius: 8,
    paddingVertical: 9,
  },
  completedTxt: { fontSize: 13, fontFamily: FONTS.bodyBold },
  modalBackdrop: {
    flex: 1,
    backgroundColor: 'rgba(8,26,40,0.7)',
    justifyContent: 'center',
    padding: 18,
  },
  lightboxBox: { borderRadius: 16, padding: 16 },
  modalTitle: { fontSize: 15, fontFamily: FONTS.display, marginBottom: 10 },
  fullPhoto: { width: '100%', height: 280, borderRadius: 8 },
  lightboxMeta: { fontSize: 12.5, fontFamily: FONTS.body, marginTop: 10, textAlign: 'center' },
  sheetBackdrop: { flex: 1, backgroundColor: 'rgba(8,26,40,0.6)', justifyContent: 'flex-end' },
  sheetBox: { borderTopLeftRadius: 20, borderTopRightRadius: 20, padding: 20, paddingBottom: 28 },
  sheetTitle: { fontSize: 17, fontFamily: FONTS.display, marginBottom: 4 },
  sheetSub: { fontSize: 13, fontFamily: FONTS.body, marginBottom: 12 },
  checkRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 10,
    padding: 11,
    borderRadius: 10,
    borderWidth: 1,
    marginBottom: 8,
  },
  checkbox: {
    width: 20,
    height: 20,
    borderRadius: 5,
    borderWidth: 1.5,
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: 1,
  },
  checkLabel: { flex: 1, fontSize: 13, fontFamily: FONTS.body, lineHeight: 18 },
  sheetActions: { flexDirection: 'row', gap: 10, marginTop: 14 },
  kpiLine: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    paddingVertical: 10,
    borderBottomWidth: 1,
  },
  kpiLbl: { fontSize: 13.5, fontFamily: FONTS.body },
  kpiVal: { fontSize: 14, fontFamily: FONTS.monoBold },
  upfrontBanner: {
    marginTop: 14,
    padding: 12,
    borderRadius: 8,
    backgroundColor: 'rgba(31, 138, 130, 0.08)',
    borderWidth: 1,
    borderColor: 'rgba(31, 138, 130, 0.2)',
  },
  upfrontTxt: { fontSize: 12.5, fontFamily: FONTS.bodySemi },
});
