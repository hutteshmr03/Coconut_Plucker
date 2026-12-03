import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  Alert,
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
import { Ionicons } from '@expo/vector-icons';
import * as ImagePicker from 'expo-image-picker';
import { useAuth } from '../../context/AuthContext';
import { useLanguage } from '../../context/LanguageContext';
import {
  availabilityAPI,
  bookingsAPI,
  customerAPI,
  servicesAPI,
} from '../../services/api';
import { openNativeRazorpay } from '../../services/razorpay';
import { COLORS, TALUKAS } from '../../theme/colors';
import {
  getServiceImageSource,
  getTalukaDayConfig,
  normalizeTaluka,
} from '../../utils/serviceImages';
import { Card, EmptyState, InputField, LoadingSpinner, PrimaryButton, TalukaChipPicker } from '../../components/ui';

const HEIGHT_OPTIONS = [
  { value: 'low', label: 'Low (Under 25 ft)' },
  { value: 'medium', label: 'Medium (25 to 45 ft)' },
  { value: 'high', label: 'Very Tall / High (Above 45 ft)' },
];

export function CustomerBookScreen({ onComplete }) {
  const { user, updateUser } = useAuth();
  const { t } = useLanguage();

  const [services, setServices] = useState([]);
  const [schedulingConfig, setSchedulingConfig] = useState(null);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);

  // Exact 3-step wizard state matching BookingWizard.jsx
  const [step, setStep] = useState(1);
  const [selectedServiceId, setSelectedServiceId] = useState('');
  const [serviceCart, setServiceCart] = useState([]);
  const [treeCount, setTreeCount] = useState(1);
  const [heightCategory, setHeightCategory] = useState('medium');
  const [taluka, setTaluka] = useState(normalizeTaluka(user?.taluka || 'North Goa'));
  const [address, setAddress] = useState(user?.address || '');
  const [showAddressDropdown, setShowAddressDropdown] = useState(false);
  const [isAddingNewAddress, setIsAddingNewAddress] = useState(false);
  const [newAddressInput, setNewAddressInput] = useState('');
  const [bookingType, setBookingType] = useState('standard');
  const [scheduledDate, setScheduledDate] = useState('');
  const [customDateError, setCustomDateError] = useState('');
  const [availabilityData, setAvailabilityData] = useState(null);
  const [loadingAvailability, setLoadingAvailability] = useState(false);
  const [quoteData, setQuoteData] = useState(null);
  const [treePhoto, setTreePhoto] = useState(null);
  const [paymentError, setPaymentError] = useState('');
  const [processingPayment, setProcessingPayment] = useState(false);
  const [thankYouBooking, setThankYouBooking] = useState(null);

  // Emergency Modal state matching EmergencyBookingModal.jsx
  const [emergencyOpen, setEmergencyOpen] = useState(false);
  const [emSvcId, setEmSvcId] = useState('');
  const [emTaluka, setEmTaluka] = useState(normalizeTaluka(user?.taluka || 'North Goa'));
  const [emTrees, setEmTrees] = useState('1');
  const [emAddr, setEmAddr] = useState(user?.address || '');
  const [emNotes, setEmNotes] = useState('');

  const loadInitial = useCallback(async () => {
    try {
      const [svcList, cfg] = await Promise.allSettled([
        servicesAPI.getActiveServices(),
        availabilityAPI.getConfig(),
      ]);
      if (svcList.status === 'fulfilled' && Array.isArray(svcList.value)) {
        const clean = svcList.value.filter((s) => s.status !== 'inactive');
        setServices(clean);
        if (!emSvcId && clean[0]?.id) setEmSvcId(clean[0].id);
      }
      if (cfg.status === 'fulfilled' && cfg.value) {
        setSchedulingConfig(cfg.value);
      }
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, []);

  useEffect(() => {
    loadInitial();
  }, [loadInitial]);

  useEffect(() => {
    if (user?.taluka && !taluka) setTaluka(normalizeTaluka(user.taluka));
    if (user?.address && !address) setAddress(user.address);
  }, [user?.taluka, user?.address]);

  const activeService = useMemo(
    () => services.find((s) => s.id === selectedServiceId) || services[0] || null,
    [services, selectedServiceId]
  );
  const isHeightCategoryRequired = activeService?.requires_height_category === true;

  const defaultTaluka = normalizeTaluka(user?.taluka || 'North Goa');
  const defaultAddress = user?.address || '';
  const savedByTaluka = useMemo(() => user?.addresses_by_taluka || {}, [user?.addresses_by_taluka]);
  const allSavedAddresses = useMemo(() => {
    const raw = [];
    if (Array.isArray(user?.addresses)) raw.push(...user.addresses);
    Object.values(savedByTaluka).forEach((arr) => {
      if (Array.isArray(arr)) raw.push(...arr);
    });
    if (defaultAddress) raw.push(defaultAddress);
    return Array.from(new Set(raw.filter(Boolean)));
  }, [user?.addresses, savedByTaluka, defaultAddress]);

  const savedAddresses = useMemo(() => {
    const specific = Array.isArray(savedByTaluka[taluka]) ? savedByTaluka[taluka].filter(Boolean) : [];
    if (taluka === defaultTaluka) {
      return Array.from(new Set([...specific, ...(defaultAddress ? [defaultAddress] : [])]));
    }
    return Array.from(new Set(specific));
  }, [taluka, defaultTaluka, savedByTaluka, defaultAddress]);

  const handleTalukaChange = (nextTaluka) => {
    setTaluka(nextTaluka);
    setShowAddressDropdown(false);
    const specific = Array.isArray(savedByTaluka[nextTaluka]) ? savedByTaluka[nextTaluka].filter(Boolean) : [];
    if (nextTaluka === defaultTaluka) {
      setAddress(specific[0] || defaultAddress);
      setIsAddingNewAddress(false);
      setNewAddressInput('');
    } else if (specific.length > 0) {
      setAddress(specific[0]);
      setIsAddingNewAddress(false);
      setNewAddressInput('');
    } else {
      setAddress('');
      setIsAddingNewAddress(true);
      setNewAddressInput('');
    }
  };

  const handleSaveNewAddress = async () => {
    const clean = newAddressInput.trim();
    if (!clean) return;
    const nextList = allSavedAddresses.includes(clean) ? [...allSavedAddresses] : [...allSavedAddresses, clean];
    const nextByTaluka = {
      ...savedByTaluka,
      [taluka]: Array.from(new Set([...(Array.isArray(savedByTaluka[taluka]) ? savedByTaluka[taluka] : []), clean])),
    };
    const updates = {
      full_name: user?.full_name,
      phone: user?.phone,
      taluka: defaultTaluka,
      address: defaultAddress || nextList[0] || clean,
      addresses: nextList,
      addresses_by_taluka: nextByTaluka,
    };
    setAddress(clean);
    setIsAddingNewAddress(false);
    setNewAddressInput('');
    setShowAddressDropdown(false);
    try {
      const saved = await customerAPI.updateProfile(updates);
      await updateUser(saved || updates);
    } catch (err) {
      Alert.alert('Warning', err.message || 'Address selected locally, sync failed.');
    }
  };

  const currentItems = useMemo(() => {
    if (serviceCart.length > 0) return serviceCart;
    if (!activeService) return [];
    return [
      {
        serviceId: activeService.id,
        serviceName: activeService.name,
        base_rate: Number(activeService.base_rate || 0),
        unit: activeService.unit || 'per tree',
        treeCount: Math.max(1, Number(treeCount || 1)),
        heightCategory: isHeightCategoryRequired ? heightCategory : null,
        requires_height_category: isHeightCategoryRequired,
      },
    ];
  }, [serviceCart, activeService, treeCount, heightCategory, isHeightCategoryRequired]);

  const totalBase =
    Math.round(
      currentItems.reduce(
        (sum, item) => sum + Number(item.base_rate || 0) * Math.max(1, Number(item.treeCount || 1)),
        0
      ) * 100
    ) / 100;
  const totalTreeCount = currentItems.reduce((sum, item) => sum + Math.max(1, Number(item.treeCount || 1)), 0);

  // Sync authoritative server quote on Step 2 / Step 3
  useEffect(() => {
    if (!activeService || step < 2 || currentItems.length === 0) return;
    let mounted = true;
    bookingsAPI
      .calculateQuote({
        service_id: currentItems[0].serviceId,
        service_name: currentItems.map((i) => i.serviceName).join(' + '),
        services: currentItems.map((i) => ({
          service_id: i.serviceId,
          service_name: i.serviceName,
          tree_count: i.treeCount,
        })),
        tree_count: totalTreeCount,
        booking_type: bookingType,
      })
      .then((res) => {
        if (mounted && res) setQuoteData(res);
      })
      .catch(() => {});
    return () => {
      mounted = false;
    };
  }, [step, activeService?.id, bookingType, totalTreeCount, totalBase]);

  // Sync availability dates on Step 2 / Step 3
  useEffect(() => {
    if (step < 2) return;
    let mounted = true;
    setLoadingAvailability(true);
    availabilityAPI
      .getAvailability(taluka, activeService?.id, bookingType)
      .then((res) => {
        if (mounted && res) {
          setAvailabilityData(res);
          const cfg = getTalukaDayConfig(taluka, bookingType, schedulingConfig);
          setScheduledDate((prev) => {
            if (!prev) return '';
            const dayIdx = new Date(prev + 'T00:00:00').getDay();
            return cfg.allowedIndices.includes(dayIdx) ? prev : '';
          });
        }
      })
      .catch(() => {})
      .finally(() => {
        if (mounted) setLoadingAvailability(false);
      });
    return () => {
      mounted = false;
    };
  }, [step, taluka, activeService?.id, bookingType, schedulingConfig]);

  const handleSelectService = (svcId) => {
    if (selectedServiceId === svcId) {
      setSelectedServiceId('');
    } else {
      setSelectedServiceId(svcId);
      const existing = serviceCart.find((i) => i.serviceId === svcId);
      if (existing) {
        setTreeCount(existing.treeCount);
        if (existing.heightCategory) setHeightCategory(existing.heightCategory);
      } else {
        setTreeCount(1);
        setHeightCategory('medium');
      }
    }
  };

  const handleStep2Continue = () => {
    const effectiveAddr = (address || '').trim() || (isAddingNewAddress ? newAddressInput.trim() : '');
    if (!effectiveAddr) {
      Alert.alert('Address Required', `Please enter an address for ${taluka}.`);
      return;
    }
    if (!address.trim() && isAddingNewAddress && newAddressInput.trim()) {
      handleSaveNewAddress();
    }
    setServiceCart((prev) => {
      const idx = prev.findIndex((i) => i.serviceId === activeService.id);
      const nextItem = {
        serviceId: activeService.id,
        serviceName: activeService.name,
        base_rate: Number(activeService.base_rate || 0),
        unit: activeService.unit || 'per tree',
        treeCount: Math.max(1, Number(treeCount || 1)),
        heightCategory: isHeightCategoryRequired ? heightCategory : null,
        requires_height_category: isHeightCategoryRequired,
      };
      if (idx >= 0) {
        const copy = [...prev];
        copy[idx] = nextItem;
        return copy;
      }
      return [...prev, nextItem];
    });
    setStep(3);
  };

  const handleUpdateCartQty = (svcId, delta) => {
    setServiceCart((prev) =>
      prev.map((item) => {
        if (item.serviceId !== svcId) return item;
        const nextQty = Math.max(1, Number(item.treeCount || 1) + delta);
        if (svcId === activeService?.id) setTreeCount(nextQty);
        return { ...item, treeCount: nextQty };
      })
    );
  };

  const handleRemoveCartItem = (svcId) => {
    setServiceCart((prev) => {
      const updated = prev.filter((i) => i.serviceId !== svcId);
      if (updated.length > 0) {
        setSelectedServiceId(updated[0].serviceId);
        setTreeCount(updated[0].treeCount);
      } else {
        setSelectedServiceId('');
        setTreeCount(1);
        setStep(1);
      }
      return updated;
    });
  };

  const pickTreePhoto = async (fromCamera) => {
    try {
      const perm = fromCamera
        ? await ImagePicker.requestCameraPermissionsAsync()
        : await ImagePicker.requestMediaLibraryPermissionsAsync();
      if (!perm.granted) {
        Alert.alert('Permission Required', 'Allow camera/photos access to attach tree photo.');
        return;
      }
      const res = fromCamera
        ? await ImagePicker.launchCameraAsync({ base64: true, quality: 0.5 })
        : await ImagePicker.launchImageLibraryAsync({ base64: true, quality: 0.5 });
      if (!res.canceled && res.assets?.[0]?.base64) {
        const mime = res.assets[0].mimeType || 'image/jpeg';
        setTreePhoto(`data:${mime};base64,${res.assets[0].base64}`);
      }
    } catch (err) {
      Alert.alert('Photo Error', err.message || 'Unable to select photo.');
    }
  };

  const displayBase = quoteData?.base_amount > 0 ? Number(quoteData.base_amount) : totalBase;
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

  const handleProceedPayment = async () => {
    if (!scheduledDate) {
      Alert.alert('Select Date', 'Please choose an available service date first.');
      return;
    }
    setPaymentError('');
    setProcessingPayment(true);
    try {
      const servicePayload = currentItems.map((i) => ({
        service_id: i.serviceId,
        service_name: i.serviceName,
        tree_count: i.treeCount,
      }));
      const orderRes = await bookingsAPI.createRazorpayOrder({
        service_id: currentItems[0].serviceId,
        service_name: currentItems.map((i) => i.serviceName).join(' + '),
        services: servicePayload,
        tree_count: totalTreeCount,
        booking_type: bookingType,
      });

      let rzpFields = {};
      if (orderRes?.mode === 'razorpay') {
        rzpFields = await openNativeRazorpay({
          keyId: orderRes.key_id,
          orderId: orderRes.order_id,
          amountPaise: orderRes.amount_paise,
          description: currentItems.map((i) => `${i.serviceName} (${i.treeCount})`).join(', '),
          customerName: user?.full_name || '',
          customerPhone: user?.phone || '',
        });
      }

      const created = await bookingsAPI.createBooking({
        customer_id: user?.id,
        customer_name: user?.full_name,
        customer_phone: user?.phone,
        service_id: currentItems[0].serviceId,
        service_name: currentItems.map((i) => i.serviceName).join(' + '),
        services: servicePayload,
        tree_count: totalTreeCount,
        height_category: isHeightCategoryRequired ? heightCategory : null,
        taluka,
        address: (address || '').trim(),
        tree_photo: treePhoto,
        scheduled_at: `${scheduledDate}T09:00:00Z`,
        booking_type: bookingType,
        payment_method: rzpFields.payment_method || 'UPI (Razorpay)',
        razorpay_order_id: rzpFields.razorpay_order_id || null,
        razorpay_payment_id: rzpFields.razorpay_payment_id || null,
        razorpay_signature: rzpFields.razorpay_signature || null,
      });

      setServiceCart([]);
      setSelectedServiceId('');
      setTreePhoto(null);
      setStep(1);
      setThankYouBooking({
        serviceName: created.service_name,
        treeCount: created.tree_count,
        taluka: created.taluka,
        scheduledDate,
        amount: created.quote_amount || totalAmount,
      });
    } catch (err) {
      setPaymentError(err?.description || err?.message || 'Payment failed. Please try again.');
    } finally {
      setProcessingPayment(false);
    }
  };

  const handleEmergencyDispatch = async () => {
    if (!emAddr.trim() || !emNotes.trim()) {
      Alert.alert('Required', 'Please enter property address and hazard description.');
      return;
    }
    const svc = services.find((s) => s.id === emSvcId) || services[0];
    if (!svc) return;
    setProcessingPayment(true);
    try {
      const trees = Math.max(1, Number(emTrees || 1));
      const orderRes = await bookingsAPI.createRazorpayOrder({
        service_id: svc.id,
        service_name: svc.name,
        tree_count: trees,
        booking_type: 'urgent',
      });
      let rzpFields = {};
      if (orderRes?.mode === 'razorpay') {
        rzpFields = await openNativeRazorpay({
          keyId: orderRes.key_id,
          orderId: orderRes.order_id,
          amountPaise: orderRes.amount_paise,
          description: `${svc.name} (${trees}) Urgent`,
          customerName: user?.full_name || '',
          customerPhone: user?.phone || '',
        });
      }
      const created = await bookingsAPI.createBooking({
        customer_id: user?.id,
        customer_name: user?.full_name,
        customer_phone: user?.phone,
        service_id: svc.id,
        service_name: svc.name,
        taluka: emTaluka,
        tree_count: trees,
        address: emAddr.trim(),
        hazard_notes: emNotes.trim(),
        booking_type: 'urgent',
        scheduled_at: new Date().toISOString(),
        payment_method: rzpFields.payment_method || 'UPI',
        razorpay_order_id: rzpFields.razorpay_order_id || null,
        razorpay_payment_id: rzpFields.razorpay_payment_id || null,
        razorpay_signature: rzpFields.razorpay_signature || null,
      });
      setEmergencyOpen(false);
      setEmNotes('');
      setThankYouBooking({
        serviceName: created.service_name,
        treeCount: created.tree_count,
        taluka: created.taluka,
        scheduledDate: new Date().toISOString().slice(0, 10),
        amount: created.quote_amount,
      });
    } catch (err) {
      Alert.alert('Emergency Request Failed', err?.description || err?.message || 'Unable to submit.');
    } finally {
      setProcessingPayment(false);
    }
  };

  if (loading) return <LoadingSpinner label="Loading Goa services..." />;

  return (
    <ScrollView
      contentContainerStyle={{ padding: 14, paddingBottom: 36 }}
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
      {/* STEP 1: Choose Service (Exact Website Card Grid) */}
      {step === 1 && (
        <Card>
          <View style={styles.stepHeader}>
            <Text style={styles.stepTitle}>{t('wiz_step_1_title', 'Choose Service')}</Text>
            {serviceCart.length > 0 && (
              <Pressable onPress={() => setStep(3)} style={styles.cartBadgeWrap}>
                <Ionicons name="cart-outline" size={24} color={COLORS.ink} />
                <View style={styles.cartCountDot}>
                  <Text style={styles.cartCountText}>{serviceCart.length}</Text>
                </View>
              </Pressable>
            )}
          </View>

          {services.length === 0 ? (
            <EmptyState title="No active services right now" message="Pull down to refresh." />
          ) : (
            <View style={styles.grid}>
              {(selectedServiceId ? services.filter((s) => s.id === selectedServiceId) : services).map((svc) => {
                const isSelected = selectedServiceId === svc.id;
                const inCart = serviceCart.find((i) => i.serviceId === svc.id);
                return (
                  <Pressable
                    key={svc.id}
                    onPress={() => handleSelectService(svc.id)}
                    style={[
                      styles.svcCard,
                      selectedServiceId && { width: '100%' },
                      isSelected && styles.svcCardSelected,
                    ]}
                  >
                    <View style={[styles.thumbWrap, selectedServiceId && { height: 175 }]}>
                      <Image source={getServiceImageSource(svc)} style={styles.thumbImg} resizeMode="cover" />
                      {isSelected && (
                        <View style={styles.selectedTick}>
                          <Ionicons name="checkmark" size={14} color={COLORS.white} />
                        </View>
                      )}
                      {inCart && (
                        <View style={styles.inCartBadge}>
                          <Text style={styles.inCartText}>🛒 In Cart</Text>
                        </View>
                      )}
                      {svc.requires_height_category && (
                        <View style={styles.heightChip}>
                          <Text style={styles.heightChipText}>Big Tree / Chainsaw</Text>
                        </View>
                      )}
                    </View>
                    <View style={styles.svcBody}>
                      <Text style={styles.svcTitle} numberOfLines={2}>
                        {svc.name}
                      </Text>
                      <Text style={styles.svcRate}>
                        ₹{svc.base_rate}{' '}
                        <Text style={styles.svcUnit}>/{svc.unit?.replace('per ', '') || 'tree'}</Text>
                      </Text>
                    </View>
                  </Pressable>
                );
              })}
            </View>
          )}

          <View style={styles.navRow}>
            {selectedServiceId ? (
              <PrimaryButton
                title={`↺ ${t('undo', 'Undo')}`}
                variant="ghost"
                onPress={() => setSelectedServiceId('')}
              />
            ) : (
              <Text style={styles.hintLabel}>Select a service to continue</Text>
            )}
            <PrimaryButton
              title={`${t('wiz_next_step', 'Continue')} →`}
              disabled={!selectedServiceId}
              onPress={() => setStep(2)}
            />
          </View>
        </Card>
      )}

      {/* STEP 2: Trees & Property Details (Exact Website Step 2) */}
      {step === 2 && activeService && (
        <Card>
          <View style={styles.step2Head}>
            <Image source={getServiceImageSource(activeService)} style={styles.miniThumb} />
            <Text style={styles.stepTitle}>{activeService.name}</Text>
          </View>

          <Text style={styles.fieldLabel}>
            {t('wiz_tree_count', 'Number of Trees')} <Text style={{ color: COLORS.danger }}>*</Text>
          </Text>
          <View style={styles.stepperRow}>
            <Pressable
              onPress={() => setTreeCount((p) => Math.max(1, (parseInt(p, 10) || 1) - 1))}
              style={styles.stepperBtn}
            >
              <Text style={styles.stepperSign}>−</Text>
            </Pressable>
            <TextInput
              value={String(treeCount)}
              onChangeText={(val) => setTreeCount(val.replace(/\D/g, '') || '1')}
              keyboardType="number-pad"
              style={styles.stepperVal}
            />
            <Pressable
              onPress={() => setTreeCount((p) => (parseInt(p, 10) || 0) + 1)}
              style={styles.stepperBtn}
            >
              <Text style={styles.stepperSign}>+</Text>
            </Pressable>
          </View>

          <TalukaChipPicker
            label={`${t('signup_taluka', 'Taluka / District')} *`}
            value={taluka}
            onChange={handleTalukaChange}
          />

          {isHeightCategoryRequired && (
            <View style={styles.heightAlertBox}>
              <Text style={styles.heightBoxTitle}>⚠️ Tree Height / Chainsaw Level</Text>
              <View style={{ gap: 6, marginTop: 8 }}>
                {HEIGHT_OPTIONS.map((opt) => {
                  const active = heightCategory === opt.value;
                  return (
                    <Pressable
                      key={opt.value}
                      onPress={() => setHeightCategory(opt.value)}
                      style={[styles.addrDropItem, active && styles.addrDropItemActive]}
                    >
                      <Text style={{ fontWeight: active ? '700' : '500', color: COLORS.ink }}>
                        {opt.label}
                      </Text>
                    </Pressable>
                  );
                })}
              </View>
            </View>
          )}

          {/* Canonical Single Address Input + Saved Dropdown + Inline Add Address */}
          <Text style={styles.fieldLabel}>
            {t('wiz_address', 'Your Address')} <Text style={{ color: COLORS.danger }}>*</Text>
          </Text>
          <View style={styles.addrInputWrap}>
            <TextInput
              value={address}
              onChangeText={(txt) => {
                setAddress(txt);
                setShowAddressDropdown(false);
              }}
              placeholder={`House No, Village/Town, Landmark, ${taluka}`}
              placeholderTextColor="#94A3B8"
              style={styles.addrInput}
            />
            {savedAddresses.length > 0 && (
              <Pressable
                onPress={() => setShowAddressDropdown((v) => !v)}
                style={styles.dropdownIconBtn}
              >
                <Ionicons
                  name={showAddressDropdown ? 'chevron-up' : 'chevron-down'}
                  size={18}
                  color={COLORS.inkSoft}
                />
              </Pressable>
            )}
          </View>

          {showAddressDropdown && savedAddresses.length > 0 && (
            <View style={styles.dropdownBox}>
              <Text style={styles.dropdownHeader}>Saved Addresses · {taluka}</Text>
              {savedAddresses.map((savedAddr, idx) => (
                <Pressable
                  key={savedAddr}
                  onPress={() => {
                    setAddress(savedAddr);
                    setShowAddressDropdown(false);
                  }}
                  style={[styles.dropdownRow, address === savedAddr && { backgroundColor: COLORS.tealSoft }]}
                >
                  <Ionicons name="location-outline" size={15} color={COLORS.teal} />
                  <Text style={styles.dropdownRowText} numberOfLines={2}>
                    Address {idx + 1}: {savedAddr}
                  </Text>
                </Pressable>
              ))}
            </View>
          )}

          {!isAddingNewAddress ? (
            <Pressable
              onPress={() => {
                setIsAddingNewAddress(true);
                setNewAddressInput('');
                setShowAddressDropdown(false);
              }}
              style={{ paddingVertical: 8 }}
            >
              <Text style={{ color: COLORS.teal, fontWeight: '700', fontSize: 13.5 }}>
                + Add New Address{taluka !== defaultTaluka ? ` for ${taluka}` : ''}
              </Text>
            </Pressable>
          ) : (
            <View style={styles.newAddrCard}>
              <Text style={styles.newAddrHead}>
                📍 Enter New Address for {taluka}
              </Text>
              <TextInput
                value={newAddressInput}
                onChangeText={setNewAddressInput}
                placeholder={`House No, Village/Town, Landmark, ${taluka}`}
                placeholderTextColor="#94A3B8"
                style={styles.newAddrInput}
              />
              <View style={{ flexDirection: 'row', gap: 8 }}>
                <PrimaryButton
                  title="+ Save & Use Address"
                  disabled={!newAddressInput.trim()}
                  onPress={handleSaveNewAddress}
                  style={{ flex: 1, paddingVertical: 9 }}
                />
                <PrimaryButton
                  title="Cancel"
                  variant="ghost"
                  style={{ paddingVertical: 9 }}
                  onPress={() => {
                    setIsAddingNewAddress(false);
                    setNewAddressInput('');
                  }}
                />
              </View>
            </View>
          )}

          <Text style={[styles.fieldLabel, { marginTop: 10 }]}>Tree Photo (Optional)</Text>
          <View style={{ flexDirection: 'row', gap: 8, marginBottom: 10 }}>
            <PrimaryButton title="📷 Camera" variant="ghost" style={{ flex: 1 }} onPress={() => pickTreePhoto(true)} />
            <PrimaryButton title="🖼️ Gallery" variant="ghost" style={{ flex: 1 }} onPress={() => pickTreePhoto(false)} />
          </View>
          {!!treePhoto && <Image source={{ uri: treePhoto }} style={styles.photoPreview} />}

          <View style={styles.navRow}>
            <PrimaryButton title={`← ${t('btn_back', 'Back')}`} variant="ghost" onPress={() => setStep(1)} />
            <PrimaryButton title={`${t('wiz_next_step', 'Continue')} →`} onPress={handleStep2Continue} />
          </View>
        </Card>
      )}

      {/* STEP 3: Choose Date + Shopping Cart + Pay (Exact Website Step 3) */}
      {step === 3 && (
        <Card>
          <View style={styles.stepHeader}>
            <Text style={styles.stepTitle}>{t('wiz_step_3_title', 'Choose Date')}</Text>
            <Pressable
              onPress={() => setBookingType((b) => (b === 'standard' ? 'urgent' : 'standard'))}
              style={[styles.urgentToggle, bookingType === 'urgent' && styles.urgentToggleOn]}
            >
              <Text style={[styles.urgentToggleText, bookingType === 'urgent' && { color: COLORS.danger }]}>
                {bookingType === 'urgent' ? '⚡ Urgent (+20%)' : 'Standard Mode'}
              </Text>
            </Pressable>
          </View>

          {loadingAvailability ? (
            <Text style={{ color: COLORS.inkSoft, paddingVertical: 14, textAlign: 'center' }}>
              Checking server availability for {taluka}...
            </Text>
          ) : (
            <>
              <Text style={styles.fieldLabel}>{t('wiz_select_slot', 'Select Available Slot')} *</Text>
              <View style={styles.slotGrid}>
                {(availabilityData?.available_dates || []).slice(0, 4).map((d) => {
                  const active = scheduledDate === d.date;
                  return (
                    <Pressable
                      key={d.date}
                      onPress={() => {
                        setScheduledDate(active ? '' : d.date);
                        setCustomDateError('');
                      }}
                      style={[styles.slotCard, active && styles.slotCardActive]}
                    >
                      <Text style={[styles.slotText, active && { color: COLORS.teal }]}>
                        {(d.label || d.date).replace(/[()]/g, '')}
                      </Text>
                    </Pressable>
                  );
                })}
              </View>

              <View style={styles.customDateBox}>
                <Text style={{ fontWeight: '700', fontSize: 13, color: COLORS.ink }}>
                  🗓️ {t('wiz_customize_date', 'Customize Date')} (YYYY-MM-DD)
                </Text>
                <Text style={{ fontSize: 11.5, color: COLORS.inkSoft, marginTop: 2, marginBottom: 8 }}>
                  {bookingType === 'urgent'
                    ? '⚡ Urgent: Any future day except Sunday'
                    : `Normal Days: ${getTalukaDayConfig(taluka, 'standard', schedulingConfig).description}`}
                </Text>
                <TextInput
                  value={scheduledDate}
                  onChangeText={(val) => {
                    setScheduledDate(val);
                    if (/^\d{4}-\d{2}-\d{2}$/.test(val)) {
                      const dIdx = new Date(val + 'T00:00:00').getDay();
                      const cfg = getTalukaDayConfig(taluka, bookingType, schedulingConfig);
                      if (!cfg.allowedIndices.includes(dIdx)) {
                        setCustomDateError(`Selected date is not an allocated day for ${taluka} (${cfg.description}).`);
                      } else {
                        setCustomDateError('');
                      }
                    }
                  }}
                  placeholder="YYYY-MM-DD"
                  placeholderTextColor="#94A3B8"
                  style={styles.customDateInput}
                />
                {!!customDateError && (
                  <Text style={{ color: COLORS.danger, fontSize: 12, marginTop: 6 }}>{customDateError}</Text>
                )}
              </View>
            </>
          )}

          {/* Amazon-Style Shopping Cart Box matching BookingWizard.jsx */}
          <View style={styles.cartBox}>
            <View style={styles.cartBoxHead}>
              <Text style={{ fontSize: 15, fontWeight: '800', color: '#0F1111' }}>
                🛒 Shopping Cart ({currentItems.length} service{currentItems.length > 1 ? 's' : ''})
              </Text>
              <Text style={{ fontSize: 12.5, color: COLORS.inkSoft, fontWeight: '600' }}>Price</Text>
            </View>

            {currentItems.map((item) => (
              <View key={item.serviceId} style={styles.cartItemRow}>
                <Image source={getServiceImageSource(item)} style={styles.cartThumb} />
                <View style={{ flex: 1, minWidth: 0 }}>
                  <Text style={{ fontWeight: '700', fontSize: 14, color: '#0F1111' }}>{item.serviceName}</Text>
                  <Text style={{ fontSize: 12, color: COLORS.inkSoft }}>
                    ₹{item.base_rate} {item.unit}
                  </Text>
                  <View style={styles.cartQtyActions}>
                    <View style={styles.cartQtyPill}>
                      <Pressable onPress={() => handleUpdateCartQty(item.serviceId, -1)} style={{ paddingHorizontal: 8 }}>
                        <Text style={{ fontWeight: '800', fontSize: 15 }}>−</Text>
                      </Pressable>
                      <Text style={{ fontSize: 12.5, fontWeight: '700', paddingHorizontal: 6 }}>
                        Qty: {item.treeCount}
                      </Text>
                      <Pressable onPress={() => handleUpdateCartQty(item.serviceId, 1)} style={{ paddingHorizontal: 8 }}>
                        <Text style={{ fontWeight: '800', fontSize: 15 }}>+</Text>
                      </Pressable>
                    </View>
                    <Pressable onPress={() => handleRemoveCartItem(item.serviceId)} style={{ padding: 6 }}>
                      <Ionicons name="trash-outline" size={16} color={COLORS.amazonPrice} />
                    </Pressable>
                  </View>
                </View>
                <Text style={{ fontWeight: '800', fontSize: 15, color: COLORS.amazonPrice }}>
                  ₹{(Number(item.base_rate) * Number(item.treeCount)).toFixed(2)}
                </Text>
              </View>
            ))}

            <Pressable
              onPress={() => {
                setSelectedServiceId('');
                setStep(1);
              }}
              style={styles.addMoreBtn}
            >
              <Text style={{ color: COLORS.teal, fontWeight: '700', fontSize: 13.5 }}>
                + {t('wiz_add_service', 'Add More Services')}
              </Text>
            </Pressable>

            <View style={styles.cartTotals}>
              <View style={styles.totRow}>
                <Text style={styles.totLabel}>Items Subtotal:</Text>
                <Text style={styles.totVal}>₹{displayBase.toFixed(2)}</Text>
              </View>
              {surchargeAmount > 0 && (
                <View style={styles.totRow}>
                  <Text style={[styles.totLabel, { color: COLORS.gold }]}>Urgent Surcharge (+20%):</Text>
                  <Text style={[styles.totVal, { color: COLORS.gold }]}>+₹{surchargeAmount.toFixed(2)}</Text>
                </View>
              )}
              <View style={[styles.totRow, styles.totFinalRow]}>
                <Text style={{ fontSize: 15.5, fontWeight: '800', color: '#0F1111' }}>Order Total:</Text>
                <Text style={{ fontSize: 17.5, fontWeight: '800', color: COLORS.amazonPrice }}>
                  ₹{totalAmount.toFixed(2)}
                </Text>
              </View>
            </View>
          </View>

          {!!paymentError && (
            <View style={styles.payErrBox}>
              <Text style={{ color: '#991B1B', fontWeight: '600', fontSize: 13 }}>{paymentError}</Text>
            </View>
          )}

          <View style={styles.navRow}>
            <PrimaryButton title={`← ${t('btn_back', 'Back')}`} variant="ghost" onPress={() => setStep(2)} />
            <PrimaryButton
              title={`${t('wiz_next_step', 'Continue')} →`}
              disabled={!scheduledDate || Boolean(customDateError)}
              loading={processingPayment}
              onPress={handleProceedPayment}
            />
          </View>
        </Card>
      )}

      {/* Emergency Dispatch Card at bottom */}
      <Pressable onPress={() => setEmergencyOpen(true)} style={styles.emergencyBanner}>
        <Text style={{ fontWeight: '800', color: COLORS.danger, fontSize: 13.5 }}>
          🚨 Need Urgent Same-Day Tree Hazard Dispatch?
        </Text>
        <Text style={{ color: COLORS.inkSoft, fontSize: 12, marginTop: 2 }}>
          Tap here for priority emergency response (+20% fee)
        </Text>
      </Pressable>

      {/* Emergency Booking Modal */}
      <Modal visible={emergencyOpen} animationType="slide" onRequestClose={() => setEmergencyOpen(false)}>
        <View style={{ flex: 1, backgroundColor: COLORS.cream }}>
          <View style={styles.modalHeader}>
            <Text style={{ fontSize: 17, fontWeight: '800', color: COLORS.ink }}>⚡ Emergency Climber Dispatch</Text>
            <Pressable onPress={() => setEmergencyOpen(false)}>
              <Text style={{ color: COLORS.danger, fontWeight: '700' }}>Close</Text>
            </Pressable>
          </View>
          <ScrollView contentContainerStyle={{ padding: 16 }}>
            <TalukaChipPicker label="Taluka" value={emTaluka} onChange={setEmTaluka} />
            <InputField label="Affected Trees *" value={emTrees} onChangeText={(v) => setEmTrees(v.replace(/\D/g, ''))} keyboardType="number-pad" />
            <InputField label="Property Address *" value={emAddr} onChangeText={setEmAddr} multiline />
            <InputField label="Hazard Description *" value={emNotes} onChangeText={setEmNotes} placeholder="e.g., Heavy branch cracked above power lines" multiline />
            <PrimaryButton title="Confirm Emergency Request" variant="danger" loading={processingPayment} onPress={handleEmergencyDispatch} />
          </ScrollView>
        </View>
      </Modal>

      {/* Thank You Card with OK Button (Request #1) */}
      <Modal visible={Boolean(thankYouBooking)} transparent animationType="fade">
        <View style={styles.thankBackdrop}>
          <Card style={styles.thankCard}>
            <Text style={{ fontSize: 42, marginBottom: 8 }}>🎉</Text>
            <Text style={styles.thankTitle}>Thank You! Payment Successful</Text>
            <Text style={styles.thankBody}>
              Your booking for {thankYouBooking?.serviceName} ({thankYouBooking?.treeCount} tree/s) in {thankYouBooking?.taluka} is confirmed for {thankYouBooking?.scheduledDate}.
            </Text>
            <Text style={styles.thankPrice}>Amount Paid: ₹{Number(thankYouBooking?.amount || 0).toFixed(2)}</Text>
            <PrimaryButton
              title="OK"
              style={{ width: '100%', marginTop: 14 }}
              onPress={() => {
                setThankYouBooking(null);
                if (onComplete) onComplete();
              }}
            />
          </Card>
        </View>
      </Modal>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  stepHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 14 },
  stepTitle: { fontSize: 18, fontWeight: '800', color: COLORS.ink },
  cartBadgeWrap: { padding: 4, position: 'relative' },
  cartCountDot: {
    position: 'absolute',
    top: -2,
    right: -2,
    backgroundColor: COLORS.teal,
    width: 17,
    height: 17,
    borderRadius: 9,
    alignItems: 'center',
    justifyContent: 'center',
  },
  cartCountText: { color: COLORS.white, fontSize: 10, fontWeight: '800' },
  grid: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'space-between', gap: 10 },
  svcCard: {
    width: '48%',
    backgroundColor: COLORS.paper,
    borderRadius: 12,
    borderWidth: 1.5,
    borderColor: COLORS.line,
    overflow: 'hidden',
    marginBottom: 4,
  },
  svcCardSelected: { borderColor: COLORS.teal, borderWidth: 2 },
  thumbWrap: { width: '100%', height: 112, position: 'relative', backgroundColor: '#EFECE3' },
  thumbImg: { width: '100%', height: '100%' },
  selectedTick: {
    position: 'absolute',
    top: 8,
    right: 8,
    backgroundColor: COLORS.teal,
    width: 24,
    height: 24,
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
  },
  inCartBadge: {
    position: 'absolute',
    bottom: 6,
    left: 6,
    backgroundColor: COLORS.amazonGold,
    borderColor: COLORS.amazonGoldBorder,
    borderWidth: 1,
    paddingHorizontal: 7,
    paddingVertical: 2,
    borderRadius: 10,
  },
  inCartText: { fontSize: 10.5, fontWeight: '800', color: '#0F1111' },
  heightChip: {
    position: 'absolute',
    top: 8,
    left: 8,
    backgroundColor: 'rgba(14, 42, 63, 0.84)',
    paddingHorizontal: 7,
    paddingVertical: 3,
    borderRadius: 6,
  },
  heightChipText: { color: COLORS.white, fontSize: 9.5, fontWeight: '700' },
  svcBody: { padding: 10 },
  svcTitle: { fontSize: 13.5, fontWeight: '800', color: COLORS.ink, minHeight: 34 },
  svcRate: { fontSize: 15, fontWeight: '800', color: COLORS.tealDark, marginTop: 4 },
  svcUnit: { fontSize: 11.5, fontWeight: '600', color: COLORS.inkSoft },
  navRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginTop: 18, gap: 10 },
  hintLabel: { fontSize: 12, color: COLORS.inkSoft, fontWeight: '600' },
  step2Head: { flexDirection: 'row', alignItems: 'center', gap: 10, marginBottom: 14 },
  miniThumb: { width: 32, height: 32, borderRadius: 7 },
  fieldLabel: {
    fontSize: 11.5,
    fontWeight: '700',
    color: COLORS.inkSoft,
    textTransform: 'uppercase',
    marginBottom: 6,
  },
  stepperRow: { flexDirection: 'row', alignItems: 'center', gap: 8, marginBottom: 14 },
  stepperBtn: {
    width: 42,
    height: 42,
    borderRadius: 8,
    borderWidth: 1,
    borderColor: COLORS.line,
    backgroundColor: COLORS.cream,
    alignItems: 'center',
    justifyContent: 'center',
  },
  stepperSign: { fontSize: 18, fontWeight: '800', color: COLORS.ink },
  stepperVal: {
    flex: 1,
    height: 42,
    borderRadius: 8,
    borderWidth: 1,
    borderColor: COLORS.line,
    backgroundColor: COLORS.paper,
    textAlign: 'center',
    fontSize: 15,
    fontWeight: '800',
    color: COLORS.ink,
  },
  heightAlertBox: {
    backgroundColor: 'rgba(216, 163, 61, 0.1)',
    borderColor: 'rgba(216, 163, 61, 0.35)',
    borderWidth: 1,
    borderRadius: 10,
    padding: 12,
    marginBottom: 14,
  },
  heightBoxTitle: { fontSize: 13, fontWeight: '800', color: COLORS.ink },
  addrDropItem: {
    padding: 10,
    borderRadius: 8,
    backgroundColor: COLORS.paper,
    borderWidth: 1,
    borderColor: COLORS.line,
  },
  addrDropItemActive: { borderColor: COLORS.teal, backgroundColor: COLORS.tealSoft },
  addrInputWrap: { position: 'relative', justifyContent: 'center' },
  addrInput: {
    height: 44,
    borderRadius: 8,
    borderWidth: 1,
    borderColor: COLORS.line,
    backgroundColor: COLORS.paper,
    paddingLeft: 12,
    paddingRight: 40,
    fontSize: 14,
    color: COLORS.ink,
  },
  dropdownIconBtn: { position: 'absolute', right: 8, padding: 6 },
  dropdownBox: {
    marginTop: 4,
    borderRadius: 8,
    borderWidth: 1,
    borderColor: COLORS.line,
    backgroundColor: COLORS.paper,
    overflow: 'hidden',
  },
  dropdownHeader: {
    paddingHorizontal: 12,
    paddingVertical: 7,
    backgroundColor: COLORS.cream,
    fontSize: 11,
    fontWeight: '700',
    color: COLORS.inkSoft,
    textTransform: 'uppercase',
  },
  dropdownRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    padding: 11,
    borderTopWidth: 1,
    borderTopColor: COLORS.line,
  },
  dropdownRowText: { flex: 1, fontSize: 13, color: COLORS.ink },
  newAddrCard: {
    marginTop: 8,
    padding: 12,
    borderRadius: 10,
    backgroundColor: COLORS.cream,
    borderWidth: 1.5,
    borderColor: COLORS.teal,
  },
  newAddrHead: { fontSize: 12.5, fontWeight: '700', color: COLORS.ink, marginBottom: 8 },
  newAddrInput: {
    backgroundColor: COLORS.paper,
    borderWidth: 1,
    borderColor: COLORS.line,
    borderRadius: 7,
    paddingHorizontal: 10,
    paddingVertical: 9,
    fontSize: 13.5,
    color: COLORS.ink,
    marginBottom: 10,
  },
  photoPreview: { width: '100%', height: 140, borderRadius: 8, marginBottom: 8 },
  urgentToggle: {
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 999,
    borderWidth: 1,
    borderColor: COLORS.line,
    backgroundColor: COLORS.cream,
  },
  urgentToggleOn: { borderColor: COLORS.danger, backgroundColor: COLORS.dangerSoft },
  urgentToggleText: { fontSize: 11.5, fontWeight: '700', color: COLORS.inkSoft },
  slotGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginBottom: 12 },
  slotCard: {
    width: '48%',
    paddingVertical: 11,
    paddingHorizontal: 10,
    borderRadius: 8,
    borderWidth: 1.5,
    borderColor: COLORS.line,
    backgroundColor: COLORS.paper,
    alignItems: 'center',
  },
  slotCardActive: { borderColor: COLORS.teal, backgroundColor: COLORS.tealSoft },
  slotText: { fontSize: 12.5, fontWeight: '700', color: COLORS.ink, textAlign: 'center' },
  customDateBox: {
    backgroundColor: COLORS.cream,
    borderWidth: 1,
    borderColor: COLORS.line,
    borderRadius: 10,
    padding: 12,
  },
  customDateInput: {
    backgroundColor: COLORS.paper,
    borderWidth: 1,
    borderColor: COLORS.line,
    borderRadius: 8,
    paddingHorizontal: 12,
    paddingVertical: 9,
    fontSize: 13.5,
    color: COLORS.ink,
    fontWeight: '600',
  },
  cartBox: {
    marginTop: 18,
    borderRadius: 10,
    borderWidth: 1,
    borderColor: '#D5D9D9',
    backgroundColor: COLORS.paper,
    padding: 14,
  },
  cartBoxHead: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    paddingBottom: 10,
    borderBottomWidth: 1,
    borderBottomColor: COLORS.line,
    marginBottom: 12,
  },
  cartItemRow: {
    flexDirection: 'row',
    gap: 10,
    paddingBottom: 12,
    marginBottom: 12,
    borderBottomWidth: 1,
    borderBottomColor: COLORS.line,
    alignItems: 'flex-start',
  },
  cartThumb: { width: 52, height: 52, borderRadius: 8 },
  cartQtyActions: { flexDirection: 'row', alignItems: 'center', gap: 8, marginTop: 6 },
  cartQtyPill: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#F0F2F2',
    borderRadius: 7,
    borderWidth: 1,
    borderColor: '#D5D9D9',
    paddingVertical: 3,
  },
  addMoreBtn: {
    paddingVertical: 10,
    borderRadius: 8,
    borderWidth: 1.5,
    borderStyle: 'dashed',
    borderColor: COLORS.teal,
    backgroundColor: 'rgba(31, 138, 130, 0.04)',
    alignItems: 'center',
  },
  cartTotals: { marginTop: 14, paddingTop: 10, borderTopWidth: 1, borderTopColor: COLORS.line },
  totRow: { flexDirection: 'row', justifyContent: 'space-between', marginBottom: 4 },
  totLabel: { fontSize: 13, color: COLORS.inkSoft },
  totVal: { fontSize: 13, fontWeight: '700', color: COLORS.ink },
  totFinalRow: { marginTop: 6, paddingTop: 8, borderTopWidth: 1, borderTopColor: COLORS.line },
  payErrBox: {
    marginTop: 12,
    padding: 10,
    borderRadius: 8,
    backgroundColor: '#FEF2F2',
    borderWidth: 1,
    borderColor: '#FECACA',
  },
  emergencyBanner: {
    padding: 14,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: 'rgba(179, 64, 44, 0.25)',
    backgroundColor: 'rgba(179, 64, 44, 0.07)',
    marginTop: 4,
  },
  modalHeader: {
    backgroundColor: COLORS.paper,
    paddingHorizontal: 16,
    paddingVertical: 14,
    borderBottomWidth: 1,
    borderBottomColor: COLORS.line,
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  thankBackdrop: {
    flex: 1,
    backgroundColor: 'rgba(8, 26, 40, 0.55)',
    justifyContent: 'center',
    padding: 22,
  },
  thankCard: { alignItems: 'center', padding: 24, borderRadius: 16 },
  thankTitle: { fontSize: 19, fontWeight: '800', color: COLORS.ink, textAlign: 'center' },
  thankBody: { fontSize: 13.5, color: COLORS.inkSoft, textAlign: 'center', marginTop: 8 },
  thankPrice: { fontSize: 16, fontWeight: '800', color: COLORS.teal, marginTop: 10 },
});
