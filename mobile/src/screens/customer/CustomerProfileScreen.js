import React, { useState, useEffect, useRef } from 'react';
import {
  Alert,
  Image,
  Keyboard,
  Pressable,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import * as ImagePicker from 'expo-image-picker';
import { Camera, Upload, Trash2, Save } from 'lucide-react-native';
import { useAuth } from '../../context/AuthContext';
import { customerAPI } from '../../services/api';
import { COLORS, FONTS, useThemeColors } from '../../theme/colors';
import {
  Card,
  FormScrollView,
  InputField,
  PrimaryButton,
  TalukaChipPicker,
} from '../../components/ui';

export function CustomerProfileScreen() {
  const c = useThemeColors();
  const { user, refreshUser } = useAuth();

  const phoneRef = useRef(null);
  const addrRefs = useRef([]);

  const [fullName, setFullName] = useState(user?.full_name || '');
  const [phone, setPhone] = useState(user?.phone || '');
  const [taluka, setTaluka] = useState(user?.taluka || 'North Goa');
  const [avatarUrl, setAvatarUrl] = useState(user?.avatar_url || '');
  const [addresses, setAddresses] = useState(() => {
    if (Array.isArray(user?.addresses) && user.addresses.length > 0) {
      return user.addresses;
    }
    const init = [];
    if (user?.address) init.push(user.address);
    if (user?.secondary_address) init.push(user.secondary_address);
    return init.length > 0 ? init : [''];
  });
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (Array.isArray(user?.addresses) && user.addresses.length > 0) {
      setAddresses(user.addresses);
    }
  }, [user?.addresses]);

  const handlePickPhoto = async () => {
    const res = await ImagePicker.launchImageLibraryAsync({
      mediaTypes: ['images'],
      allowsEditing: true,
      aspect: [1, 1],
      quality: 0.5,
      base64: true,
    });
    if (!res.canceled && res.assets?.[0]) {
      const asset = res.assets[0];
      setAvatarUrl(
        asset.base64
          ? `data:image/jpeg;base64,${asset.base64}`
          : asset.uri
      );
    }
  };

  const handleAddressChange = (idx, val) => {
    setAddresses((prev) => {
      const copy = [...prev];
      copy[idx] = val;
      return copy;
    });
  };

  const handleSave = async () => {
    Keyboard.dismiss();
    const cleanAddrs = addresses.map((a) => a.trim()).filter(Boolean);
    const primaryAddr = cleanAddrs[0] || '';
    if (!fullName.trim() || !primaryAddr) {
      Alert.alert('Required', 'Full name and Address 1 are required.');
      return;
    }
    setSaving(true);
    try {
      await customerAPI.updateProfile({
        full_name: fullName.trim(),
        phone: phone.replace(/\D/g, '').slice(-10),
        address: primaryAddr,
        addresses: cleanAddrs,
        secondary_address: cleanAddrs[1] || null,
        taluka,
        avatar_url: avatarUrl || null,
      });
      await refreshUser();
      Alert.alert('Saved', 'Customer profile updated.');
    } catch (err) {
      Alert.alert('Error', err.message || 'Could not update profile.');
    } finally {
      setSaving(false);
    }
  };

  const initials = (fullName || 'U')
    .split(' ')
    .filter(Boolean)
    .map((n) => n[0])
    .join('')
    .slice(0, 2)
    .toUpperCase();

  return (
    <FormScrollView
      style={[styles.page, { backgroundColor: c.cream }]}
      contentContainerStyle={styles.content}
      bottomOffset={56}
    >
      <Card>
        <Text style={[styles.heading, { color: c.ink }]}>
          Customer Account Profile
        </Text>

        {/* Profile Photo Upload Banner matching CustomerProfile.jsx */}
        <View
          style={[
            styles.avatarBanner,
            { backgroundColor: c.cream, borderColor: c.line },
          ]}
        >
          <View style={{ position: 'relative' }}>
            {avatarUrl ? (
              <Image
                source={{ uri: avatarUrl }}
                style={[styles.avatarImg, { borderColor: c.teal }]}
              />
            ) : (
              <View style={styles.avatarFallback}>
                <Text style={styles.avatarInitials}>{initials}</Text>
              </View>
            )}
            <Pressable
              onPress={handlePickPhoto}
              hitSlop={10}
              style={[styles.cameraBadge, { backgroundColor: c.teal }]}
            >
              <Camera size={13} color="#FFFFFF" />
            </Pressable>
          </View>

          <View style={{ flex: 1 }}>
            <Text style={[styles.photoTitle, { color: c.ink }]}>
              Profile Photo
            </Text>
            <View style={{ flexDirection: 'row', gap: 8, flexWrap: 'wrap' }}>
              <PrimaryButton
                title={avatarUrl ? 'Change Photo' : 'Upload Photo'}
                variant="primary"
                size="sm"
                icon={Upload}
                onPress={handlePickPhoto}
              />
              {!!avatarUrl && (
                <PrimaryButton
                  title="Remove"
                  variant="danger"
                  size="sm"
                  icon={Trash2}
                  onPress={() => setAvatarUrl('')}
                />
              )}
            </View>
          </View>
        </View>

        <InputField
          label="Full Name"
          placeholder="e.g. Savio Fernandes"
          value={fullName}
          onChangeText={setFullName}
          autoCapitalize="words"
          returnKeyType="next"
          blurOnSubmit={false}
          onSubmitEditing={() => phoneRef.current?.focus()}
          required
        />

        <InputField
          ref={phoneRef}
          label="Phone Number"
          value={phone}
          onChangeText={(txt) => setPhone(txt.replace(/\D/g, '').slice(0, 10))}
          keyboardType="phone-pad"
          maxLength={10}
          autoCorrect={false}
          returnKeyType="next"
          blurOnSubmit={false}
          onSubmitEditing={() => addrRefs.current[0]?.focus()}
          required
        />

        <TalukaChipPicker
          label="Taluka (Region) *"
          value={taluka}
          onChange={setTaluka}
        />

        {addresses.map((addr, idx) => (
          <View key={idx} style={{ position: 'relative' }}>
            {idx > 0 && (
              <Pressable
                onPress={() =>
                  setAddresses((prev) => prev.filter((_, i) => i !== idx))
                }
                hitSlop={8}
                style={styles.removeAddrBtn}
              >
                <Text style={[styles.removeAddrText, { color: c.danger }]}>
                  ✕ Remove
                </Text>
              </Pressable>
            )}
            <InputField
              ref={(el) => {
                addrRefs.current[idx] = el;
              }}
              label={idx === 0 ? 'Address 1' : `Address ${idx + 1} (Optional)`}
              placeholder={
                idx === 0
                  ? 'House No, Village/Town, Landmark, Goa'
                  : `Property ${idx + 1} address (optional)`
              }
              value={addr}
              onChangeText={(val) => handleAddressChange(idx, val)}
              autoCapitalize="words"
              returnKeyType={idx === addresses.length - 1 ? 'done' : 'next'}
              blurOnSubmit={idx === addresses.length - 1}
              onSubmitEditing={() => {
                if (idx < addresses.length - 1) {
                  addrRefs.current[idx + 1]?.focus();
                } else {
                  handleSave();
                }
              }}
              required={idx === 0}
            />
          </View>
        ))}

        <Pressable
          onPress={() => setAddresses((prev) => [...prev, ''])}
          style={styles.addMoreAddrBtn}
        >
          <Text style={[styles.addMoreAddrText, { color: c.teal }]}>
            + Add Another Address
          </Text>
        </Pressable>

        <View style={styles.saveRow}>
          <PrimaryButton
            title="Save Profile Changes"
            variant="primary"
            icon={Save}
            loading={saving}
            onPress={handleSave}
            style={{ width: '100%' }}
          />
        </View>
      </Card>
    </FormScrollView>
  );
}

