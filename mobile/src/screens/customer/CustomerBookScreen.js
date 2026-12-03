import React, { useState, useEffect, useCallback, useMemo } from 'react';
import {
  Image,
  Modal,
  Pressable,
  RefreshControl,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import {
  Check,
  CheckCircle,
  ArrowRight,
  ArrowLeft,
  AlertCircle,
  AlertTriangle,
  Plus,
  Minus,
  ShoppingCart,
  Trash2,
  ChevronDown,
  MapPin,
  Undo2,
  Zap,
} from 'lucide-react-native';
import {
  servicesAPI,
  availabilityAPI,
  bookingsAPI,
  customerAPI,
} from '../../services/api';
import { openNativeRazorpay } from '../../services/razorpay';
import { useAuth } from '../../context/AuthContext';
import { useLanguage } from '../../context/LanguageContext';
import { COLORS, FONTS, TALUKAS, useThemeColors } from '../../theme/colors';
import {
  getServiceImageSource,
  getTalukaDayConfig,
} from '../../utils/serviceImages';
import {
  InputField,
  LoadingSpinner,
  PrimaryButton,
  TalukaChipPicker,
} from '../../components/ui';

function formatLongDate(dateStr) {
  if (!dateStr) return 'Selected date';
  const d = new Date(`${dateStr}T00:00:00`);
  if (Number.isNaN(d.getTime())) return dateStr;
  return d.toLocaleDateString('en-IN', {
    weekday: 'short',
    day: '2-digit',
    month: 'short',
    year: 'numeric',
  });
}

const HEIGHT_TIERS = [
  { value: 'low', label: 'Low (Under 25 ft)' },
  { value: 'medium', label: 'Medium (25 to 45 ft)' },
  { value: 'high', label: 'Very Tall / High (Above 45 ft)' },
];

export function CustomerBookScreen({ onComplete }) {
  const c = useThemeColors();
  const { user, refreshUser } = useAuth();
  const { t } = useLanguage();

  const [services, setServices] = useState([]);
  const [schedulingConfig, setSchedulingConfig] = useState(null);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);

  // Wizard Steps (1: Choose Service -> 2: Trees & Address -> 3: Choose Date & Cart)
  const [step, setStep] = useState(1);
  const [selectedServiceId, setSelectedServiceId] = useState('');
  const [serviceCart, setServiceCart] = useState([]);
  const [treeCount, setTreeCount] = useState('1');
  const [heightCategory, setHeightCategory] = useState('medium');

  const defaultTaluka = user?.taluka || 'North Goa';
  const defaultAddress = user?.address || '';
  const [taluka, setTaluka] = useState(defaultTaluka);
  const [address, setAddress] = useState(defaultAddress);
  const [showAddressDropdown, setShowAddressDropdown] = useState(false);
  const [isAddingNewAddress, setIsAddingNewAddress] = useState(false);
  const [newAddressInput, setNewAddressInput] = useState('');
  const [errors, setErrors] = useState({});

  // Step 3 state
  const [bookingType, setBookingType] = useState('standard');
  const [availabilityData, setAvailabilityData] = useState(null);
  const [loadingAvail, setLoadingAvail] = useState(false);
  const [scheduledDate, setScheduledDate] = useState('');
  const [customDateInput, setCustomDateInput] = useState('');
  const [customDateError, setCustomDateError] = useState('');
  const [quoteData, setQuoteData] = useState(null);
  const [paying, setPaying] = useState(false);
  const [paymentError, setPaymentError] = useState('');
  const [thankYouBooking, setThankYouBooking] = useState(null);

  // Emergency Modal state matching EmergencyBookingModal.jsx
  const [emergencyOpen, setEmergencyOpen] = useState(false);
  const [emServiceId, setEmServiceId] = useState('');
  const [emTaluka, setEmTaluka] = useState(defaultTaluka);
  const [emTreeCount, setEmTreeCount] = useState('1');
  const [emAddress, setEmAddress] = useState(defaultAddress);
  const [emHazard, setEmHazard] = useState('');
  const [emError, setEmError] = useState('');
  const [emSubmitting, setEmSubmitting] = useState(false);

  const loadInitial = useCallback(async () => {
    try {
      const [svcs, sched] = await Promise.all([
        servicesAPI.getActiveServices(),
        availabilityAPI.getConfig().catch(() => null),
      ]);
      const list = Array.isArray(svcs) ? svcs : [];
      setServices(list);
      setSchedulingConfig(sched);
      if (!emServiceId && list.length > 0) setEmServiceId(list[0].id);
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, [emServiceId]);

  useEffect(() => {
    loadInitial();
  }, [loadInitial]);

  // Saved addresses per Taluka
  const savedByTaluka = user?.addresses_by_taluka || {};
  const allSavedAddresses = useMemo(() => {
    const raw =
      Array.isArray(user?.addresses) && user.addresses.length > 0
        ? user.addresses
        : [user?.address, user?.secondary_address];
    return Array.from(new Set(raw.filter(Boolean)));
  }, [user]);

  const savedAddresses = useMemo(() => {
    const talSpec = Array.isArray(savedByTaluka[taluka])
      ? savedByTaluka[taluka].filter(Boolean)
      : [];
    if (!taluka || taluka === defaultTaluka) {
      const otherSet = new Set(
        Object.entries(savedByTaluka)
          .filter(([k]) => k !== defaultTaluka)
          .flatMap(([, list]) => (Array.isArray(list) ? list : []))
      );
      const defOnly = allSavedAddresses.filter(
        (a) => !otherSet.has(a) || talSpec.includes(a)
      );
      return Array.from(new Set([...talSpec, ...defOnly]));
    }
    return Array.from(new Set(talSpec));
  }, [taluka, defaultTaluka, savedByTaluka, allSavedAddresses]);

  const activeService =
    services.find((s) => s.id === selectedServiceId) || services[0];
  const isHeightRequired = activeService?.requires_height_category === true;

  const currentItems = useMemo(() => {
    if (serviceCart.length > 0) return serviceCart;
    if (!activeService) return [];
    return [
      {
        serviceId: activeService.id,
        serviceName: activeService.name,
        base_rate: Number(activeService.base_rate || 0),
        unit: activeService.unit,
        treeCount: Math.max(1, parseInt(treeCount, 10) || 1),
        heightCategory: isHeightRequired ? heightCategory : null,
        requires_height_category: isHeightRequired,
      },
    ];
  }, [serviceCart, activeService, treeCount, heightCategory, isHeightRequired]);

  const displayBase =
    quoteData?.base_amount > 0
      ? Number(quoteData.base_amount)
      : Math.round(
          currentItems.reduce(
            (s, i) => s + Number(i.base_rate || 0) * Number(i.treeCount || 1),
            0
          ) * 100
        ) / 100;

  const surchargeAmount =
    bookingType === 'urgent'
      ? quoteData?.surcharge_amount > 0
        ? Number(quoteData.surcharge_amount)
        : Math.round(displayBase * 0.2 * 100) / 100
      : 0;

  const totalAmount =
    quoteData?.quote_amount > 0
      ? Number(quoteData.quote_amount)
      : Math.round((displayBase + surchargeAmount) * 100) / 100;

  const totalTreeCount = currentItems.reduce(
    (s, i) => s + Math.max(1, Number(i.treeCount || 1)),
    0
  );

  // Sync backend quote when items change on Steps 2-3
  useEffect(() => {
    if (step > 1 && currentItems.length > 0 && activeService) {
      bookingsAPI
        .calculateQuote({
          service_id: currentItems[0].serviceId,
          base_rate: activeService.base_rate,
          tree_count: totalTreeCount,
          booking_type: bookingType,
          services: currentItems,
        })
        .then((res) => setQuoteData(res))
        .catch(() => setQuoteData(null));
    }
  }, [step, bookingType, totalTreeCount, currentItems, activeService]);

  // Fetch server availability on Steps 2-3
  useEffect(() => {
    if (step >= 2 && taluka) {
      setLoadingAvail(true);
      availabilityAPI
        .getAvailability(taluka, activeService?.id || '', bookingType)
        .then((res) => {
          setAvailabilityData(res);
          if (scheduledDate) {
            const cfg = getTalukaDayConfig(taluka, bookingType, schedulingConfig);
            const dt = new Date(`${scheduledDate}T00:00:00`);
            if (!cfg.allowedIndices.includes(dt.getDay())) {
              setScheduledDate('');
            }
          }
        })
        .catch(() => {})
        .finally(() => setLoadingAvail(false));
    }
  }, [step, taluka, bookingType, activeService?.id, schedulingConfig, scheduledDate]);

  const handleSelectService = (svcId) => {
    if (selectedServiceId === svcId) {
      setSelectedServiceId('');
    } else {
      setSelectedServiceId(svcId);
      const existing = serviceCart.find((i) => i.serviceId === svcId);
      if (existing) {
        setTreeCount(String(existing.treeCount));
        if (existing.heightCategory) setHeightCategory(existing.heightCategory);
      } else {
        setTreeCount('1');
        setHeightCategory('medium');
      }
    }
  };

  const handleTalukaChange = (nextTaluka) => {
    setTaluka(nextTaluka);
    setShowAddressDropdown(false);
    setErrors((p) => ({ ...p, taluka: '', address: '' }));
    const talSpec = Array.isArray(savedByTaluka[nextTaluka])
      ? savedByTaluka[nextTaluka].filter(Boolean)
      : [];
    if (nextTaluka === defaultTaluka) {
      setAddress(talSpec[0] || defaultAddress);
      setIsAddingNewAddress(false);
    } else if (talSpec.length > 0) {
      setAddress(talSpec[0]);
      setIsAddingNewAddress(false);
    } else {
      setAddress('');
      setIsAddingNewAddress(true);
    }
    setNewAddressInput('');
  };

  const handleSaveNewAddress = async (explicit) => {
    const clean = (typeof explicit === 'string' ? explicit : newAddressInput).trim();
    if (!clean) return;
    setAddress(clean);
    setIsAddingNewAddress(false);
    setNewAddressInput('');
    setShowAddressDropdown(false);
    setErrors((p) => ({ ...p, address: '' }));

    const nextList = allSavedAddresses.includes(clean)
      ? allSavedAddresses
      : [...allSavedAddresses, clean];
    const nextByTal = {
      ...savedByTaluka,
      [taluka]: Array.from(
        new Set([...(Array.isArray(savedByTaluka[taluka]) ? savedByTaluka[taluka] : []), clean])
      ),
    };
    try {
      await customerAPI.updateProfile({
        addresses: nextList,
        addresses_by_taluka: nextByTal,
        address: defaultAddress || nextList[0] || clean,
        secondary_address: nextList[1] || null,
      });
      await refreshUser();
    } catch {
      // Non-blocking profile persistence
    }
  };

  const effectiveAddress =
    address.trim() || (isAddingNewAddress ? newAddressInput.trim() : '');
  const isStep2Valid =
    (parseInt(treeCount, 10) || 0) >= 1 &&
    Boolean(taluka) &&
    Boolean(effectiveAddress) &&
    (!isHeightRequired || Boolean(heightCategory));

  const upsertCartItem = () => {
    if (!activeService) return;
    const item = {
      serviceId: activeService.id,
      serviceName: activeService.name,
      base_rate: Number(activeService.base_rate),
      unit: activeService.unit,
      treeCount: Math.max(1, parseInt(treeCount, 10) || 1),
      heightCategory: isHeightRequired ? heightCategory : null,
      requires_height_category: isHeightRequired,
    };
    setServiceCart((prev) => {
      const idx = prev.findIndex((x) => x.serviceId === item.serviceId);
      if (idx >= 0) {
        const copy = [...prev];
        copy[idx] = item;
        return copy;
      }
      return [...prev, item];
    });
  };

  const handleContinueStep2 = () => {
    const errs = {};
    if ((parseInt(treeCount, 10) || 0) < 1) errs.treeCount = 'Quantity must be at least 1';
    if (!taluka) errs.taluka = 'Please select a Taluka';
    if (!effectiveAddress) errs.address = `Please enter an address for ${taluka}`;
    if (isHeightRequired && !heightCategory) errs.heightCategory = 'Select height tier';
    setErrors(errs);
    if (Object.keys(errs).length > 0) return;

    if (!address.trim() && isAddingNewAddress && newAddressInput.trim()) {
      handleSaveNewAddress(newAddressInput.trim());
    }
    upsertCartItem();
    setStep(3);
  };

  const updateCartQty = (svcId, delta) => {
    setServiceCart((prev) => {
      const list = prev.length > 0 ? prev : currentItems;
      return list.map((it) =>
        it.serviceId === svcId
          ? { ...it, treeCount: Math.max(1, (Number(it.treeCount) || 1) + delta) }
          : it
      );
    });
  };

  const removeFromCart = (svcId) => {
    setServiceCart((prev) => {
      const list = prev.length > 0 ? prev : currentItems;
      const next = list.filter((it) => it.serviceId !== svcId);
      if (next.length > 0) {
        setSelectedServiceId(next[0].serviceId);
        setTreeCount(String(next[0].treeCount));
      } else {
        setSelectedServiceId('');
        setTreeCount('1');
        setStep(1);
      }
      return next;
    });
  };

  const handleCustomDateChange = (raw) => {
    setCustomDateInput(raw);
    const cleaned = raw.trim();
    if (!/^\d{4}-\d{2}-\d{2}$/.test(cleaned)) {
      setCustomDateError(cleaned.length >= 10 ? 'Use YYYY-MM-DD format' : '');
      return;
    }
    const chosen = new Date(`${cleaned}T00:00:00`);
    if (Number.isNaN(chosen.getTime())) {
      setCustomDateError('Invalid date');
      return;
    }
    const cfg = getTalukaDayConfig(taluka, bookingType, schedulingConfig);
    const dayIdx = chosen.getDay();
    if (!cfg.allowedIndices.includes(dayIdx)) {
      setCustomDateError(
        bookingType === 'urgent'
          ? 'Urgent bookings cannot be scheduled on Sundays.'
          : `Not an allocated day for ${taluka} (${cfg.description}).`
      );
      setScheduledDate('');
    } else {
      setCustomDateError('');
      setScheduledDate(cleaned);
    }
  };

  // Real Razorpay Checkout + Backend Order Verification (NO fake success)
  const handleConfirmAndPay = async () => {
    if (!scheduledDate) {
      setPaymentError('Please select an available service date.');
      return;
    }
    setPaymentError('');
    setPaying(true);
    try {
      const orderRes = await bookingsAPI.createRazorpayOrder({
        service_id: currentItems[0].serviceId,
        service_name: currentItems.map((i) => i.serviceName).join(' + '),
        services: currentItems,
        tree_count: totalTreeCount,
        booking_type: bookingType,
      });

      if (orderRes?.mode !== 'razorpay' || !orderRes?.order_id || !orderRes?.key_id) {
        throw new Error('Payment gateway could not be initialized. Please try again.');
      }

      const paymentRecord = await openNativeRazorpay({
        keyId: orderRes.key_id,
        orderId: orderRes.order_id,
        amountPaise: orderRes.amount || Math.round(totalAmount * 100),
        description: currentItems.map((i) => `${i.serviceName} (${i.treeCount})`).join(', '),
        customerName: user?.full_name || '',
        customerPhone: user?.phone || '',
        customerEmail: user?.email || '',
      });

      const bookingPayload = {
        customer_id: user?.id,
        service_id: currentItems[0].serviceId,
        service_name: currentItems.map((i) => i.serviceName).join(' + '),
        services: currentItems,
        tree_count: totalTreeCount,
        height_category: isHeightRequired ? heightCategory : null,
        taluka,
        address: effectiveAddress,
        scheduled_at: `${scheduledDate}T09:00:00Z`,
        booking_type: bookingType,
        base_amount: displayBase,
        surcharge_amount: surchargeAmount,
        gst_amount: 0,
        quote_amount: totalAmount,
        actual_amount: totalAmount,
        payment_status: 'paid',
        payment_id: paymentRecord.razorpay_payment_id,
        razorpay_payment_id: paymentRecord.razorpay_payment_id,
        razorpay_order_id: paymentRecord.razorpay_order_id,
        razorpay_signature: paymentRecord.razorpay_signature,
        payment_method: paymentRecord.payment_method,
        gateway: 'Razorpay',
        paid_at: new Date().toISOString(),
      };

      await bookingsAPI.createBooking(bookingPayload);
      setServiceCart([]);
      setSelectedServiceId('');
      setThankYouBooking({
        serviceName: bookingPayload.service_name,
        treeCount: bookingPayload.tree_count,
        taluka: bookingPayload.taluka,
        scheduledDate,
        amount: totalAmount,
      });
    } catch (err) {
      if (err?.code !== 2 && err?.description !== 'Payment Cancelled') {
        setPaymentError(err?.message || 'Payment could not be completed. Please try again.');
      }
    } finally {
      setPaying(false);
    }
  };

  // Emergency Modal Submission (matches EmergencyBookingModal.jsx)
  const handleEmergencySubmit = async () => {
    if (!emAddress.trim()) {
      setEmError('Please provide the property address for emergency dispatch');
      return;
    }
    if (!emHazard.trim()) {
      setEmError('Please describe the emergency hazard or urgency');
      return;
    }
    const emSvc = services.find((s) => s.id === emServiceId) || services[0];
    if (!emSvc) return;

    const count = Math.max(1, parseInt(emTreeCount, 10) || 1);
    const baseAmt = Number(emSvc.base_rate || 100) * count;
    const surAmt = Math.round(baseAmt * 0.2 * 100) / 100;
    const totAmt = baseAmt + surAmt;

    setEmError('');
    setEmSubmitting(true);
    try {
      const orderRes = await bookingsAPI.createRazorpayOrder({
        service_id: emSvc.id,
        service_name: emSvc.name,
        tree_count: count,
        booking_type: 'urgent',
      });
      if (orderRes?.mode !== 'razorpay' || !orderRes?.order_id || !orderRes?.key_id) {
        throw new Error('Live payment gateway is required to dispatch urgent crew.');
      }
      const payRes = await openNativeRazorpay({
        keyId: orderRes.key_id,
        orderId: orderRes.order_id,
        amountPaise: orderRes.amount || Math.round(totAmt * 100),
        description: `${emSvc.name} Emergency (${count})`,
        customerName: user?.full_name || '',
        customerPhone: user?.phone || '',
        customerEmail: user?.email || '',
      });
      await bookingsAPI.createBooking({
        customer_id: user?.id,
        service_id: emSvc.id,
        service_name: emSvc.name,
        tree_count: count,
        taluka: emTaluka,
        address: emAddress.trim(),
        hazard_notes: emHazard.trim(),
        booking_type: 'urgent',
        scheduled_at: new Date().toISOString(),
        base_amount: baseAmt,
        surcharge_amount: surAmt,
        quote_amount: totAmt,
        actual_amount: totAmt,
        payment_status: 'paid',
        razorpay_payment_id: payRes.razorpay_payment_id,
        razorpay_order_id: payRes.razorpay_order_id,
        razorpay_signature: payRes.razorpay_signature,
        payment_method: payRes.payment_method,
      });
      setEmergencyOpen(false);
      onComplete?.();
    } catch (err) {
      setEmError(err?.message || 'Could not complete emergency dispatch.');
    } finally {
      setEmSubmitting(false);
    }
  };

  if (loading) {
    return <LoadingSpinner label="Loading Goa tree care services..." />;
  }

  const visibleServices = selectedServiceId
    ? services.filter((s) => s.id === selectedServiceId)
    : services;

  const first4Slots = (availabilityData?.available_dates || []).slice(0, 4);
  const slotMatched = first4Slots.some((d) => d.date === scheduledDate);

  return (
    <ScrollView
      style={[styles.page, { backgroundColor: c.cream }]}
      contentContainerStyle={styles.content}
      refreshControl={
        <RefreshControl
          refreshing={refreshing}
          onRefresh={() => {
            setRefreshing(true);
            loadInitial();
          }}
        />
      }
    >
      {/* ===================== STEP 1: CHOOSE SERVICE ===================== */}
      {step === 1 && (
        <View style={[styles.wizardCard, { backgroundColor: c.paper, borderColor: c.line }]}>
          <View style={styles.cardHeaderRow}>
            <Text style={[styles.cardHeading, { color: c.ink }]}>
              {t('wiz_step_1_title', 'Choose Service')}
            </Text>

            {serviceCart.length > 0 && (
              <Pressable onPress={() => setStep(3)} style={styles.cartHeaderBtn}>
                <ShoppingCart size={24} color={c.ink} strokeWidth={1.8} />
                <View style={[styles.cartCountDot, { backgroundColor: c.teal }]}>
                  <Text style={styles.cartCountText}>{serviceCart.length}</Text>
                </View>
              </Pressable>
            )}
          </View>

          {/* 1-Column Full-Width Service Cards matching ServiceCard.jsx / .svc-pick-grid mobile */}
          <View style={styles.svcListCol}>
            {visibleServices.map((svc) => {
              const isSelected = selectedServiceId === svc.id;
              const inCart = serviceCart.find((i) => i.serviceId === svc.id);
              const unitShort = (svc.unit || 'per tree').replace('per ', '');

              return (
                <Pressable
                  key={svc.id}
                  onPress={() => handleSelectService(svc.id)}
                  style={[
                    styles.svcPickCard,
                    {
                      backgroundColor: isSelected ? 'rgba(31, 138, 130, 0.04)' : c.paper,
                      borderColor: isSelected ? c.teal : c.line,
                      borderWidth: isSelected ? 2 : 1.5,
                    },
                  ]}
                >
                  <View style={[styles.svcThumbWrap, { backgroundColor: c.cream }]}>
                    <Image
                      source={getServiceImageSource(svc)}
                      style={styles.svcThumb}
                      resizeMode="cover"
                    />

                    {/* Gold Big Tree / Chainsaw Work badge when requires_height_category is true */}
                    {!!svc.requires_height_category && (
                      <View style={styles.bigTreeBadge}>
                        <Text style={styles.bigTreeBadgeText}>
                          {t('badge_big_tree')}
                        </Text>
                      </View>
                    )}

                    {/* Circular Teal Selected Check Badge */}
                    {isSelected && (
                      <View style={[styles.selectedCheckBadge, { backgroundColor: c.teal }]}>
                        <Check size={14} color="#FFFFFF" strokeWidth={3} />
                      </View>
                    )}

                    {/* In Cart Pill */}
                    {!!inCart && (
                      <View style={styles.inCartBadge}>
                        <Text style={styles.inCartBadgeText}>🛒 In Cart</Text>
                      </View>
                    )}
                  </View>

                  <View style={styles.svcBody}>
                    <Text style={[styles.svcTitle, { color: c.ink }]} numberOfLines={2}>
                      {svc.name}
                    </Text>
                    <View style={styles.svcRateRow}>
                      <Text style={[styles.svcRateNum, { color: c.teal }]}>
                        {t('rupees', '₹')}{Number(svc.base_rate || 0)}
                      </Text>
                      <Text style={[styles.svcRateUnit, { color: c.inkSoft }]}>
                        /{unitShort}
                      </Text>
                    </View>
                  </View>
                </Pressable>
              );
            })}
          </View>

          {/* Bottom Row: Undo / Hint on Left + Continue on Right */}
          <View style={styles.step1Footer}>
            {selectedServiceId ? (
              <PrimaryButton
                title={t('undo', 'Undo')}
                variant="ghost"
                icon={Undo2}
                onPress={() => setSelectedServiceId('')}
              />
            ) : (
              <Text style={[styles.selectHint, { color: c.inkSoft }]}>
                Select a service to continue
              </Text>
            )}

            <PrimaryButton
              title={t('wiz_next_step', 'Continue')}
              variant={selectedServiceId ? 'primary' : 'secondary'}
              disabled={!selectedServiceId}
              icon={ArrowRight}
              onPress={() => {
                if (!selectedServiceId) return;
                setStep(2);
              }}
            />
          </View>
        </View>
      )}

      {/* ===================== STEP 2: TREES & ADDRESS ===================== */}
      {step === 2 && activeService && (
        <View style={[styles.wizardCard, { backgroundColor: c.paper, borderColor: c.line }]}>
          <View style={styles.step2Head}>
            <Image
              source={getServiceImageSource(activeService)}
              style={styles.step2Icon}
            />
            <Text style={[styles.cardHeading, { color: c.ink }]}>
              {activeService.name}
            </Text>
          </View>

          {/* Number of Trees Stepper */}
          <Text style={[styles.fieldLabel, { color: c.ink }]}>
            {t('wiz_tree_count')} <Text style={{ color: c.danger }}>*</Text>
          </Text>
          <View style={styles.stepperRow}>
            <Pressable
              onPress={() =>
                setTreeCount((p) => String(Math.max(1, (parseInt(p, 10) || 1) - 1)))
              }
              style={[
                styles.stepperBtn,
                { backgroundColor: c.cream, borderColor: c.line },
              ]}
            >
              <Minus size={16} color={c.ink} />
            </Pressable>

            <TextInput
              value={treeCount}
              onChangeText={(txt) => setTreeCount(txt.replace(/\D/g, ''))}
              keyboardType="numeric"
              style={[
                styles.stepperInput,
                {
                  backgroundColor: c.paper,
                  borderColor: errors.treeCount ? c.danger : c.line,
                  color: c.ink,
                },
              ]}
            />

            <Pressable
              onPress={() =>
                setTreeCount((p) => String((parseInt(p, 10) || 0) + 1))
              }
              style={[
                styles.stepperBtn,
                { backgroundColor: c.cream, borderColor: c.line },
              ]}
            >
              <Plus size={16} color={c.ink} />
            </Pressable>
          </View>
          {!!errors.treeCount && (
            <Text style={[styles.errTxt, { color: c.danger }]}>{errors.treeCount}</Text>
          )}

          {/* Taluka / District */}
          <View style={{ marginTop: 14 }}>
            <TalukaChipPicker
              label={`${t('signup_taluka')} *`}
              value={taluka}
              onChange={handleTalukaChange}
            />
          </View>

          {/* Height Category Box ONLY if requires_height_category */}
          {isHeightRequired && (
            <View style={styles.heightBox}>
              <View style={styles.heightHeader}>
                <AlertCircle size={16} color={COLORS.amber} />
                <Text style={[styles.heightTitle, { color: c.ink }]}>
                  Tree Height / Chainsaw Level
                </Text>
              </View>
              <View style={{ gap: 8 }}>
                {HEIGHT_TIERS.map((tier) => {
                  const active = heightCategory === tier.value;
                  return (
                    <Pressable
                      key={tier.value}
                      onPress={() => setHeightCategory(tier.value)}
                      style={[
                        styles.heightOption,
                        {
                          backgroundColor: active ? c.tealSoft : c.paper,
                          borderColor: active ? c.teal : c.line,
                        },
                      ]}
                    >
                      <Text
                        style={[
                          styles.heightOptTxt,
                          { color: active ? c.tealDark : c.ink },
                        ]}
                      >
                        {tier.label}
                      </Text>
                      {active && <Check size={15} color={c.teal} />}
                    </Pressable>
                  );
                })}
              </View>
            </View>
          )}

          {/* Your Address with Saved Addresses dropdown + Inline Add New Address */}
          <Text style={[styles.fieldLabel, { color: c.ink, marginTop: 6 }]}>
            {t('wiz_address')} <Text style={{ color: c.danger }}>*</Text>
          </Text>
          <View style={{ position: 'relative' }}>
            <View style={styles.addrInputWrap}>
              <TextInput
                value={address}
                onChangeText={(txt) => {
                  setAddress(txt);
                  setShowAddressDropdown(false);
                }}
                placeholder={`House No, Village/Town, Landmark, ${taluka}`}
                placeholderTextColor={c.inkMuted}
                style={[
                  styles.addrInput,
                  {
                    backgroundColor: c.paper,
                    borderColor: errors.address ? c.danger : c.line,
                    color: c.ink,
                    paddingRight: savedAddresses.length > 0 ? 42 : 14,
                  },
                ]}
              />
              {savedAddresses.length > 0 && (
                <Pressable
                  onPress={() => setShowAddressDropdown((p) => !p)}
                  style={styles.addrChevronBtn}
                >
                  <ChevronDown size={18} color={c.inkSoft} />
                </Pressable>
              )}
            </View>

            {showAddressDropdown && savedAddresses.length > 0 && (
              <View
                style={[
                  styles.dropdownCard,
                  { backgroundColor: c.paper, borderColor: c.line },
                ]}
              >
                <View style={[styles.dropdownHead, { backgroundColor: c.cream, borderBottomColor: c.line }]}>
                  <Text style={[styles.dropdownHeadText, { color: c.inkSoft }]}>
                    Saved Addresses · {taluka}
                  </Text>
                </View>
                {savedAddresses.map((savedAddr, idx) => {
                  const sel = address === savedAddr;
                  return (
                    <Pressable
                      key={idx}
                      onPress={() => {
                        setAddress(savedAddr);
                        setShowAddressDropdown(false);
                      }}
                      style={[
                        styles.dropdownRow,
                        { borderBottomColor: c.line },
                        sel && { backgroundColor: 'rgba(31, 138, 130, 0.08)' },
                      ]}
                    >
                      <MapPin size={14} color={sel ? c.teal : c.inkSoft} />
                      <Text
                        style={[
                          styles.dropdownAddrText,
                          { color: sel ? c.tealDark : c.ink },
                        ]}
                        numberOfLines={2}
                      >
                        <Text style={{ fontFamily: FONTS.bodyBold }}>Address {idx + 1}: </Text>
                        {savedAddr}
                      </Text>
                      {sel && <Check size={14} color={c.teal} />}
                    </Pressable>
                  );
                })}
              </View>
            )}
          </View>
          {!!errors.address && (
            <Text style={[styles.errTxt, { color: c.danger }]}>{errors.address}</Text>
          )}

          {/* Add New Address Inline */}
          {!isAddingNewAddress ? (
            <Pressable
              onPress={() => {
                setIsAddingNewAddress(true);
                setNewAddressInput('');
                setShowAddressDropdown(false);
              }}
              style={styles.addAddrTrigger}
            >
              <Plus size={15} color={c.teal} />
              <Text style={[styles.addAddrText, { color: c.teal }]}>
                {taluka !== defaultTaluka ? `Add New Address for ${taluka}` : 'Add New Address'}
              </Text>
            </Pressable>
          ) : (
            <View
              style={[
                styles.newAddrBox,
                { backgroundColor: c.cream, borderColor: c.teal },
              ]}
            >
              <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6, marginBottom: 8 }}>
                <MapPin size={14} color={c.teal} />
                <Text style={[styles.newAddrTitle, { color: c.ink }]}>
                  Enter New Address for {taluka}
                </Text>
              </View>
              <TextInput
                value={newAddressInput}
                onChangeText={setNewAddressInput}
                placeholder={`House No, Village/Town, Landmark, ${taluka}`}
                placeholderTextColor={c.inkMuted}
                style={[
                  styles.newAddrInput,
                  { backgroundColor: c.paper, borderColor: c.line, color: c.ink },
                ]}
              />
              <View style={{ flexDirection: 'row', gap: 8 }}>
                <PrimaryButton
                  title="Save & Use Address"
                  variant="primary"
                  size="sm"
                  icon={Plus}
                  disabled={!newAddressInput.trim()}
                  onPress={() => handleSaveNewAddress()}
                />
                <PrimaryButton
                  title={t('btn_cancel')}
                  variant="ghost"
                  size="sm"
                  onPress={() => {
                    setIsAddingNewAddress(false);
                    setNewAddressInput('');
                  }}
                />
              </View>
            </View>
          )}

          {/* Navigation Row */}
          <View style={styles.stepFooter}>
            <PrimaryButton
              title={t('btn_back')}
              variant="ghost"
              icon={ArrowLeft}
              onPress={() => setStep(1)}
            />
            <PrimaryButton
              title={t('wiz_next_step', 'Continue')}
              variant={isStep2Valid ? 'primary' : 'secondary'}
              disabled={!isStep2Valid}
              icon={ArrowRight}
              onPress={handleContinueStep2}
            />
          </View>
        </View>
      )}

      {/* ===================== STEP 3: CHOOSE DATE & CART ===================== */}
      {step === 3 && (
        <View style={[styles.wizardCard, { backgroundColor: c.paper, borderColor: c.line }]}>
          <View style={styles.step3Head}>
            <Text style={[styles.cardHeading, { color: c.ink }]}>
              {t('wiz_step_3_title')}
            </Text>
            {bookingType === 'urgent' && (
              <View style={styles.urgentActivePill}>
                <Text style={styles.urgentActiveText}>
                  ⚡ Urgent Dispatch Active (+20% Surcharge)
                </Text>
              </View>
            )}
          </View>

          {/* Toggle Urgent +20% or Same-Day Emergency */}
          <View style={styles.dispatchToggleRow}>
            <Pressable
              onPress={() =>
                setBookingType((prev) => (prev === 'urgent' ? 'standard' : 'urgent'))
              }
              style={[
                styles.urgentSwitchChip,
                {
                  borderColor: bookingType === 'urgent' ? c.danger : c.line,
                  backgroundColor:
                    bookingType === 'urgent' ? 'rgba(179,64,44,0.1)' : c.cream,
                },
              ]}
            >
              <Zap size={14} color={bookingType === 'urgent' ? c.danger : c.amber} />
              <Text
                style={[
                  styles.urgentSwitchTxt,
                  { color: bookingType === 'urgent' ? c.danger : c.ink },
                ]}
              >
                {bookingType === 'urgent'
                  ? 'Urgent +20% Active (Tap to switch Normal)'
                  : 'Need Urgent Priority? (+20%)'}
              </Text>
            </Pressable>

            <Pressable
              onPress={() => {
                setEmTaluka(taluka);
                setEmAddress(effectiveAddress || defaultAddress);
                setEmergencyOpen(true);
              }}
              style={styles.emergencyLink}
            >
              <Text style={[styles.emergencyLinkTxt, { color: c.danger }]}>
                🚨 Same-Day Emergency Dispatch
              </Text>
            </Pressable>
          </View>

          {loadingAvail ? (
            <Text style={[styles.availLoading, { color: c.inkSoft }]}>
              Checking server availability for {taluka}...
            </Text>
          ) : (
            <>
              <Text style={[styles.fieldLabel, { color: c.ink }]}>
                {t('wiz_select_slot', 'Select Available Slot')} <Text style={{ color: c.danger }}>*</Text>
              </Text>

              {first4Slots.length > 0 ? (
                <View style={styles.slotsGrid}>
                  {first4Slots.map((d) => {
                    const selected = scheduledDate === d.date;
                    const cleanLabel = (d.label || '').replace(/[()]/g, '');
                    return (
                      <Pressable
                        key={d.date}
                        onPress={() => {
                          setScheduledDate((prev) => (prev === d.date ? '' : d.date));
                          setCustomDateError('');
                        }}
                        style={[
                          styles.slotCard,
                          {
                            borderColor: selected ? c.teal : c.line,
                            backgroundColor: selected
                              ? 'rgba(31, 138, 130, 0.08)'
                              : c.paper,
                          },
                        ]}
                      >
                        <Text
                          style={[
                            styles.slotCardText,
                            { color: selected ? c.teal : c.ink },
                          ]}
                        >
                          {cleanLabel}
                        </Text>
                      </Pressable>
                    );
                  })}
                </View>
              ) : (
                <Text style={[styles.errTxt, { color: c.danger }]}>
                  No bookable days available currently for {taluka}.
                </Text>
              )}

              {/* Customize Date Box (hidden if one of top 4 server slots is picked) */}
              {!slotMatched && (
                <View
                  style={[
                    styles.customDateBox,
                    { backgroundColor: c.cream, borderColor: c.line },
                  ]}
                >
                  <Text style={[styles.customDateTitle, { color: c.ink }]}>
                    🗓️ {t('wiz_customize_date', 'Customize Date')}
                  </Text>
                  <Text style={[styles.customDateDesc, { color: c.inkSoft }]}>
                    {bookingType === 'urgent'
                      ? '⚡ Urgent: Any future day except Sunday'
                      : `Normal Days: ${getTalukaDayConfig(taluka, 'standard', schedulingConfig).description}`}
                  </Text>
                  <TextInput
                    value={customDateInput}
                    onChangeText={handleCustomDateChange}
                    placeholder="YYYY-MM-DD (e.g. 2026-12-08)"
                    placeholderTextColor={c.inkMuted}
                    style={[
                      styles.customDateInput,
                      {
                        backgroundColor: c.paper,
                        borderColor: customDateError ? c.danger : c.line,
                        color: c.ink,
                      },
                    ]}
                  />
                  {!!customDateError && (
                    <Text style={[styles.errTxt, { color: c.danger }]}>
                      {customDateError}
                    </Text>
                  )}
                  {!!scheduledDate && !customDateError && (
                    <Text style={[styles.customValidTxt, { color: c.tealDark }]}>
                      ✓ {formatLongDate(scheduledDate)}
                    </Text>
                  )}
                </View>
              )}
            </>
          )}

          {/* Amazon-style Shopping Cart Box */}
          <View style={[styles.cartBox, { backgroundColor: c.paper }]}>
            <View style={[styles.cartHeader, { borderBottomColor: c.line }]}>
              <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
                <ShoppingCart size={19} color={c.ink} />
                <Text style={[styles.cartTitle, { color: c.ink }]}>
                  Shopping Cart
                </Text>
                <Text style={[styles.cartSubCount, { color: c.inkSoft }]}>
                  ({currentItems.length} service{currentItems.length > 1 ? 's' : ''})
                </Text>
              </View>
              <Text style={[styles.cartPriceLbl, { color: c.inkSoft }]}>Price</Text>
            </View>

            {currentItems.map((item, idx) => {
              const svcObj = services.find((s) => s.id === item.serviceId);
              const lineTotal = Number(item.base_rate) * Number(item.treeCount || 1);
              return (
                <View
                  key={item.serviceId || idx}
                  style={[
                    styles.cartItemRow,
                    idx < currentItems.length - 1 && {
                      borderBottomWidth: 1,
                      borderBottomColor: c.line,
                    },
                  ]}
                >
                  <Image
                    source={getServiceImageSource(svcObj || item)}
                    style={[styles.cartThumb, { borderColor: c.line }]}
                  />
                  <View style={{ flex: 1 }}>
                    <Text style={styles.cartItemTitle}>{item.serviceName}</Text>
                    <Text style={[styles.cartItemMeta, { color: c.inkSoft }]}>
                      ₹{item.base_rate} per {item.unit ? item.unit.replace('per ', '') : 'tree'}
                      {item.heightCategory ? ` • Height: ${item.heightCategory}` : ''}
                    </Text>
                    <View style={styles.cartControls}>
                      <View style={styles.qtyPill}>
                        <Pressable
                          onPress={() => updateCartQty(item.serviceId, -1)}
                          style={styles.qtyBtn}
                        >
                          <Text style={styles.qtyBtnTxt}>−</Text>
                        </Pressable>
                        <Text style={styles.qtyVal}>Qty: {item.treeCount}</Text>
                        <Pressable
                          onPress={() => updateCartQty(item.serviceId, 1)}
                          style={styles.qtyBtn}
                        >
                          <Text style={styles.qtyBtnTxt}>+</Text>
                        </Pressable>
                      </View>
                      <Pressable
                        onPress={() => removeFromCart(item.serviceId)}
                        style={styles.trashBtn}
                      >
                        <Trash2 size={16} color={COLORS.amazonPrice} />
                      </Pressable>
                    </View>
                  </View>
                  <Text style={styles.cartLinePrice}>₹{lineTotal.toFixed(2)}</Text>
                </View>
              );
            })}

            <Pressable
              onPress={() => {
                upsertCartItem();
                setSelectedServiceId('');
                setTreeCount('1');
                setStep(1);
              }}
              style={[styles.addMoreBtn, { borderColor: c.teal }]}
            >
              <Plus size={16} color={c.tealDark} />
              <Text style={[styles.addMoreText, { color: c.tealDark }]}>
                {t('wiz_add_service', 'Add More Services')}
              </Text>
            </Pressable>

            <View style={[styles.priceFooter, { borderTopColor: c.line }]}>
              <View style={styles.priceRow}>
                <Text style={[styles.priceLbl, { color: c.inkSoft }]}>Items Subtotal:</Text>
                <Text style={[styles.priceVal, { color: c.inkSoft }]}>
                  ₹{displayBase.toFixed(2)}
                </Text>
              </View>
              {surchargeAmount > 0 && (
                <View style={styles.priceRow}>
                  <Text style={styles.surLbl}>Urgent / Same-Day Surcharge (+20%):</Text>
                  <Text style={styles.surLbl}>+₹{surchargeAmount.toFixed(2)}</Text>
                </View>
              )}
              <View style={[styles.totalRow, { borderTopColor: c.line }]}>
                <Text style={[styles.totalLbl, { color: c.ink }]}>Order Total:</Text>
                <Text style={styles.totalVal}>₹{totalAmount.toFixed(2)}</Text>
              </View>
            </View>
          </View>

          {!!paymentError && (
            <View style={styles.payErrBox}>
              <Text style={styles.payErrTxt}>{paymentError}</Text>
            </View>
          )}

          <View style={styles.stepFooter}>
            <PrimaryButton
              title={t('btn_back')}
              variant="ghost"
              icon={ArrowLeft}
              onPress={() => setStep(2)}
            />
            <PrimaryButton
              title={t('wiz_next_step', 'Continue')}
              variant={scheduledDate ? 'primary' : 'secondary'}
              disabled={!scheduledDate}
              loading={paying}
              icon={ArrowRight}
              onPress={handleConfirmAndPay}
            />
          </View>
        </View>
      )}

      {/* ===================== EMERGENCY MODAL ===================== */}
      <Modal
        visible={emergencyOpen}
        transparent
        animationType="slide"
        onRequestClose={() => setEmergencyOpen(false)}
      >
        <View style={styles.modalBackdrop}>
          <View style={[styles.modalSheet, { backgroundColor: c.paper }]}>
            <Text style={[styles.modalTitle, { color: c.ink }]}>
              ⚡ Emergency Climber Dispatch (Same-Day)
            </Text>
            <ScrollView style={{ maxHeight: 460 }}>
              <View style={styles.emBanner}>
                <Text style={[styles.emBannerTxt, { color: c.ink }]}>
                  <Text style={{ fontFamily: FONTS.bodyBold }}>🚨 Urgent Response Protocol: </Text>
                  Same-day emergency response with 20% urgent fee. An admin will call immediately to confirm dispatch.
                </Text>
              </View>

              {!!emError && (
                <Text style={[styles.errTxt, { color: c.danger, marginBottom: 8 }]}>
                  {emError}
                </Text>
              )}

              <Text style={[styles.fieldLabel, { color: c.ink }]}>Emergency Service Type</Text>
              <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 6, marginBottom: 12 }}>
                {services.map((s) => {
                  const sel = emServiceId === s.id;
                  return (
                    <Pressable
                      key={s.id}
                      onPress={() => setEmServiceId(s.id)}
                      style={[
                        styles.emSvcChip,
                        {
                          borderColor: sel ? c.danger : c.line,
                          backgroundColor: sel ? 'rgba(179,64,44,0.1)' : c.cream,
                        },
                      ]}
                    >
                      <Text style={{ fontSize: 12, fontFamily: FONTS.bodySemi, color: c.ink }}>
                        {s.name} (₹{s.base_rate})
                      </Text>
                    </Pressable>
                  );
                })}
              </View>

              <TalukaChipPicker label="Taluka *" value={emTaluka} onChange={setEmTaluka} />
              <InputField
                label="Affected Trees / Units"
                value={emTreeCount}
                onChangeText={(txt) => setEmTreeCount(txt.replace(/\D/g, ''))}
                keyboardType="numeric"
                required
              />
              <InputField
                label="Property Address for Dispatch"
                value={emAddress}
                onChangeText={setEmAddress}
                placeholder="Complete street address or landmark"
                required
              />
              <InputField
                label="Emergency Notes / Hazard Description"
                value={emHazard}
                onChangeText={setEmHazard}
                placeholder="e.g., Heavy coconut branch cracked and hanging dangerously above power lines."
                multiline
                required
              />
            </ScrollView>

            <View style={{ flexDirection: 'row', gap: 10, marginTop: 12 }}>
              <PrimaryButton
                title={t('btn_cancel')}
                variant="ghost"
                disabled={emSubmitting}
                onPress={() => setEmergencyOpen(false)}
                style={{ flex: 1 }}
              />
              <PrimaryButton
                title={emSubmitting ? 'Dispatching...' : 'Confirm Emergency'}
                variant="danger"
                icon={AlertTriangle}
                loading={emSubmitting}
                onPress={handleEmergencySubmit}
                style={{ flex: 1.4 }}
              />
            </View>
          </View>
        </View>
      </Modal>

      {/* ===================== THANK YOU MODAL ===================== */}
      <Modal
        visible={!!thankYouBooking}
        transparent
        animationType="fade"
        onRequestClose={() => {
          setThankYouBooking(null);
          onComplete?.();
        }}
      >
        <View style={styles.thankBackdrop}>
          <View style={[styles.thankCard, { backgroundColor: c.paper }]}>
            <View style={styles.thankCheckCircle}>
              <CheckCircle size={36} color={c.success} />
            </View>
            <Text style={[styles.thankTitle, { color: c.ink }]}>
              Thank You for Your Booking!
            </Text>
            <Text style={[styles.thankSub, { color: c.inkSoft }]}>
              Your payment of{' '}
              <Text style={{ fontFamily: FONTS.monoBold, color: c.teal }}>
                ₹{Number(thankYouBooking?.amount || 0).toFixed(2)}
              </Text>{' '}
              has been received successfully.
            </Text>

            <View
              style={[
                styles.thankReceipt,
                { backgroundColor: c.cream, borderColor: c.line },
              ]}
            >
              <View style={[styles.thankRecHead, { borderBottomColor: c.line }]}>
                <Text style={[styles.thankSvcName, { color: c.ink }]}>
                  {thankYouBooking?.serviceName}
                </Text>
                <View style={styles.paidBadge}>
                  <Text style={styles.paidBadgeTxt}>✓ Paid</Text>
                </View>
              </View>
              <View style={styles.thankRecRow}>
                <Text style={{ color: c.inkSoft, fontSize: 13 }}>Scheduled Date</Text>
                <Text style={{ color: c.ink, fontFamily: FONTS.bodyBold, fontSize: 13 }}>
                  {formatLongDate(thankYouBooking?.scheduledDate)}
                </Text>
              </View>
              <View style={styles.thankRecRow}>
                <Text style={{ color: c.inkSoft, fontSize: 13 }}>Location</Text>
                <Text style={{ color: c.ink, fontFamily: FONTS.bodyBold, fontSize: 13 }}>
                  {thankYouBooking?.taluka}, Goa
                </Text>
              </View>
              <View style={styles.thankRecRow}>
                <Text style={{ color: c.inkSoft, fontSize: 13 }}>Quantity</Text>
                <Text style={{ color: c.ink, fontFamily: FONTS.bodyBold, fontSize: 13 }}>
                  {thankYouBooking?.treeCount} trees
                </Text>
              </View>
              <View style={[styles.thankRecTotal, { borderTopColor: c.line }]}>
                <Text style={{ color: c.inkSoft, fontFamily: FONTS.bodySemi, fontSize: 14 }}>
                  Amount Paid
                </Text>
                <Text style={{ color: c.teal, fontFamily: FONTS.monoBold, fontSize: 15 }}>
                  ₹{Number(thankYouBooking?.amount || 0).toFixed(2)}
                </Text>
              </View>
            </View>

            <PrimaryButton
              title="OK"
              variant="primary"
              size="lg"
              onPress={() => {
                setThankYouBooking(null);
                onComplete?.();
              }}
              style={{ width: '100%' }}
            />
          </View>
        </View>
      </Modal>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  page: { flex: 1 },
  content: { padding: 18, paddingBottom: 90 },
  wizardCard: {
    borderRadius: 12,
    borderWidth: 1,
    padding: 18,
    shadowColor: COLORS.navy,
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.06,
    shadowRadius: 8,
    elevation: 2,
  },
  cardHeaderRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 16,
  },
  cardHeading: {
    fontSize: 18,
    fontFamily: FONTS.display,
  },
  cartHeaderBtn: { position: 'relative', padding: 6 },
  cartCountDot: {
    position: 'absolute',
    top: 0,
    right: 0,
    width: 17,
    height: 17,
    borderRadius: 9,
    alignItems: 'center',
    justifyContent: 'center',
  },
  cartCountText: { color: '#FFFFFF', fontSize: 10, fontFamily: FONTS.monoBold },
  svcListCol: { gap: 14 },
  svcPickCard: {
    width: '100%',
    borderRadius: 16,
    overflow: 'hidden',
    shadowColor: COLORS.navy,
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.06,
    shadowRadius: 6,
    elevation: 2,
  },
  svcThumbWrap: {
    position: 'relative',
    width: '100%',
    height: 140,
    overflow: 'hidden',
  },
  svcThumb: { width: '100%', height: '100%' },
  bigTreeBadge: {
    position: 'absolute',
    top: 8,
    left: 8,
    backgroundColor: 'rgba(216, 163, 61, 0.94)',
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 6,
  },
  bigTreeBadgeText: {
    color: '#1A1A1A',
    fontSize: 10.5,
    fontFamily: FONTS.bodyBold,
  },
  selectedCheckBadge: {
    position: 'absolute',
    top: 8,
    right: 8,
    width: 24,
    height: 24,
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
  },
  inCartBadge: {
    position: 'absolute',
    bottom: 8,
    left: 8,
    backgroundColor: COLORS.amazonGold,
    borderWidth: 1,
    borderColor: COLORS.amazonGoldBorder,
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 12,
  },
  inCartBadgeText: {
    color: '#0F1111',
    fontSize: 11,
    fontFamily: FONTS.bodyBold,
  },
  svcBody: {
    paddingHorizontal: 14,
    paddingVertical: 12,
  },
  svcTitle: {
    fontSize: 15,
    fontFamily: FONTS.display,
    marginBottom: 4,
  },
  svcRateRow: { flexDirection: 'row', alignItems: 'baseline', gap: 3 },
  svcRateNum: { fontSize: 15.5, fontFamily: FONTS.monoBold },
  svcRateUnit: { fontSize: 12, fontFamily: FONTS.bodyMedium },
  step1Footer: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginTop: 22,
    gap: 12,
  },
  selectHint: {
    fontSize: 12.5,
    fontFamily: FONTS.bodySemi,
    flex: 1,
  },
  step2Head: { flexDirection: 'row', alignItems: 'center', gap: 10, marginBottom: 16 },
  step2Icon: { width: 28, height: 28, borderRadius: 6 },
  fieldLabel: { fontSize: 13, fontFamily: FONTS.bodySemi, marginBottom: 6 },
  stepperRow: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  stepperBtn: {
    width: 42,
    height: 42,
    borderRadius: 8,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  stepperInput: {
    flex: 1,
    height: 42,
    borderRadius: 8,
    borderWidth: 1,
    textAlign: 'center',
    fontSize: 15,
    fontFamily: FONTS.monoBold,
  },
  errTxt: { fontSize: 12, fontFamily: FONTS.bodyMedium, marginTop: 4 },
  heightBox: {
    backgroundColor: 'rgba(216, 163, 61, 0.08)',
    borderWidth: 1,
    borderColor: 'rgba(216, 163, 61, 0.25)',
    borderRadius: 12,
    padding: 14,
    marginVertical: 12,
  },
  heightHeader: { flexDirection: 'row', alignItems: 'center', gap: 8, marginBottom: 10 },
  heightTitle: { fontSize: 13, fontFamily: FONTS.bodyBold },
  heightOption: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 12,
    paddingVertical: 10,
    borderRadius: 8,
    borderWidth: 1,
  },
  heightOptTxt: { fontSize: 13.5, fontFamily: FONTS.bodySemi },
  addrInputWrap: { position: 'relative', justifyContent: 'center' },
  addrInput: {
    height: 42,
    borderWidth: 1,
    borderRadius: 8,
    paddingHorizontal: 14,
    fontSize: 14,
    fontFamily: FONTS.body,
  },
  addrChevronBtn: {
    position: 'absolute',
    right: 6,
    padding: 6,
  },
  dropdownCard: {
    marginTop: 4,
    borderWidth: 1,
    borderRadius: 8,
    overflow: 'hidden',
  },
  dropdownHead: { paddingHorizontal: 12, paddingVertical: 8, borderBottomWidth: 1 },
  dropdownHeadText: {
    fontSize: 11,
    fontFamily: FONTS.bodyBold,
    textTransform: 'uppercase',
  },
  dropdownRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    paddingHorizontal: 12,
    paddingVertical: 10,
    borderBottomWidth: 1,
  },
  dropdownAddrText: { flex: 1, fontSize: 13, fontFamily: FONTS.body },
  addAddrTrigger: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingVertical: 8,
    marginTop: 4,
  },
  addAddrText: { fontSize: 13, fontFamily: FONTS.bodyBold },
  newAddrBox: {
    marginTop: 10,
    padding: 14,
    borderRadius: 8,
    borderWidth: 1.5,
  },
  newAddrTitle: { fontSize: 12, fontFamily: FONTS.bodyBold },
  newAddrInput: {
    height: 38,
    borderWidth: 1,
    borderRadius: 6,
    paddingHorizontal: 12,
    fontSize: 13,
    fontFamily: FONTS.body,
    marginBottom: 10,
  },
  stepFooter: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginTop: 22,
  },
  step3Head: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    flexWrap: 'wrap',
    gap: 8,
    marginBottom: 10,
  },
  urgentActivePill: {
    backgroundColor: 'rgba(179, 64, 44, 0.12)',
    borderColor: 'rgba(179, 64, 44, 0.3)',
    borderWidth: 1,
    borderRadius: 12,
    paddingHorizontal: 10,
    paddingVertical: 4,
  },
  urgentActiveText: { color: COLORS.danger, fontSize: 11.5, fontFamily: FONTS.bodyBold },
  dispatchToggleRow: { gap: 8, marginBottom: 14 },
  urgentSwitchChip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    borderWidth: 1,
    borderRadius: 8,
    paddingHorizontal: 12,
    paddingVertical: 9,
  },
  urgentSwitchTxt: { fontSize: 12.5, fontFamily: FONTS.bodySemi },
  emergencyLink: { paddingVertical: 2 },
  emergencyLinkTxt: { fontSize: 12.5, fontFamily: FONTS.bodyBold },
  availLoading: { paddingVertical: 18, textAlign: 'center', fontSize: 13.5, fontFamily: FONTS.body },
  slotsGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: 10, marginTop: 4 },
  slotCard: {
    width: '48%',
    paddingVertical: 12,
    paddingHorizontal: 10,
    borderRadius: 8,
    borderWidth: 1.5,
    alignItems: 'center',
  },
  slotCardText: { fontSize: 13, fontFamily: FONTS.bodyBold, textAlign: 'center' },
  customDateBox: {
    marginTop: 14,
    padding: 14,
    borderRadius: 10,
    borderWidth: 1,
  },
  customDateTitle: { fontSize: 13, fontFamily: FONTS.bodyBold, marginBottom: 4 },
  customDateDesc: { fontSize: 11.5, fontFamily: FONTS.body, marginBottom: 8 },
  customDateInput: {
    height: 42,
    borderWidth: 1.5,
    borderRadius: 8,
    paddingHorizontal: 12,
    fontSize: 13.5,
    fontFamily: FONTS.monoSemi,
  },
  customValidTxt: { fontSize: 12.5, fontFamily: FONTS.bodyBold, marginTop: 6 },
  cartBox: {
    marginTop: 18,
    borderWidth: 1,
    borderColor: '#D5D9D9',
    borderRadius: 10,
    padding: 16,
  },
  cartHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'baseline',
    paddingBottom: 10,
    borderBottomWidth: 1.5,
    marginBottom: 12,
  },
  cartTitle: { fontSize: 15.5, fontFamily: FONTS.display },
  cartSubCount: { fontSize: 12.5, fontFamily: FONTS.body },
  cartPriceLbl: { fontSize: 12.5, fontFamily: FONTS.bodySemi },
  cartItemRow: {
    flexDirection: 'row',
    gap: 12,
    paddingBottom: 12,
    marginBottom: 12,
    alignItems: 'flex-start',
  },
  cartThumb: { width: 64, height: 64, borderRadius: 8, borderWidth: 1 },
  cartItemTitle: { fontSize: 14, fontFamily: FONTS.bodyBold, color: '#007185' },
  cartItemMeta: { fontSize: 12, fontFamily: FONTS.body, marginTop: 2 },
  cartControls: { flexDirection: 'row', alignItems: 'center', gap: 10, marginTop: 8 },
  qtyPill: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#F0F2F2',
    borderColor: '#D5D9D9',
    borderWidth: 1,
    borderRadius: 8,
  },
  qtyBtn: { paddingHorizontal: 10, paddingVertical: 4 },
  qtyBtnTxt: { fontSize: 15, fontFamily: FONTS.bodyBold, color: '#0F1111' },
  qtyVal: { fontSize: 12.5, fontFamily: FONTS.monoBold, color: '#0F1111', paddingHorizontal: 4 },
  trashBtn: { padding: 5 },
  cartLinePrice: { fontSize: 15, fontFamily: FONTS.monoBold, color: COLORS.amazonPrice },
  addMoreBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    paddingVertical: 10,
    borderRadius: 8,
    borderWidth: 1.5,
    borderStyle: 'dashed',
    backgroundColor: 'rgba(31, 138, 130, 0.05)',
  },
  addMoreText: { fontSize: 13.5, fontFamily: FONTS.bodyBold },
  priceFooter: { marginTop: 14, paddingTop: 12, borderTopWidth: 1, gap: 6 },
  priceRow: { flexDirection: 'row', justifyContent: 'space-between' },
  priceLbl: { fontSize: 13, fontFamily: FONTS.body },
  priceVal: { fontSize: 13, fontFamily: FONTS.monoSemi },
  surLbl: { fontSize: 13, fontFamily: FONTS.bodySemi, color: '#B45309' },
  totalRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    marginTop: 4,
    paddingTop: 6,
    borderTopWidth: 1,
    borderStyle: 'dashed',
  },
  totalLbl: { fontSize: 16, fontFamily: FONTS.display },
  totalVal: { fontSize: 18, fontFamily: FONTS.monoBold, color: COLORS.amazonPrice },
  payErrBox: {
    marginTop: 12,
    padding: 12,
    borderRadius: 8,
    backgroundColor: '#FEF2F2',
    borderWidth: 1,
    borderColor: '#FECACA',
  },
  payErrTxt: { color: '#991B1B', fontSize: 13, fontFamily: FONTS.bodySemi },
  modalBackdrop: { flex: 1, backgroundColor: 'rgba(8,26,40,0.6)', justifyContent: 'flex-end' },
  modalSheet: { borderTopLeftRadius: 20, borderTopRightRadius: 20, padding: 20, paddingBottom: 28 },
  modalTitle: { fontSize: 17, fontFamily: FONTS.display, marginBottom: 12 },
  emBanner: {
    backgroundColor: 'rgba(179, 64, 44, 0.08)',
    borderWidth: 1,
    borderColor: 'rgba(179, 64, 44, 0.25)',
    borderRadius: 8,
    padding: 12,
    marginBottom: 14,
  },
  emBannerTxt: { fontSize: 12.5, fontFamily: FONTS.body },
  emSvcChip: { paddingHorizontal: 10, paddingVertical: 6, borderRadius: 8, borderWidth: 1 },
  thankBackdrop: {
    flex: 1,
    backgroundColor: 'rgba(8,26,40,0.6)',
    justifyContent: 'center',
    padding: 20,
  },
  thankCard: { borderRadius: 16, padding: 22, alignItems: 'center' },
  thankCheckCircle: {
    width: 62,
    height: 62,
    borderRadius: 31,
    backgroundColor: 'rgba(47, 122, 77, 0.12)',
    borderWidth: 2,
    borderColor: COLORS.success,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 14,
  },
  thankTitle: { fontSize: 20, fontFamily: FONTS.display, textAlign: 'center', marginBottom: 6 },
  thankSub: { fontSize: 13.5, fontFamily: FONTS.body, textAlign: 'center', marginBottom: 16 },
  thankReceipt: {
    width: '100%',
    borderRadius: 12,
    borderWidth: 1,
    padding: 14,
    marginBottom: 18,
    gap: 8,
  },
  thankRecHead: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingBottom: 8,
    borderBottomWidth: 1,
    borderStyle: 'dashed',
  },
  thankSvcName: { fontSize: 14, fontFamily: FONTS.bodyBold, flex: 1 },
  paidBadge: { backgroundColor: 'rgba(47, 122, 77, 0.12)', paddingHorizontal: 9, paddingVertical: 3, borderRadius: 12 },
  paidBadgeTxt: { color: COLORS.success, fontSize: 11.5, fontFamily: FONTS.bodyBold },
  thankRecRow: { flexDirection: 'row', justifyContent: 'space-between' },
  thankRecTotal: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    paddingTop: 6,
    borderTopWidth: 1,
    borderStyle: 'dashed',
  },
});
