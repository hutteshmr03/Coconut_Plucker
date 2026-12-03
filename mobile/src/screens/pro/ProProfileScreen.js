import React, { useState, useEffect, useCallback, useRef } from 'react';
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
import { Save, Camera, Trash2, Upload, Check } from 'lucide-react-native';
import { COLORS, FONTS, useThemeColors } from '../../theme/colors';
import { useAuth } from '../../context/AuthContext';
import { professionalAPI, servicesAPI } from '../../services/api';
import { getCleanServiceIcon } from '../../utils/serviceImages';
import {
  Badge,
  Card,
  FormScrollView,
  InputField,
  LoadingSpinner,
  PrimaryButton,
  TalukaChipPicker,
} from '../../components/ui';

export function ProProfileScreen() {
  const c = useThemeColors();
  const { user, refreshUser } = useAuth();
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);

  const expRef = useRef(null);
  const certRef = useRef(null);

  const [fullName, setFullName] = useState('');
  const [avatarUrl, setAvatarUrl] = useState('');
  const [taluka, setTaluka] = useState('North Goa');
  const [experienceYears, setExperienceYears] = useState('5');
  const [safetyCert, setSafetyCert] = useState('');
  const [proStatus, setProStatus] = useState('approved');
  const [services, setServices] = useState([]);
  const [selectedSkills, setSelectedSkills] = useState([]);

  const loadData = useCallback(async () => {
    try {
      const [prof, svcs] = await Promise.all([
        professionalAPI.getProfile().catch(() => null),
        servicesAPI.getActiveServices().catch(() => []),
      ]);
      if (prof) {
        setFullName(prof.full_name || user?.full_name || '');
        setAvatarUrl(prof.avatar_url || user?.avatar_url || '');
        setTaluka(prof.taluka || user?.taluka || 'North Goa');
        setExperienceYears(String(prof.experience_years ?? 5));
        setSafetyCert(prof.safety_cert || '');
        setProStatus(prof.status || user?.status || 'approved');
        const skillsArr = Array.isArray(prof.skills)
          ? prof.skills.map((s) => (typeof s === 'object' ? s.id : s))
          : [];
        setSelectedSkills(skillsArr);
      } else {
        setFullName(user?.full_name || '');
        setTaluka(user?.taluka || 'North Goa');
      }
      setServices(Array.isArray(svcs) ? svcs : []);
    } finally {
      setLoading(false);
    }
  }, [user]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const handlePickPhoto = async () => {
    const res = await ImagePicker.launchImageLibraryAsync({
      mediaTypes: ['images'],
      allowsEditing: true,
      aspect: [1, 1],
      quality: 0.5,
      base64: true,
    });
    if (!res.canceled && res.assets?.[0]) {
      const a = res.assets[0];
      setAvatarUrl(a.base64 ? `data:image/jpeg;base64,${a.base64}` : a.uri);
    }
  };

  const toggleSkill = (svcId) => {
    setSelectedSkills((prev) =>
      prev.includes(svcId) ? prev.filter((id) => id !== svcId) : [...prev, svcId]
    );
  };

  const handleSave = async () => {
    Keyboard.dismiss();
    if (!fullName.trim()) {
      Alert.alert('Required', 'Please enter your full name.');
      return;
    }
    setSaving(true);
    try {
      await professionalAPI.updateProfile({
        full_name: fullName.trim(),
        taluka,
        experience_years: Number(experienceYears) || 0,
        safety_cert: safetyCert.trim(),
        avatar_url: avatarUrl || null,
      });
      await professionalAPI.updateSkills(selectedSkills);
      await refreshUser();
      Alert.alert('Saved', 'Skills & Safety Profile updated.');
    } catch (err) {
      Alert.alert('Save Failed', err.message || 'Could not update profile.');
    } finally {
      setSaving(false);
    }
  };

  if (loading) {
    return <LoadingSpinner label="Loading skills & safety profile..." />;
  }

  const initials = (fullName || 'P')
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
        <View style={styles.titleRow}>
          <Text style={[styles.heading, { color: c.ink }]}>Skills & Safety Profile</Text>
          <Badge status={proStatus} />
        </View>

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
                style={[styles.avatarImg, { borderColor: COLORS.gold }]}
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
              Professional Photo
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
          value={fullName}
          onChangeText={setFullName}
          autoCapitalize="words"
          returnKeyType="next"
          blurOnSubmit={false}
          onSubmitEditing={() => expRef.current?.focus()}
          required
        />

        <InputField
          ref={expRef}
          label="Years of Tree Climbing Experience"
          value={experienceYears}
          onChangeText={(tVal) => setExperienceYears(tVal.replace(/\D/g, ''))}
          keyboardType="number-pad"
          maxLength={2}
          returnKeyType="next"
          blurOnSubmit={false}
          onSubmitEditing={() => certRef.current?.focus()}
          required
        />

        <TalukaChipPicker
          label="Primary Operating Taluka *"
          value={taluka}
          onChange={setTaluka}
        />

        <InputField
          ref={certRef}
          label="Safety Certification / Training Body"
          value={safetyCert}
          onChangeText={setSafetyCert}
          placeholder="e.g. Certified Master Climber (CPCRI / Agricultural Dept)"
          autoCapitalize="words"
          returnKeyType="done"
          onSubmitEditing={handleSave}
        />

        <Text style={[styles.capLabel, { color: c.inkSoft }]}>
          Select Service Capabilities You Offer
        </Text>
        <View style={{ gap: 8, marginBottom: 16 }}>
          {services.map((svc) => {
            const isChecked = selectedSkills.includes(svc.id);
            return (
              <Pressable
                key={svc.id}
                onPress={() => toggleSkill(svc.id)}
                style={[
                  styles.skillRow,
                  {
                    backgroundColor: isChecked
                      ? 'rgba(31, 138, 130, 0.08)'
                      : c.cream,
                    borderColor: isChecked
                      ? 'rgba(31, 138, 130, 0.3)'
                      : c.line,
                  },
                ]}
              >
                <View
                  style={[
                    styles.checkbox,
                    {
                      borderColor: isChecked ? c.teal : c.inkSoft,
                      backgroundColor: isChecked ? c.teal : 'transparent',
                    },
                  ]}
                >
                  {isChecked && <Check size={13} color="#FFFFFF" strokeWidth={3} />}
                </View>
                <Text
                  style={[
                    styles.skillName,
                    { color: c.ink, fontFamily: isChecked ? FONTS.bodySemi : FONTS.body },
                  ]}
                >
                  {getCleanServiceIcon(svc)} {svc.name}
                </Text>
              </Pressable>
            );
          })}
        </View>

        <PrimaryButton
          title="Save Capabilities"
          variant="primary"
          icon={Save}
          loading={saving}
          onPress={handleSave}
          style={{ width: '100%' }}
        />
      </Card>
    </FormScrollView>
  );
}

