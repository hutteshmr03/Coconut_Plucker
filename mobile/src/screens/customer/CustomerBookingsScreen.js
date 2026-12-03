import React, { useState, useEffect, useCallback } from 'react';
import {
  FlatList,
  Image,
  Modal,
  Pressable,
  RefreshControl,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { Plus, MapPin, Check, Star, BookOpen } from 'lucide-react-native';
import { bookingsAPI, servicesAPI } from '../../services/api';
import { COLORS, FONTS, useThemeColors } from '../../theme/colors';
import { useLanguage } from '../../context/LanguageContext';
import { getServiceImageSource } from '../../utils/serviceImages';
import { Badge, Card, EmptyState, LoadingSpinner, PrimaryButton } from '../../components/ui';

export function CustomerBookingsScreen({ onNewBooking }) {
  const c = useThemeColors();
  const { t } = useLanguage();
  const [bookings, setBookings] = useState([]);
  const [services, setServices] = useState([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);

  // ReviewModal state matching ReviewModal.jsx
  const [reviewBooking, setReviewBooking] = useState(null);
  const [rating, setRating] = useState(5);
  const [comment, setComment] = useState('');
  const [submittingReview, setSubmittingReview] = useState(false);

  const loadBookings = useCallback(async () => {
    try {
      const [bk, svcs] = await Promise.all([
        bookingsAPI.getMyBookings().catch(() => []),
        servicesAPI.getActiveServices().catch(() => []),
      ]);
      const sorted = (Array.isArray(bk) ? bk : []).sort(
        (a, b) => new Date(b.created_at || 0) - new Date(a.created_at || 0)
      );
      setBookings(sorted);
      setServices(Array.isArray(svcs) ? svcs : []);
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, []);

  useEffect(() => {
    loadBookings();
  }, [loadBookings]);

  const handleOpenReview = (bk) => {
    setRating(5);
    setComment('');
    setReviewBooking(bk);
  };

  const handleSubmitReview = async () => {
    if (!reviewBooking) return;
    setSubmittingReview(true);
    try {
      await bookingsAPI.reviewBooking(reviewBooking.id, {
        rating,
        comment: comment.trim(),
      });
      setReviewBooking(null);
      await loadBookings();
    } catch {
      setReviewBooking(null);
    } finally {
      setSubmittingReview(false);
    }
  };

  if (loading) {
    return <LoadingSpinner label="Loading bookings..." />;
  }

  if (bookings.length === 0) {
    return (
      <View style={[styles.emptyContainer, { backgroundColor: c.cream }]}>
        <EmptyState
          icon={BookOpen}
          title="No Bookings Yet"
          message="You have not requested any tree harvest or trimming services. Book your first service today!"
          actionLabel={t('nav_book_service')}
          onAction={onNewBooking}
        />
      </View>
    );
  }

  const ratingLabel =
    rating === 5
      ? '★★★★★ Outstanding Service'
      : rating === 4
        ? '★★★★☆ Great Job'
        : rating === 3
          ? '★★★☆☆ Satisfactory'
          : rating === 2
            ? '★★☆☆☆ Needs Improvement'
            : '★☆☆☆☆ Unsatisfactory';

  return (
    <View style={[styles.page, { backgroundColor: c.cream }]}>
      <FlatList
        data={bookings}
        keyExtractor={(item) => String(item.id)}
        contentContainerStyle={styles.listContent}
        refreshControl={
          <RefreshControl
            refreshing={refreshing}
            onRefresh={() => {
              setRefreshing(true);
              loadBookings();
            }}
          />
        }
        ListHeaderComponent={
          <View style={styles.headerRow}>
            <Text style={[styles.heading, { color: c.ink }]}>
              My Bookings & Status History
            </Text>
            <PrimaryButton
              title="New Booking"
              variant="gold"
              size="sm"
              icon={Plus}
              onPress={onNewBooking}
            />
          </View>
        }
        renderItem={({ item: b }) => {
          const svc = services.find((s) => s.id === b.service_id);
          const totalAmt = Number(b.actual_amount || b.quote_amount || 0);
          const rawDate = b.scheduled_at || b.scheduled_date;
          const d = rawDate ? new Date(rawDate) : null;
          const formattedDate =
            d && !Number.isNaN(d.getTime())
              ? d.toLocaleDateString('en-IN', {
                  weekday: 'short',
                  day: '2-digit',
                  month: 'short',
                  year: 'numeric',
                })
              : b.scheduled_date || 'Scheduled';

          const unitName = svc?.unit?.replace('per ', '') || 'unit';
          const count = b.tree_count || b.quantity || 1;
          const payShort = b.payment_method
            ? b.payment_method.startsWith('UPI')
              ? 'UPI'
              : b.payment_method.split(' ')[0]
            : 'UPI';

          return (
            <Card style={styles.bkCard}>
              {/* Header: 56px thumb + middle + right */}
              <View style={styles.bkHead}>
                <Image
                  source={getServiceImageSource(svc || b)}
                  style={[styles.bkThumb, { borderColor: c.line }]}
                />

                <View style={styles.bkMid}>
                  <View style={styles.bkTitleRow}>
                    <Text style={[styles.bkTitle, { color: c.ink }]}>
                      {svc?.name || b.service_name || 'Tree Service'}{' '}
                      <Text style={[styles.bkNum, { color: c.teal }]}>
                        · {b.booking_number}
                      </Text>
                    </Text>
                  </View>

                  {b.booking_type === 'urgent' && (
                    <View style={styles.urgentBadge}>
                      <Text style={styles.urgentBadgeText}>⚡ URGENT</Text>
                    </View>
                  )}

                  <Text style={[styles.bkMeta, { color: c.inkSoft }]}>
                    {count} {unitName}s · {formattedDate}
                  </Text>
                </View>

                <View style={styles.bkRight}>
                  <Badge status={b.status} />
                  <Text style={[styles.bkPrice, { color: c.ink }]}>
                    ₹{totalAmt.toFixed(2)}
                  </Text>
                  <View style={styles.paidRow}>
                    <Check size={12} color={c.teal} strokeWidth={3} />
                    <Text style={[styles.paidText, { color: c.teal }]}>
                      Paid · {payShort}
                    </Text>
                  </View>
                </View>
              </View>

              {/* Address Row */}
              <View style={[styles.addressRow, { borderTopColor: c.line }]}>
                <MapPin size={15} color={c.inkSoft} />
                <Text style={[styles.addressText, { color: c.inkSoft }]}>
                  {b.address}, {b.taluka}
                </Text>
              </View>

              {/* Urgent Price Breakdown */}
              {b.booking_type === 'urgent' && Number(b.surcharge_amount) > 0 && (
                <View style={[styles.urgentBreakdown, { backgroundColor: c.cream }]}>
                  <Text style={[styles.ubText, { color: c.inkSoft }]}>
                    Base:{' '}
                    <Text style={{ fontFamily: FONTS.bodyBold, color: c.ink }}>
                      ₹{Number(b.base_amount || totalAmt - b.surcharge_amount).toFixed(2)}
                    </Text>
                  </Text>
                  <Text style={[styles.ubText, { color: '#D97706', fontFamily: FONTS.bodySemi }]}>
                    Urgent Surcharge (20% GST): +₹{Number(b.surcharge_amount).toFixed(2)}
                  </Text>
                  <Text style={[styles.ubText, { color: c.ink }]}>
                    Total:{' '}
                    <Text style={{ fontFamily: FONTS.bodyBold }}>₹{totalAmt.toFixed(2)}</Text>
                  </Text>
                </View>
              )}

              {/* Urgent Confirmation Call Notice */}
              {b.booking_type === 'urgent' && !b.call_confirmed && b.status === 'requested' && (
                <View style={styles.callNotice}>
                  <Text style={{ fontSize: 16 }}>📞</Text>
                  <Text style={styles.callNoticeText}>
                    <Text style={{ fontFamily: FONTS.bodyBold }}>Pending Confirmation Call: </Text>
                    Our admin team is reviewing your urgent booking and will call you shortly to confirm before assigning a climber.
                  </Text>
                </View>
              )}

              {/* Cancelled notice */}
              {b.status === 'cancelled' && (
                <Text style={[styles.cancelText, { color: c.danger }]}>
                  This booking request was cancelled.
                </Text>
              )}

              {/* Customer Uploaded Tree Photo */}
              {!!b.tree_photo && (
                <View style={styles.photoRow}>
                  <Image
                    source={{ uri: b.tree_photo }}
                    style={[styles.treeThumb, { borderColor: c.line }]}
                  />
                  <Text style={[styles.photoNote, { color: c.inkSoft }]}>
                    📸 Customer Tree Reference Photo attached
                  </Text>
                </View>
              )}

              {/* Rate completed booking */}
              {b.status === 'completed' && !b.review_rating && (
                <View style={{ marginTop: 10 }}>
                  <PrimaryButton
                    title="Rate Professional"
                    variant="gold"
                    size="sm"
                    icon={Star}
                    onPress={() => handleOpenReview(b)}
                  />
                </View>
              )}
            </Card>
          );
        }}
      />

      {/* ReviewModal matching ReviewModal.jsx */}
      <Modal
        visible={!!reviewBooking}
        transparent
        animationType="slide"
        onRequestClose={() => setReviewBooking(null)}
      >
        <View style={styles.modalBackdrop}>
          <View style={[styles.modalSheet, { backgroundColor: c.paper }]}>
            <Text style={[styles.modalTitle, { color: c.ink }]}>
              Rate Professional for {reviewBooking?.booking_number}
            </Text>
            <Text style={[styles.modalAsk, { color: c.inkSoft }]}>
              How was the quality and safety of work?
            </Text>

            <View style={styles.starsRow}>
              {[1, 2, 3, 4, 5].map((star) => (
                <Pressable key={star} onPress={() => setRating(star)} style={{ padding: 4 }}>
                  <Star
                    size={32}
                    fill={star <= rating ? COLORS.gold : 'transparent'}
                    color={star <= rating ? COLORS.gold : c.line}
                  />
                </Pressable>
              ))}
            </View>
            <Text style={[styles.ratingLabel, { color: c.ink }]}>{ratingLabel}</Text>

            <Text style={[styles.feedbackLbl, { color: c.ink }]}>
              Your Feedback / Comment (Optional)
            </Text>
            <TextInput
              value={comment}
              onChangeText={setComment}
              placeholder="Describe the punctuality, safety gear, and tree care provided by the climber..."
              placeholderTextColor={c.inkMuted}
              multiline
              style={[
                styles.feedbackInput,
                { backgroundColor: c.paper, borderColor: c.line, color: c.ink },
              ]}
            />

            <View style={styles.modalActions}>
              <PrimaryButton
                title={t('btn_cancel')}
                variant="ghost"
                onPress={() => setReviewBooking(null)}
                style={{ flex: 1 }}
              />
              <PrimaryButton
                title="Submit Review"
                variant="gold"
                loading={submittingReview}
                onPress={handleSubmitReview}
                style={{ flex: 1.4 }}
              />
            </View>
          </View>
        </View>
      </Modal>
    </View>
  );
}

const styles = StyleSheet.create({
  page: { flex: 1 },
  emptyContainer: { flex: 1, justifyContent: 'center' },
  listContent: { padding: 18, paddingBottom: 80 },
  headerRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 16,
    gap: 10,
  },
  heading: {
    fontSize: 17,
    fontFamily: FONTS.display,
    flex: 1,
  },
  bkCard: { padding: 15, marginBottom: 12 },
  bkHead: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 12,
  },
  bkThumb: {
    width: 56,
    height: 56,
    borderRadius: 10,
    borderWidth: 1,
  },
  bkMid: { flex: 1, minWidth: 0 },
  bkTitleRow: { flexDirection: 'row', flexWrap: 'wrap' },
  bkTitle: { fontSize: 14.5, fontFamily: FONTS.display },
  bkNum: { fontFamily: FONTS.monoSemi, fontSize: 13 },
  urgentBadge: {
    alignSelf: 'flex-start',
    backgroundColor: '#FEF3C7',
    borderColor: '#FDE68A',
    borderWidth: 1,
    borderRadius: 12,
    paddingHorizontal: 7,
    paddingVertical: 2,
    marginTop: 4,
  },
  urgentBadgeText: {
    color: '#D97706',
    fontSize: 10.5,
    fontFamily: FONTS.bodyBold,
  },
  bkMeta: { fontSize: 12.5, fontFamily: FONTS.body, marginTop: 4 },
  bkRight: { alignItems: 'flex-end', gap: 4 },
  bkPrice: {
    fontSize: 15,
    fontFamily: FONTS.monoBold,
    marginTop: 4,
  },
  paidRow: { flexDirection: 'row', alignItems: 'center', gap: 3 },
  paidText: { fontSize: 11.5, fontFamily: FONTS.bodyBold },
  addressRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    paddingTop: 10,
    marginTop: 10,
    borderTopWidth: 1,
  },
  addressText: { flex: 1, fontSize: 12.5, fontFamily: FONTS.body },
  urgentBreakdown: {
    borderRadius: 8,
    paddingHorizontal: 12,
    paddingVertical: 8,
    marginTop: 10,
    gap: 4,
  },
  ubText: { fontSize: 12, fontFamily: FONTS.body },
  callNotice: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    backgroundColor: '#FFFBEB',
    borderWidth: 1,
    borderColor: '#FDE68A',
    borderRadius: 8,
    padding: 10,
    marginTop: 10,
  },
  callNoticeText: { flex: 1, color: '#92400E', fontSize: 12.5, fontFamily: FONTS.body },
  cancelText: { fontSize: 13, fontFamily: FONTS.body, marginTop: 10 },
  photoRow: { flexDirection: 'row', alignItems: 'center', gap: 8, marginTop: 10 },
  treeThumb: { width: 40, height: 40, borderRadius: 6, borderWidth: 1 },
  photoNote: { fontSize: 11.5, fontFamily: FONTS.body },
  modalBackdrop: {
    flex: 1,
    backgroundColor: 'rgba(8,26,40,0.6)',
    justifyContent: 'flex-end',
  },
  modalSheet: {
    borderTopLeftRadius: 20,
    borderTopRightRadius: 20,
    padding: 20,
    paddingBottom: 28,
  },
  modalTitle: { fontSize: 17, fontFamily: FONTS.display, marginBottom: 10 },
  modalAsk: {
    fontSize: 12.5,
    fontFamily: FONTS.bodyBold,
    textTransform: 'uppercase',
    textAlign: 'center',
    marginBottom: 10,
  },
  starsRow: { flexDirection: 'row', justifyContent: 'center', gap: 8 },
  ratingLabel: {
    textAlign: 'center',
    fontSize: 13,
    fontFamily: FONTS.bodySemi,
    marginTop: 8,
    marginBottom: 16,
  },
  feedbackLbl: { fontSize: 13, fontFamily: FONTS.bodySemi, marginBottom: 6 },
  feedbackInput: {
    borderWidth: 1,
    borderRadius: 8,
    minHeight: 90,
    padding: 12,
    textAlignVertical: 'top',
    fontSize: 14,
    fontFamily: FONTS.body,
    marginBottom: 16,
  },
  modalActions: { flexDirection: 'row', gap: 10 },
});