const styles = StyleSheet.create({
  page: { flex: 1 },
  content: { padding: 18, paddingBottom: 56 },
  heading: { fontSize: 18, lineHeight: 24, fontFamily: FONTS.display, marginBottom: 18 },
  avatarBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 16,
    padding: 16,
    borderWidth: 1,
    borderRadius: 12,
    marginBottom: 20,
  },
  avatarImg: {
    width: 74,
    height: 74,
    borderRadius: 37,
    borderWidth: 3,
  },
  avatarFallback: {
    width: 74,
    height: 74,
    borderRadius: 37,
    backgroundColor: COLORS.gold,
    alignItems: 'center',
    justifyContent: 'center',
  },
  avatarInitials: {
    fontSize: 24,
    fontFamily: FONTS.display,
    color: COLORS.navyDeep,
  },
  cameraBadge: {
    position: 'absolute',
    bottom: 0,
    right: 0,
    width: 28,
    height: 28,
    borderRadius: 14,
    borderWidth: 2,
    borderColor: '#FFFFFF',
    alignItems: 'center',
    justifyContent: 'center',
  },
  photoTitle: { fontSize: 14, lineHeight: 19, fontFamily: FONTS.bodyBold, marginBottom: 8 },
  removeAddrBtn: {
    position: 'absolute',
    top: 0,
    right: 0,
    zIndex: 5,
    minHeight: 36,
    justifyContent: 'center',
    paddingHorizontal: 8,
  },
  removeAddrText: { fontSize: 12, lineHeight: 16, fontFamily: FONTS.bodyBold },
  addMoreAddrBtn: { minHeight: 44, justifyContent: 'center', marginBottom: 14 },
  addMoreAddrText: { fontSize: 13, lineHeight: 18, fontFamily: FONTS.bodyBold },
  saveRow: { marginTop: 4 },
});