const styles = StyleSheet.create({
  page: { flex: 1 },
  content: { padding: 18, paddingBottom: 56 },
  titleRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 16,
  },
  heading: { fontSize: 18, lineHeight: 24, fontFamily: FONTS.display },
  avatarBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 16,
    padding: 14,
    borderWidth: 1,
    borderRadius: 12,
    marginBottom: 18,
  },
  avatarImg: { width: 74, height: 74, borderRadius: 37, borderWidth: 3 },
  avatarFallback: {
    width: 74,
    height: 74,
    borderRadius: 37,
    backgroundColor: COLORS.gold,
    alignItems: 'center',
    justifyContent: 'center',
  },
  avatarInitials: { fontSize: 24, fontFamily: FONTS.display, color: COLORS.navyDeep },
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
  capLabel: {
    fontSize: 12,
    lineHeight: 17,
    fontFamily: FONTS.bodyBold,
    textTransform: 'uppercase',
    marginBottom: 8,
    marginTop: 6,
  },
  skillRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    minHeight: 44,
    padding: 12,
    borderRadius: 8,
    borderWidth: 1,
  },
  checkbox: {
    width: 20,
    height: 20,
    borderRadius: 5,
    borderWidth: 1.5,
    alignItems: 'center',
    justifyContent: 'center',
  },
  skillName: { fontSize: 14, lineHeight: 19, flex: 1 },
});
